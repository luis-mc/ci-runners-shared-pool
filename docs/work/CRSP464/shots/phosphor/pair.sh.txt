#!/bin/sh
# pair.sh DIR NAME-WIDTH : writes NAME-WIDTH-pair.png (prototype left, app right) and prints the top-of-page difference
# (share of pixels in the first 900 px whose colour differs by more than 19 %, the threshold of the pixel test).
D=$1; N=$2
cd "$D" || exit 1
H=$(identify -format '%h\n' "$N-proto.png" "$N-app.png" | sort -n | tail -1)
W=$(identify -format '%w' "$N-proto.png")
convert "$N-proto.png" -background '#000' -extent "${W}x${H}" /tmp/_p.png
convert "$N-app.png" -background '#000' -extent "${W}x${H}" /tmp/_a.png
convert \( -size ${W}x28 xc:'#222' -fill white -pointsize 18 -annotate +8+20 prototype /tmp/_p.png -append \) \
        \( -size 16x$((H+28)) xc:'#555' \) \
        \( -size ${W}x28 xc:'#222' -fill white -pointsize 18 -annotate +8+20 app /tmp/_a.png -append \) +append "$N-pair.png"
convert "$N-proto.png" -crop ${W}x900+0+0 +repage /tmp/_pt.png
convert "$N-app.png" -crop ${W}x900+0+0 +repage /tmp/_at.png
AE=$(compare -metric AE -fuzz 19% /tmp/_pt.png /tmp/_at.png null: 2>&1 | cut -d' ' -f1)
echo "$N $(awk -v a="$AE" -v w="$W" 'BEGIN{printf "%.1f", 100*a/(w*900)}')%"
