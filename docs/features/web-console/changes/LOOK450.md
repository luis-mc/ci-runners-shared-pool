---
change: minor
task: LOOK450
---
Settings > You > Look > Display gains a Motion choice: On (default for a new install, never reduced), Off (always reduced), Follow system. One module decides and sets data-motion on the page root; every style block that read prefers-reduced-motion now reads it, so the text-box caret blinks under On even when the system asks for less motion (D793, owner report 420).
