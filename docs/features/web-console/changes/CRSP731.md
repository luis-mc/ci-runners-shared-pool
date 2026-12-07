---
change: minor
task: CRSP731
---
The controller sends the new console addresses (/runs/<id>, /pool/machines/<id>, /pool/repositories/<owner>/<name>, /jobs, /pool/runners) from one Go package, checked against the route list; old saved links are mapped in serverLinks.ts; no redirects (D320).
