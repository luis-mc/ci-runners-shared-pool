---
change: minor
task: CRSP671
---
The rule A database for each job now works on native runners (R5.205 d): the controller sends it in the runner spec, the runner's environment carries it, the job-started hook asks the agent for one database and writes db.env to the job's home, the job-completed hook removes both, and the agent sweeps databases of dead jobs at each start. New flag crsp repo policy OWNER/NAME --database. The agent now listens on the hook socket (a local file, no port) and answers the database calls with the real engine; the gate calls of the hook still say not reachable.
