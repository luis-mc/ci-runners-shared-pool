#!/bin/sh
# The entry point of the per-job Docker daemon (runners R5.232): rootless
# dockerd on two sockets, nothing on the network. Extra arguments, such as
# --registry-mirror=<mirror>, go to dockerd.
set -eu
uid=$(id -u)
export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/run/user/$uid}"
mkdir -p "$XDG_RUNTIME_DIR"
# /tmp is the job's own folder, shared with the job container; the daemon keeps its temporary files in /run.
export TMPDIR="$XDG_RUNTIME_DIR/tmp"
mkdir -p "$TMPDIR"
exec rootlesskit --net=slirp4netns --mtu=1500 --disable-host-loopback --port-driver=builtin \
  --copy-up=/etc --copy-up=/run \
  dockerd --host=unix:///crsp-engine/engine.sock --host=unix:///var/run/docker.sock "$@"
