# Stop the spindle

A milling machine makes 10,000 cuts, and 339 of them fail. When should it stop, and does machine learning help?

**Short answer: three simple checks find 275 of the 339 failures and never stop a good cut. A random forest finds 272. What helped both was physics, not a bigger model.**

**[▶ Play ten cuts](https://harshpaswanpro.github.io/stop-the-spindle/)** · [Read the one page memo](memo.md) · [Open the notebook](notebook/predictive_maintenance.ipynb)

![Inside the machine: a golden tool cuts a steel block](assets/spindle.jpg)

You stand inside the machine and see the readings of ten real rows of the data. Keep cutting, or stop? Halfway through you get two more readings, power and age times torque, and it becomes much easier.

![Power was above 9 kW and the tool broke](assets/broke.jpg)

## What I found

| How to decide | Failures caught, of 339 | Good cuts stopped |
|---|---|---|
| Never stop (right 96.6% of the time) | 0 | 0 |
| Stop when the tool is 200 minutes old | 123 (36%) | 678 |
| Random forest on the raw sensors | 176 (52%) | 19 |
| Random forest with physics features | 272 (80%) | 6 |
| **Three physics checks** | **275 (81%)** | **0** |

- **Accuracy is the wrong score.** Doing nothing is right 96.6% of the time.
- **No single reading breaks a tool.** It takes two together: slow and badly cooled, torque times speed, or an old tool under a heavy load.
- **The physics features did the work.** Power, heat gap and age times torque lifted the forest from 52% to 80% of all failures.
- **64 failures stay hidden.** 43 of them are worn tools that broke without a sign. That needs another sensor, not another model.

![Failures caught and good cuts stopped for four ways to decide](assets/compare.png)

## The three checks

| Check | Stop when |
|---|---|
| Heat | part less than 8.6 K warmer than the air, and spindle below 1,380 rpm |
| Power | torque × speed below 3.5 kW or above 9 kW |
| Strain | tool age × torque above 11,000, 12,000 or 13,000 min·Nm for light, medium and heavy parts |

## How it is built

| Path | What it does |
|---|---|
| `src/analysis.py` | Loads the data, runs the checks and the forest, picks the cuts for the game, draws the chart |
| `notebook/` | The first version: cleaning, baseline, features, cross-validation, thresholds, and slides |
| `tests/` | Checks the numbers above and that every cut in the game is a real row |
| `web/` | The 3D machine, written with three.js. All shapes and textures are made in code |

```
pip install -r requirements.txt
python src/analysis.py
pytest -q
npm install && npm run build
```

Every cut is judged by a forest that has not seen it (five folds). Use scikit-learn 1.6.1, as in `requirements.txt`. Newer versions draw the samples for each tree in another way and give 284 caught with 41 false alarms.

## Be careful

- **The dataset is synthetic.** Its author made it to behave like a real machine and published the limits that cause failures. So it is no surprise that the checks fit well. On a real machine they must be found first.
- The lesson that carries over is the order: ask what breaks the machine, then decide if a model is needed.
- 339 failures are few. A few more or less caught is not a real difference, so I call the checks and the forest equal.
- 12 heat failures sit exactly on the 8.6 K limit. They are not counted as caught, because the sensor shows only one decimal.

Data: S. Matzka, [AI4I 2020 Predictive Maintenance Dataset](https://archive.ics.uci.edu/dataset/601/ai4i+2020+predictive+maintenance+dataset), UCI Machine Learning Repository. By Harsh Paswan.

**[See all my projects](https://harshpaswanpro.github.io/)** in one room.
