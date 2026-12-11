---
name: artifact-template-operative-procedure-website
description: Build and maintain source-based operative guides in the Neurosurgical Simulation Library using the current Pterional Craniotomy guide as the implementation reference.
---

# Operative Procedure Website

The library’s [pterional-guide.html](../../pterional-guide.html) is the runnable reference for layout and interaction. Its runtime assets live in the same checkout. Use the [assembly and contribution SOP](../../docs/site-sop.md) for previews, registration and publishing. The [reference provenance](assets/source/reference-revision.json) records the upstream skill and starting guide revisions.

The reference contains regional cranial meshes. Use the contributor's reusable anatomy atlas for anatomy beyond the bundled subset. The [one-time atlas setup](../../docs/site-sop.md#one-time-anatomy-setup) is included in this checkout, along with [atlas selection and extraction instructions](assets/source/atlas-tools/anatomy.md).

For an existing guide, edit the affected source in place. Reuse its evidence and geometry; restart research only for a new procedure or unsupported clinical change. Do not regenerate unchanged anatomy for a text, style or input-control edit.

## Work proportionately

For an existing guide, change the affected frontend, content, or procedure state in place; reuse evidence, geometry, and compressed anatomy assets. Research is required for a new procedure or an unsupported clinical change. Run focused checks on changed controls, states, sources, laterality, and geometry as applicable. Do not regenerate unchanged assets, build every export, or repeat unaffected checks. A new guide or substantial anatomical change warrants the broader review described below; a routine frontend edit does not.

## 1. Research first, then request PDFs

Start with the specific procedure or article case, any videos the contributor uploads or links, and the local anatomy atlas path. Use an existing readable scene or archive before attempting setup. Catalog the atlas, derive the required structures and laterality from the operative plan, and select and extract the regional meshes yourself. Ask for a file only when you can identify a specific anatomical gap or access problem. Continue work that can be supported with the available sources and assets.

Read [research and source handling](references/research.md). Materialize a new project shell with the helper described in section 3 before saving intake there; this shell preparation does not establish a new procedure. Resume an existing materialized project on later PDF uploads instead of materializing into it again. Identify the named procedure, anatomical region, intended extent and any variants the user explicitly wants. A single procedure is the default. Do not invent top-level option groups. For a requested procedure family, derive the option axes from the user's scope and evidence; clarify only consequential ambiguity.

Find primary operative technique and microsurgical anatomy papers, verify their bibliographic identities and full-text access, and request the specific missing PDFs in one concise prioritized list. Give titles, authors/year, DOI or article link, and what each will resolve. Use accessible full text directly and recognize PDFs already supplied. Do not ask the user to upload an obtainable open-access PDF again. Ask for additional figure pages only when an uploaded file actually lacks them.

**Pause evidence-dependent final step writing and geometric reconstruction while required PDFs are missing.** A research shortlist and the reusable shell can be prepared during this phase. Keep a saved intake/source-status file so the next upload resumes the same project. Do not substitute abstracts, guessed dimensions or a different technique for missing operative evidence. Once the needed PDFs arrive, continue autonomously through the build and review; another approval round is unnecessary.

## 2. Inspect the papers and plan the procedure

Read the complete supplied technique PDFs and visually inspect the pages containing operative photographs, diagrams, instrument positions and tissue planes. Use an available PDF workflow. Use source diagrams to inform anatomy and geometry. Map original source figures to the corresponding guide steps and keep schematic markings in the 3D model.

Complete the paper-by-paper extraction and disposition audit in the research reference, then make a source-to-step evidence map and procedure plan before modeling. Carry forward every relevant supported detail into the model, steps, views, or supporting source notes. Keep page/figure anchors, evidence limits, source applicability and disagreements in working data. Full-text access is not proof that a particular step, variant or measurement is supported.

Use **one meaningful operative action or anatomical transition per step**, at the granularity of the reference's 27-step positioning-to-closure sequence. Read [the interface and content contract](references/website-contract.md). Match density and importance, not a fixed count: a simpler procedure can need fewer steps and a more complex one more. Do not compress an entire exposure into one card or pad it with trivial actions. Each card has an action title and 2–4 short sentences explaining what happens, the relevant anatomy, and why. Keep study names, citations and user-specific provenance out of Guide prose.

## 3. Adapt the working website

Read [implementation and anatomy](references/implementation.md). For a new guide, run `python3 scripts/materialize_site.py --output <new-project-path>` from this skill directory. Preview `site/pterional-guide.html` and build the new guide in that scratch site. Keep research and unapproved media outside `site/`. Integrate only the adapted guide, approved dependencies and required registry changes into the library.

Review every case-specific sequence, indication, paper, source text, label anchor, atlas selection, anatomical transform, mask, instrument placement and marking. Replace each item that does not fit the requested scope. The copied runtime is a pterional implementation; its coordinates and clinical logic are **reference code**, not a universal surgery engine. Follow the adaptation map and implement the new procedure's geometry and state machine explicitly. Trace the adapted runtime and remove reference helpers, shader branches and styles that the chosen procedure cannot exercise. Verify the affected controls and rendered views against the working baseline.

Maintain a page-parity inventory as the procedure is adapted: header, viewport/panel arrangement, tissue palettes and shader uniforms, layered visibility, progressive exposure and reverse closure, flap pose/scrubber/replay, markings and instruments, camera/patient-pose controls, labeling/picking, published source figures, responsive controls and accessibility. For each item, retain the working source implementation or map it to the operation's corresponding anatomy/action; document any anatomically inapplicable item rather than silently deleting it. Keep the renderer and the same visual grammar even for a region such as the cervical spine. For a family of operations, generate only evidence-supported requested choices and confirm that changing each choice changes the sequence, geometry, instruments, source mapping and relevant views. A name or step-text swap over pterional meshes is not a completed adaptation.

For a single procedure, remove the top variant selectors and omit model counts; retain the title, side/context and normal model controls. For a requested family, show clearly labeled top selectors and generate every supported requested combination. Do not carry over the example's 12-model count or its clinoidectomy / temporalis / Sylvian choices. Represent evidence-limited combinations honestly in Papers/Indications; do not imply that selectable combinations have been clinically validated.

Reuse the camera and gesture implementation in the current reference. The main view keeps a fixed model-space pivot from stable native anatomy bounds. Preserve preset framing, explicit roll, pan, zoom, pinch, picking and camera state during navigation. Keep the operative microscope camera independent and restore its preset when entering a step. For procedures with a microsurgical stage, construct the circular **Operative Microscope** inset as a dedicated WebGL 3D render pass over the real 3D atlas meshes following [microscope-view-guide.html](references/microscope-view-guide.html), [right-trigeminal-mvd.html](../../right-trigeminal-mvd.html), and [pterional-guide.html](../../pterional-guide.html): bind independent orbit/roll/pan/zoom/Home gestures on the circular lens, hide superficial occluding layers and carve a clean deep working cone inside the microscope pass, keep always-on callout badges off both the 3D model and the microscope lens, and unify click-to-identify across both canvases with full-mesh `uSelected` highlighting (in both Surgical and Atlas palettes) and the shared white `#popup` card plus live 3D-projected `#labelLines` leader line. See the [pterional feature contract](references/pterional-library-reference.md).

Read [geometry and clearance](references/geometry-and-clearance.md). Verify native transforms, mirrored winding, mesh coverage, cut surfaces, and fit against the relevant native landmarks. Audit full instrument and hardware trajectories as well as tissue motion. Keep moving participants visible and hold incidental stationary exclusions for the full step. Use the bundled geometry checks to verify representative static and sampled motion positions. Fix unwanted crossings in the modeled anatomy or operative path before treating display exclusions as sufficient.

Preserve Surgical/Atlas palettes, per-tissue shading and baked ambient occlusion; layered scalp, galea and pericranium where applicable; conforming dura/fascia/fat, veins and arachnoid; progressive incisions and layered closure; and the existing CPU/GPU curl/peel deformation for flap motion. Keep surface-following markings synchronized with the actual procedural state. Read [the PR feature and reuse map](references/lifelike-reference.md) before adapting these systems. These are source-based illustrations, not patient-specific geometry or soft-tissue physics.

## 4. Verify with an independent reviewer

Read [verification and review](references/verification.md). Run syntax, data, state/branch, laterality, geometry and interaction checks appropriate to the new case. Inspect the actual website in a permitted browser when available; never bypass a browser-access denial or call a software projection a browser screenshot.

For a new guide or substantial anatomy or sequence change, use a separate review agent when available and appropriate to inspect the changed anatomy, applicable sources, variants and sides. Routine frontend edits need only focused checks. Have it report concrete inconsistencies and fix them in the working project, with bounded ownership of edits. Recheck affected behavior. If delegation is unavailable, perform the same audit and state that review was not independent. Avoid claiming perfection, clinical validation, or successful live rendering without evidence.

## 5. Deliver

Check and assemble the library with `python3 tools/assemble_site.py` or `python3 tools/assemble_site.py --output <new-output-directory>` from the repository root. The published site is static. The retained `scripts/build_site.py` packages legacy split-format projects with `src/`, `data/` and `static/`. It does not package the current library layout.

Deliver the editable guide, runtime assets and relevant registry entries, then verify local HTTP preview and key navigation paths. Package a separate offline guide, ZIP, or 3D export when requested and supported by the source layout. Deployment follows the user’s destination and authorization.

Hand back a runnable preview for contributor review. Report the evidence, anatomy, rendering, and desktop/mobile layout checks completed, along with any items still open. Use the [manual review checklist in the SOP](../../docs/site-sop.md#manual-steps-for-a-new-guide) to guide the handoff. Compare the rendered layout with the live Pterional reference and give the contributor enough information to review the full guide and request corrections before publication.

## Study text, paper figures and skin marking

Keep the short step summary visible (imperative Title Case heading of 3–7 words plus 2–3 sentences, ~30–50 words, explaining what happens, the relevant anatomy, and why—with no per-card 3D/2D buttons), followed by one compact **Details** disclosure (`<details class="study-notes">`). Use medical-student teaching as the default when the task does not specify a learner level. For Junior and Senior options, use the [reference’s reader contract](references/pterional-library-reference.md) and structure every step’s **Details** drawer with four ordered blocks:

1. **Resident-level teaching (`data-resident="junior|senior"`)**:
   - **Junior (`<h4>Anatomy and rationale</h4>`)**: ~55–80 words (4–6 sentences) teaching anatomical layers, boundaries, imaging landmarks, and why the step works, followed by a 1-sentence **`Check your understanding.`** prompt (~10–20 words) asking the learner to locate or distinguish structures in the 3D model or scan.
   - **Senior (`<h4>Operative judgment and complications</h4>`)**: ~55–80 words (4–5 sentences) focusing on exposure adequacy, trade-offs, danger zones, stopping criteria, and complication mechanisms, followed by a 1–2 sentence **`Case discussion.`** attending-style prompt (~18–35 words) asking the learner to justify decisions, compare mechanisms, or state contingencies.
2. **Shared `detail` paragraph**: ~45–80 words (3–5 sentences) explicitly linking the 3D model state, Operative Microscope inset, and 2D figure panels to clinical anatomy, ending with inline bracketed citation links (`[1] [2]`).
3. **Selective Senior-only `Board review · <question>` (`<div data-resident="senior"><details>`)**: Add 2–5 nested clinical-vignette review blocks (~20–40 words each) only on the highest-stakes steps (e.g., CSF leak pathways, cranial nerve/vascular injury, venous sacrifice, or recurrence mechanisms).
4. **`<h4>Sources for this step</h4>`**: Bulleted `<ul class="study-citations">` listing the step’s primary references (appending the overview citations on Step 1). Keep the full bibliography in Papers.

Bundle a verified source image for every step and variant in **2D Figures**. For a paper-specific case, use figures from that paper. When there is no direct illustration, reuse the closest related figure and label it as context. Record the figure and panel, citation, publisher link, source page and license. Check redistribution rights for the intended audience. Render the images as soon as readers open the tab.

Add a high-contrast, borderless **Back** link to the left of the title for every simulation reached from a library. Return to the library page that launched the guide. Use the Procedure Library or Operative Cases index as the direct-entry fallback for the respective guide.

Draw black skin ink in the skin mesh’s rest coordinates at the marking step. Keep it visible on the exterior skin through later steps, moving with both cut edges and any reflected flaps. Keep other teaching overlays distinct. Clear and hide the anatomy labels and their leader SVG while 2D Figures is active.

## Clinical overview and expanded reading

Every completed procedure guide and operative case includes an **Overview** tab with approximately one substantive page of source-supported teaching material. When Junior and Senior Resident modes are enabled, provide two parallel `<article class="clinical-overview" data-resident="junior|senior">` blocks of **~350–400 words each**, structured as **1 `<h2>`, 1 opening `<p>`, and 4 `<h3>` subsections (1 paragraph of ~50–85 words each, no bullet lists)**:
- **Junior Overview**: Builds a superficial-to-deep anatomical mental map—(1) landmarks and preoperative imaging, (2) tissue planes/layers, (3) comparing microsurgical corridors or strategies, and (4) connecting multilayer closure directly to the postoperative bedside exam.
- **Senior Overview (`… Planning and Board Review`)**: Works backward from the operative target—(1) defending the indication and imaging, (2) tailoring exposure, corridor trade-offs, and stopping points, (3) localizing complications by operative phase, and (4) practicing an oral-board case defense with contingencies.

Adapt both levels to the specific procedure or article, distinguish reported case findings from general background, cite claims with linked sources, and never invent clinical outcome rates. Write clear, active clinical prose without filler, first-person opinions, or imitating a source's prose.

Keep the standard visual-first layout. Provide the small accessible control at the boundary beside the reading panel to expand it to about 60% of the desktop width, shrink the model to the remaining 40%, and restore the original layout on a second activation. Let overview text use the available panel width. On mobile, expand the reading area vertically and keep the controls accessible without overlap. Switching tabs or expanding the reader must preserve the active step and camera. Use the retained reference implementation as the starting point, not a visual approximation.

## Video sources, 2D frames and step synchronization

When an article has an accompanying operative video, especially when an operative case is based on that one article, locate and watch the entire accessible video from beginning to end. An article URL is sufficient to start: follow its video link, use available authorized access, and read the complete article. Record the video duration, source, time ranges and observed actions; map the footage to the article and the case-specific sequence. A transcript or abstract helps navigation but does not replace watching the complete video. Never claim to have watched an inaccessible segment. If access or playback fails, explain exactly what was reviewed and request an accessible link or video file; do not bypass access restrictions.

Extract clear, directly relevant frames at verified timestamps for the 2D Figures view. Use enough frames to show distinct fine steps or meaningful transitions, not a single image for an entire exposure. Map each image to the appropriate step, record its timestamp and observed action, and credit the video title, authors, source link and applicable license. For a single-article operative case, prioritize the accompanying video and the paper's own figures. If a step is not actually shown, label it as not shown and use an appropriately labeled related figure when available; never fabricate a timestamp or present unrelated footage as the action. Check the intended use and applicable reuse rights before bundling frames or publishing; access alone does not establish redistribution rights.

For playable video, follow the [pterional player contract](references/pterional-library-reference.md). Put the disclosure above the reader tabs. Open it by default for a new guide following this reference, leave playback paused, and let the expanded player push the reader down in normal document flow.

Associate clips with stable step and variant IDs and verified times. Distinguish depicted actions from related context. Seek on step selection even with the panel collapsed, using the latest pending target when metadata arrives, and advance the active step automatically as playback crosses mapped timestamps or when the user scrubs the timeline (guarding against seek-feedback loops). Unmapped steps retain the existing player and playhead without a routine notice. Keep the guide usable with optional or unavailable media.

Verify the full-video review and source-to-step time map, inspect extracted frames, test the disclosure and video controls on desktop and mobile, and check initial, forward, backward, direct step selection and rapid navigation both open and collapsed. Verify timing within a reasonable seek tolerance, state preservation, unavailable timestamps, metadata delays, failed media and keyboard access. Report access, reuse and unverified timestamp limitations honestly. When the user excludes operative case pages from a particular bulk edit, honor that scope for that task.
