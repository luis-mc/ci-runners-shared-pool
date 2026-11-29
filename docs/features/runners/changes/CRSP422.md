---
change: minor
task: CRSP422
---
A queued job that waits is logged once, when it starts to wait and when its reason changes, plus one summary every 30 minutes. The reason is one per try and names the same label every time (it flipped between two labels because they were read from a map).
