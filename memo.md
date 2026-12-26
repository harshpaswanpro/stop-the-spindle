# Memo: when should the milling machine stop?

**To:** plant manager and maintenance lead. **From:** Harsh Paswan. **Data:** 10,000 cuts, 339 failures (public UCI AI4I 2020 dataset, which is synthetic).

**Decision needed:** what to switch on first to prevent broken tools.

**Recommendation:** start with three alarms, not with a machine learning model. They find 275 of 339 failures (81%) and stopped no good cut in this data.

| Alarm | Stop when | Why it breaks |
|---|---|---|
| Heat | the part is less than 8.6 K warmer than the air, and the spindle is below 1,380 rpm | heat cannot leave the cut |
| Power | torque × speed is below 3.5 kW or above 9 kW | the tool rubs, or it is overloaded |
| Strain | tool age × torque is above 11,000 (light), 12,000 (medium) or 13,000 min·Nm (heavy parts) | an old tool meets a heavy load |

**What not to do:** do not rely on "change the tool after 200 minutes". It stops 678 good cuts and still misses 216 of 339 failures.

**What about machine learning?** A random forest with physics features found 272 failures, with 6 false alarms. That is about the same as the three alarms, but harder to explain at the machine. Without the physics features it found only 176.

**What is left:** 64 failures. 43 of them are tools between about 200 and 240 minutes old that broke without a sign in the five readings. More modelling will not find them. A vibration sensor or a camera on the tool might, so that is where I would spend money next.

**Before anyone trusts this:** the data was made to behave like a real machine, and the limits above were published with it. On our machine the limits must be found first. I would log the five readings for a month, write down every broken tool, and check if the same three pairs show up.
