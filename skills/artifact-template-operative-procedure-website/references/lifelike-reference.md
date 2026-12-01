# PR #1 feature and code reuse map

Use the library root’s `pterional-guide.html` and its declared dependencies. The [import record](../assets/source/reference-revision.json) is provenance. The runnable library is the current reference.

| Feature | Reuse from the reference | Adaptation constraints |
| --- | --- | --- |
| Tissue appearance | `assets/app.js`: `palettes`, `setPalette`, shaders in `initGL`; `assets/styles.css` | Keep Surgical as default and Atlas as an alternative, tissue-specific lighting, decorative texture, tone mapping and the low-precision fallback. Preserve palette persistence. Do not imply procedural texture is real microanatomy. |
| Ambient occlusion | Mesh normal magnitudes; `tools/anatomy_build/ao.py` | Normal direction is the surface normal; its length carries AO (0.3–1). Do not normalize stored buffers and discard this channel. Markers/instruments keep unit normals. |
| Scalp and closure | `scalp.py`, `buildSteps`, `surgicalState`, `incisionLine`, `innerColor` | Preserve skin/subcutaneous slab, galea, loose areolar gap and pericranium; progressive incision and separate galeal/skin closure. Fit to the actual procedure/side, not renamed pterional coordinates. |
| Flap motion | Vertex-shader curl and matching JavaScript `curlPoint`, flap/drape helpers | Preserve `flap = {key, pivot, axis, away, lift, radius, angle}`, rest-pose split passes, deformed normals, draping, labels, picking and depth sorting. Keep scalp, pericranial, fascial, temporalis and dural behavior coordinated with cumulative state and closure. |
| Tissue fit | `brain.py`, `dura.py`, `temporal_layers.py`, `veins.py`, `arachnoid.py` | Preserve native anatomy, conforming illustrative additions and documented limits. Keep the translucent arachnoid's picking behavior and stage-specific opening. Never silently present illustrations as segmentations. |
| Markings | `markers.py`, marker shaders, stage/arc-length reveal | Keep smooth constant-radius paths draped just above their own surface, outlines, minimum screen width, controlled depth bias and incision/suture timing. Adapt placement to each side. |
| Patient positioning | Pose transform/helpers, pose controls, `setSurgeonView`, orientation gizmo | Keep the anatomical/operative patient-pose toggle, sliders and schematic holder/table. Choose new defaults from evidence. Do not confuse patient pose with camera orientation. Preserve the deliberate Position-step demonstration. Implement Surgeon’s View as a normal camera preset that calls the shared camera setter with a predetermined orientation and framing for the operation or approach region. Use the shared anatomy center. Selecting the preset must leave the timeline, visible structures and patient pose alone. Preserve explicit camera presets through ordinary step navigation, including across the Position step. |
| Camera/input | Shared quaternion camera, `rotateByDrag`, `rollView`, pointer and key handlers | Keep the same native anatomy center in all presets and at the start of every gesture. Use continuous horizontal and vertical orbit, Alt/Option roll, pan, pinch, wheel and the existing keyboard bindings. |
| Data and build | Six anatomy chunks, `data/manifest.json`, loader, `tools/build_anatomy.py`, all `tools/anatomy_build/` modules | Preserve all fields and exact chunks for frontend-only edits. Keep source/license metadata. Materialization maps manifest/meshes into the existing packager and inlines the exact CSS. |

The reference loader checks its native mesh and external landmark counts independently. Derive counts from the current data when making a new guide.

## Intentional differences from the pull request

- Remove the dedicated Operative View button, handler, QA export and stale guide/manifest note that advertises it. Keep Patient Position and Surgeon's View, which are distinct features.
- Use full horizontal and vertical orbit for ordinary drag. Preserve separate Alt/Option roll, pan, pinch, zoom, keyboard controls and camera presets.
- Improve interaction latency by discarding pending pick work as a drag begins and skipping picking renders and synchronous pixel readback during pointer movement, including redraws from simultaneous pose animation; refresh the picker and visibility labels after the gesture settles. Keep render resolution and shader quality steady throughout the gesture. Keep immediate click picking.
- Ignore pointer movement until it exceeds a small drag threshold so pointer-down jitter does not move the view. Update visible gesture help, accessible canvas instructions and reference documentation to match. Preserve the remaining renderer, geometry, CSS and build modules exactly.
- Use the original Pterional PR #1 gesture and projection math across all guides. Replace its moving targets with a fixed anatomy pivot and clear previous pan at each preset.

## Geometry rebuilding

Do not rebuild anatomy for input, wording or styling changes. The shipped chunks already contain the PR geometry and AO. `tools/build_anatomy.py` is copied unchanged and needs NumPy/SciPy plus the original 614-record base from upstream commit `7961958`. That commit is not in the skill repository's history: use a full upstream clone or unpack its original chunks and supply `--base FILE`. Do not feed the already-derived 650 records back into this pipeline. The bundled full-atlas setup helper remains available for new regions.

The [upstream implementation notes](../assets/source/README.md) document the original material, flap, marker and geometry contracts. Use the current guide when the historical interface differs.
