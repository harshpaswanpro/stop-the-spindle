import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from analysis import CAUSES, checks, load  # noqa: E402

D = load()
C = checks(D)
R = json.loads((ROOT / "web/data.json").read_text())


def test_data_is_the_public_file():
    assert len(D) == 10000
    assert D["failed"].sum() == 339


def test_the_checks_never_stop_a_good_cut():
    stop = C.any(axis=1)
    assert D.loc[stop, "failed"].all()
    assert (stop & (D["failed"] == 1)).sum() == R["table"]["rules"]["caught"] == 275


def test_each_check_finds_its_own_kind_of_failure():
    for check, cause in (("heat", "HDF"), ("power", "PWF"), ("strain", "OSF")):
        hit = C[check]
        assert (D.loc[hit, cause] == 1).all()
        assert hit.sum() >= 0.89 * D[cause].sum()


def test_most_of_the_rest_are_worn_tools():
    left = D[(D["failed"] == 1) & ~C.any(axis=1)]
    assert left["TWF"].sum() > 0.6 * len(left)


def test_game_shows_real_rows():
    rows = D.set_index("id")
    for group, cuts in R["game"].items():
        for c in cuts:
            r = rows.loc[c["id"]]
            assert (r["rpm"], r["torque"], r["wear"], r["failed"]) == (c["rpm"], c["nm"], c["wear"], c["bad"])
        assert all(c["bad"] == (group in CAUSES) for c in cuts)


def test_every_failure_in_the_game_has_a_reason():
    for group in ("HDF", "PWF", "OSF", "TWF"):
        assert all(c["why"] for c in R["game"][group])
