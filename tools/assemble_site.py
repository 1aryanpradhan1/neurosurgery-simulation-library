#!/usr/bin/env python3
"""Check or stage the static Neurosurgical Simulation Library."""
import argparse
import gzip
from html.parser import HTMLParser
import json
import re
from pathlib import Path, PurePosixPath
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
            ".nojekyll", "_headers", "netlify.toml", "ATTRIBUTION.md", "TRANSFALCINE-ATTRIBUTION.md", "RETROSIGMOID-ATTRIBUTION.md"
        })
        and (include_videos or path.suffix.lower() not in VIDEO_TYPES)
    }


class PageLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.loaders = []
        self.options = {}

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if tag == "script" and urlsplit(attrs.get("src", "")).path.endswith("guide/loader.js"):
            self.loaders.append(attrs)
        if tag == "input" and attrs.get("type") == "radio":
            self.options.setdefault(attrs.get("name"), set()).add(attrs.get("value"))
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


def read_json(path):
    return json.loads((ROOT / path).read_text())


def verify_guide(page, attrs, files, errors, include_videos):
    """Check the same chunk order, payload shapes and optional data as the shared loader."""
    def asset(name):
        check_link(page, name, files, errors, include_videos)
        path = (ROOT / page.parent / name).resolve().relative_to(ROOT)
        if path not in files:
            raise ValueError(f"Missing guide asset {path}")
        return path

    folder = attrs.get("data-asset-dir", "assets")
    asset(attrs.get("data-app", folder + "/app.js"))
    count = int(attrs["data-anatomy-chunks"])
    if not 0 < count <= 999:
        raise ValueError("Invalid anatomy chunk count")
    chunks = [asset(f"{folder}/anatomy-{i:02}.bin") for i in range(1, count + 1)]
    payload = json.loads(gzip.decompress(b"".join((ROOT / f).read_bytes() for f in chunks)))
    if "data-manifest-url" in attrs:
        manifest = read_json(asset(attrs["data-manifest-url"]))
        meshes, expected = payload, manifest["structure_count"]
    else:
        meshes, expected = payload["mesh-data"], int(attrs["data-mesh-count"])
    if not isinstance(meshes, list) or not meshes or len(meshes) != expected:
        raise ValueError(f"Expected {expected} meshes")
    if "data-landmarks" in attrs:
        raw = (ROOT / "assets/pterional-external-landmarks.js").read_text()
        landmarks = json.loads(raw.split("=", 1)[1].strip().removesuffix(";"))
        if len(landmarks) != int(attrs["data-landmarks"]):
            raise ValueError("External landmark count mismatch")
        meshes.extend(landmarks)
    if len({m["id"] for m in meshes}) != len(meshes):
        raise ValueError("Duplicate mesh IDs")
    if "data-teaching" in attrs:
        teaching = read_json(asset(attrs["data-teaching"]))
        for step in teaching["studyGuide"]["steps"].values():
            for figure in step.get("figures", []):
                if figure.get("image"):
                    check_link(page, figure["image"], files, errors, include_videos)
        for video in teaching.get("operativeVideos", {}).values():
            check_link(page, teaching["videoDirectory"] + video["file"], files, errors, include_videos)


def check_registries(files, errors, include_videos, options):
    catalog = read_json("catalog.json")
    names = [name for group in catalog.values() for name in group]
    if len(names) != len(set(names)):
        errors.add("Duplicate procedure name in catalog.json")
    for name, record in read_json("assets/simulations.json").items():
        if name not in names or not record.get("title"):
            errors.add(f"Unlisted or untitled simulation: {name}")
        route = record["url"]
        check_link(PurePosixPath("index.html"), route, files, errors, include_videos)
        inputs = options.get(PurePosixPath(route), {})
        axes = set()
        for label, key, choices in record.get("variants", []):
            values = [value for _, value in choices]
            if not label or not key or key in axes or not values or len(set(values)) != len(values):
                errors.add(f"{name}: invalid or repeated variant {key}")
            axes.add(key)
            if key in inputs and not set(values) <= inputs[key]:
                errors.add(f"{name}: unsupported launch values for {key}")
    raw = (ROOT / "assets/case-articles.js").read_text().strip()
    articles = json.loads(raw.removeprefix("const articles = ").removesuffix(";"))
    seen = set()
    for article in articles:
        pmid = article["pmid"]
        if not isinstance(pmid, str) or not pmid.isdigit() or pmid in seen:
            errors.add(f"Invalid or duplicate PMID: {pmid}")
        seen.add(pmid)
        if article.get("simulation"):
            check_link(PurePosixPath("cases.html"), article["simulation"], files, errors, include_videos)


def validate(files, include_videos):
    errors = set()
    options = {}
    for entry in ("index.html", "procedures.html", "cases.html", "case-simulation.html", "catalog.json", "assets/simulations.json", "assets/case-articles.js", REFERENCE):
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
            # Shunt routes are populated on family changes, only the first pair is in HTML.
            if path.name == "permanent-shunt.html":
                routes = html.partition("const routes={")[2].partition("};")[0]
                parser.options["route"] = set(re.findall(r"^\s*(\w+):\[", routes, re.M))
            options[path] = parser.options
            if path == REFERENCE and len(parser.loaders) != 1:
                errors.add("The Pterional reference requires one shared loader")
            for attrs in parser.loaders:
                try:
                    verify_guide(path, attrs, files, errors, include_videos)
                except (OSError, KeyError, ValueError, IndexError, EOFError, TypeError) as error:
                    errors.add(f"{path}: {error}")
    if not errors:
        check_registries(files, errors, include_videos, options)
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
    print(f"Checked {len(files)} site files, registry routes and shared guide payloads.")
    if args.output:
        destination = args.output.resolve()
        stage(files, destination)
        print(f"Static site: {destination}")


if __name__ == "__main__":
    main()
