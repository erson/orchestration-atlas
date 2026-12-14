"""Rebuild the Atlas dioramas using a C++20 compiler and ImageMagick 7."""
import argparse
import hashlib
import os
from pathlib import Path
import shutil
from subprocess import run
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parent
SCENES = {"plaza": (1920, 1080), "mobile": (1080, 1920), "mark": (1024, 1024),
          "terminal": (1024, 850)}
BACKGROUNDS = {
    "terminal": "#c2f34b", "desktop": "#a69afb", "swarms": "#ff6a40",
    "loops": "#45e4ce", "tasks": "#ff96c9", "infra": "#ffc843",
    "assistants": "#68c9ff", "resting": "#ffac72", "adjacent": "#8ae59b",
    "projectMap": "#a69afb", "insights": "#c2f34b", "commercial": "#ff9661",
}


def source_hash():
    h = hashlib.sha256()
    for src in sorted([*ROOT.glob("*.hpp"), *ROOT.glob("*.cpp"), ROOT/"render.py"]):
        h.update(src.name.encode() + b"\0" + src.read_text(encoding="utf-8").encode() + b"\0")
    return h.hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=ROOT.parent / "assets/catalog")
    parser.add_argument("--preview", action="store_true")
    parser.add_argument("--if-needed", action="store_true", help="render only when scene sources change")
    parser.add_argument("--only", choices=[*SCENES, "lettering", "covers"])
    options, settings = parser.parse_known_args()
    out = options.out.resolve()
    out.mkdir(exist_ok=True, parents=True)
    stamp = out / "render.sha256"
    expected = [*(out / (name + ".webp") for name in SCENES),
                *(out / (name + ".svg") for name in ("compass", "wordmark", "wordmark-dark")),
                *(out / folder / (name + ".webp") for name in BACKGROUNDS for folder in ("covers", "readme"))]
    if options.if_needed:
        if options.preview or options.only or settings:
            parser.error("--if-needed requires a full default render")
        if (stamp.exists() and stamp.read_text().strip() == source_hash()
                and all(p.exists() and p.stat().st_size for p in expected)):
            print("Artwork matches the C++ sources.")
            return
    convert = shutil.which("magick") or ("convert" if os.name != "nt" else "magick")
    with TemporaryDirectory() as temp:
        work = Path(temp)
        exe = work / ("atlas.exe" if os.name == "nt" else "atlas")
        run([os.environ.get("CXX", "clang++"), "-std=c++20", "-O3",
             ROOT / "atlas.cpp", "-o", exe], check=True, cwd=work)
        if options.only in (None, "lettering"):
            run([exe, "lettering"], check=True, cwd=work)
            for logo in ("wordmark.svg", "wordmark-dark.svg", "compass.svg"):
                (out / logo).write_bytes((work / logo).read_bytes())
        if options.preview:
            settings.extend(["--samples=4", "--ss=1"])
        if options.only in (None, "covers"):
            w, h = (480, 270) if options.preview else (960, 540)
            run([exe, "covers", str(w), str(h)], check=True, cwd=work)
            (out / "covers").mkdir(exist_ok=True)
            (out / "readme").mkdir(exist_ok=True)
            for raw in sorted(work.glob("*.rgba")):
                dest = out / "covers" / (raw.stem + ".webp")
                run([convert, "-size", f"{w}x{h}", "-depth", "8", "rgba:" + raw.name,
                     "-quality", "90", "-define", "webp:alpha-quality=100", dest], cwd=work, check=True)
                print(dest)
                # GitHub Markdown has no CSS backgrounds. Export a second, small
                # print of each plate on the same solid color as the site.
                width = 544 if raw.stem in ("projectMap", "insights", "commercial") else 224
                run([convert, "-size", f"{w}x{h}", "-depth", "8", "rgba:" + raw.name,
                     "-background", BACKGROUNDS[raw.stem], "-alpha", "remove", "-alpha", "off",
                     "-resize", f"{width}x", "-quality", "88", out / "readme" / dest.name],
                    cwd=work, check=True)
        for name, (w,h) in SCENES.items():
            if options.only and name != options.only:
                continue
            if options.preview:
                w, h = w // 2, h // 2
            run([exe, name, str(w), str(h), *settings], check=True, cwd=work)
            dest = out / (name + ".webp")
            run([convert, "-size", f"{w}x{h}", "-depth", "8", f"rgba:{name}.rgba",
                 "-quality", "94", "-define", "webp:alpha-quality=100", dest], cwd=work, check=True)
            print(dest)
    if not options.preview and not options.only and not settings:
        stamp.write_bytes((source_hash() + "\n").encode())


if __name__ == "__main__":
    main()
