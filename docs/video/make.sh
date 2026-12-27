#!/bin/sh
# Makes the film from nothing: sh docs/video/make.sh work/ fonts/ eng/
#   fonts/  Martian Mono 400 and 800, Archivo 500, Reenie Beanie (all OFL), as woff2 from Fontsource
#   eng/    folder with eng.traineddata.gz for Tesseract
# Needs ffmpeg and Playwright with Chromium. About 20 minutes on 4 cores, 16 GB of memory.
set -e
here=$(dirname "$0"); work=$1; fonts=$2; eng=$3
# first word: number of processes
all() { n=$1; shift; p=0; while [ $p -lt $n ]; do "$@" $p $n & p=$((p + 1)); done; wait; }
all 4 node "$here/measure.ts" "$work/measured" "$eng"
all 3 node "$here/assets.ts" "$work/assets" "$fonts"
node "$here/overview.ts" "$work/assets"
all 4 node "$here/frames.ts" "$work/assets" "$work/measured" "$fonts" "$work/frames"
node "$here/sound.ts" "$work/sound.wav"
ffmpeg -y -framerate 60 -i "$work/frames/%05d.jpg" -i "$work/sound.wav" -shortest \
	-af volume=-3dB -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" \
	-colorspace bt709 -color_primaries bt709 -color_trc bt709 \
	-c:v libx264 -preset slow -crf 23 -c:a aac -b:a 256k -movflags +faststart "$here/../creased.mp4"
