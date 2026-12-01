#!/usr/bin/env python3
"""Copy the current library into a scratch project for adapting Pterional Craniotomy."""
import argparse
import json
from pathlib import Path
import subprocess
import sys


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--skill-dir", type=Path, default=Path(__file__).resolve().parents[1],
                        help="Path to the in-repository skill directory.")
    parser.add_argument("--include-videos", action="store_true",
                        help="Copy the library's tracked video assets into the scratch site.")
    args = parser.parse_args()
    root = args.skill_dir.resolve().parents[1]
    assembler = root / "tools/assemble_site.py"
    if not assembler.is_file():
        raise SystemExit("Pass --skill-dir pointing to the skill inside a library checkout.")
    output = args.output.resolve()
    if output.exists():
        raise SystemExit("Choose a new project directory.")
    command = [sys.executable, str(assembler), "--output", str(output / "site")]
    if args.include_videos:
        command.append("--include-videos")
    subprocess.run(command, check=True)
    (output / "research").mkdir()
    revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip()
    (output / "adaptation-status.json").write_text(json.dumps({
        "reference": "site/pterional-guide.html",
        "checkoutHead": revision,
        "copiedFrom": "working tree",
        "status": "unadapted reference",
    }, indent=2) + "\n")
    print(f"Reference: {output / 'site/pterional-guide.html'}")


if __name__ == "__main__":
    main()
