# Hollowmere V3 (hollowmere-v3)

A standalone copy of Hollowmere with every update through PR #32 (new house every night, a hunter per floor, reachable embers and memories, the new difficulty ladder, faint first-person camera shake). `hollowmere-v2/` was rolled back to its state before PR #30.

## News inbox
Every change that players will notice (a new legend, a feature, a balance change, a fix they would care about)
adds a notice at the top of `news.js` in the same commit. Players see it under NEWS on the title screen.
Internal work never goes there: admin tools, the keeper's GOD legend, refactors, rules, logging, tests.
Follow the format and id rules at the top of `news.js`; never change or reuse an existing id.

## Difficulty, houses and hunters
- EASY is the classic night: the fixed house (HOUSE_SEED 0) and one hunter that roams every floor (co-op: one per player).
- NORMAL / HARD / NIGHTMARE are PER_FLOOR: a new house each night and one hunter bound to each floor (`M.home`).
  See ONE HUNTER PER FLOOR in index.html: stairs are held by one hunter at a time (STAIRHOLD), the other keeps clear of its landing.
- Solo pages are built for one side of that line; switching across it reloads the page (`diffNeedsNewPage`).
- Embers and memories spawn only on cells reachable from the Heart and outside FURN_CELLS. If you move or add furniture
  or hiding places, update FURN_CELLS as well as `houseKeep`.

## Kept apart from V2
V2 and V3 share one Firebase project. Accounts, usernames, players/, friends and time played are shared.
- Best night: V3 keeps it in `stats.bestTime3`; `stats.bestTime` is V2's and V3 never reads or writes it. An account with no `bestTime3` takes its fastest solo entry on `escapes_v3/` at sign-in (`cloud.myBestEscape`).
- Fastest escapes: V3 posts to and reads `escapes_v3/` (`BOARD` in cloud.js and admin.html). Username renames touch both boards.
- Co-op: multiplayer.js maps `rooms`, `live`, `presence`, `watch` and `invites` to `*_v3` paths, so V2 and V3 players never meet in a room.
- Both rules files (firestore.rules, database.rules.json) are kept identical in hollowmere-v2/ and hollowmere-v3/ and hold the rules for both games. Publish either copy.

## Signed in at once, and offline (KP)
Once signed in on a device, the game opens signed in before Firebase has answered, and solo nights work with no internet. See THE ACCOUNT ON THIS DEVICE in index.html.
- Nothing the game needs to start may come from the web: three.js, the Firebase SDK and the fonts are in `assets/lib/`. cloud.js and multiplayer.js must import the SDK from the same place. The website itself still needs internet to open; the apps carry every file.
- `REC` (localStorage `hollowmere_v3_acct:uid`) holds `save` and `base`, the save as the account last had it. `acctMerge(base,mine,srv)` adds what this device did to what the account holds now. A NEW SAVED FIELD must be handled there as well as in `cleanSave` and `pushOnce`: counts add up, bought things are a union, choices go to whoever changed them.
- Every write of `players/{uid}` goes through `cloudPush` -> `cloud.syncPlayer` (a transaction: read, merge, write). Never `setDoc` progress: offline, Firestore would queue it and later write an old copy over newer progress.
- `stats.sync[device]` marks the last save of each device that landed, so a save whose answer was lost is not counted twice. A write that changes the account and this device together (gifts) must also call `acctShift`.
- Finished nights wait in `REC.out` under ids made on the device. The server's rules did not change.
- `cloudUser` means "an account is open here"; `acctLive()` means Firebase agrees and it may be read or written.
- Test with Google's emulators (firebase-tools 14, project `demo-hollowmere`): cut the connection, lose an answer, two devices at once.

## Dressing (looks only)
The DRESSING block in index.html (search `DRESSING: the house's second pass`) adds trim, beams, rafters, sconces, rugs, doors ajar,
clutter, webs, window shafts, cellar puddles and mist after the house is built. None of it joins the walking graph or blocks a cell.
- Wall-fixed instances go in `TRIMIDX` (wall key -> instance list) and wall groups go through `addDecor`, so `breachWall` hides them.
- It is seeded from `HOUSE.seed`, so co-op players see the same dressing. `DRESS.fx` (shafts, mist) is hidden on LOW quality.
- Wall props use `decorFaceOK` / `decorPlace` (the same rules as the paintings: clear of hiding places, stairs and windows).

## The Hollow (one ghost) and skins
Everyone plays one ghost, THE HOLLOW. The 41 legends in ROSTER are now its SKILLS: learning, equipping (`save.main`),
combining and upgrading work exactly as before, only the vault's words changed. The ghost model never follows the skill:
`myChar()` / `heroChar(skinId)` build it from `SKINS` (search `THE HOLLOW — the one ghost you play`).
- Skins are bought with ether in the vault's SKINS tab. Each changes the look and adds a fixed stat bonus (`b`, [MIGHT,GRACE,WITS,SPIRIT]); `wearSt(c)` = `effSt(c)` + the worn skin's bonus, capped at 100, and is what `computePS` and the vault use. Never for the GOD legend. `save.skins` (owned) and `save.skin` (worn) live in
  the account inside stats; `stats.skins` is only ever added to (arrayUnion in cloud.js). `save.skinPend` keeps a purchase
  on the device until the account has it, like `cmbPend`.
- Co-op state and the watch page send the skin as `sk` next to `lg`; an unknown or missing `sk` draws the default Hollow.
- Skins are collected in order: a skin is for sale only once every skin before it in `SKINS` is owned (`renderSkins`).
- The vault opens on SKINS; SKILLS is the second tab, with the roles and COMBINE as its subtopics.
- Trinket skins (`TSKINS`, near the trinkets): look (`tBody`), flight (`trinketFly`, `thr`) and landing (`trinketLand`, `land`), and power (`pw`: throw range, extra linger, slow, close-range freeze), each skin stronger than the one before (KP). Owned ids share `save.skins` (they start `t_`, listed in `TSKIN_IDS`, which cleanSave needs before TSKINS exists); the one in use is `save.tskin` (stats.tskin). Bought in order too.
- A new skin goes at the end of `SKINS` with a new id; never rename or reuse an id (players own them by id).

## GOD is a skin (admins, and players an admin lends it to)
GOD is no longer in the SKILLS tab. It is the first card in SKINS > THE HOLLOW for admins and lent players (`godSkinCard`, `renderGodSkin`).
Wearing it (`GOD.on`, `godWorn()`) puts the GOD skill on and locks it (`setLegend` only records `save.main`, the vault's equip button is disabled),
draws the Hollow as the last (best) skin in `SKINS` and throws the last (best) `TSKINS` (`mySkin` / `myTSkin`; `ownSkin` / `ownTSkin` are the player's own).
Wearing any other skin, or taking GOD off, goes back to the player's own skin, trinket and skill.
While GOD is worn, every skin and trinket skin dossier has GIVE TO GOD (`godDress`): GOD can wear any of them, owned or not, kept on the device in `hm_glook` (`godLook` / `godTLook`, best by default).
Admins can lend it from admin.html (player drawer, GOD skin: 1 hour, 1 day or 7 days, or take it back). It is stored in `godPass/{uid}` (`until`),
which only admins can write and only that player can read. `godCheck` watches it (`cloud.watchGodPass`) and `godPass` drops it when `until` passes. Never in the news.

## The realistic look (looks only)
Everything here is optional at run time: if `look.js`, `props.js`, `hunter.js` or a file in `assets/` does not load, the older painted surfaces, box furniture and jointed hunter are used.
- `look.js`: the light. `LOOK.bake` works out the light of every flame and window (two bounces) in a worker and keeps it in three small 3D textures that every MeshStandardMaterial reads (`LOOK.patch`). `LOOK.camera` is the camera pass: HDR target, contact shadows, lit air, bloom, auto exposure, AgX curve. `LOOK.air` holds the mist and exposure numbers.
- A new light source must be in `CANDLE_PTS` / `lightSpot` before the light is baked, or it will not light the room.
- `props.js`: furniture. `prop(parent,name,x,y,z,ry,scale,fallback)` places a model from `assets/m/models.json`.
- `hunter.js`: one skinned body hung on the groups made by `buildMonsterPlain`. `animateMonster` still moves the same joints; do not rename or re-parent them, and keep their rest positions.
- `assets/s`: surfaces as `_c` colour, `_n` normal, `_a` (occlusion, roughness, height). `scan(name,colour,fallback)` loads them.
- `govern()` lowers the drawing size, then the camera quality, when frames stay slow. `?pin=1` turns it off for tests.
- Never switch lights off with `visible`; set the intensity to 0. Changing the number of lights rebuilds every shader and the game stutters.
- Sources and licences are in `CREDITS.md`.

## The ghost and the sound (looks and sound only)
- `sound.js` + `assets/a/*.mp3`: real recordings. `SFX.*` keeps its old names and callers; the block after `SFX` swaps each one for a recording once that file has arrived, and the made-up sound plays until then. Wind, rain, breath and drone are `BEDS`.
- Each floor has its own air (`bed0` cellar, `bed1` ground, `bed2` bedrooms, `bed3` attic), `voices` whispers louder as the night goes on, `dread` rises as a hunter nears, `strings` plays in a chase, `title` replaces the made-up menu music under the same MUSIC switch. `BEDS.hush=seconds` makes the house hold its breath: use it before a scare.
- Levels: rooms sit near -30 dBFS and scares near -10, with a limiter after the compressor. Keep that gap; louder rooms make weaker scares.
- The opening story plays recordings too (`rec` in `HMStory.play`). Nothing may cover its voice.
- `haunt.js`: the ghost, a second body (`HUNTER.ghost(phantom)`), not a hunter. She can't touch, reveal, slow or kill anyone, and nothing about her goes to the network. Scenes are generators in `S`; the director in `H.tick` picks them (quiet first, no repeats, never while the hunter hunts or is near). Test one with `?debug=1` and `__hm.HAUNT.play('closer')`.
- JUMPSCARES off: she is never shown, only sounds and failing lights. Easy and co-op: she keeps her distance (no lunge). PHOTOSENSITIVITY reduced: no lightning scene.
- `LOOK.U.uDead0` (hunter) and `uDead1` (ghost) put out the candlelight around them. `LOOK.cand` is how strong candlelight is; the house is meant to be dark enough to need the torch.
- Without `look.js`, `hunter.js` or `sound.js` the older glimpses and `houseScare` run instead.
