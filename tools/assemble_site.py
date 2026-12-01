#!/usr/bin/env python3
"""Check or stage the static Neurosurgical Simulation Library."""
import argparse
import base64
import gzip
from html.parser import HTMLParser
import json
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import tempfile
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parents[1]
REFERENCE = PurePosixPath("pterional-guide.html")
PUBLIC_TYPES = {
    ".html", ".css", ".js", ".mjs", ".json", ".bin", ".glb", ".gltf",
    ".png", ".jpg", ".jpeg", ".svg", ".webp", ".avif", ".gif", ".ico",
    ".mp4", ".webm", ".vtt", ".woff", ".woff2",
}
VIDEO_TYPES = {".mp4", ".webm", ".vtt"}


def site_files(root, include_videos):
    tracked = [
        PurePosixPath(name)
        for name in subprocess.check_output(["git", "ls-files", "-z"], cwd=root)
        .decode().split("\0")
        if name
    ]
    guide_dirs = {p.parts[0] for p in tracked if len(p.parts) == 2 and p.name == "index.html"}
    folders = {"assets", "images"} | guide_dirs
    return {
        path for path in tracked
        if (len(path.parts) == 1 or path.parts[0] in folders)
        and (path.suffix.lower() in PUBLIC_TYPES or path.name in {
            ".nojekyll", "_headers", "netlify.toml", "ATTRIBUTION.md", "TRANSFALCINE-ATTRIBUTION.md"
        })
        and (include_videos or path.suffix.lower() not in VIDEO_TYPES)
    }


class PageLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []

    def handle_starttag(self, tag, attributes):
        self.links.extend(value for key, value in attributes if key in {"src", "href", "poster"} and value)


def check_link(page, value, files, errors, include_videos):
    url = urlsplit(value)
    if url.scheme or url.netloc or not url.path or "${" in url.path:
        return
    relative = PurePosixPath(unquote(url.path))
    if not include_videos and relative.suffix.lower() in VIDEO_TYPES:
        return
    if relative.is_absolute():
        errors.add(f"{page}: site-root URL is unsafe at a deployment subpath: {value}")
        return
    target = (ROOT / page.parent / relative).resolve()
    if not target.is_relative_to(ROOT):
        errors.add(f"{page}: URL escapes the site: {value}")
        return
    target = PurePosixPath(target.relative_to(ROOT))
    if target not in files and target / "index.html" not in files:
        errors.add(f"{page}: missing published path: {value}")


def verify_reference(html, files, errors, include_videos):
    chunks = re.findall(r'<script src="(assets/pterional-anatomy-\d+\.js)"></script>', html)
    manifest = re.search(r'<script id="pterional-manifest" type="application/json">(.*?)</script>', html, re.S)
    try:
        if not chunks or manifest is None:
            raise ValueError("Missing anatomy chunks or manifest")
        encoded = []
        for chunk in chunks:
            payload = re.fullmatch(
                r'\(window\.pterionalAnatomyChunks \?\?= \[\]\)\.push\("([A-Za-z0-9+/=]+)"\);\s*',
                (ROOT / chunk).read_text(),
            )
            if payload is None:
                raise ValueError(f"Invalid anatomy chunk: {chunk}")
            encoded.append(payload[1])
        meshes = json.loads(gzip.decompress(base64.b64decode("".join(encoded), validate=True)))
        landmarks_text = (ROOT / "assets/pterional-external-landmarks.js").read_text()
        landmarks = json.loads(landmarks_text.split("=", 1)[1].strip().removesuffix(";"))
        expected_chunks = re.search(r"payload\?\.length !== (\d+)", html)
        expected_landmarks = re.search(r"landmarks\?\.length !== (\d+)", html)
        if not expected_chunks or len(chunks) != int(expected_chunks[1]):
            raise ValueError("Anatomy chunk count disagrees with startup")
        if not expected_landmarks or len(landmarks) != int(expected_landmarks[1]):
            raise ValueError("External landmark count disagrees with startup")
        if len(meshes) != json.loads(manifest[1])["structure_count"]:
            raise ValueError("Mesh count disagrees with the manifest")
        ids = [mesh["id"] for mesh in meshes + landmarks]
        if len(ids) != len(set(ids)):
            raise ValueError("Duplicate reference mesh IDs")
    except (OSError, KeyError, ValueError, IndexError, EOFError) as error:
        errors.add(f"{REFERENCE}: {error}")
    for asset in re.findall(r'"image"\s*:\s*"(assets/[^"]+)"', html):
        check_link(REFERENCE, asset, files, errors, include_videos)
    for video in re.findall(r"file: '([^']+\.mp4)'", html):
        check_link(REFERENCE, "assets/pterional-video-local/" + video, files, errors, include_videos)


def validate(files, include_videos):
    errors = set()
    for entry in ("index.html", "procedures.html", "cases.html", "case-simulation.html", REFERENCE):
        if PurePosixPath(entry) not in files:
            errors.add(f"Required page absent: {entry}")
    for path in sorted(files):
        source = ROOT / path
        if source.is_symlink() or not source.is_file() or not source.resolve().is_relative_to(ROOT):
            errors.add(f"Missing file or unsafe source path: {path}")
        elif path.suffix == ".html":
            html = source.read_text()
            parser = PageLinks()
            parser.feed(html)
            for link in parser.links:
                check_link(path, link, files, errors, include_videos)
            if path == REFERENCE:
                verify_reference(html, files, errors, include_videos)
    for registry, pattern in {
        "assets/procedure-library.js": r"\burl:\s*'([^']+)'",
        "assets/case-articles.js": r'"simulation":\s*"([^"]+)"',
    }.items():
        if PurePosixPath(registry) not in files:
            errors.add(f"Required registry absent: {registry}")
            continue
        for route in re.findall(pattern, (ROOT / registry).read_text()):
            check_link(PurePosixPath("index.html"), route, files, errors, include_videos)
    if errors:
        raise SystemExit("\n".join(sorted(errors)))


def stage(files, destination):
    if destination.exists():
        raise SystemExit(f"Choose a new output directory: {destination}")
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".site-", dir=destination.parent) as temp:
        work = Path(temp) / "site"
        for path in sorted(files):
            target = work / path
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(ROOT / path, target)
        work.rename(destination)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, help="Copy checked runtime files to a new directory.")
    parser.add_argument("--include-videos", action="store_true", help="Include tracked video assets.")
    args = parser.parse_args()
    files = site_files(ROOT, args.include_videos)
    validate(files, args.include_videos)
    print(f"Checked {len(files)} site files, registry routes and the pterional anatomy payload.")
    if args.output:
        destination = args.output.resolve()
        stage(files, destination)
        print(f"Static site: {destination}")


if __name__ == "__main__":
    main()
