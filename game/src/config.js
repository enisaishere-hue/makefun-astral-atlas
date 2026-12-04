// Astral Atlas — tuning and fiction constants.
// One job: every number the rest of the game balances against lives here,
// so a balance pass touches this file and nothing else.

export const GAME_TITLE = 'ASTRAL ATLAS';
export const GAME_SUBTITLE = 'Survey of the Veyl Sector';
export const SHIP_NAME = 'SS Kestrel';
export const HOME_STATION_NAME = 'Kestrel Anchorage';

// Fixed world seed: the same sector, the same starfield, every run.
export const WORLD_SEED = 20261204;

export const CANVAS_W = 1280;
export const CANVAS_H = 800;

// How far the camera may wander from the ship before it catches up.
export const CAMERA_LERP = 0.08;

// Ship handling.
export const SHIP = {
  radius: 14,
  turnRate: 3.4, // radians per second
  thrustAccel: 150, // world units per second squared
  maxSpeed: 320,
  thrustFuelPerSec: 2.1,
  scanFuelPerSec: 0.25,
  mineFuelPerSec: 0.15,
  dockSpeedMax: 70, // must be slower than this to dock
  dockRadius: 170, // distance from station centre that counts as docked
};

// Star gravity: pull grows near the star, fades far away. Slingshots work.
export const STAR = {
  x: 0,
  y: 0,
  radius: 430,
  gravityStrength: 260000,
  gravityFalloff: 260,
  killRadius: 470, // hull burns inside this
  burnPerSec: 14,
};

// Gas giant scooping: fly inside the ring band, outside the cloud tops.
export const SCOOP = {
  innerRadius: 250,
  outerRadius: 400,
  fuelPerSec: 7,
  heliumPerSec: 0.55,
};

// Survey: every body on the survey list must be scanned, then come home.
export const SURVEY = {
  baseScanRangeBonus: 250, // scan from body radius + this
  baseScanSeconds: 2.4,
  targetCount: 12,
};

// Mining an asteroid rock.
export const MINING = {
  range: 120,
  orePerSecond: 1.4,
  rockOre: 6,
  respawnSeconds: 75,
};

// Money.
export const ECONOMY = {
  orePrice: 6,
  heliumPrice: 25,
  traderTip: 10,
};

export const UPGRADES = [
  { key: '1', id: 'scanner', name: 'Scanner Mk II', cost: 120, desc: '+70% scan range, scans 35% faster' },
  { key: '2', id: 'tank', name: 'Fuel Tank +60', cost: 90, desc: 'Max fuel 100 -> 160' },
  { key: '3', id: 'hull', name: 'Hull Plating +60', cost: 110, desc: 'Max hull 100 -> 160' },
];

// Hazards.
export const FLARE = {
  firstAtSeconds: 95,
  gapMinSeconds: 85,
  gapMaxSeconds: 120,
  warnSeconds: 6,
  activeSeconds: 7,
  hullPerSec: 2.6,
  shieldRadius: 780, // inside this of home station the flare cannot hurt you
};

export const STORM = {
  rockCount: 9,
  rockSpeedMin: 55,
  rockSpeedMax: 110,
  collisionDamage: 8,
};

// Fuel: running dry far from help strands the ship.
export const STRANDED = {
  fuelZeroSpeed: 25, // slower than this with no fuel...
  graceSeconds: 4, // ...for this long, and the survey is over
};

// Colours for the fiction: cold blues, warm amber UI, one accent per resource.
export const PALETTE = {
  spaceTop: '#04060f',
  spaceBottom: '#0a1024',
  starCore: '#ffd9a0',
  starGlow: '#ff9a3c',
  hudPanel: 'rgba(6, 14, 28, 0.78)',
  hudBorder: 'rgba(120, 190, 255, 0.35)',
  hudText: '#cfe8ff',
  hudDim: '#7fa3c8',
  hudAmber: '#ffc46b',
  hudGreen: '#7dffb0',
  hudRed: '#ff6b6b',
  fuel: '#ffb347',
  hull: '#6fe3ff',
  ore: '#d8b36a',
  helium: '#b78cff',
  credits: '#8dff9e',
};
