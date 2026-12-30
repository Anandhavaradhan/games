# Apex Horizon 170 in a browser

`python3 tools/web/build.py OUT` makes a folder that any plain web server can offer: the page, the engine and the game's files.
Needs Godot 4.5.1 with its web templates (`GODOT`), Khronos' `toktx` (`TOKTX`), and Python with numpy, pillow and zstandard.
The project must have been opened or imported once, so `.godot/imported` is there.

| file | what it does |
| --- | --- |
| `build.py` | copies the game, exports it, squeezes everything and cuts it into packs: one to open the game with, one set for each circuit |
| `files.json` | which files each circuit opens; a new picture or shape has to be added here (a browser test names it as missing if not) |
| `shaders.py` | turns the game's shaders into the form the browser's renderer needs |
| `textures.py` | pictures: one small file that becomes the graphics card's own format on any device |
| `simpler.gd` | gives plants and fallen wood simpler shapes for further away |
| `squeeze.py` | shapes, plants and skies: rearranged so gzip makes them small; undone by `page/unpack.js`. Also joins the far plants of several patches, so they are drawn at once |
| `symbols.ttf` | the few arrows and dashes the game's own fonts lack, from DejaVu Sans Bold (free licence, `dejavu-fonts.github.io`) |
| `pck.py` | reads and writes Godot's packs |
| `page/` | the page around the game: loading screen, full screen, keeping the files on the device, Google's login window |
| `page/glfix.js` | corrects the engine's own shaders in the browser: light is added up before it becomes a screen colour, as in the full game |
| `page/glless.js` | remembers what the graphics card already knows and passes on only what changes: about a fifth of the orders are left (`?gl=plain` switches it off) |
| `page/sw.js`, `page/worker.js` | keep the page and the packs on the device, so the second visit needs no internet |
| `page/pics/` | loading pictures, taken in the game |
| `page/licences.txt` | licences of the engine and the fonts, offered beside the game |

The game's side of it is `scripts/web_host.gd` and `scripts/web_pace.gd`; everywhere else `Game.web` marks the few differences.

## What a browser leaves out
The browser draws the tablet's version of the game with Godot's Compatibility renderer: no glow, no blur, no soft contact
shadows, no reflections of the scene in wet roads beyond the sky and the lamps. Grass tufts and pebbles are left out as on
the tablet. Network races need direct connections that a browser doesn't allow.

## Trying it
Offer the folder on `localhost` and open it. `?args=--shot=x --track=t02 --weather=1` and the other test arguments of
`scripts/game.gd` work in the address too. `--flat` leaves the world out, to try the menus, the display and the controls on a
machine with no graphics card.

## Google login
The page opens Google's window with Firebase's own script. The address the game is offered from has to be on the list of
authorised domains of the game's Firebase project, otherwise the game says so and the player goes on as a guest.
