#!/bin/sh
# crsp-ids <low> <high>: one passwd and group line and one subordinate id
# range for every uid of the pool's range (runners R5.231). The folder of the
# files is $CRSP_ETC (default /etc); a test points it elsewhere.
set -eu
low=${1:?low}
high=${2:?high}
etc=${CRSP_ETC:-/etc}
base=2000000000
size=65536
if [ "$low" -lt 1000 ] || [ "$high" -lt "$low" ] || [ "$high" -ge 65534 ]; then
  echo "crsp-ids: bad range $low-$high (use ids from 1000 to 65533)" >&2
  exit 1
fi
# The last start must stay below 2^32 (4294967296).
last=$((base + (high - low) * size + size))
if [ "$last" -gt 4294967296 ]; then
  echo "crsp-ids: the range $low-$high needs subordinate ids above 4294967295" >&2
  exit 1
fi
uid=$low
while [ "$uid" -le "$high" ]; do
  echo "crsp${uid}:x:${uid}:${uid}::/home/rootless:/bin/sh" >>"$etc/passwd"
  echo "crsp${uid}:x:${uid}:" >>"$etc/group"
  start=$((base + (uid - low) * size))
  echo "${uid}:${start}:${size}" >>"$etc/subuid"
  echo "${uid}:${start}:${size}" >>"$etc/subgid"
  uid=$((uid + 1))
done
