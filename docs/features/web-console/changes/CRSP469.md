---
change: minor
task: CRSP469
---
The browser applies the saved look: the first-paint script reads one mirrored key (crsp.look), the console loads and saves the per-user record at once (GET and PUT /api/v1/me/preferences), the old crsp.theme-* and crsp.text-size keys move to the server once, a failed save keeps the screen value and shows a problem notice, and the text size gains 70 % (R5.172).
