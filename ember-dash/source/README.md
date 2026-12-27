# Ember Dash

A 3D endless runner you play by **moving your hand in front of your camera**.

You are Cinder, a small living ember, running a broken road through the sky. Lanterns catch light as you pass. Behind you comes the Hush, a tide of ink, and every stumble lets it closer.

It is an original game in the three-lane runner genre: its own hero, world, obstacles, music and code.

This folder is the source. The playable build sits one level up, in `ember-dash/`: it is what `npm run site` writes to `build/site`.

## Play

```
npm start
```

Then open <http://localhost:5173>. There is nothing to install. You need Node 18 or newer and a browser with WebGL 2.

| Move | Hand | Keys | Touch |
| --- | --- | --- | --- |
| Change lane | Slide your hand left or right | ← → or A D | Swipe |
| Jump | Lift it quickly | ↑ or W | Swipe up |
| Roll | Drop it quickly | ↓ or S | Swipe down |
| Comet | Close your fist | Space | Tap the ring |

Sit about an arm's length from the camera with light on your hand. The first run starts with a short practice. If your hand leaves the picture the game pauses, and it carries on when you bring it back. After a run, hold a fist to go again. Sensitivity is in the settings. The middle follows your hand slowly, so you can shift in your seat without losing the lanes.

**Privacy:** hand tracking runs inside the page. No picture or video leaves your device. The game loads nothing from other sites.

To play it from the source files, any static **https** site will do. Browsers only allow the camera on https or localhost. For a real website, make the packed version:

```
npm install
npm run site
```

That writes `build/site`: the same game in one small file, with a service worker that keeps a copy, so it opens and plays without internet. It takes 1.2 MB to open, and 18 MB more the first time somebody plays by hand. A new version is fetched in the background and swapped in on the title screen, never during a run. The address in the link preview is `HOME` in `tools/site.mjs`.

## Runners, shop and accounts

There are six runners, each with one knack, plus scarves, trails and gear. Everything is bought with sparks picked up on the road. There is no real money in the game. Prices and effects are all in `src/shop.js`.

Each player has their own purse, wardrobe, goals and two best scores: one for runs played by hand, one for swipes and keys. Older versions kept only one, so the list of players asks once how that run was played. Up to eight can share a device. A save code copies one player to another device.

## Online accounts

People either continue with Google or play as a guest. There are no email passwords, so throwaway addresses can't be used, and `firestore.rules` refuses anyone who didn't sign in with Google. A guest's progress stays on the device, and comes along if they sign in later.

The game never waits for Firebase:

- The device always holds the full account, so the game opens signed in, with or without internet.
- Firebase loads in the background after that. It asks only for players that changed since the last look, and sends only what the server hasn't seen.
- Progress made offline is kept on the device, even if the game is closed. It goes up when the internet returns, or the next time the game is opened with internet.
- Two copies are merged, never overwritten. Each device counts its own sparks, so offline progress on two devices adds up.

Google doesn't allow signing in from a page inside an app, so the Android app uses the phone's own account picker (`GoogleAccount.java`) and passes the result to the page. In a browser, Google's window opens.

### Leaderboards

There are two: the main one for runs played by hand (`leaderboard`), and one for swipes and arrow keys (`swipeboard`). Swipes and keys do nothing during a hand run, so they can't help a score onto the main one. Each shows the 50 best runs, and your own place if you're further down. Each Google account has one row on each, for its best player there, and only after choosing to join. A row holds the player's name, runner and score, and never the email. The last lists are kept on the device. A record set offline goes up with the rest of the progress.

Scores are counted on the player's own device, so someone determined can send a false one. `firestore.rules` refuses impossible values and stops anyone from touching another person's row. To take someone off, delete their document in `leaderboard` and `swipeboard`. To keep them off, first add an empty document with the same id in a collection called `blocked`.

### Setting up Firebase

The free Spark plan is enough.

1. In the [Firebase console](https://console.firebase.google.com), create a project. Google Analytics isn't needed.
2. Under **Security > Authentication > Sign-in method**, turn on **Google**. Leave everything else off.
3. Under **Databases & Storage > Firestore**, create a Standard edition database. Keep the name `(default)` and start in **production mode**. On its **Rules** tab, paste in `firestore.rules` and publish it.
4. In **Project settings > Your apps**, add an **Android** app with the package name `com.emberdash.game` and this SHA-1, which belongs to `android/shared.keystore`:
   `C6:1B:95:D7:65:56:5F:EE:4E:F1:6F:46:79:16:15:10:FB:BE:63:D0`
5. In the same place, add a **web** app (`</>`). Copy its `firebaseConfig` values into `src/firebase-config.js`.
6. Under **Authentication > Sign-in method > Google > Web SDK configuration**, copy the **Web client ID** into `webClientId` in the same file.

None of these values are secret. If you sign the app with another key, or the Play Store signs it for you, add that key's SHA-1 in step 4 too.

`firebase.json` is ready for `firebase deploy`, which publishes the rules and puts the browser version on Firebase Hosting. For any other web address, add it under **Authentication > Settings > Authorized domains**.

## Android app

`android/` holds the app. It shows the same game, but the camera and hand tracking are native code, which avoids the browser's camera delay. If that can't run on a phone, it uses the browser's way.

```
cd android
gradle :app:assembleRelease
```

You need JDK 17 or newer and the Android SDK (platform 35). The app lands in `android/app/build/outputs/apk/release/`. It needs Android 7 or newer and asks only for the camera. It can also vibrate, which needs no asking. It uses the internet only for accounts: `MainActivity` lets the page reach Firebase and nothing else.

The key that signs the app, `shared.keystore`, is not in this public copy. To build the app, put a key of your own there first:

```
keytool -genkeypair -keystore android/shared.keystore -alias androiddebugkey -storepass android -keypass android -keyalg RSA -validity 10000 -dname "CN=Android Debug"
```

An app signed with your own key doesn't install over the original one, and for Google sign-in its SHA-1 has to be added in Firebase (step 4 above).

## How it plays

- **Sparks** score points and charge the comet. A comet smashes through everything for a few seconds.
- **Three flames** of health. Fifty sparks, or a bundle of kindling, relight one.
- Rows passed without a hit raise the multiplier, up to ×6.
- **Lodestone** pulls sparks in, **Twin flame** doubles points, **Glass bell** blocks one hit, the **kite** flies you over everything, and a **bloom** throws you into the air.
- Ramps lead up to raised **walkways**, with sparks along the top.
- Five lands follow each other: Apricot Terraces, Jade Monsoon, Plum Night, Frostlight Pass and Coral Shallows. Each has its own plants, light and tune.
- Three **goals** at a time pay sparks. They never run out: each list gets harder as you go.
- During a run you see the next score to pass: the players ahead of you on the leaderboard you last saw, and your own best.
- The settings hold music and effects volume, hand sensitivity, graphics (automatic, smoothest or prettiest) and vibration. On automatic, a slow device draws fewer leaves, a smaller picture and simpler shadows until it runs smoothly.
- Teal arrows on an obstacle mean jump. Pink arrows mean roll.

## Code

| File | What it does |
| --- | --- |
| `src/sim.js` | The rules and the road generator, with no graphics |
| `src/gesture.js` | Turns hand landmarks into moves |
| `src/tracker.js`, `src/hand-worker.js` | Camera and hand tracking, off the main thread |
| `src/native-tracker.js` | Talks to the native camera in the Android app |
| `src/shop.js` | What can be bought, and what it does |
| `src/goals.js` | The goals, and how far along a player is |
| `src/save.js` | Accounts, save codes and safe merging of two copies |
| `src/cloud.js` | Online accounts: staying signed in, checking for changes, and working offline |
| `src/google.js` | Asks the phone for a Google account, in the Android app |
| `src/firebase-config.js`, `firestore.rules` | Which Firebase project to use, and who may read what |
| `src/screens.js` | The shop, the list of players and the leaderboards |
| `src/view/` | World, plants (`flora.js`), runners, obstacles (`props.js`), particles and camera. Every shape is made in code; there are no model files |
| `src/audio.js` | Generated music and sound effects |
| `src/main.js`, `src/ui.js` | Screens, input and the game loop |
| `src/offline.js`, `site/`, `tools/site.mjs` | The website: packing it, playing it offline, updating it |

`npm test` checks the gesture reader at 15, 30 and 60 frames per second, and sends a perfect player down 60 random roads to prove that each can be finished without a hit.

## Bundled libraries

[three.js](https://threejs.org) (MIT), [MediaPipe Tasks Vision](https://github.com/google-ai-edge/mediapipe) 0.10.21 and its hand model (Apache 2.0), and the Grandstander font (OFL). Licences sit beside each in `vendor/`. This MediaPipe version is pinned on purpose: newer ones send usage metrics to Google. The Android library has a usage reporter too, and the app's manifest removes it.

`vendor/firebase/firebase.js` is the [Firebase JavaScript SDK](https://github.com/firebase/firebase-js-sdk) 13.5.1 (Apache 2.0), cut down to Google sign-in and Firestore Lite and bundled with esbuild.
