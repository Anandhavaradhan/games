// What can be bought, and what it does to a run. Everything is paid for with
// sparks collected on the road. No DOM here, so it can be tested in Node.

export const RUNNERS = [
  { id: 'cinder', name: 'Cinder', price: 0, text: 'A living ember. Steady, warm and ready for anything.' },
  { id: 'pip', name: 'Pip', price: 500, text: 'A firefly with a long reach. Sparks drift in from the lane beside you.', gear: { pull: 3 } },
  { id: 'tuff', name: 'Tuff', price: 900, text: 'A mossy stone that mends. A lost flame comes back after 30 sparks, not 50.', gear: { mend: 30 } },
  { id: 'wick', name: 'Wick', price: 1400, text: 'A paper lantern that holds its glow. Power-ups last 40% longer.', gear: { stretch: 1.4 } },
  { id: 'squall', name: 'Squall', price: 2000, text: 'A very small storm. The comet is ready after 54 sparks, not 72.', gear: { sparks: 54 } },
  { id: 'rime', name: 'Rime', price: 2800, text: 'An ice crystal with a cold fire. The comet burns for 6 seconds, not 4.5.', gear: { comet: 6 } },
];

// `colours` run from the neck to the tip.
export const SCARVES = [
  { id: 'coral', name: 'Coral', price: 0, colours: ['#ff6a55', '#ff8a68'], text: 'The one you set out with.' },
  { id: 'tidewater', name: 'Tidewater', price: 150, colours: ['#127a86', '#5ff0d4'], text: 'Deep teal that lightens to foam.' },
  { id: 'marigold', name: 'Marigold', price: 150, colours: ['#ff9d1c', '#ffe86b'], text: 'Bright enough to be seen from the next island.' },
  { id: 'damson', name: 'Damson', price: 200, colours: ['#5b2a86', '#e06bd0'], text: 'Dark plum with a pink edge.' },
  { id: 'candy', name: 'Candy stripe', price: 350, colours: ['#ff3f6e', '#fff6e6'], stripes: true, text: 'Stripes all the way down.' },
  { id: 'glacier', name: 'Glacier', price: 250, colours: ['#2f7fd6', '#e6fbff'], text: 'Cold blue that fades to frost.' },
  { id: 'bumble', name: 'Bumble', price: 450, colours: ['#ffc21c', '#2b1636'], stripes: true, text: 'Yellow and black, for the busy.' },
  { id: 'aurora', name: 'Aurora', price: 700, colours: ['#4df0d0', '#a06bff'], shift: true, text: 'Never the same colour twice.' },
];

export const TRAILS = [
  { id: 'embers', name: 'Embers', price: 0, colours: ['#ff7a2e', '#ffc04a'], text: 'What every runner leaves behind.' },
  { id: 'petals', name: 'Petals', price: 250, colours: ['#ff8fb4', '#ffd3e0', '#ff5f93'], size: 1.5, fall: 1.6, life: 0.9, text: 'Blossom that drifts down after you.' },
  { id: 'snow', name: 'Snowfall', price: 350, colours: ['#ffffff', '#bfeaff', '#8fd4ff'], size: 1.1, fall: 2.4, life: 1, text: 'Leaves a little winter on the road.' },
  { id: 'stardust', name: 'Stardust', price: 500, colours: ['#fff3a8', '#9fd0ff', '#ffffff'], size: 0.8, fall: 0, life: 1.1, rate: 1.7, text: 'Fine, bright and slow to fade.' },
  { id: 'leaves', name: 'Fallen leaves', price: 400, colours: ['#ffb52e', '#f2452f', '#b5531c'], size: 1.5, fall: 1.2, life: 1, text: 'It is always autumn just behind you.' },
  { id: 'bubbles', name: 'Bubbles', price: 600, colours: ['#9ff5ff', '#ffffff', '#d6c4ff'], size: 1.7, fall: -1.8, life: 1.2, text: 'They float up and pop.' },
  { id: 'prism', name: 'Prism', price: 900, colours: ['#ff4d6d', '#ffb52e', '#f8ff5c', '#4df0a0', '#4db8ff', '#b06bff'], size: 1.2, fall: -0.6, life: 0.9, rate: 1.6, text: 'Every colour at once.' },
];

// Used up, one for each run it is packed for.
export const BOOSTS = [
  { id: 'bell', name: 'Glass bell', price: 60, text: 'Start a run with a bell that takes one hit for you.' },
  { id: 'jar', name: 'Comet in a jar', price: 80, text: 'Start a run with the comet ready to go.' },
  { id: 'start', name: 'Kite in a bag', price: 100, text: 'Start a run in the air, with a line of sparks to follow.' },
  { id: 'wind', name: 'Second wind', price: 150, text: 'When your last flame goes out, two light again. Only used up when it saves you.' },
];

// Kept for good. `prices` has one entry for each level.
export const UPGRADES = [
  { id: 'lodestone', name: 'Stronger lodestone', prices: [200, 400, 800, 1600], text: 'The lodestone pulls sparks for 2 more seconds a level.' },
  { id: 'twin', name: 'Longer twin flame', prices: [200, 400, 800, 1600], text: 'Double points last 2.5 more seconds a level.' },
  { id: 'kite', name: 'Longer kite', prices: [250, 500, 1000], text: 'The kite carries you for 1 more second a level.' },
  { id: 'luck', name: 'Lucky road', prices: [300, 600, 1200], text: 'Power-ups turn up more often.' },
];

export const SHELVES = { runner: RUNNERS, scarf: SCARVES, trail: TRAILS, boost: BOOSTS, upgrade: UPGRADES };
export const find = (shelf, id) => SHELVES[shelf].find((g) => g.id === id);

// The rules for one run: the runner's knack plus every upgrade.
export function gearFor({ runner = 'cinder', levels = {} } = {}) {
  const { stretch = 1, ...knack } = find('runner', runner)?.gear ?? {};
  return {
    ...knack,
    power: { lodestone: (9 + 2 * (levels.lodestone ?? 0)) * stretch, twin: (10 + 2.5 * (levels.twin ?? 0)) * stretch, kite: (5 + (levels.kite ?? 0)) * stretch },
    luck: 0.85 ** (levels.luck ?? 0),
  };
}
