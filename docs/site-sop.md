# Assemble and contribute a simulation

This repository is the shared home for the library, its runnable guides, and the tools and instructions used to author and assemble them. The current [Pterional Craniotomy page](../pterional-guide.html) is the reference used by the [operative website skill](../skills/artifact-template-operative-procedure-website/SKILL.md).

## One-time anatomy setup

From the repository root, run the included setup script with Python 3.11 or newer. Choose a permanent local folder that Codex can read, outside the checkout and the published site.

```bash
python3 skills/artifact-template-operative-procedure-website/scripts/setup_atlas.py \
  --cache ~/Documents/Neurosurgery-Anatomy
```

The script fetches the [pinned Z-Anatomy ZIP](https://raw.githubusercontent.com/Z-Anatomy/Models-of-human-anatomy/bb293be456f6d2245191f37752d14ec76894740d/Z-Anatomy.zip), verifies its checksum, and extracts `Startup.blend` with an `atlas-source.json` provenance record. If the script cannot download the ZIP, use that link to download it once and rerun the command with `--archive /path/to/Z-Anatomy.zip`. If a suitable atlas is already available, keep using its folder.

Keep the cache and supply its path whenever starting a new guide. Codex catalogs the scene, uses the procedure and sources to select the relevant structures and laterality, and exports the regional meshes it needs. Supply a separate model only if Codex identifies a specific anatomical gap in the available atlas.

## Manual steps for a new guide

1. **Give Codex the procedure, videos, and atlas path.** Open Codex from this checkout, invoke the in-repository skill, and name the specific procedure or article case. Include any requested variants or laterality. Upload the operative recordings or share links Codex can access, and point it to the existing anatomy folder.
2. **Upload specific papers when asked.** Codex searches for primary sources and uses accessible full text. If it needs a PDF it cannot access, it gives you the title, author and year, DOI or link, and the point it needs to verify. Upload the requested files in the same conversation so it can resume.
3. **Review the finished preview against the Pterional Craniotomy page.** Read the full Overview, every step and Details panel, the references and figure credits. Check that the operative sequence, anatomy labels, instrument actions and video timestamps agree with the sources. Run through each supported variant and look for misaligned anatomy, incorrect visibility, clipping, anatomy or tools passing through adjacent structures, empty camera views and rendering glitches. Compare the actual pages side by side on desktop and mobile. Check the header, model viewport, microscope inset where applicable, reader, tabs, video panel and step controls. Send any corrections back to Codex and verify the affected steps again before approving the guide.

Codex handles literature search, evidence mapping, video review and timestamping, figure selection, model fitting, page assembly, registry changes and initial checks. It hands back a preview, the scope it verified, and any open issues for the final review.

Example request:

> Use the in-repository operative website skill to build a guide for [specific procedure or case] using these operative videos and the anatomy atlas at ~/Documents/Neurosurgery-Anatomy. Select the relevant structures from that atlas. Use the Pterional Craniotomy page as the layout reference. Ask me for any specific papers you find but cannot access. Give me a preview to review before publication.

## Implementation and release

### 1. Set up and preview

Clone the repository and create a contributor branch. Run commands below from the repository root using Git and Python 3.10+. Serve the working copy from its root.

```bash
python3 -m http.server 8768 --bind 127.0.0.1
```

Open [Home](http://127.0.0.1:8768/), [Procedures](http://127.0.0.1:8768/procedures.html), [Cases](http://127.0.0.1:8768/cases.html), or the [pterional reference](http://127.0.0.1:8768/pterional-guide.html). For Codex authoring, direct it to the in-repository skill. Existing guides can be edited in place. For a new guide, make a scratch copy and preview its `site/` directory.

```bash
python3 skills/artifact-template-operative-procedure-website/scripts/materialize_site.py --output /tmp/new-operative-guide
python3 -m http.server 8769 --bind 127.0.0.1 --directory /tmp/new-operative-guide/site
```

Start with the [scratch reference](http://127.0.0.1:8769/pterional-guide.html). The copy preserves navigation and runtime dependencies. The scratch `research/` directory is outside the served site. Choose new output paths for each assembly.

### 2. Adapt and register the page

1. Decide whether this is a general procedure guide or an article-specific case. Verify the operative sources, supported sequence, variants and intended learner. Adapt the page and its anatomy to that procedure. Keep source notes outside the deployed site.
2. Put approved runtime files in the repository. Use a root guide or a dedicated directory with an `index.html`; put shared assets in `assets/` and case-specific assets beside the guide. Preserve attribution and use relative paths. Copy selected adapted files back from scratch without copying unchanged reference assets a second time.
3. Register procedures in `assets/procedure-library.js`. Use matching option values and query parameters. Update `catalog.json` if its separate procedure catalog needs the new listing. Register article-specific cases in `assets/case-articles.js` using the published PMID and the working relative simulation path. Test `case-simulation.html?case=<pmid>` and the Back link from both the list and a direct URL.
4. Add new runtime files to Git's index before assembly. The assembler uses tracked paths and copies their current working-tree contents, including tracked edits. Review the Git diff separately before committing.

### 3. Check and stage

Before handing back the preview, use the [verification checklist](../skills/artifact-template-operative-procedure-website/references/verification.md) and compare the rendered guide with the live Pterional reference. Report any checks that still need review.

Run the static checks and, if Node is available, the focused reference gesture check.

```bash
python3 tools/assemble_site.py
node skills/artifact-template-operative-procedure-website/scripts/check_reference_controls.cjs
python3 tools/assemble_site.py --output /tmp/neurosurgery-site
```

The assembler selects tracked static files from the root, shared asset directories and top-level directories with an `index.html`. It checks literal HTML dependencies, current registry routes, and the pterional anatomy payload and figure paths. It does not render pages or generate clinical content. Tooling, skills, authoring notes and source PDFs stay outside the staged site. Videos are omitted by default. After confirming distribution rights, use `--include-videos` for a release with media. The pterional player also accepts the matching MP4 through About.

### 4. Share a review build and publish

Commit the reviewed edits and push the contributor branch. Open a pull request against `main`, listing the pages and assets changed, source rights where applicable, browser checks completed, and remaining limitations. Review the branch or a commit-specific preview from the repository's normal hosting setup. Merge or deploy only after authorization. If the host needs a static upload, use the assembled output directory and verify its root `index.html`.
