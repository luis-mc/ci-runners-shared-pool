#!/bin/sh
# cells.sh PROTO APP : share of 8x8 cells with >=8/64 pixels differing >19% (full page, padded to the taller)
P=$1; A=$2; T=$(mktemp -d)
H=$(identify -format '%h\n' "$P" "$A" | sort -n | tail -1); W=$(identify -format '%w' "$P")
convert "$P" -background black -extent "${W}x${H}" -alpha off $T/p.png
convert "$A" -background black -extent "${W}x${H}" -alpha off $T/a.png
compare -metric AE -fuzz 19% $T/p.png $T/a.png -compose src -highlight-color white -lowlight-color black $T/d.png 2>/dev/null
convert $T/d.png -colorspace Gray -scale 12.5% -threshold 12.4% -format '%[fx:mean]' info:
echo " (proto $(identify -format %h "$P") app $(identify -format %h "$A") px high)"
rm -rf $T
