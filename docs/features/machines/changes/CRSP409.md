---
change: minor
task: CRSP409
---
A drain never waits on one lost message: the Drain goes out again after 30 s without an answer, after three tries the change says since when the machine has not answered, and on the controller's own machine the controller checks idle through its built-in agent's gate and runs the change itself (R5.87).
