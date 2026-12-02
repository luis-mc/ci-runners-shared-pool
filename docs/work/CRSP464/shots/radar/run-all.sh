#!/usr/bin/env bash
# CRSP508 pair harness, one command: bash run-all.sh <OUT dir>
# Builds the prototype (LOOK76) and the app (CRSP508-layout-radar), shoots both from the prototype's own demo pool at
# 1300 and 393 px, dark, text size 100, clock frozen at the prototype's "Data as of", then writes the pairs and the scores
# into OUT and exits 1 when a route drifts over the threshold (pair.py, thresholds.json).
# Env: APP_REF (default origin/CRSP508-layout-radar), PROTO_REF (default origin/LOOK76-console-concepts), REPO (default the
# git top level of the cwd), WORK (scratch, default OUT/.work), CALIBRATE=1 to re-derive thresholds.json from the prototype,
# ROUTES (comma list), SKIP_BUILD=1 to reuse WORK from a previous run.
set -euo pipefail
OUT=$(mkdir -p "${1:?usage: run-all.sh OUT}" && cd "$1" && pwd)
TOOLS=$(cd "$(dirname "$0")" && pwd)
REPO=${REPO:-$(git rev-parse --show-toplevel)}
APP_REF=${APP_REF:-origin/CRSP508-layout-radar}
PROTO_REF=${PROTO_REF:-origin/LOOK76-console-concepts}
WORK=${WORK:-$OUT/.work}
export PATH="$HOME/bin:$PATH"

# Playwright browser: PW_CHROME, else the newest chromium under PLAYWRIGHT_BROWSERS_PATH, else system Chrome.
if [ -z "${PW_CHROME:-}" ]; then
  PW_CHROME=$(ls -d "${PLAYWRIGHT_BROWSERS_PATH:-/opt/pw-browsers}"/chromium-*/chrome-linux*/chrome 2>/dev/null | tail -1 || true)
  PW_CHROME=${PW_CHROME:-$(command -v google-chrome || true)}
fi
export PW_CHROME
# Python with Pillow (the first python3 that imports it).
for p in python3 /usr/bin/python3; do
  if command -v "$p" >/dev/null && "$p" -c 'import PIL.Image' 2>/dev/null; then PY=$(command -v "$p"); break; fi
done
: "${PY:?no python3 with Pillow}"
export RADAR_PY=$PY

if [ -z "${SKIP_BUILD:-}" ]; then
  rm -rf "$WORK"; mkdir -p "$WORK/app" "$WORK/proto"
  git -C "$REPO" archive "$APP_REF" | tar -x -C "$WORK/app"
  git -C "$REPO" archive "$PROTO_REF" | tar -x -C "$WORK/proto"
  echo "app $APP_REF $(git -C "$REPO" rev-parse --short "$APP_REF"), prototype $PROTO_REF $(git -C "$REPO" rev-parse --short "$PROTO_REF")" > "$OUT/refs.txt"
  (cd "$WORK/proto" && pnpm install --frozen-lockfile >>"$OUT/install.log" 2>&1)
  # The prototype must use its own @crsp/ui (a shared store can link another checkout's).
  ln -sfn ../../../../packages/ui "$WORK/proto/apps/console-concepts/node_modules/@crsp/ui"
  (cd "$WORK/proto/apps/console-concepts" && npx vite build >>"$OUT/build.log" 2>&1)
  (cd "$WORK/app" && pnpm install --frozen-lockfile >>"$OUT/install.log" 2>&1)
  (cd "$WORK/app/apps/controller-console" && npx vite build >>"$OUT/build.log" 2>&1)
fi

node "$TOOLS/dump-proto-data.mjs" "$WORK/proto/apps/console-concepts" "$WORK/proto-data.json"
rm -f "$OUT"/*-proto.* "$OUT"/*-app.* "$OUT"/*-pair.png "$OUT"/scores.json
export PROTO_DIST=$WORK/proto/apps/console-concepts/dist PW_FROM=$WORK/app
ROUTES_ENV=(); [ -n "${ROUTES:-}" ] && ROUTES_ENV=(ROUTES="$ROUTES")
env OUT="$OUT" "${ROUTES_ENV[@]}" node "$TOOLS/proto-shots.mjs"
if [ -n "${CALIBRATE:-}" ]; then
  mkdir -p "$WORK/calib"
  env OUT="$WORK/calib" WIDTHS=1300,1280,1320,393,380,406 node "$TOOLS/proto-shots.mjs"
  "$PY" "$TOOLS/pair.py" calibrate "$WORK/calib"
fi

cp "$TOOLS/radar-data.ts" "$TOOLS/radar-pairs.spec.ts" "$WORK/app/e2e/tests/web-console/"
cp "$TOOLS/radar-pw.config.ts" "$WORK/app/radar-pw.config.ts"
set +e
(cd "$WORK/app" && SHOTS_ROUTES="${ROUTES:-}" RADAR_ENFORCE=0 RADAR_PROTO_DATA="$WORK/proto-data.json" RADAR_TOOLS="$TOOLS" \
  SHOTS_DIR="$OUT" RADAR_CONSOLE_DIST="$WORK/app/apps/controller-console/dist" npx playwright test -c radar-pw.config.ts)
SHOT_RC=$?
set -e
[ "$SHOT_RC" -eq 0 ] || { echo "app shots failed"; exit 2; }
"$PY" -W ignore "$TOOLS/pair.py" check "$OUT" ${ROUTES:+--routes="$ROUTES"} | tee "$OUT/scores.txt"
exit "${PIPESTATUS[0]}"
