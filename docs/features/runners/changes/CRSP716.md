---
change: minor
task: CRSP716
---
Registering a Windows runner again removes crsp's own old service with sc.exe first (stop, wait for stopped, delete, wait for gone); another program's service is never touched; a service stuck marked for deletion gives a plain error (R5.206).
