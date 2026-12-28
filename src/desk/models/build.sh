#!/bin/sh
# Rebuilds everything in public/desk/ that is made from the models. Needs Python with `bpy`, Playwright, and npx.
# The light copies in public/desk/far/ come from far.mjs, which says what it needs.
# usage: PYTHON=/path/to/python sh src/desk/models/build.sh [camcorder|po33|flipper|switch|cyber|psp|ds3|lamp ...]
cd "$(dirname "$0")" || exit 1
for name in ${*:-camcorder po33 flipper switch cyber psp ds3 lamp}; do
  "${PYTHON:-python3}" "$name.py" | grep -E 'triangles|OPEN|back end|contact' &&
  npx --yes @gltf-transform/cli@4 meshopt "../../../public/desk/$name.glb" "../../../public/desk/$name.glb" --level high
done
node prints.mjs
node far.mjs ${*:-}
