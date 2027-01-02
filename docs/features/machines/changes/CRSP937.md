---
change: minor
task: CRSP937
---
Git on Debian, Ubuntu and Fedora is compared with what the package manager can install, and a failed component update shows its real reason (R5.11). Reasoning: the newest Git crsp knew came from upstream (2.52.0) but apt offers only the distribution's 2.47.3, so the Update button promised what the machine could not install; the button also opened the Get-ready wizard, which has no Git installer, and failed at once with no text. The agent now reports what the package manager offers, the button is hidden with 'Git comes from this machine's distribution: 2.47.3 is the newest it offers.' when nothing newer can be installed, Git has its own update through the agent, and every failed update is an Activity event with the real text under the button.
