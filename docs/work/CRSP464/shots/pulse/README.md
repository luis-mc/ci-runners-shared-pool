# Pulse screenshot pairs (CRSP570, baseline)

Full page, dark, 1300 and 393 px. `-proto.png` is the LOOK76 prototype (head 0b81634b) at `/l/pulse/<screen>?mode=dark`;
`-app.png` is the console at CRSP570-pulse-boards (CRSP570-layout-pulse + CRSP555 + CRSP529 + main), same data through the
e2e mock seam (`tooling/proto-fixture*.ts`, layout `pulse`). `-pair.png`: prototype left, app right.

Screen to app route: overview `/`, pool `/pool`, jobs `/pool/jobs`, run `/pool/runs/100`.

Cell share (`tooling/cells.py`, share of 8x8 cells differing > 19 %), baseline, no route fixed yet:

| Route | 1300 | 393 |
|---|---|---|
| overview | 0.205 | 0.385 |
| pool | 0.212 | 0.380 |
| jobs | 0.265 | 0.335 |
| run | 0.147 | 0.399 |

The app's run page is 1522 px wide at a 1300 px viewport (horizontal overflow).
