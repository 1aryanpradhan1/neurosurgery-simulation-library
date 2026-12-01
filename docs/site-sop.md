# Assemble and contribute a simulation

This repository is the shared home for the library, its runnable guides, and the tools and instructions used to author and assemble them. The current [Pterional Craniotomy page](../pterional-guide.html) is the reference used by the [operative website skill](../skills/artifact-template-operative-procedure-website/SKILL.md).

## 1. Set up and preview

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

## 2. Adapt and register the page

1. Decide whether this is a general procedure guide or an article-specific case. Verify the operative sources, supported sequence, variants and intended learner. Adapt the page and its anatomy to that procedure. Keep source notes outside the deployed site.
2. Put approved runtime files in the repository. Use a root guide or a dedicated directory with an `index.html`; put shared assets in `assets/` and case-specific assets beside the guide. Preserve attribution and use relative paths. Copy selected adapted files back from scratch without copying unchanged reference assets a second time.
3. Register procedures in `assets/procedure-library.js`. Use matching option values and query parameters. Update `catalog.json` if its separate procedure catalog needs the new listing. Register article-specific cases in `assets/case-articles.js` using the published PMID and the working relative simulation path. Test `case-simulation.html?case=<pmid>` and the Back link from both the list and a direct URL.
4. Add new runtime files to Git's index before assembly. The assembler uses tracked paths and copies their current working-tree contents, including tracked edits. Review the Git diff separately before committing.

## 3. Review the manual work

| Manual review | What to check |
| --- | --- |
| Evidence and prose | Trace each operative step and variant to full text, figure panels, or viewed footage. Confirm teaching level, indications, and limitations. Ask a qualified reviewer to check technical/anatomical accuracy when appropriate. |
| Models and animation | Fit the anatomy and tools, test cuts and displacement against adjacent structures, and check each supported side and option. Match the microscope sightline to the actual opening. |
| Figures and recordings | Select relevant source plates, credit them, confirm permission, and map each video segment to the exact action. Check multiple sources, absent clips and unavailable media. |
| Browser QA | Use the actual page on desktop and mobile. Traverse the full step sequence and verify model controls, independent microscope gestures, playhead, 2D figures, Details, Papers and Back. Confirm operation at a deployment subpath. |
| Release | Review the changed files, asset permissions, and normal repository review process before approving a merge or deploying. |

## 4. Check and stage

Run the static checks and, if Node is available, the focused reference gesture check.

```bash
python3 tools/assemble_site.py
node skills/artifact-template-operative-procedure-website/scripts/check_reference_controls.cjs
python3 tools/assemble_site.py --output /tmp/neurosurgery-site
```

The assembler selects tracked static files from the root, shared asset directories and top-level directories with an `index.html`. It checks literal HTML dependencies, current registry routes, and the pterional anatomy payload and figure paths. It does not render pages or generate clinical content. Tooling, skills, authoring notes and source PDFs stay outside the staged site. Videos are omitted by default. After confirming distribution rights, use `--include-videos` for a release with media. The pterional player also accepts the matching MP4 through About.

## 5. Share a review build and publish

Commit the reviewed edits and push the contributor branch. Open a pull request against `main`, listing the pages and assets changed, source rights where applicable, browser checks completed, and remaining limitations. Review the branch or a commit-specific preview from the repository's normal hosting setup. Merge or deploy only after authorization. If the host needs a static upload, use the assembled output directory and verify its root `index.html`.
