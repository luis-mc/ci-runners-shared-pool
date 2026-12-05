#!/bin/sh
# Adds the files of an optional layer to the running pool container, without
# root and without a new image (CRSP522, runners R5.32, R5.44):
#   add-layer.sh browsers VERSION   (the package names on standard input, one per line)
# It runs as the pool user on the read-only root. apt keeps its lists and
# downloads under /deps/layers/.apt; `apt-get --download-only install` takes the
# packages the image does not have yet, with the ones they depend on, and each
# is unpacked with `dpkg-deb -x` into /deps/layers/browsers/VERSION/root. The
# `env` file there gives a runner the libraries (LD_LIBRARY_PATH), the fonts
# and the tools; a `.done` marker ends a complete add, so a second add of the
# same version does nothing. The controller picks VERSION and never lowers it.
layer=$1 version=$2
DEPS=${CRSP_DEPS_DIR:-/deps}
APT=${CRSP_APT_GET:-apt-get}
DPKG_DEB=${CRSP_DPKG_DEB:-dpkg-deb}
[ "$layer" = browsers ] || { echo "layer $layer cannot be added to a running pool" >&2; exit 2; }
case "$version" in "" | *[!0-9.]* | .* | *. | *..*) echo "version $version cannot be used" >&2; exit 2 ;; esac
base=$DEPS/layers/$layer/$version
# A folder another user made (the pool uid changed) cannot be written or removed
# by this user and is never given away with a tree-wide chown (CRSP635): it is
# renamed into .damaged and the layer is added again.
me=$(id -u)
aside() {
  [ -e "$1" ] || return 0
  [ "$(stat -c %u "$1" 2>/dev/null)" = "$me" ] && return 0
  mkdir -p "$DEPS/.damaged" && mv "$1" "$DEPS/.damaged/$(basename "$1").$(date -u +%Y%m%dT%H%M%SZ)"
}
aside "$base" || exit 1
aside "$DEPS/layers/.apt" || exit 1
if [ -f "$base/.done" ]; then
  echo "already $version"
  exit 0
fi
pkgs=
while IFS= read -r p || [ -n "$p" ]; do
  [ -n "$p" ] || continue
  case "$p" in *[!a-z0-9.+-]* | [!a-z0-9]*) echo "package name $p cannot be used" >&2; exit 2 ;; esac
  pkgs="$pkgs $p"
done
[ -n "$pkgs" ] || { echo "no packages were given" >&2; exit 2; }

A=$DEPS/layers/.apt
mkdir -p "$A/lists/partial" "$A/cache/archives/partial" "$A/sources.list.d" || exit 1
# The image's sources, with archive.ubuntu.com in place of security.ubuntu.com
# (the same pocket; CRSP325, as the browsers image layer does).
for f in /etc/apt/sources.list.d/*.sources /etc/apt/sources.list.d/*.list; do
  [ -f "$f" ] || continue
  sed 's#http://security.ubuntu.com/ubuntu#http://archive.ubuntu.com/ubuntu#g' "$f" >"$A/sources.list.d/$(basename "$f")" || exit 1
done
src=/dev/null
if [ -f /etc/apt/sources.list ]; then
  sed 's#http://security.ubuntu.com/ubuntu#http://archive.ubuntu.com/ubuntu#g' /etc/apt/sources.list >"$A/sources.list" && src=$A/sources.list
fi
set -- -o Debug::NoLocking=1 -o APT::Sandbox::User= \
  -o Dir::State::Lists="$A/lists" -o Dir::Cache="$A/cache" \
  -o Dir::Etc::SourceList="$src" -o Dir::Etc::SourceParts="$A/sources.list.d"
i=0
until "$APT" "$@" -q update; do
  i=$((i + 1))
  [ "$i" -ge 3 ] && { echo "the package lists could not be read" >&2; exit 1; }
done
rm -f "$A/cache/archives"/*.deb
# shellcheck disable=SC2086 # one word per package
"$APT" "$@" -q -y --download-only --no-install-recommends install $pkgs || {
  echo "the packages could not be downloaded" >&2
  exit 1
}

tmp=$DEPS/layers/$layer/.$version.tmp
rm -rf "$tmp"
mkdir -p "$tmp/root" || exit 1
for d in "$A/cache/archives"/*.deb; do
  [ -e "$d" ] || continue
  "$DPKG_DEB" -x "$d" "$tmp/root" || { echo "$(basename "$d") could not be unpacked" >&2; rm -rf "$tmp"; exit 1; }
done
rm -f "$A/cache/archives"/*.deb
# A layer never needs a setuid or setgid file: every runner runs with
# no-new-privileges, and such a file cannot be given to another owner by the
# one-shot owner step, which has no right to change that bit (CRSP635).
find "$tmp/root" -perm /6000 -type f -exec chmod ug-s {} + 2>/dev/null

# The folders the libraries are in, as they will be after the move.
libs=$(find "$tmp/root" -name '*.so*' \( -type f -o -type l \) 2>/dev/null | sed 's#/[^/]*$##' | sort -u |
  sed "s#^$tmp/root#$base/root#" | tr '\n' ':' | sed 's/:$//')
{
  echo "# crsp layer $layer $version (CRSP522)"
  [ -n "$libs" ] && echo "LD_LIBRARY_PATH=$libs\${LD_LIBRARY_PATH:+:\$LD_LIBRARY_PATH}; export LD_LIBRARY_PATH"
  [ -d "$tmp/root/usr/bin" ] && echo "PATH=\$PATH:$base/root/usr/bin; export PATH"
  if [ -d "$tmp/root/usr/share/fonts" ]; then
    echo "FONTCONFIG_FILE=$base/fonts.conf; export FONTCONFIG_FILE"
  fi
  for g in "$tmp"/root/usr/lib/*/gstreamer-1.0; do
    [ -d "$g" ] && echo "GST_PLUGIN_SYSTEM_PATH_1_0=$base/root/${g#"$tmp"/root/}; export GST_PLUGIN_SYSTEM_PATH_1_0"
  done
  true
} >"$tmp/env" || exit 1
if [ -d "$tmp/root/usr/share/fonts" ]; then
  {
    echo '<?xml version="1.0"?>'
    echo '<!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd">'
    echo '<fontconfig>'
    [ -f /etc/fonts/fonts.conf ] && echo '  <include ignore_missing="yes">/etc/fonts/fonts.conf</include>'
    echo "  <dir>$base/root/usr/share/fonts</dir>"
    echo "  <cachedir>$base/fontcache</cachedir>"
    echo '</fontconfig>'
    true
  } >"$tmp/fonts.conf" || exit 1
fi
rm -rf "$base"
mv "$tmp" "$base" || exit 1
: >"$base/.done"
echo "done $version"
