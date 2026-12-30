# Apex Horizon 170

A 3D racing game made in Godot 4.5.1: ten cars, five tracks and four kinds of weather, with career progress and online saves. It runs in the browser, on Windows and on Android.

- **Play in the browser:** https://anandhavaradhan.github.io/games/apex-horizon/
- **Source:** `source/` holds the whole Godot project of version 1.11.0, the browser version included, and the tools that made its cars, tracks and textures.
- **Downloads:** the Windows and Android versions go on this repository's [Releases](https://github.com/Anandhavaradhan/games/releases) page, under Apex Horizon.

## In the browser

The first visit loads about 40 MB, and each track 61 to 92 MB the first time it is picked. The files stay on the device, so later visits load nothing again and the game opens without internet. It is played with touch buttons or with the keyboard. The browser version draws the tablet's picture without glow, motion blur and small grass, and has no races over Wi-Fi.

The files beside this one are the built browser version. `source/tools/web/README.md` says how they are made. The licences of the engine and the fonts are in `licences.txt`.

## Build the Windows and Android versions

On GitHub: open **Actions**, choose **Apex Horizon**, press **Run workflow**, and give it a release name such as `apex-horizon-v1.11.0`. It builds both versions and puts them on the Releases page. With the name left empty it only checks that the game builds.

On a computer: open `source/project.godot` in Godot 4.5.1. The first start imports about 900 MB of pictures and models, which takes a few minutes. Then use Project, Export, with the presets "Windows Desktop" and "Android".

## What is not in here

Files of earlier versions that the game no longer uses: the first car bodies, the older trees, rocks and trackside props, and unused ground pictures. The game builds without them. Where everything else comes from is in `source/LICENSES.md`.
