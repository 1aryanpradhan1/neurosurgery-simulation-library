# Implementation and anatomy

## Start from the retained application

The reference shell is `pterional-guide.html`. Read [Shared runtime and authoring workflow](shared-runtime.md). The controller, teaching and manifest live in `assets/pterional/`. The common scripts and styles live in `assets/guide/`. The shared atlas lives in `assets/atlas/cranial/`. Materialize a separate preview before adapting a new guide.

Choose a new project directory. The materializer stages the tracked site into `site/` and creates separate research and adaptation metadata. See the [SOP](../../../docs/site-sop.md) for registration, staging and preview.

## Reader adaptation

Follow [Resident guide specification](resident-guide.md) for every new page. Keep the working event wiring. Update the resident dictionaries, storage namespace, chapter keys, overview generation, phase ranges, option explanations and media source paths together. Remove source-specific initialization and copied assets that do not apply. Recheck unmapped steps and the no-video case.

## Runtime adaptation map

Read these functions in `assets/pterional/app.js` and `assets/guide/` before adapting rendering, controls or case-specific logic.

| Area | Reference implementation locations | Required adaptation |
| --- | --- | --- |
| Header and mobile layout | HTML body grid, `syncMobileLayout`, `updateMobileReaderHeight`, `updateMobilePanelHeight`, `alignActiveStep` | Preserve the tall mobile model and compact reader, move existing controls to the bottom dock/tab-adjacent navigation, and align the active card internally. If a single procedure removes the config row, update the body grid to `auto minmax(0,1fr)` rather than leaving a redundant row. |
| Variants | `config`, `configs`, `choose`, top option inputs | One configuration by default; user-requested axes only for a family. Handle missing top inputs for a single procedure. |
| Sequence and state | `buildSteps`, `rebuild`, `activate`, `surgicalState` | New action sequence, source links, branch order, lasting prior actions and closure. Do not keep reference state names by accident. |
| Indications and Papers | `indicationGroups`, `chooseIndication`, `renderIndications`, `relevant`, `renderPapers`, `publicSummaries` | New indications, source applicability, focus targets and neutral summaries. Remove old full texts and references. |
| Layers and sides | `enabled`, `allEnabled`, `meshSide`, `operativeSide`, `relevantMesh`, `visible`, `meshOffset` | Fit native sides and context, local visibility, and added illustrations to the new region. |
| Anatomy change | fragment shader in `initGL`, `surgicalState`, `changeKind`, `pointRetained` | New coordinates, opening/retraction geometry and highlight regions. Update CPU retention checks and GPU masks together. |
| Markings/instruments | meshes with `marker` or `instrument`, `follow`, `markerStages`, `stage`, marker shader uniforms | New surface-conforming paths, endpoints, instruments, timings, branch filters, mirrored or independently fitted additions. |
| Labels | `procedureLabelRegion`, `activeLabelMesh`, `candidatesForLabel`, `regionSurfaceAnchor`, `labelName`, `titleCase` | Relevant structure regions/anchors and abbreviation-preserving Title Case. Remove clinoid-specific targets. Adapt the abbreviation dictionary to the new region (e.g. PLL, ALL, ACDF, SCM, CN VII for a cervical case); preserve ordinary “All” control text and do not capitalize every atlas token indiscriminately. |
| 2D and context | `studyGuide`, `studyEntry`, `stepFigures`, `showSourceFigures`, `studyNotes` | Map the active procedure, step and variant to verified paper figures. Render the bundled image, figure/panel label, credit and publisher link. Keep camera state independent of the figure panel. On mode change, hide and empty the 3D label and leader containers. Paint marking ink in the exterior skin’s rest coordinates so it deforms and hides with the skin. |
| Metadata | Guide manifest, operative video records, study text and figure maps, credits | Update title, papers, atlas transforms, licenses, counts and limitations. |

Search for the old title, procedure names, fixed counts (12 / 27 / 650), pterion/sphenoid/clinoid/Sylvian, cranial offsets and hardcoded coordinates. Inspect each hit rather than deleting all cranial anatomy indiscriminately; some is legitimate context for another cranial operation. A default loader must derive expected mesh count from the current build, never assume 614. Update any QA hooks to match the new configuration schema.

## Geometry and source provenance

Use suitable native atlas geometry for the actual region. The bundled head subset can serve new cranial guides only where its source structures are actually appropriate. For spinal or other procedures, obtain a relevant licensed dataset or supplied anatomical meshes; do not stretch a skull or rename a vessel into another organ. Discover local atlases before downloading again. The `atlas-tools` folder has a PDF extractor, `.blend` catalog and fallback reader; consult its anatomy notes and adapt to the actual source format. It does not include an entire atlas. Missing source geometry remains a specific gap until resolved.

Preserve saved object world transforms followed by one common region transform and explicit units/axes. Verify winding, normals, triangle indices and all finite values. Native left structures are preferable to mirrored right structures. Added illustrative tissues may be mirrored only where appropriate; fit membranes independently to the native anatomy on each side. Record source IDs, transformation and whether each addition is native, reconstructed or schematic.

Do not fabricate clinical registration from an atlas. Named exact distances, bone landmarks and small deep apertures need source support and anatomical registration. When a segmentation lacks the required specificity, create an honest schematic illustration or identify the omission. Do not label a broad skull-base object as a separately reconstructed optic canal or strut.

## Physical depth and tissue fit

Use opaque, depth-tested surfaces with depth writes. Preserve actual geometric depth in every view: intact muscle lies outside intact bone, dura inside bone, and cortex inside dura where those tissues anatomically apply. A procedurally removed surface exposes what is underneath. Do not force a fixed semantic draw order that makes anatomy appear on top when rotated. Avoid transparency/sorting fixes that permit brain to show through intact bone. Inspect the full atlas context as well as the smaller operative subset.

Make openings and membranes clean, with stable borders and intentional thickness. Fit original fascia/fat layers to the actual muscle envelope and respect the correct lamina sequence. A superficial muscle elsewhere in the region must not be mistaken for the relevant deep temporalis or paraspinal envelope. Sample clearance at vertices and triangle interiors against the full nearby native cortex/bone or other surrounding structures on both sides; close rims and check for intersections. Sampling is useful evidence, not a continuous intersection proof.

Synchronize display, picking, highlight and label retention masks. A removed region must not remain pickable or anchor a label. Avoid stale pixel buffers and high-DPI coordinate errors. Keep the stable one-label box, local visible anchors and separate depth-aware picking framebuffer. For markers on a surface, use a small documented offset to prevent z-fighting, not a large floating trajectory. Never move all native anatomy to make labels or tools fit.

Fit membranes to the appropriate native atlas anatomy. The retained pterional dura is the PR #1 surface fitted beneath the inner table. Keep its source limits. Preserve the illustrative skin/subcutaneous slab, galea, loose areolar gap and pericranium, the progressive incision, flap peel and separate galeal/skin closure. Check layer fit and deformed boundaries on both sides. Adapt or omit a tissue only when the new procedure and evidence justify it; never replace these working features with incision lines alone.

## Time and branch behavior

Represent the procedure as cumulative state plus a current transition. A new step retains completed openings or displaced tissues. Before excludes the current transition, not all history. Closure reverses the appropriate opening/displacement while permanent resections stay removed. Place extradural work before dural opening and intradural work after it only when these are actually the new case's supported variants. Tools and trace markers should appear at their corresponding stages, disappear when unrelated, and follow the selected native side and the tissue they act on.

Use Relevant and All layer controls for context. Keep every action cumulative and adapt flap geometry to the evidence for the new case.

Use a fixed model-space orbit pivot based on stable native bounds for the main renderer. Reuse the shared gesture implementation and preserve its projection, picking, and explicit pan. Keep the microscope target and camera state separate.

For microsurgical steps, build the circular **Operative Microscope** inset as a dedicated WebGL 3D render pass over the real 3D atlas meshes using [microscope-view-guide.html](microscope-view-guide.html), [right-trigeminal-mvd.html](../../../right-trigeminal-mvd.html), and [pterional-guide.html](../../../pterional-guide.html) as the reference pattern:
- Render the actual 3D meshes, shaders, micro-instruments, and implants inside the circular aperture from an independent microsurgical camera (`getScopeCamera()`), synchronized to active step, `Before`/`After`, and `Stage Progress`.
- Bind full interactive camera gestures (`bindCameraGestures`: drag-orbit, Alt/Option-roll, Shift-pan, wheel/pinch zoom, Home reset) on the circular lens independently of the main 3D viewport.
- Hide superficial occluding layers (skin, bone, muscle, fascia, galea, pericranium) and carve a clean deep working cone inside the microscope pass so cranial nerves, vessels, instruments, and implants stay unobstructed.
- Keep always-on callout badges off both the main 3D canvas and the microscope lens; clicking any structure in either canvas highlights the full 3D mesh via `uSelected` (in both Surgical and Atlas palettes) and opens the unified white `#popup` card (`Hide`/`Isolate`) with a live 3D-projected `#labelLines` leader line.

Route all orientation presets to the shared camera setter. Clear pan immediately on Anterior, Left, Right, Posterior, Top, Surgeon’s View, Recommended View, Reset View and Focus Change. Use `overviewCamera()` to read the first step’s camera for the current configuration and side. Give that camera an explicit distance that frames the complete skull or displayed spine at launch, with an overview magnification that fits on desktop and mobile. Reset View and Home restore its orientation, distance and magnification while preserving the step, progress, patient pose and layers. Route directional presets through its distance and magnification, with their own angles. Keep Recommended View and Focus Change as the separate entry points for step-specific detail. Give Surgeon’s View a procedure-specific angle and explicit distance and magnification that frame the intended anatomy around the fixed pivot. A plain drag uses the same incremental quaternion turn about a screen-plane axis from every orientation. Alt/Option-drag, Q/E and two-finger twist apply explicit roll. Shift/right-drag and touch midpoint movement pan, while pinch, wheel and plus/minus adjust the lens. Keep the patient pose and step playback separate from Surgeon’s View.

Use the radial five-pixel press threshold. Hold canvas resolution and shader quality steady throughout interaction. Skip the picking pass and readback while dragging, resume after the final release or cancellation, and keep click picking immediate. Preserve complete camera state through ordinary step changes and switching to 2D Figures. See [geometry and clearance](geometry-and-clearance.md) for sampled visibility, including adapted configurations and lateralities.

## Packaging and assets

Use the repository assembler for current guides. Guide-specific assets belong beside their guide or under an existing shared asset directory, with relative URLs that work at a subpath. Use `build_site.py` only for legacy projects that already use its split source and marker contract.

Keep editable notes and unpublished research outside the staged runtime. Include videos in a staged release only when the rights are verified. The public site does not need the skill directory or anatomy authoring scripts.

## Retained mobile implementation

At narrow widths reuse the dynamic-height model and reader rows, movable dock and pager, and internal active-step alignment. Keep labels on explicit user selection.

Use published figures with verified panels and credit. Store approved images under the guide’s asset directory or the shared source-figures directory.
