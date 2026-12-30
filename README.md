# Games

Play in the browser: https://anandhavaradhan.github.io/games/

| Game | Folder |
|---|---|
| Hollowmere V3 (current), V2 and V1 | `hollowmere-v3/`, `hollowmere-v2/`, `HOLLOWMERE/` |
| Blockhaven V2 (current) and V1 | `blockhaven-v2/`, `blockhaven/` |
| Gravity Drift | `gravity-drift/` |
| Vanguard | `vanguard/` |
| Apex Drift (3D circuit racing; source in `apex-drift/source/`) | `apex-drift/` |
| Ember Dash (3D runner played by hand in front of the camera; source in `ember-dash/source/`; the build is a copy of [ember-dash](https://github.com/Anandhavaradhan/ember-dash)) | `ember-dash/` |
| Apex Horizon 170 (3D racing, in the browser and for Windows and Android; source in `apex-horizon/source/`) | `apex-horizon/` |
| Marisol Bay (open city with story jobs; source in `marisol-bay/source/`) | `marisol-bay/` |
| Tic-Tac-Toe (two players) and Tic-Tac-Toe Traps (practice against the computer) | `tic-tac-toe/`, `tic-tac-toe-traps/` |

## Apps

One app carries the hub page and every game:

- **Android**: [AnandhGames.apk](https://github.com/Anandhavaradhan/games/raw/downloads/AnandhGames.apk)
- **Windows**: [AnandhGames.exe](https://github.com/Anandhavaradhan/games/raw/downloads/AnandhGames.exe) (portable, no installation)

They are built by `.github/workflows/games-apps.yml` from `apps/android` and `apps/desktop` on every change to `main`.
New game folders (any folder with an `index.html`) are included automatically; a `source/` folder inside a game is left out.
Apex Horizon 170 is left out too, because it is about 400 MB: its card opens the website in the browser.
Each app file has to stay under 100 MB to fit on the `downloads` branch.

Games that load libraries from the internet (three.js, Firebase) still need a connection inside the apps.
In the apps, sign in to Hollowmere with email; Google sign-in works on the website and in the separate
Hollowmere V3 Android app (`hollowmere-v3-android/`, built by `.github/workflows/hollowmere-android.yml`).
Ember Dash is played by swiping in the Android app. In the Windows app, playing it by hand needs a connection, because the hand
tracking is fetched from the website (`fromSite` in `apps/desktop/app-config.json`).
