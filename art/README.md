# The Commons · Orchestration Atlas

The C++20 program generates the compass and wordmarks, twelve transparent halftone illustrations and four full-color scenes. The standalone HTML preview includes the illustrations, lettering, typefaces and catalog data.

## Files

- `assets/catalog/covers/` holds nine task illustrations, a telescope for the project map, a miniature chart for Insights and a storefront for Commercial. All twelve are 960 × 540 monochrome WebPs.
- `assets/catalog/readme/` contains smaller prints on solid backgrounds for GitHub. The covers command exports these alongside the transparent versions. The lettering command also generates `wordmark-dark.svg` for dark mode.
- `art/press.hpp` contains the original miniature scenes, contour decisions, print screen and accent strokes. The terminal shares the plaza renderer's workstation geometry.

- `assets/catalog/plaza.webp` is the 1920 × 1080 canal square.
- `assets/catalog/mobile.webp` is a 1080 × 1920 composition of three connected terraces. The mobile layout uses a steeper lens and drops the shop.
- `assets/catalog/wordmark.svg` and `compass.svg` are the current signature and browser icon. Edit the outlines, spacing and needle in `art/lettering.hpp`. Both use paths and have no font dependency.
- `assets/catalog/terminal.webp` is a 1024 × 850 workstation with a separate keyboard, a cable, four activity bars and the clock tower's flag.
- `assets/catalog/mark.webp` is the earlier P study, kept as an alternate. The site uses the compass.
- `art/atlas.cpp` contains the scene geometry, orthographic framing, shading, alpha resolve and command line controls.
- `art/atelier.hpp` contains the adapted geometric primitives and rasterizer from [C++ 3D Styles, study 527](https://github.com/petergpt/cpp-3d-styles/tree/839fc738a85513fc7bd14fb36076029e3d6ac89f). The upstream MIT notice is in `art/LICENSE`. The illustrated scenes are original.

## Rebuild

Use Python 3, a C++20 compiler and ImageMagick 7 with WebP enabled. Run from the directory containing `art/`. The script defaults to `clang++`. Set the environment variable `CXX` for another compatible compiler. ImageMagick's `magick` executable must be on PATH.

```sh
python art/render.py --preview --out proofs
python art/render.py --only plaza --out study --azimuth=39 --elevation=32 --sun=-22 --roughness=0.8 --green=148a58 --density=0.4
python art/render.py --only mobile --out study --people=0 --trees=1 --chart=1
python art/render.py --only lettering --out study
python art/render.py --only terminal --out study --azimuth=49
python art/render.py --only covers --out study
python art/render.py
```

The last command replaces all generated images under `assets/catalog`. Use `--out` for experiments. The preview halves scene dimensions and reduces lighting samples. Raw four-channel frames and executables live in a temporary folder. Only the GitHub thumbnails have opaque backgrounds.

## Editing the illustrated covers

Adjust a scene in `press::Plate`, including its camera angles `az` and `el`. The print pass uses its own lighting and three samples per axis. In `press::print`, increase `pitch` for larger dots or `weight` for heavier outlines. The screen angle stays continuous over the object. Surface lighting and contact shadows set the size of each printed dot. Transparent margins let the colors in `scripts/insights.js` show through. After changing the checked-in art, regenerate the HTML with the commands below.

## Art direction

- `Settings` uses degrees for camera azimuth, elevation, sun azimuth (`--sun`) and sun elevation (`--sun-height`). The portrait view adds 9 degrees of elevation and the mark subtracts 6. The renderer refits each scene automatically.
- `--key`, `--ambient` and `--softness` control the direct light, fill and apparent radius of the light. `--samples` sets shadow map count. `--ss` controls supersampling per axis. Increasing these values raises memory use.
- `Paint` assigns independent sRGB hex color and roughness to each material. Smaller roughness gives sharper highlights. `--green` overrides the jade hex color without changing roughness. `--roughness` multiplies the material roughness values. `--density` scales small planting details from 0 to 5.
- Edit `wide()`, `mobile()` or `mark()` to place, add or remove objects. Positions are in model units with +Y up. The same building and pedestrian helpers work on both layouts.

## Data behind the geometry

The illustration records the Atlas snapshot ending 13 December 2026. The four columns share a baseline and scale linearly from left to right. Terminal has 61 projects, Infrastructure 84, Agent swarms 116, and Desktop & web 192. The green portion of the fountain rim represents 438 active projects out of 645 in the index. The amber segment covers the others.

This is a dated illustration. The directory and activity chart follow the daily catalog cache. To update the illustration deliberately, edit `counts` and `activeShare` in `art/atlas.cpp` and the figure caption in `scripts/catalog.html`. After rendering the illustrations, run `python scripts/update.py --render-only` and `python scripts/update.py --check-generated` from the full repository. The stand-alone art package needs no catalog data to render.
