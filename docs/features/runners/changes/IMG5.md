---
change: minor
task: IMG5
---
A layer added to the running pool marks every runner of the container, whatever its pool group, before waiting; a runner that is not running needs no wait and loses its marker, a stopped runner is not counted, and the progress reaches N of N (R5.32).
