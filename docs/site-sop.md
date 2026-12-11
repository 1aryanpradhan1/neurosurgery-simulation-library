# Neurosurgical Simulation Library — Contributor SOP

This SOP covers the complete start-to-finish workflow for building, reviewing, validating, and publishing a new operative simulation guide.

Every new guide uses a **two-stage, multi-model workflow**:
1. **Create the initial page with Sol or Astra** using this repository, its examples, your local anatomy atlas, and any paired operative videos.
2. **Audit and refine the rendered page with a different model (Gemini or Claude)** using the post-render manual review checklist below.

Reference implementations: [Pterional Craniotomy](../pterional-guide.html), [Right Trigeminal MVD](../right-trigeminal-mvd.html), and the [operative website skill](../skills/artifact-template-operative-procedure-website/SKILL.md).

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

> Use this repository and the in-repository operative website skill to create a new operative simulation page for **[Procedure Name / Case]** (laterality: **[Left / Right / Bilateral]**, variants if any: **[Variants]**). Follow skills/artifact-template-operative-procedure-website/SKILL.md extremely carefully in the process of making this new page.
>
> Search for and review authoritative neurosurgical sources (operative atlases, peer-reviewed technical notes, and standard surgical references) and incorporate them into the step structure, anatomical landmarks, instrument actions, pearls/pitfalls, and citations. If you need any paywalled paper or figure you cannot access directly, list the exact citation and what you need verified so I can upload it.
>
> Use the anatomy atlas at `~/Documents/Neurosurgery-Anatomy` to select and export the relevant regional structures. Return a runnable local preview along with a short summary of what you verified and any open issues. Start by making a copy of the Pterional Craniotomy page and modifying it to fit the new procedure. For building the new simulation, follow skills/artifact-template-operative-procedure-website/SKILL.md extremely carefully in the process of making this new page. Do not modify existing formatting of the page (layout, settings, labelling settings, etc), but only the content (3D model, variants, written details, etc.)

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

5. **Video and 3D alignment**
   - Open **Operative Video**, step through every card, and scrub the timeline. For each recorded step, check the timestamp range against the action and the 3D transition. Flag steps the recording omits.

6. **2D Figures and missing paper PDFs**
   - Open **2D Figures** at every step for each variant and side. Use only figures published in papers. Exclude video frames, simulation screenshots, and model-generated illustrations.
   - Compare each panel with its original caption and the current 3D step. Check the anatomy, orientation, operative stage, and technique. Label differences such as a rescue flap versus a full flap. Flag gaps instead of repeating an unrelated figure.
   - Check that each credit identifies the paper, figure number, and panel letter. Open the source link and verify the original labels, arrows, and scale bars are legible on desktop and mobile.
   - Reload the guide and test the actual images. Check bundled panels offline and test the published version without private files. Verify reuse rights before distributing figures. Keep restricted extracts local and check that the public fallback is a relevant published figure or source link.
   - **Ask the reviewing model before sign-off**

     > Do you need any paper PDFs to fill gaps or verify the 2D figures? Check the available sources first. If you need an upload, ask me for the exact citation and include a DOI or article link, the affected steps, the figure or panel numbers if known, and what you need to verify. After I upload the PDF, inspect the captions, extract the relevant panels with their labels intact, and repeat the checks for those steps. Report any remaining gaps.

7. **Operative microscope anatomical accuracy & labeling**
   - Review every microsurgical step against the operative video, primary sources, and the internal [Operative Microscope Guide](../skills/artifact-template-operative-procedure-website/references/microscope-view-guide.html):
     - Accurate 3D neurovascular relationships, cranial nerve courses, bony landmarks, and stage-synchronized instrument/implant trajectories rendered by the dedicated WebGL microscope pass.
     - Independent interactive lens controls (orbit, Alt/Option-roll, Shift-pan, wheel/pinch zoom, `Home` reset) and clean deep-corridor occlusion clearance.
     - Always-on callout badges kept **off** both the main 3D model and the operative microscope lens.
     - Clicking **any** structure in either the main 3D viewport or the microscope lens highlights the full 3D mesh (`uSelected`) in both Surgical and Atlas palettes and opens the unified white `#popup` card (`Hide`/`Isolate`) with a live 3D-projected leader line.

8. **Layout, content & responsive parity**
   - Read the Overview, every step and Details panel, references, and figure credits for accuracy.
   - Compare side by side with the Pterional Craniotomy page on desktop and mobile (header, 3D viewport, microscope inset, reader, tabs, video panel, step controls).
