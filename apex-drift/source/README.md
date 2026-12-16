# APEX DRIFT — Circuit Racing

A browser-based 3D racing game built with **Three.js**, **cannon-es** vehicle physics,
**PeerJS** real-time multiplayer and **Firebase** (Auth + Realtime Database).

Pick one of eight cars, race three laps around a daytime road course against five AI
drivers, or create a room and race friends over a WebRTC mesh. If the host disconnects,
the remaining peers elect a new host and the race continues without a restart.

**Play it:** https://anandhavaradhan.github.io/games/apex-drift/ (online races use PeerJS: share the room code with friends).

This folder is the source. The playable build sits one level up, in `apex-drift/`. To update it, run `npm run build` here and copy everything in `dist/` into `apex-drift/`, replacing the old `assets/` folder.

## Quick start

```bash
npm install
npm run dev
```

The dev server runs on **http://localhost:3000** (bound to `0.0.0.0`).

Open two browser tabs (or two browsers) to test multiplayer:

1. Tab A — *Create room*, share the 5-letter code.
2. Tab B — enter the code, *Join*.
3. Tab A — *Start race*.
4. Close Tab A: Tab B promotes itself to host and keeps racing.

## Controls

| Input | Action |
| --- | --- |
| `W` / `↑` | Throttle |
| `S` / `↓` | Brake / reverse |
| `A` `D` / `←` `→` | Steer |
| `Space` | Handbrake (drift) |
| `Shift` | Nitro |
| `R` | Reset to track |
| `C` | Cycle camera (chase / bonnet / TV trackside / orbit) |
| `Esc` | Pause (solo only) |
| Touch | On-screen steering, gas, brake, drift, nitro and reset (mobile) |

Gamepads are supported (left stick, triggers, A = handbrake, RB = nitro).
On phones and tablets the HUD switches to a touch layout with on-screen controls
and multi-touch support (steer while holding the throttle).

## Features

### Driving
- Four-wheel tyre model: per-wheel load transfer, a slip curve with peak grip and
  fall-off, a friction ellipse (braking and cornering share grip), and different
  grip on asphalt, kerbs, grass and gravel.
- Six-speed automatic gearbox with reverse, engine torque curve, rev limiter and
  aerodynamic drag and downforce. About 0-100 km/h in 4.3 s, 280 km/h top speed,
  about 1.1 g cornering.
- Driving aids (traction control, ABS and stability control) that can be switched
  off in Settings for a looser, harder car.
- Body pitch and roll driven by the real accelerations; handbrake for drifts.
- V8 engine sound built from firing pulses, intake noise, gear-shift dips,
  overrun crackle, tyre squeal, road and wind noise, kerb rumble and impacts.

### Cars
Eight cars, all free, picked in the Garage (the AI drivers race the others):

| Car | Class | Layout | Power |
|---|---|---|---|
| Apex GT | GT | 4.0 V8, rear-wheel drive | about 440 hp |
| Kestrel R | Street | 2.0 turbo four, front-wheel drive | about 320 hp |
| Ridge RS | Street | 2.0 turbo four, all-wheel drive rally car | about 360 hp |
| Vanta S4 | Sport | 4.0 twin-turbo V8, all-wheel drive | about 540 hp |
| Strata RS | Sport | 3.2 straight six, rear-wheel drive | about 395 hp |
| Brawler 66 | GT | 5.8 V8, rear-wheel drive | about 460 hp |
| Vespera V10 | Super | 5.2 V10, all-wheel drive | about 615 hp |
| Ion Halo | Super | two electric motors, all-wheel drive | about 830 hp |

Every car is built as a race car. Each has its own body shape, lights and engine, plus a
full race kit:

- **Aero:** carbon front splitter with fences and stays, two pairs of dive planes,
  louvred vents over the front wheels, wide wheel arches, carbon side skirts with fins,
  a rear diffuser, and a real aerofoil rear wing (swan-neck, upright-mounted or roof-level
  touring wing) with an upper flap, gurney strip and printed endplates.
- **Wheels and brakes:** slick tyres with a scrubbed tread, a coloured compound ring and
  printed sidewalls; centre-lock hubs with a coloured nut, safety pin and valve; slotted,
  drilled discs behind multi-piston calipers.
- **Livery:** an original livery painted onto the bodywork, so dents and repairs carry it:
  twin centre stripes, side sweeps, a door number board with a class tab, the driver's name
  over the window, a roof number, a sun strip, made-up sponsor names, tow arrows, a
  cut-off switch mark and road dirt behind the wheels. Your number comes from your profile,
  and each AI driver has their own.
- **Race hardware:** bonnet pins, tow straps front and rear, a dry-break refuelling valve,
  a TV camera pod with antenna, a rain light and titanium exhaust tips.
- **Cockpit:** a single carbon race seat with a red harness, a full roll cage, a window net,
  a fire extinguisher, an ECU box, a race steering wheel with paddles, buttons and a
  display, a row of shift lights, and a driver whose hands turn the wheel.

All sponsor names and logos are made up for this game. Each car is about 73,000 to 80,000
triangles, merged into about 110 draw calls so it stays smooth on a tablet. Each has its
own torque curve, gearing, weight, grip, aero and engine sound (firing order, burble,
turbo whistle and blow-off; a motor whine for the electric car). The Cockpit camera puts
you in the driver's seat.

### Crashes and racing
- Crash damage in four zones (front, rear, left, right). A hit's closing speed sets
  how much damage it does, so a light tap does nothing and a 50 km/h impact crumples
  the nose. Panels dent where you hit, lights shatter, mirrors and plates fall off,
  bits of glass, carbon and paint scatter, and the splitter or diffuser hangs down.
- Damage changes how the car drives on the "Full" setting, scaled by how hard the hit was:
  - A bent front corner pulls the steering to that side and makes braking pull too.
  - A bent rear corner throws the rear wheel out of line, so the car crabs and can scrape.
  - Each wheel has its own suspension and tyre: hard hits drop the corner, soft or
    bouncing springs, punctures that go flat, and flat tyres that thump, drag and cut grip.
  - A hit engine loses power and top speed, misfires, smokes and can overheat when the
    radiator is damaged; the gearbox can miss shifts; lost aero parts cost downforce.
  - Callouts name each fault as it happens, and the HUD shows a top-down damage map with
    every wheel, the engine, gearbox and temperature.
  - Settings > Crash damage switches between Full, Visual only and Off.
- Cars collide with each other, human rivals included; AI and online cars show
  their damage too.
- Slipstream: follow close behind another car above about 70 km/h for a tow.
- Race callouts for overtakes, lap count, final lap and personal bests, and a
  damage gauge in the HUD.
- Brake discs glow after heavy braking.

### Sound
- Engine with turbo, gear whine, downshift blips and pops, misfires when damaged.
- 3D sound for rival engines with Doppler, crowd noise near the grandstands,
  barrier scraping, crumple and glass-break impacts, all through a generated reverb.
- Phone vibration and gamepad rumble on bumps and crashes (can be switched off).

### Touch controls and driving help
- Larger buttons with wider gaps, sized from the screen and kept clear of notches
  and rounded corners: steering on the left, brake and accelerator on the right
  with nitro and handbrake above them.
- Steering buttons now ease towards full lock instead of snapping, and let go
  quickly, so small corrections are easy on a phone.
- Tilt steering (Settings > Touch steering > Tilt): hold the phone like a wheel.
  It centres itself at the start of each race, and can be reversed.
- Driving help (Settings > Driving help). On phones and tablets it starts on Full:
  the car follows the road and slows itself for corners, and your steering moves
  it across the road to overtake. Steering keeps the car on the road but leaves
  the speed to you. Off is the full simulation.

### World
- Original 1.7 km circuit with wide (18 m) tarmac and gentle, flowing corners
  (the tightest has a radius of about 75 m), kerbs, gravel traps, Armco barriers, tyre walls,
  braking boards, a start-light gantry, grandstands with crowds, a pit building,
  marshal posts and fictional sponsor boards.
- A photographed clear daytime sky (Poly Haven HDRI) as the visible sky and as
  the source of reflections and ambient light, with the sun light placed where
  the sun is in the photo. Soft shadows follow the car; rolling hills, forests
  and distant mountains surround the circuit.
- Sculpted GT car with physically based paint, glass, carbon and rubber, working
  brake lights, steered and spinning wheels with brake calipers.
- ACES tone mapping, gentle bloom, SMAA, a lens vignette and a light speed blur.
- On High: ground-truth ambient occlusion (soft contact shadows under the car and
  where walls meet the ground). On Medium and High: fine film grain and a touch
  of lens colour fringing, so the picture reads like a camera's.
- Showroom shot through a long lens with shallow depth of field, and a TV camera
  mode that follows the race from trackside poles with a zoom lens.
- Photographed, physically based ground surfaces from Poly Haven: cracked
  asphalt on the track, leafy grass on the verges and fields, gravel in the
  run-off areas and exposed-aggregate concrete on the buildings and stands, each
  with colour, normal and roughness maps at real-world scale. A blending shader
  hides the repeat. On top: a rubbered-in racing line and black tyre marks in
  every braking zone.
- Low, medium and high quality levels (phones and tablets start on medium).
- Every model and sound is made in code. The ground photos and the sky are
  CC0 assets listed under Licences. Until they have loaded (or if they can't),
  the game uses code-made asphalt, grass, gravel and concrete and a procedural
  sky, so it is playable straight away.

### Multiplayer
- Inside a shared Claude page the game uses Claude's own live rooms, because the
  page blocks WebRTC. Anyone signed in to Claude whom the page is shared with can
  host or join with the room code. Tested with eight players and a host leaving.
- Anywhere else (a normal web host or `npm run dev`) it uses PeerJS.
- PeerJS WebRTC data channels in a star topology around the host.
- Host broadcasts aggregated race state at 15 Hz; clients stream their car at 20 Hz.
- Remote cars are interpolated with a 110 ms buffer.
- Deterministic PeerJS room ids (`apex-<code>-host`) let players join across browsers
  even without Firebase.
- If the PeerJS cloud broker is unreachable, the game falls back to a BroadcastChannel
  mesh so multiplayer still works across tabs.

### Host migration
- Every peer knows the full roster and each player's priority.
- When the host stops sending state for ~3.2 s, all peers compute the same successor
  (lowest priority), the successor claims the role and broadcasts a `hostClaim`.
- The new host reconnects to every peer, republishes `hostPeerId` to Firebase and
  keeps the race state it already has — no countdown restart.
- Firebase presence uses `onDisconnect().remove()` for the room roster.

### Accounts, stats and currency
- Firebase Authentication (email/password + anonymous) or a local demo backend.
- Player profile stores credits, races, wins, podiums, best lap, distance and the
  number of host migrations survived.
- Race rewards are paid with a Realtime Database transaction; credits unlock paint
  liveries in the garage.

## Firebase setup (optional)

Without configuration the app runs on a local demo backend (localStorage +
BroadcastChannel), so every feature is playable offline.

To enable cloud accounts and rooms:

1. Create a Firebase project and add a **Web** app.
2. Enable **Authentication → Sign-in method → Email/Password** and **Anonymous**.
3. Create a **Realtime Database** (start in test mode for development).
4. Copy `.env.example` to `.env.local` and paste your web config:

```bash
VITE_FIREBASE_CONFIG={"apiKey":"...","authDomain":"...","databaseURL":"...","projectId":"...","storageBucket":"...","messagingSenderId":"...","appId":"..."}
```

5. Restart the dev server. The top bar switches from **Local Demo** to **Firebase Cloud**.

Suggested Realtime Database rules for development:

```json
{
  "rules": {
    "players": {
      "$uid": { ".read": "auth != null && auth.uid === $uid", ".write": "auth != null && auth.uid === $uid" }
    },
    "rooms": {
      ".read": "auth != null",
      ".write": "auth != null"
    }
  }
}
```

> PeerJS uses the public signalling broker (`0.peerjs.com`) and Google STUN. For
> players behind symmetric NATs, add a TURN server to `ICE_SERVERS` in
> `src/net/transport.ts`.

## Licences

| Asset | Source | Licence |
| --- | --- | --- |
| `public/textures/asphalt_*` | Poly Haven, [Asphalt 02](https://polyhaven.com/a/asphalt_02), 2K, resized and re-compressed | CC0 1.0 (public domain) |
| `public/textures/grass_*` | Poly Haven, [Leafy Grass](https://polyhaven.com/a/leafy_grass), 2K, resized and re-compressed | CC0 1.0 (public domain) |
| `public/textures/gravel_*` | Poly Haven, [Gravel Ground 01](https://polyhaven.com/a/gravel_ground_01), 2K, resized and re-compressed | CC0 1.0 (public domain) |
| `public/textures/concrete_*` | Poly Haven, [Concrete Floor 01](https://polyhaven.com/a/concrete_floor_01), 2K, resized, colour toned to grey | CC0 1.0 (public domain) |
| `public/textures/sky_2k_rgbe.png` | Poly Haven, [Kloofendal 43d Clear (Pure Sky)](https://polyhaven.com/a/kloofendal_43d_clear_puresky), 2K HDR, its raw RGBE bytes stored losslessly in a greyscale PNG | CC0 1.0 (public domain) |

Everything else (models, code-made fallback textures, sounds, code) is original to this project.

## Project structure

```
src/
  game/        Three.js scene, track, car model, vehicle physics, AI, camera, FX, audio
  net/         PeerJS/local transports, room session, host election and migration
  backend/     Backend interface, Firebase implementation, local demo implementation
  ui/          Menu, auth, lobby, garage, HUD, results, settings
  store/       Lightweight external store (useSyncExternalStore)
  lib/         Math helpers and canvas-generated textures
```

## Technical notes

- The physics runs at a fixed 60 Hz step with an accumulator; rendering interpolates
  remote cars and smooths the chase camera.
- The car body is kept level (yaw-only) for stable tyre contact on the flat circuit,
  while pitch/roll are applied visually for weight transfer.
- Kerbs, windows, billboards, name tags and the fallback ground textures are
  generated at runtime with Canvas 2D. The photo textures (about 7 MB on Medium,
  11 MB on High) load in the background after the menu appears; Low and Medium
  use 1K maps, High uses 2K colour maps for the road and grass.
- Debug helpers are exposed on `window.__apexGame` and `window.__apexStore` for
  inspection during development.
