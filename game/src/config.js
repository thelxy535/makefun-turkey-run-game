// Turkey Run — The Great Escape: every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 600 };

/** Fixed simulation step, in seconds: 60 updates a second at any display rate. */
export const STEP = 1 / 60;

/** How far the turkey has to run, in metres, to escape the kitchen for good. */
export const ESCAPE_DISTANCE = 1200;

/** The turkey: a runner, not a dodger. It stays near x=220 while the world scrolls. */
export const TURKEY = {
  x: 220,
  width: 64,
  height: 74,
  standHeight: 74,
  slideHeight: 40,
  gravity: 2600,
  jumpVelocity: -920,
  doubleJumpVelocity: -780,
  slideSeconds: 0.55,
  dashSeconds: 0.35,
  dashCooldown: 2.5,
  dashMultiplier: 1.65,
  invulnerableSeconds: 1.3,
};

/** The farmer chasing from behind. `gap` is 0..100: 100 means far behind, 0 means caught. */
export const FARMER = {
  startGap: 70,
  hitLoss: 26,
  cornGain: 6,
  drainPerSecond: 0.9,
  catchDistance: 0,
};

export const LIVES = 3;

export const SPEED = {
  start: 380,
  perMetre: 0.28,
  max: 760,
};

/** Metres per zone: the farmyard, the barn yard, then the kitchen. */
export const ZONES = [
  { name: 'FARMYARD', until: 400 },
  { name: 'BARN YARD', until: 800 },
  { name: 'KITCHEN', until: ESCAPE_DISTANCE },
];

/** Obstacles. `h` is the height above the ground; `slide` ones must be slid under. */
export const OBSTACLES = {
  fence: { width: 34, height: 78, slide: false, score: 5 },
  bale: { width: 92, height: 62, slide: false, score: 5 },
  branch: { width: 90, height: 34, top: 62, slide: true, score: 8 },
  pumpkin: { width: 56, height: 56, slide: false, score: 8, rolls: true },
  oven: { width: 96, height: 128, slide: false, score: 10 },
  knife: { width: 30, height: 150, slide: false, score: 12 },
};

/** Pickups: corn feeds the gap, a feather is a shield, pie is a rare extra life. */
export const PICKUPS = {
  corn: { size: 30, points: 10 },
  feather: { size: 34, points: 25 },
  pie: { size: 36, points: 50 },
};

export const SPAWN = {
  minGapPx: 340,
  maxGapPx: 620,
  cornChance: 0.55,
  featherChance: 0.12,
  pieChance: 0.05,
};

/** How many moving things can exist at once; the pool is allocated once, at boot. */
export const POOL_SIZE = 96;

export const PALETTE = {
  // Farmyard: golden autumn morning.
  farmSky: ['#f7c873', '#f2a65a'],
  farmGround: '#8a5a2b',
  farmGrass: '#7da23c',
  // Barn yard: dusky orange evening.
  barnSky: ['#e07840', '#b64a2e'],
  barnGround: '#6b3a22',
  barnGrass: '#5d7a2e',
  // Kitchen: warm lamplit interior.
  kitchenSky: ['#c96f4a', '#8e3b2f'],
  kitchenGround: '#7a4a30',
  kitchenGrass: '#a9805a',
  turkeyBody: '#8a5230',
  turkeyTail: ['#b4552d', '#d2691e', '#e8a33c', '#c97b2e'],
  turkeyHead: '#f2ead8',
  turkeyWattle: '#e5534b',
  turkeyBeak: '#f2a33c',
  farmerOveralls: '#3b5bdb',
  farmerShirt: '#e03131',
  farmerSkin: '#f2c79b',
  farmerHat: '#8a5a2b',
  knifeBlade: '#d7dce3',
  knifeHandle: '#5c3a1e',
  ovenBody: '#4a4a52',
  ovenFire: '#ff9f1c',
  corn: '#f2c94c',
  feather: '#ffd43b',
  pie: '#e8590c',
  panel: 'rgba(32, 20, 12, 0.88)',
  text: '#fff3d6',
  muted: '#d9b48a',
  danger: '#ff6b6b',
  good: '#94d82d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'turkey-run.best';
