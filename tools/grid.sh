#!/bin/sh
# grid.sh <dir> <cols> <width> <out> <names...>: contact sheet of screenshots
d=$1; c=$2; w=$3; o=$4; shift 4; n=$#; a=""; f=""; i=0
for x in "$@"; do a="$a -i $d/$x.png"; f="$f[$i]scale=$w:-1[s$i];"; i=$((i+1)); done
l=""; s=""; i=0; for x in "$@"; do s="$s[s$i]"; cx=$((i%c)); ry=$((i/c)); X=0; k=0; while [ $k -lt $cx ]; do X="$X+w0"; k=$((k+1)); done; Y=0; k=0; while [ $k -lt $ry ]; do Y="$Y+h0"; k=$((k+1)); done; l="$l|$X"_"$Y"; i=$((i+1)); done
ffmpeg -loglevel error -y $a -filter_complex "$f$s xstack=inputs=$n:layout=${l#|}:fill=black" $o
