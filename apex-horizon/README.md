# Apex Horizon 170

A 3D racing game for Windows and Android, made in Godot 4.5.1: ten cars, five tracks and four kinds of weather, with career progress and online saves. It is too big to play in the browser, so it has no page on the games site.

- **Source:** `source/` holds the whole Godot project of version 1.10.0 and the tools that made its cars, tracks and textures.
- **Downloads:** the Windows and Android versions go on this repository's [Releases](https://github.com/Anandhavaradhan/games/releases) page, under Apex Horizon.

## Build it

On GitHub: open **Actions**, choose **Apex Horizon**, press **Run workflow**, and give it a release name such as `apex-horizon-v1.10.0`. It builds both versions and puts them on the Releases page. With the name left empty it only checks that the game builds.

On a computer: open `source/project.godot` in Godot 4.5.1. The first start imports about 900 MB of pictures and models, which takes a few minutes. Then use Project, Export, with the presets "Windows Desktop" and "Android".

## What is not in here

Files of earlier versions that the game no longer uses: the first car bodies, the older trees, rocks and trackside props, and unused ground pictures. The game builds without them. Where everything else comes from is in `source/LICENSES.md`.
