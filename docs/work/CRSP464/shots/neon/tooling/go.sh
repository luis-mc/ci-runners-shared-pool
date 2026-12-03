#!/bin/sh
# go.sh routes-spec  e.g. jobs:/pool/jobs   ; names list for cells
cd /home/user/ci-runners-shared-pool/.shots
ROUTES=$1 WIDTHS=${WIDTHS:-1300,393} SHOTS_OUT=out npx playwright test -c playwright.config.ts pairs 2>&1 | tail -2
for r in $(echo $1 | tr ',' ' '); do n=${r%%:*}; for w in $(echo ${WIDTHS:-1300,393} | tr ',' ' '); do sh pair.sh out $n-$w >/dev/null; echo -n "$n-$w "; sh cells.sh out/$n-$w-proto.png out/$n-$w-app.png; done; done
