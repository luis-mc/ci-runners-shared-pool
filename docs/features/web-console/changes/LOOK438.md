---
change: minor
task: LOOK438
---
Console port contract (machines R5.103): the console api folder gains useMachineJoins (reads join_state and needs from the machine list; a machine with none reads ready), and useTestJob and useSwitchPrMerge with their final signatures, empty until port T8 builds the routes. packages/ui exports the JoinTable props type for the port's machines table. No screen changes yet.
