"""python src/analysis.py : compares ways to decide when a milling machine should stop. Writes reports/, assets/ and web/data.json"""

import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import StratifiedKFold

ROOT = Path(__file__).resolve().parents[1]
RAW = ["type", "air", "process", "rpm", "torque", "wear"]
PHYSICS = ["power", "gap", "strain"]
CAUSES = ["TWF", "HDF", "PWF", "OSF", "RNF"]
LIMIT = {0: 11000, 1: 12000, 2: 13000}  # strain limit for light, medium and heavy parts


def load() -> pd.DataFrame:
    d = pd.read_csv(ROOT / "data/ai4i2020.csv", encoding="utf-8-sig")
    d.columns = ["id", "product", "type", "air", "process", "rpm", "torque", "wear", "failed", *CAUSES]
    d["type"] = d["type"].map({"L": 0, "M": 1, "H": 2})
    d["power"] = d["torque"] * d["rpm"] * 2 * np.pi / 60 / 1000  # kW
    d["gap"] = (d["process"] - d["air"]).round(1)  # kelvin between the process and the air, as the sensors show it
    d["strain"] = d["wear"] * d["torque"]  # minutes times newton metres
    return d


def checks(d: pd.DataFrame) -> pd.DataFrame:
    """Three checks from physics. The limits are published with the dataset, not learned."""
    return pd.DataFrame({
        "heat": (d["gap"] < 8.6) & (d["rpm"] < 1380),
        "power": (d["power"] < 3.5) | (d["power"] > 9),
        "strain": d["strain"] > d["type"].map(LIMIT),
    })


def forest(d: pd.DataFrame, columns: list[str]) -> np.ndarray:
    """Chance of failure for every cut, always from a model that has not seen that cut."""
    y, p = d["failed"].to_numpy(), np.zeros(len(d))
    for a, b in StratifiedKFold(5, shuffle=True, random_state=42).split(d, y):
        m = RandomForestClassifier(n_estimators=200, class_weight="balanced", random_state=42, n_jobs=-1)
        p[b] = m.fit(d[columns].iloc[a], y[a]).predict_proba(d[columns].iloc[b])[:, 1]
    return p


def score(d: pd.DataFrame, stop: pd.Series) -> dict:
    bad = d["failed"] == 1
    return {"stops": int(stop.sum()), "caught": int((stop & bad).sum()), "false": int((stop & ~bad).sum())}


def main() -> None:
    d = load()
    c = checks(d)
    d["raw"], d["eng"] = forest(d, RAW), forest(d, RAW + PHYSICS)
    rules = c.any(axis=1)
    table = {
        "never": score(d, d["failed"] > 9),
        "age": score(d, d["wear"] >= 200),
        "raw": score(d, d["raw"] > 0.5),
        "forest": score(d, d["eng"] > 0.5),
        "rules": score(d, rules),
        "both": score(d, rules | (d["wear"] >= 200)),
    }
    total = int(d["failed"].sum())
    for k, v in table.items():
        print(f"{k:7}", v, f"{100 * v['caught'] / total:.0f}%")
    left = d[(d["failed"] == 1) & ~rules]
    facts = {"cuts": len(d), "failed": total, "left": len(left), "left_worn": int(left["TWF"].sum()), "changes": int((d["wear"].diff() < 0).sum()),
             "causes": {k: int(d.loc[d["failed"] == 1, k].sum()) for k in CAUSES}}
    print(facts)

    # cuts for the game: failures of each kind, and good cuts that look dangerous
    rng = np.random.default_rng(7)
    bad, good = d[d["failed"] == 1], d[(d["failed"] == 0) & (d["RNF"] == 0)]
    one = bad[(bad[CAUSES].sum(axis=1) == 1) & (rules[bad.index] | (bad["TWF"] == 1))]
    pool = {k: one[one[k] == 1].sample(n, random_state=3) for k, n in (("HDF", 14), ("PWF", 14), ("OSF", 14), ("TWF", 8))}
    near = good[((good["gap"] < 8.7) & (good["rpm"] >= 1400)) | ((good["wear"] > 185) & (good["torque"] < 38)) | (good["power"].between(8, 8.9)) | ((good["torque"] > 55) & (good["wear"] < 60))]
    pool["near"], pool["calm"] = near.sample(40, random_state=3), good.drop(near.index).sample(30, random_state=3)
    cut = lambda r: {"t": int(r.type), "rpm": int(r.rpm), "nm": float(r.torque), "gap": float(r.gap), "wear": int(r.wear), "kw": round(float(r.power), 1), "bad": int(r.failed),
                     "why": next((k for k in ("heat", "power", "strain") if c.loc[r.Index, k]), "worn" if r.TWF else ""), "f": int(r.eng > 0.5), "id": int(r.id)}
    game = {k: [cut(r) for r in v.itertuples()] for k, v in pool.items()}
    rng.shuffle(game["near"])
    (ROOT / "web/data.json").write_text(json.dumps({"table": table, "facts": facts, "game": game}))
    (ROOT / "reports/results.json").write_text(json.dumps({"table": table, "facts": facts}, indent=1))
    chart(table, total)


def chart(table: dict, total: int) -> None:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    names = {"age": "Stop when the tool is 200 minutes old", "raw": "Random forest, raw sensors", "forest": "Random forest with physics features", "rules": "Three physics checks"}
    fig, ax = plt.subplots(figsize=(8.8, 3.6))
    for i, k in enumerate(reversed(names)):
        v = table[k]
        ax.barh(i + 0.19, v["caught"], height=0.36, color="#0f8f6f")
        ax.barh(i - 0.19, v["false"], height=0.36, color="#e2622a")
        ax.text(v["caught"] + 6, i + 0.19, f"{v['caught']} of {total} failures caught", va="center")
        ax.text(v["false"] + 6, i - 0.19, f"{v['false']} stops for nothing", va="center")
    ax.set_yticks(range(len(names)), list(reversed(names.values())))
    ax.set_xlim(0, 900)
    ax.set_xticks([])
    ax.set_title("Three simple checks do as well as the model, and never stop a good cut", loc="left")
    ax.spines[["top", "right", "bottom"]].set_visible(False)
    fig.tight_layout()
    fig.savefig(ROOT / "assets/compare.png", dpi=130)


if __name__ == "__main__":
    main()
