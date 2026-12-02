#!/bin/sh
# CRSP520 (runners R5.44): fail when a Playwright browser binary cannot find a
# Chromium and Firefox only: WebKit ships its own libraries and loads them through a wrapper.
# system library. Runs `ldd` on each browser binary under the browser folders
# and prints one `missing <library>` line per library that is `not found`.
# No binary found: nothing to check, exit 0. Used by the image build job
# (`docker run --rm --entrypoint sh <image> -s < scripts/ci/check_browser_libs.sh`)
# and by the Doctor check "Browsers can start" (same loop, BrowsersScript).
for d in "${PLAYWRIGHT_BROWSERS_PATH:-}" /opt/crsp/browsers /deps/*/playwright /home/*/.cache/ms-playwright; do
  [ -n "$d" ] && [ -d "$d" ] || continue
  for b in $(find "$d" -maxdepth 4 -type f \( -name chrome-headless-shell -o -name chrome -o -name firefox \) 2>/dev/null); do
    echo "checked $b"
    ldd "$b" 2>/dev/null | grep "not found" | awk '{print "missing " $1}'
  done
done | tee /dev/stderr | { ! grep -q '^missing '; }
