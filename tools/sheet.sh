#!/bin/sh
# contact sheet of the cast previews: sheet.sh dir view out
cd "$1" && ffmpeg -v error -y -i ace_$2.png -i marigold_$2.png -i scorch_$2.png -i pip_$2.png -i disco_$2.png -i bertha_$2.png -i cotton_$2.png -i squeaks_$2.png -filter_complex "[0][1][2][3]hstack=4[a];[4][5][6][7]hstack=4[b];[a][b]vstack,scale=1800:-1" "$3"
