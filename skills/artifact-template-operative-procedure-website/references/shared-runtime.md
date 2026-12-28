# Building another guide from the repository

Use this together with the [resident teaching specification](resident-guide.md), [implementation map](implementation.md) and [library architecture](../../../docs/architecture.md). The checked-out repository owns the example and shared code. A previously installed export can be older. Verify any newer contributor changes before applying the instructions below.

## 1. Work from a verified baseline

1. Inspect Git status, current branch, diff and the launching library. Preserve local edits. Use the in-repository skill, scripts and guide from the same revision. Run `python3 tools/check_library.py` from the root and record any existing failures separately.
2. From this skill directory run `python3 scripts/materialize_site.py --output <fresh-directory>`. Include `--include-videos` for a permitted local review of the tracked videos. Preview over HTTP. Open Pterional at desktop and mobile widths. Keep a reference for first step, deep action, alternate approach, Show all, expanded reader, Overview, Indications, 2D and video. Write research and review notes outside the public site.
3. Make a procedure-specific teaching map before coding. For each supported configuration identify the ordered step IDs, phases, visibility changes, side, patient pose, camera, instrumentation, source and permission status, figure, recording intervals, junior and senior tasks, expected answers and decision points. Identify deviations required by the supplied case, missing evidence and unmodeled work. Do not fill gaps with Pterional assumptions.

## 2. Own the smallest useful set of files

Use one lowercase hyphenated slug and one canonical page. For a new guide follow this layout.

| Path | Ownership |
| --- | --- |
| `<slug>-guide.html` | Page title, labeled shell, Back, configuration inputs, overview markup, accessible disclosure and status containers, script and style links. |
| `assets/<slug>/app.js` | Procedure-specific step construction, visible anatomy, geometry, transition and closure logic, instruments, camera targets, orientation, anatomical terms, rendering and callbacks to shared code. |
| `assets/<slug>/teaching.json` | Lessons, prompts, phases, review, indications, evidence, figures and recording metadata. |
| `assets/<slug>/manifest.json` | Provenance, native mesh count, supported variant snapshots, linked papers and known limits. |
| `assets/<slug>/` media and anatomy | Only unique approved assets. Reuse a matching atlas or figure by URL if the anatomy, side, permissions and source coincide. |

In the scratch site, adapt the actual reference shell and procedure folder. Keep all imports of shared code pointed at the library. Do not fork shared modules, embed mesh strings in HTML, include a second offline viewer, copy unrelated guides into a new folder, or duplicate the catalog. Match the script order in the reference. Retain the shared Back and reading-toggle assets, base and reader styles, orientation and ink helpers when used, study, video and loader. Use the following loader pattern with real values.

```html
<script defer src="assets/guide/loader.js"
        data-asset-dir="assets/SLUG"
        data-app="assets/SLUG/app.js"
        data-anatomy-chunks="ACTUAL_COUNT"
        data-manifest-url="assets/SLUG/manifest.json"
        data-teaching="assets/SLUG/teaching.json"></script>
```

If sharing an existing atlas, point only the mesh directory to that atlas. Keep the app and teaching URLs local to the guide. For a compatible skull explicitly load the external landmark script first, provide its verified count and register the meshes once. Remove both the landmark assertion and the addition of those meshes in the controller for an unrelated region. Keep loader status IDs compatible with the chosen payload. The historical anatomy scripts document geometry construction and can require upstream dependencies. Do not run them against the live atlas for a wording change.

## 3. Fill the data contract

Treat the Pterional files as a shape example. Write new content from the evidence map. Keep keys stable even when labels change.

- `manifest.variants` contains one record per supported configuration. Each has a unique config object and an ordered steps array. A fixed case uses one empty configuration. Step IDs are unique within each sequence. Compare against the actual runtime output of buildSteps and the guideQA variant snapshot where exposed. A snapshot is a verification/export artifact. Do not maintain a parallel hand-edited action sequence. Regenerate it after a sequence, label, view or state change and review the differences.
- `phases` holds pairs of visible phase label and first step ID. Every branch must include every anchor once in increasing order starting with the first action. For genuinely different sequences generate appropriate anchors per branch and extend the test accordingly. `phaseNotes` contains one junior/senior pair per phase. Keep the exact seven `sectionNames` in the order specified. Write both Overview versions. Replace the example’s paragraph-index assembly in prepareTeaching with explicit named content for the target procedure.
- `residentStudy` and `residentLessons` each map clinical keys to two substantive strings in junior, senior order. The question and explanation form a pair. Keep `juniorTools`, `evidenceNotes` and `residentReview` selective. Evidence notes must point to actual paper IDs. Avoid duplicating the answer in Details.
- `lessonAxes` maps a step ID to the configuration parameter that alters its question, explanation and chapter key. The lookup becomes `stepID:value`. `detailAxes` applies the corresponding choice to the Details and figure key. For example, the muscle approach can change the figure while keeping a shared recognition prompt. Define every branch that needs genuinely different text. Extend both the resolver and tests for a multi-axis key.
- `studyGuide.steps` holds complementary detail, citation IDs and figures. Check the real figure against the named action or label it as related context. Use publication links, caption, panel, source, license and redistribution limits. The reference checker expects illustrated steps. If authorized figures are unavailable, provide a source link and explicit limitation, and report the outstanding check. Never fabricate a figure to satisfy the test.
- `indicationGroups` uses parameter keys and items with value, title, explanatory body and source IDs. `guidance` supplies a junior observation and senior decision question for each option. Scope keys when two parameters reuse a value. Wire the active selection and warning to real step changes. Keep the detailed objective and limitations for fixed cases even with no option groups.
- `videoDirectory` is a page-relative path ending in a slash. `operativeVideos` maps stable source IDs to title, credit, URL, filename, duration in seconds and ordered clip tuples of clinical key, start, end and label. Validate against the entire recording. The first available recording is the fallback on direct entry without a chapter. For no authorized footage use an empty object, remove the file picker, omit unsupported player dependencies and provide a useful alternative in Overview. Test missing-file and unmapped-step behavior independently.

## 4. Connect the reader and the model

- Bind the shared orientation math and skin texture function to the guide’s own camera and WebGL context. Keep side transforms, active layers, instrument motion and label anchors consistent. Verify both CPU picking and GPU visibility. Confirm that no Pterional incision, branch, target, contraindication or layer rule survives in error.
- Call guideStudy.indexPhases after building each sequence. Use the returned lookup for the phase strip, outline and review. Call guideStudy.renderLesson with the active card, ordered steps, stage, mode, resident level, question, explanation, optional reviewed markup, title functions and missed-question callback. Use the real card heading and summary elements. Keep the pager and active state tied to the same index.
- Keep guideStudy.readMemory and saveMemory under a unique versioned storage key. Test invalid or missing storage, reload and URL precedence. Retain the original library origin. Apply only values supported by the rendered inputs and handle guides without any selectable options.
- Bind window.bindGuideVideo once. Supply currentStep and sequence callbacks that read the current branch, the same clinical key used by lessons, activate, source attribution and figure/layout callbacks. Keep the generic player IDs in the template. Update the mapped chapter and visible credit after a step, source or variant change. Do not attach a second timeupdate listener. Keep the model’s Before and stage playback separate from native video playback.
- Add behavior to a shared module only when it has a genuinely reusable interface. Keep clinical choices, procedure names, source IDs and fixed counts out of shared modules. Audit existing consumers whenever a shared module changes.

## 5. Register and prove the result

Register a procedure in catalog.json and assets/simulations.json or an article in assets/case-articles.js. Preserve real launch values and the proper Back fallback. Add a browser route and representative nondefault choices to tools/browser_smoke.py. Register new runtime files with Git before assembling. Keep private work products outside the public tree.

Run from the repository root.

```sh
node skills/artifact-template-operative-procedure-website/scripts/check_resident_reference.cjs assets/SLUG
python3 tools/check_library.py
python3 tools/assemble_site.py --include-videos --output ../preview/library
```

Serve the staged directory as described in the architecture guide. Test the new page and existing consumers. Verify every supported branch, all seven Overview topics, both resident levels, actual citations and figure panels, the expanded Indications view, mode changes, bookmarks, first/middle/final steps, active highlighting, mobile scrolling, instrument placement, camera and media. Compare the result to the baseline at matching viewport widths. Include keyboard and touch checks. If a source is missing or an interaction is unverified, state exactly what remains open. Distinguish automated checks from visual, source, rights and faculty review.
