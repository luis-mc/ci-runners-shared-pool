---
change: minor
task: CRSP436
---
The website is rebuilt in the owner-approved version E design: Home, Download and Docs with real paths, pages written out as HTML and readable with scripts off, Download from the latest release, install.sh and install.ps1 as release assets. The Security page, the Product page and the docs search are removed (owner, 29 Nov: remove Security page from everywhere).
The site keeps its own stylesheets and controls; the console design guards scan the console apps only (D123, UX-101). The page sizes use real classes instead of inline style. JavaScript target stays 50 kB with a 170 kB cap until CRSP453 (D124). The repository docs folder is no longer published (D126). Terminal step 2 starts with crsp login (D125).
Every page preloads the latin Inter and JetBrains Mono fonts and the hashed assets are cached for a year, so the page no longer swaps fonts after it first paints.
