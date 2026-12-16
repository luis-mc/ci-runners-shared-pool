# OPS131 report: release e2e flakes (D264, study OPS128)

Branch work log. Branch only; remove before the PR is ready (docs/work never goes to main).

Setup (done): Node 24.24.0 via npm `node@24`, golangci-lint v2.15.0, gitleaks 8.30.0, GOTOOLCHAIN=go1.27.4,
pnpm install --frozen-lockfile, playwright browser symlinks 1255 -> 1243, bin/crsp built.

Scope: F2 action-bar guard (ux-action-bar.spec.ts, stickyWalk in ux-guards.ts); F5 one page-ready signal for settle().
Status: started.
