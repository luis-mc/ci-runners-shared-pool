# CRSP620 report
Finding: Go/Node/Python profiles are not empty. Data: toolchains (go, node+pnpm, python) are in the profile; `layers` holds only optional image layers (llvm, browsers). Display: API drops toolchains, UI says "Adds no layers.".
Plan: expose toolchains in ImageProfile, show them in the line, CLI too, tests, docs.
