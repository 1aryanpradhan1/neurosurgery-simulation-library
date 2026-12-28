"""Run the same dependency-free structural checks locally and on pull requests."""
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / "skills/artifact-template-operative-procedure-website/scripts"


def run(*command):
    subprocess.run(command, check=True, cwd=ROOT)


def main():
    run(sys.executable, "tools/assemble_site.py", "--include-videos")
    for script in sorted((ROOT / "assets/guide").glob("*.js")):
        run("node", "--check", script)
    for script in ("procedure-library.js", "case-articles.js", "case-back.js"):
        run("node", "--check", ROOT / "assets" / script)
    run("node", SKILL / "check_reference_controls.cjs")
    run("node", SKILL / "check_resident_reference.cjs")
    for data in sorted((ROOT / "assets").rglob("teaching.json")):
        if data.parent != ROOT / "assets/pterional":
            run("node", SKILL / "check_resident_reference.cjs", data.parent)


if __name__ == "__main__":
    main()
