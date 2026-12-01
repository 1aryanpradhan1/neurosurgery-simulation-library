# Neurosurgical Simulation Library

This repository contains the static library, procedure guides, operative cases, shared web assets, and the authoring tools used to assemble them.

| Task | Where to start |
| --- | --- |
| Browse the library | [Home](index.html), [Procedure Library](procedures.html), [Operative Cases](cases.html) |
| Inspect the canonical implementation | [Pterional Craniotomy](pterional-guide.html) |
| Add, review or publish a guide | [Contributor SOP](docs/site-sop.md) |
| Author a guide with Codex | [Operative Procedure Website skill](skills/artifact-template-operative-procedure-website/SKILL.md) |

## Local preview

Run from the repository root with Python 3.10 or newer.

```bash
python3 -m http.server 8768 --bind 127.0.0.1
```

Open the [local library](http://127.0.0.1:8768/) or the [pterional reference](http://127.0.0.1:8768/pterional-guide.html?clinoid=extra).

## Check and assemble

```bash
python3 tools/assemble_site.py
python3 tools/assemble_site.py --output /tmp/neurosurgery-site
```

The assembler stages the static site into a new directory. Use `--include-videos` for local media testing or when video redistribution is authorized. See the SOP for assets, manual checks, and pull requests.
