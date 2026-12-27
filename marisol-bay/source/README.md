# Marisol Bay

An original open-city game built with three.js. This folder is the source. The playable build sits one level up, in `marisol-bay/`. To update it, run `npm install` and `npm run build` here and copy everything in `dist/` into `marisol-bay/`, replacing the old `assets/` folder.


## Police and story missions pass (Dec 16, evening)

**Police (src/ai/police.js)**
- Patrol cars drive in normal traffic. If one sees you doing over about 62 mph or leaving a crash, it pulls you over: stop and an officer walks up, talks to you and writes a ticket ($150 and up). Drive off and it becomes a chase.
- Dispatch talks over the radio: what the crime was, the street and district, your car's colour and model, which way you're heading, when they lose you and when they give up.
- One star: officers try to arrest you and only draw if you hold or fire a gun. Two stars: they take cover behind their car and aim. Three: they shoot, the helicopter comes and roadblocks with spike strips go up ahead of you. Four: a black tactical van with four armoured officers.
- Hold Y on foot (or tap Hands up) to surrender while police are close. Coming quietly costs 3% of your cash and you keep your gun. Moving cancels it and adds heat.
- When they lose sight they search the area around your last position. Leaving that circle cools things down faster than hiding inside it.

**Story (src/game/missions.js, src/game/cine.js)**
- Eight jobs now: Homecoming, Window Shopping, Express Lane, Quiet Hours (new stealth job), Gilt Edge, Low Tide, Bad Paper (new foot chase) and Keel Key (finale with a boss and a boat chase).
- Each job opens with a letterboxed scene you can skip (E, Enter or Skip), has several stages and checkpoints, and a failed job offers a retry from the last checkpoint.
- Partners (Teo, Gigi, the bank crew) follow you, get in your car and shoot from it.
- Every job ends with a results screen: three goals, accuracy, time and a bronze, silver or gold medal. Finished jobs can be replayed from the phone's Jobs app for a quarter of the pay.
- Older saves are mapped onto the new eight-job order.
