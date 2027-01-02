---
change: minor
task: CRSP942
---
Builds are pushed to the registry: the agent sends the key details, labels the image and trusts the controller's CA; a skipped push is logged with its reason; the Builds tab follows the push state. Image keys change once, so each machine builds its images again.
