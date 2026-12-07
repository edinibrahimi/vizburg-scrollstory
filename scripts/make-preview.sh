#!/usr/bin/env bash
# Make a small, silent, web-optimised loop for a 3D frame.
#
#   scripts/make-preview.sh <input-video> <project-id> [start-seconds] [length-seconds]
#
#   e.g.  scripts/make-preview.sh ~/Downloads/besi-full.mp4 besi 12 3.5
#
# Output: public/previews/<project-id>.mp4  (960x540, 24 fps, H.264, no audio, ~300-500 KB)
# <project-id> must match the `id` in src/config.js (besi, technagon, gallus-one, stabl, qatm, molto-luce).
set -euo pipefail
in="${1:?input video}"; id="${2:?project id}"; ss="${3:-0}"; t="${4:-3.5}"
mkdir -p "$(dirname "$0")/../public/previews"
out="$(dirname "$0")/../public/previews/$id.mp4"
ffmpeg -hide_banner -loglevel error -y -ss "$ss" -t "$t" -i "$in" -an \
  -vf "scale=960:540:force_original_aspect_ratio=increase,crop=960:540,fps=24,format=yuv420p" \
  -c:v libx264 -profile:v main -preset slow -crf 27 -maxrate 900k -bufsize 1800k \
  -movflags +faststart "$out"
echo "wrote $out ($(du -k "$out" | cut -f1) KB)"
