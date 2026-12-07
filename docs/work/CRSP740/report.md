# CRSP740 report: port Help from the prototype to the console

Status: started. Setup done (Node 24, hooks, pnpm, gitleaks, docs scripts at the pinned dev-standards commit).

Findings so far
- Console has no `DocsLayout`; it must come into packages/ui from the prototype branch (with its CSS).
- The prototype's flow boxes (`p-flow`) and action row (`p-row__act`) are prototype-app CSS; they need shared parts.
