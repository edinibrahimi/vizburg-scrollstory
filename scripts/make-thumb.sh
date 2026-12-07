#!/usr/bin/env bash
# Grab a still from a video as the static frame thumbnail.
#
#   scripts/make-thumb.sh <input-video> <project-id> [second]
#
#   e.g.  scripts/make-thumb.sh ~/Downloads/besi-full.mp4 besi 14
#
# Output: public/thumbs/<project-id>.jpg  (1600x900, ~150-250 KB)
# (If you have your own artwork, just save it there as 16:9 jpg — or edit `poster` in src/config.js.)
set -euo pipefail
in="${1:?input video}"; id="${2:?project id}"; ss="${3:-1}"
mkdir -p "$(dirname "$0")/../public/thumbs"
out="$(dirname "$0")/../public/thumbs/$id.jpg"
ffmpeg -hide_banner -loglevel error -y -ss "$ss" -i "$in" -frames:v 1 \
  -vf "scale=1600:900:force_original_aspect_ratio=increase,crop=1600:900" -q:v 4 "$out"
echo "wrote $out ($(du -k "$out" | cut -f1) KB)"
