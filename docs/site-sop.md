# Neurosurgical Simulation Library — Contributor SOP

This SOP covers the complete start-to-finish workflow for building, reviewing, validating, and publishing a new operative simulation guide.

Every new guide uses a **two-stage, multi-model workflow**:
1. **Create the initial page with Sol or Astra** using this repository, its examples, your local anatomy atlas, and any paired operative videos.
2. **Audit and refine the rendered page with a different model (Gemini or Claude)** using the post-render manual review checklist below.

Reference implementations: [Pterional Craniotomy](../pterional-guide.html), [Operative Microscope Guide](../microscope-view-guide.html), and the [operative website skill](../skills/artifact-template-operative-procedure-website/SKILL.md).

## One-time anatomy setup

Clone the repository, create a contributor branch, and prepare the reusable Z-Anatomy cache once (Python 3.11+ required). Keep the cache in a permanent local folder outside the repo checkout.

```bash
python3 skills/artifact-template-operative-procedure-website/scripts/setup_atlas.py \
  --cache ~/Documents/Neurosurgery-Anatomy
```

This downloads the [pinned Z-Anatomy ZIP](https://raw.githubusercontent.com/Z-Anatomy/Models-of-human-anatomy/bb293be456f6d2245191f37752d14ec76894740d/Z-Anatomy.zip), verifies its checksum, and extracts `Startup.blend` with an `atlas-source.json` provenance record. If the download fails, download the ZIP from that link and rerun with `--archive /path/to/Z-Anatomy.zip`. Reuse this same cache folder for every new guide.

## Step 1 — Generate the initial page (Sol / Astra)

1. **Open Sol or Astra** in this checkout and name the target procedure or article case (including laterality and any variants).
2. **Upload any paired operative videos** (surgical recordings or clips that pair with the procedure) or provide accessible links so the model can align steps, timestamps, and visual pacing.
3. **Upload specific papers if asked.** Sol / Astra searches for primary neurosurgical sources and incorporates them into the operative sequence, anatomical landmarks, and citations. If it needs a paywalled PDF, it will list the citation and what it needs to verify—upload that PDF in the same thread so it can resume.
4. **Let Sol / Astra assemble the initial build.** It handles literature search, evidence mapping, video review and timestamping, figure selection, regional mesh export from `~/Documents/Neurosurgery-Anatomy`, 3D scene and microscope setup, page assembly, and registry wiring.

### Sample prompt (Sol / Astra)

> Use this repository, the in-repository operative website skill, and the existing example pages (including the Pterional Craniotomy guide and the Microscope View Guide) to create a new operative simulation page for **[Procedure Name / Case]** (laterality: **[Left / Right / Bilateral]**, variants if any: **[Variants]**).
>
> Search for and review authoritative neurosurgical sources (operative atlases, peer-reviewed technical notes, and standard surgical references) and incorporate them into the step structure, anatomical landmarks, instrument actions, pearls/pitfalls, and citations. If you need any paywalled paper or figure you cannot access directly, list the exact citation and what you need verified so I can upload it.
>
> Use the anatomy atlas at `~/Documents/Neurosurgery-Anatomy` to select and export the relevant regional structures, and pair the steps and timestamps with the attached operative video(s) [remove this clause if no video is attached]. Register the new page in the library and return a runnable local preview along with a short summary of what you verified and any open issues.

## Step 2 — Run and inspect the local preview

Serve the working copy from the repository root (Python 3.10+):

```bash
python3 -m http.server 8768 --bind 127.0.0.1
```

Open your new guide alongside [Home](http://127.0.0.1:8768/), [Procedures](http://127.0.0.1:8768/procedures.html), [Cases](http://127.0.0.1:8768/cases.html), and the [Pterional reference](http://127.0.0.1:8768/pterional-guide.html).

*(Optional)* To test a new guide in an isolated scratch copy first:

```bash
python3 skills/artifact-template-operative-procedure-website/scripts/materialize_site.py --output /tmp/new-operative-guide
python3 -m http.server 8769 --bind 127.0.0.1 --directory /tmp/new-operative-guide/site
```

## Step 3 — Post-render manual review & fixes (Gemini / Claude)

After inspecting the initial preview, open a **fresh session with a different model (Gemini or Claude)** to audit the render and make targeted corrections. Using a second model reliably catches occlusion, geometry, camera, and clinical-alignment issues missed during the initial build.

### Manual review checklist

1. **Tissue visualization & deep-structure occlusion**
   - Walk through every step from positioning to closure and confirm the actual site of action is clearly visible.
   - If a deep target (e.g., facial/vestibulocochlear nerves, brainstem corridors, internal auditory canal, basal cisterns, or deep vessels) is hidden beneath superficial anatomy (cerebellum, cortex, retracted dura, scalp, or muscle), prompt the model to hide or retract the occluding superficial layer on those specific steps while keeping the **Before** view intact.

2. **Tissue-through-tissue conflicts**
   - Orbit the craniotomy from multiple angles across early and deep steps to catch meshes poking through one another:
     - Brain or cerebellar hemispheres poking through closed dura or bone.
     - Arteries poking through dura, or vessels piercing straight through a tumor instead of draping over its capsule.
     - Extracranial soft tissue (pericranium, muscle, fascia) protruding through galea or scalp skin, or atlas muscles colliding with procedural flaps.
   - Prompt the model to run a 3D mesh depth-stacking audit across the operative window and resolve every intersection.

3. **Surgeon's View placement & framing (screenshot recommended)**
   - Click **Surgeon's View** on both **Right** and **Left** sides in the operative head pose.
   - Verify the camera uses the room-fixed frame (`frame: 'world'`) with a direct, unobstructed line of sight to the primary target and accurate superior/inferior and medial/lateral orientation.
   - **Tip:** If Surgeon's View is off-axis, manually rotate the 3D viewport to the exact lateral angle and framing you want, take a **screenshot**, and attach it to your prompt so the model can match it directly.

4. **Incision-to-marking alignment**
   - Step from skin marking into skin/galea incision and scrub **Stage Progress** from `0%` to `100%`.
   - Confirm the incision opens directly along the drawn skin-ink curve with no ink bleeding onto the face or contralateral side.

5. **Step-to-video, 2D still, and 3D state alignment**
   - Open the **Operative Video** panel and test stepping through every card and scrubbing the timeline.
   - Confirm every step card matches the exact operative video timestamp range, 2D reference still, and 3D procedural transition (burr holes, craniotomy, dural opening, CSF relaxation, drilling, debulking, closure).

6. **Operative microscope anatomical accuracy & labeling**
   - Review every microsurgical step against the operative video, primary sources, and the [Operative Microscope Guide](../microscope-view-guide.html):
     - Accurate neurovascular relationships, cranial nerve courses, bony landmarks, and instrument trajectories.
     - Clean **Left / Right mirroring** (anatomy and tools mirror; text labels stay unmirrored).
     - Always-on labels kept **off** the 3D model and **inside** the operative microscope only, with non-overlapping, rim-clamped callouts and leader lines.
     - Clicking **any** structure in the microscope (including unlabelled bone, dura, or vessels) pops up a callout with a leader line using the **exact same canonical name** as clicking it in the 3D model.

7. **Layout, content & responsive parity**
   - Read the Overview, every step and Details panel, references, and figure credits for accuracy.
   - Compare side by side with the Pterional Craniotomy page on desktop and mobile (header, 3D viewport, microscope inset, reader, tabs, video panel, step controls).

### Sample post-render refinement prompt (Gemini / Claude)

Attach any screenshots (especially your preferred **Surgeon's View** angle or any clipping/occlusion artifacts):

> Review the local preview of `[procedure-guide.html]` in this repository and fix the following post-render issues:
>
> 1. **Deep tissue visibility:** Check every step where the site of action is underneath a superficial structure (brain/cerebellum, dura, or scalp) and remove or retract the occluding layer so the target anatomy is unobstructed.
> 2. **Tissue conflicts:** Audit the 3D meshes in the operative window for any tissues poking through one another (e.g., brain or arteries through dura/bone, vessels piercing through the tumor, or soft tissue through galea/skin) and resolve every intersection.
> 3. **Surgeon's View:** Ensure Surgeon's View is room-fixed (`frame: 'world'`) with a direct, unobstructed line of sight to the target (see the attached screenshot for the exact lateral angle and framing to match).
> 4. **Incision alignment:** Ensure the skin/galea incision opens directly along the drawn skin-ink marking.
> 5. **Step-to-video alignment:** Verify that every step card is accurately matched to its operative video timestamps, 2D still frame, and 3D procedural state.
> 6. **Operative microscope:** Verify anatomical accuracy, clean left/right mirroring, non-overlapping callout badges with leader lines, and click-to-identify popups with leader lines matching the 3D model's canonical names (following `microscope-view-guide.html`).
>
> Re-verify JavaScript syntax, run `python3 tools/assemble_site.py`, and report the files changed and local preview URL.

## Step 4 — Register, validate, commit & publish

1. **Place files and update registries**
   - Put the approved guide at the repo root (or in a dedicated folder with `index.html`), shared assets in `assets/`, and case-specific assets beside the guide using relative paths. Keep research notes and source PDFs outside the deployed site.
   - Register procedures in `assets/procedure-library.js` (and `catalog.json` if needed), or article-specific cases in `assets/case-articles.js` using the published PMID and working relative path (test `case-simulation.html?case=<pmid>` and the Back link).

2. **Stage files and run static checks**
   - Stage all new and updated runtime files in Git before assembly (`tools/assemble_site.py` validates tracked paths, HTML dependencies, registry routes, and the pterional payload). Also check the [verification checklist](../skills/artifact-template-operative-procedure-website/references/verification.md).

```bash
python3 tools/assemble_site.py
node skills/artifact-template-operative-procedure-website/scripts/check_reference_controls.cjs
python3 tools/assemble_site.py --output /tmp/neurosurgery-site
```

   *(Videos are omitted from staged releases by default; pass `--include-videos` only after confirming distribution rights.)*

3. **Commit, push & open a PR**
   - Review `git status` and `git diff` (do not commit `.DS_Store` or scratch files), commit on your contributor branch, and push.
   - Open a pull request against `main` listing the changed pages/assets, source rights where applicable, browser checks completed, and any remaining limitations. Merge or deploy only after review.
