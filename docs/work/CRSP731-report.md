# CRSP731 report: the server sends the new console addresses

Status: started. Base CRSP724-integration. Owner decision D320: no redirects.

Steps
1. Report + draft PR (this commit).
2. One Go constants file for console paths; every Go sender uses it; Go test checks them against the plan's route list.
3. serverLinks.ts + oldPaths.test.ts follow the new route table.
4. Feature spec, change note, docs index.
