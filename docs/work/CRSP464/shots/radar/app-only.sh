#!/usr/bin/env bash
# Rebuild only the app from the working tree's HEAD (tracked + new files via a temp commit) and re-shoot ROUTES.
set -euo pipefail
export PATH=/opt/node24/bin:/opt/pyv/bin:$PATH
S=${S:?scratch dir}
REPO=${REPO:?repository}
W=$S/out/.work
cd $REPO
git add -A packages apps >/dev/null
TREE=$(git write-tree); C=$(echo tmp | git commit-tree $TREE -p HEAD); git reset -q
rm -rf $W/app.new && mkdir -p $W/app.new && git archive $C | tar -x -C $W/app.new
# keep node_modules from the old app dir
for d in $(cd $W/app && find . -maxdepth 3 -name node_modules -type d -not -path '*/node_modules/*'); do mkdir -p $W/app.new/$(dirname $d); mv $W/app/$d $W/app.new/$d; done
rm -rf $W/app && mv $W/app.new $W/app
[ -n "${NOBUILD:-}" ] || (cd $W/app/apps/controller-console && npx vite build > $S/out/build.log 2>&1)
cd $S && REPO=$REPO SKIP_BUILD=1 APP_REF=$C ROUTES=${ROUTES:-overview} bash $S/h/run-all.sh $S/out
