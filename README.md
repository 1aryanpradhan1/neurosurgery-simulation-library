# Neurosurgical Simulation Library

This repository contains the static library, procedure guides, operative cases, shared web assets, and the complete in-repository authoring skill, including its scripts and references. Start here for both browsing and authoring. New guides that need source meshes use a local anatomy atlas prepared once with the included setup script.

| Task | Where to start |
| --- | --- |
| Browse the library | [Home](https://1aryanpradhan1.github.io/neurosurgery-simulation-library/), [Procedure Library](https://1aryanpradhan1.github.io/neurosurgery-simulation-library/procedures.html), [Operative Cases](https://1aryanpradhan1.github.io/neurosurgery-simulation-library/cases.html) |
| Inspect the canonical implementation | [Pterional Craniotomy](pterional-guide.html) |
| Set up the reusable anatomy atlas | [One-time anatomy setup](docs/site-sop.md#one-time-anatomy-setup) |
| Add, review or publish a guide | [Contributor SOP](docs/site-sop.md) |

## Check and assemble

```bash
python3 tools/assemble_site.py
python3 tools/assemble_site.py --output /tmp/neurosurgery-site
```

The assembler stages the static site into a new directory. Use `--include-videos` for local media testing or when video redistribution is authorized. See the SOP for assets, manual checks, and pull requests.
