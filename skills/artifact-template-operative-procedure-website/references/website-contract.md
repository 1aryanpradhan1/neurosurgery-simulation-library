# Website fidelity and content contract

Use the working example and the [resident guide specification](resident-guide.md) for layout, content and behavior. Preserve all relevant viewer controls, focus states and keyboard access.

## Layout

Keep the resident header, phase strip and visual-first split. The reader defaults to about 35% of desktop width and expands to about 60%. Keep the four tabs and the Papers count badge. Put supported options in Approach and their reasoning in Indications. Retain the step counter and pager.

## Mobile controls and reading

On mobile and desktop, identify anatomy after an explicit click or tap. Keep the procedure title and omit the redundant viewport title and identification prompt.

Keep Reset View and Layers & View together in the phone dock. Keep Explore anatomy, the reading toggle and navigation reachable. Retain the reference mobile pager and hide desktop-only orientation and status controls.

The Layers & View menu opens above the dock and scrolls internally. Move the same control nodes at breakpoint changes.

## Guide steps

Use the reference's action granularity. Its 27 steps distinguish: identify target/landmark; position and fix head; prepare and mark; drape; incise; preserve layers; mobilize the selected tissue plane; reflect and secure flap; raise periosteum; place burr holes; treat bone edges; detach dura; raise bone flap; flatten an obstructing ridge; place tack-up sutures; open the selected dural window; selected intradural exposure/clinoid work/cisternal work; and individual reconstruction stages through skin closure. This is a **granularity benchmark**, not a sequence to impose on other procedures.

Separate an action when it changes an important plane, exposure, instrument, risk relationship or reconstruction state. A step should do one comparable thing and explain why. Combine minor sub-actions only when they belong to the same operative transition. Use a short action title and 2–3 concise sentences. Keep cards compact enough to scan without long stretches of empty space. Do not put an entire approach, “perform surgery,” or unmodeled lesion treatment in one vague card. Do not add unsupported patient-specific angles, drug doses or exact measurements.

Every step needs a useful model state plus a visible change or relevant marking where possible. Do not claim that a symbol is a physical reconstruction. If a positioning/draping step lacks the actual frame/drapes geometry, a clear schematic orientation or boundary is acceptable, with its limit in credits/visualization details. No step should silently show a stale unrelated illustration. Default guide notes should be empty; omit the removed “Reference anatomy; only the highlighted opening or tissue displacement is illustrated” sentence.

## Indications

Explain which targets and exposure requirements suit the procedure and, for a family, each requested subtype. Distinguish pathology indications from soft-tissue preferences. Clicking an option must change the actual corresponding configuration and focus the relevant step; keyboard Enter/Space must do the same. In a single-procedure guide, clicking an indication can focus its pertinent exposure/target step without inventing variants.

## Model, sides and layers

- Retain Right / Left / Both under clearly named Procedure Side / Context. A unilateral procedure uses the chosen side; Both shows bilateral context and operates on the right. Preserve native left/right anatomy; do not reflect unilateral pathology or asymmetric anatomy and call it native. Midline procedures retain appropriate bilateral context and their actual midline path.
- Step and variant changes preserve the complete camera: orientation quaternion, camera frame, distance, pan, target and lens zoom. The selected context side persists too. Reset View and Home restore the full opening view and clear pan while keeping the active step, patient pose, layers and progress. Directional buttons use the opening distance and magnification. Surgeon’s View uses its own explicit distance and magnification. Recommended View and Focus Change apply the active step’s view, which can be a close-up. All camera presets use the launch anatomy pivot. Do not include the removed Operative View action. Preserve the separate Patient Position Anatomical/Operative toggle and sliders, Surgeon's View, orientation gizmo and schematic holder/table. The Position step can deliberately show the head-positioning transition; ordinary navigation must otherwise preserve the user's view. Side changes must not erase prior user choices unnecessarily.
- Each tissue category has two independent checkboxes: Relevant for the operative subset and All for available regional anatomy on the chosen side. Use categories that fit the new case, including fascia, muscle, bone, neural tissue, dura/membranes, vessels and nerves where applicable. All is a scope of available head/spine/other regional structures, not a promise of a complete atlas. No Relevant Only toggle or Restore Step Layers control.
- Layer visibility remains step-specific. Preserve each step’s intended arteries and add superficial vessels only where they explain superficial actions.
- Use layer-level Relevant and All controls for broader context. The pterional reference has no standalone Full Head Context action.
- Every anatomically important layer referenced by the guide must be represented, or the omission explicitly identified. Do not silently mention fascia or interposed fat absent from the model. When native geometry is unavailable, fit a clearly documented original illustration with honest specificity.

## Zoom and touch

Use the bundled Pterional PR #1 controls throughout each simulation. A one-pointer drag rotates around the fixed anatomy center. Shift/right-drag pans. Two fingers pan, pinch to zoom and twist to roll. Alt/Option-drag and Q/E roll, arrow keys rotate, plus/minus zoom and Home resets. Wheel, pinch and keys use lens magnification in the 0.25–16× range. Use view-space pan in both rendering and label projection. Clear prior pan at every view preset. Start a drag at five CSS pixels of displacement from the press and clear the gesture on cancellation, lost capture or window blur. Preserve complete framing through ordinary step navigation and 2D Figures mode.

Keep interaction frames responsive on complex meshes: while a pointer gesture is active, render the visible scene only and do not run the picking render or synchronous `readPixels` label-visibility pass. Keep render resolution and shader quality stable and suppress picking for the entire held gesture, including pauses longer than 140 ms. Debounce label and picking restoration until 140 ms after final pointer release. Keep click picking immediate, and do not leave the picker or labels stale after a gesture settles. Use GPU/browser profiling to diagnose any remaining cost; do not promise a frame rate without measured data.

## Lifelike tissues and motion

Preserve the default Surgical palette and Atlas teaching colors, tissue-specific shading, baked ambient occlusion and the low-precision shader fallback. Keep native anatomy separate from illustrative additions and decorative surface patterns. Preserve the layered scalp/subcutaneous slab, galea, areolar gap and pericranium, surface-fitted fascia/fat/dura, veins and arachnoid where relevant to the new procedure. Keep progressive incision, CPU/GPU-matched flap curl/peel, and separate galeal and skin closure. Preserve the PR's smooth surface-following outlined markings and their stage/arc-length reveals. Do not turn these into rigid translations or merely describe the effects in prose. See [the reuse map](lifelike-reference.md) for implementation locations and limits.

## Markings and instruments

Mark each meaningful maneuver with an anatomical landmark, trajectory, opening, displacement, region boundary, suture/fixation symbol or other appropriate representation. Circle a named landmark; trace a planned incision; actually develop burr holes; animate the correct dissection/opening/displacement. The visible highlight should identify the change itself, especially small deep bone work. Opening and closure states must persist correctly downstream. Before hides only the current change and its current instruments/markers; previously completed steps remain.

Cyan instruments should be large enough to see at their active stage and positioned/directed toward the actual action region. Use anatomically plausible schematic approaches; avoid presenting a straight illustrative tool as a validated safe trajectory. Do not silently pass tools through bone, nerves or vessels where the step has not established a corridor. The Instruments checkbox under Layers & View is the sole instruments toggle. Replay and the progress slider animate the relevant region without resetting the user's camera.

## Labels and 2D

Label one explicitly selected structure at a time. Preserve title-case abbreviations, use visible retained points for leaders, and clear selection when switching to 2D Figures.

In **2D Figures**, show a bundled original source figure for every active step and variant, with the figure number, a concise caption, attribution and a publisher link. For a paper-specific case, use that paper’s figures. Label a related image when the paper does not illustrate the exact action. The tab opens directly to the images without a file picker. Keep the selected step and the camera when switching modes. The short step text stays visible. A single small **Details** dropdown contains one teaching paragraph and compact source links. Explain the approach and anatomy in the first step. Keep 3D anatomy labels and leader lines hidden in 2D Figures.

## Reader and media

Use [Resident guide specification](resident-guide.md) for the active card, seven Overview sections, level-specific material, evidence, Indications, Quick review, storage and video behavior. Preserve credited figures, synchronized playback, a full recording on unmapped steps, and the expanding reading panel. Test both resident levels in the actual layout.
