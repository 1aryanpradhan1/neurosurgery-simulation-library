# Working on the simulation library

Use the repository checkout as the source of truth. The site runs as static files over HTTP at a domain root or a deployment subpath. Serve the directory with Python, GitHub Pages or another static host. Opening the HTML directly via file URLs cannot supply the JSON and binary requests. No frontend framework, package manager or bundler is required.

## Where to make a change

| Change | Edit | Also check |
| --- | --- | --- |
| Categories, planned procedures and order | `catalog.json` | A listing with no matching simulation stays Coming soon. Keep names unique. |
| Available procedures and launch options | `assets/simulations.json` | Key by exact catalog name. Each option is a label, parameter name and list of label/value pairs. Values must be supported by the actual guide. |
| Procedure filtering, modal and opening a guide | `assets/procedure-library.js` | Test Home and Procedures. Both read the same two JSON resources. |
| Article cases | `assets/case-articles.js` | Keep one record per string PMID. Check the case redirect, article and Back destination. |
| Shared appearance | `assets/guide/base.css` and `reader.css` | The base serves all eight guides. The reader serves the new study interface. Check mobile, expanded and normal widths. |
| Model startup | `assets/guide/loader.js` | Five guides use the same stream decoder. Support both payload formats below. |
| Camera math and incision markings | `assets/guide/orientation.js` and `skin-ink.js` | Seven guides share orientation math. Five use the same skin texture code. Keep region-specific poses and incision paths in controllers. |
| Study interface | `assets/guide/study.js` | Phase indexing, progress storage, quiz choices and Learn, Rehearse and Test rendering. |
| Operative recordings | `assets/guide/video.js` | Native controls, source choice, time mapping, full recording fallback, local files, 2D stills and reverse seeking. |
| Pterional-specific content | `pterional-guide.html`, `assets/pterional/teaching.json`, `manifest.json` and `app.js` in that directory | The shell, teaching content, provenance and snapshot, then operative behavior. See the [authoring specification](../skills/artifact-template-operative-procedure-website/references/shared-runtime.md). |

## Keep one implementation per route

ACDF and Transfalcine each live under their existing directory. Root HTML aliases forward the complete query and hash with location.replace. Do not put a second viewer in an alias. Link the catalog to the canonical page. A link to the old route must still work with nondefault options. Test direct entry, Home and the relevant library. Keep downloadable standalone packages outside the published source tree.

Use the root guide shell and an `assets/<slug>/` folder for new resident guides. Share established utilities by URL. Keep new procedure-specific camera targets, tissue geometry, gestures unique to a particular instrument, and evidence decisions local. Earlier guides have different control surfaces and pedagogical scope. Do not apply a new clinical sequence or the Pterional study content to them when editing the shared primitives.

## Data loading

The loader reads its own script tag. All URLs are relative to the page. A single gzip stream is split into sequential `anatomy-01.bin`, `anatomy-02.bin` and so on. Never decompress a chunk separately or serve one with an HTTP gzip content encoding. Set `data-asset-dir` and `data-anatomy-chunks`. The controller defaults to app.js in the same directory. Override it with `data-app` when sharing an atlas.

- With `data-manifest-url`, the stream contains a mesh array. The loader checks structure_count. Use the anatomy-loading status element. Pterional and Retrosigmoid share `assets/atlas/cranial/` but have separate manifests and controllers. A change to this atlas affects both. Review the additional external landmark file independently.
- With `data-mesh-count`, the stream contains a dictionary with mesh-data and the associated guide payload. Use the guide-loading status element. ACDF, Transfalcine and Neonatal MCA use this format.
- The optional `data-teaching` points to the separate resident lesson file. Only load a teaching file for the guide being viewed. The shared loader validates counts and passes data into the controller. Keep medical content out of the loader.
- Before changing atlas files, compare the actual source, transform, native mesh IDs, license, atlas version and derived geometry. Do not deduplicate by filename or mesh count. Use separate assets when their geometry or rights differ.

## Verification and preview

Use Python 3.11+ and Node 22+. Run in a Git checkout. The assembler intentionally includes only tracked runtime files. Register new files with Git and account for deleted files before testing. Keep unapproved media, source PDFs and research outside public folders.

```sh
python3 tools/check_library.py
python3 tools/assemble_site.py --include-videos --output ../preview/library
python3 -m http.server 8768 --bind 127.0.0.1 --directory ../preview
```

Open [the staged library](http://127.0.0.1:8768/library/). Use a fresh output path on each assembly. Omit the video flag to stage a video-free preview. The full check reads local tracked video paths without publishing them. The pull request workflow runs the structural checks with read-only permissions. It has no deployment step.

For an optional automated browser pass, use a Python environment with Playwright and Chromium installed. Run `python3 tools/browser_smoke.py http://127.0.0.1:8768/library/` against the video-inclusive preview. Pass `--chrome` with a Chrome executable path to use an existing installation. The script uses isolated browser contexts. It checks all current guides, old routes, selected variants, study controls, a mapped seek and a mobile reference view. Extend the routes when adding a new guide. A static source check cannot confirm clinical fidelity, video rights or correct anatomy.
