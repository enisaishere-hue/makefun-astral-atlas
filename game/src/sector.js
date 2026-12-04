// Astral Atlas — the Veyl sector itself.
// One job: build the whole fixed world from the seed — star, planets, moons,
// the asteroid belt, the derelict, the anomaly, the comet, the home station,
// the starfield and the nebulae. Nothing here moves the ship or scores.

import { WORLD_SEED } from './config.js';
import { mulberry32, rngRange } from './random.js';

// Every survey target is one of these bodies. The names, colours and lore
// are the game's own fiction; nothing here is borrowed from another game.
const BODY_DEFS = [
  {
    id: 'cindral', name: 'Cindral', kind: 'rocky', x: 1150, y: -350, radius: 95,
    color: '#b0703c', dark: '#5e3016', accent: '#e8a56b',
    blurb: 'A rust-red world of basalt mesas. Old lava tubes run under the dust.',
    resource: 'Iron ore seams thread the mesas — rich pickings for a survey crew.',
    detail: 'mesa',
  },
  {
    id: 'thessa', name: 'Thessa', kind: 'desert', x: -1500, y: 900, radius: 120,
    color: '#d9b06a', dark: '#8a6a2e', accent: '#f4dc9a',
    blurb: 'Endless dunes under a pale sky. Something glints in the deep erg.',
    resource: 'Silicate glass fields and buried water ice, worth more than sand.',
    detail: 'dunes',
  },
  {
    id: 'marlowe', name: 'Marlowe', kind: 'gas giant', x: -2600, y: -1400, radius: 210,
    color: '#c98f5f', dark: '#7a4a28', accent: '#ffd9a8',
    blurb: 'A banded giant wearing a bright ring. Its upper air is thick with helium-3.',
    resource: 'Scoop helium-3 from the ring band — fuel and fortune in one pass.',
    detail: 'bands',
    rings: true,
  },
  {
    id: 'ivo', name: 'Ivo', kind: 'ice moon', x: -2280, y: -1120, radius: 55,
    color: '#bfe3f2', dark: '#5f8fa8', accent: '#ffffff',
    blurb: 'Marlowe’s bright moon. Pressure ridges crack a frozen ocean below.',
    resource: 'Subsurface brine pockets — the sector’s cleanest water ice.',
    detail: 'cracks',
  },
  {
    id: 'pell', name: 'Pell', kind: 'ocean', x: 2100, y: 1500, radius: 130,
    color: '#2e7fb8', dark: '#123a5e', accent: '#9fd8ff',
    blurb: 'One unbroken ocean, one green archipelago. Storms walk the water.',
    resource: 'Algal mats bloom with rare organics the labs back home will pay for.',
    detail: 'waves',
  },
  {
    id: 'quorra', name: 'Quorra', kind: 'volcanic', x: 900, y: 2400, radius: 85,
    color: '#8a2f22', dark: '#3d130c', accent: '#ffb347',
    blurb: 'A young world still cooling. Lava lakes glow through the ash haze.',
    resource: 'Fresh basalt flows carry platinum-group metals to the surface.',
    detail: 'lava',
  },
  {
    id: 'nyx', name: 'Nyx', kind: 'frozen dwarf', x: 3800, y: -2200, radius: 60,
    color: '#9fb4d8', dark: '#4a5a78', accent: '#dfe9ff',
    blurb: 'A dim snowball at the sector’s edge. Its craters never see the sun.',
    resource: 'Nitrogen frost and ancient impact metals, undisturbed for eons.',
    detail: 'craters',
  },
  {
    id: 'voss', name: 'Voss', kind: 'barren rock', x: -3800, y: 1900, radius: 70,
    color: '#8d8d94', dark: '#43434a', accent: '#c9c9d4',
    blurb: 'Grey, airless, honest rock. A perfect anchor for a listening post.',
    resource: 'Nickel-iron outcrops, easy to lift once you know where they lie.',
    detail: 'craters',
  },
  {
    id: 'shatter', name: 'The Shatter', kind: 'asteroid belt', x: -700, y: 2600, radius: 420,
    color: '#a89a7a', dark: '#5e5340', accent: '#e8dcc0',
    blurb: 'The remains of a world that never formed. Ore floats here for the taking.',
    resource: 'Mine the drifting rocks — raw ore, straight into the hold.',
    detail: 'belt',
  },
  {
    id: 'lantern', name: 'Hollow Lantern', kind: 'derelict station', x: 3400, y: 800, radius: 70,
    color: '#7a8a99', dark: '#333d47', accent: '#ffd27d',
    blurb: 'A dark station, dead for decades. One beacon still blinks: SOS, on loop.',
    resource: 'Its manifest lists sealed cargo pods — and a captain’s last log.',
    detail: 'station',
  },
  {
    id: 'whisper', name: 'The Whisper', kind: 'anomaly', x: -900, y: -2900, radius: 90,
    color: '#b78cff', dark: '#4a2a7a', accent: '#e3ccff',
    blurb: 'A signal with no source, counting down in prime numbers. It knows you’re here.',
    resource: 'The signal repeats a star chart of a sector nobody has mapped. Yet.',
    detail: 'anomaly',
  },
  {
    id: 'comet', name: 'Ashen Comet', kind: 'comet', x: 500, y: -3600, radius: 55,
    color: '#cfd8e8', dark: '#6a7688', accent: '#ffffff',
    blurb: 'A dirty snowball on a long fall sunward, shedding a pale tail of dust.',
    resource: 'Cometary ice and carbon dust — volatiles the Anchorage pays well for.',
    detail: 'comet',
  },
];

export function buildSector() {
  const rng = mulberry32(WORLD_SEED);

  const starfield = [];
  for (let i = 0; i < 520; i++) {
    starfield.push({
      x: rngRange(rng, -6800, 6800),
      y: rngRange(rng, -6800, 6800),
      size: rngRange(rng, 0.6, 2.4),
      twinkle: rngRange(rng, 0, Math.PI * 2),
      warm: rng() < 0.22,
    });
  }

  const nebulae = [];
  const nebulaColors = ['#1c2f5e', '#3a1c4e', '#123f3a', '#4e2c1c'];
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: rngRange(rng, -5200, 5200),
      y: rngRange(rng, -5200, 5200),
      radius: rngRange(rng, 700, 1500),
      color: nebulaColors[i % nebulaColors.length],
    });
  }

  // Bodies carry their own seeded surface detail so the render can draw
  // craters, bands and cracks that never change between runs.
  const bodies = BODY_DEFS.map((def) => {
    const detailRng = mulberry32(WORLD_SEED + def.name.length * 7919 + def.x);
    const spots = [];
    const spotCount = def.kind === 'gas giant' ? 0 : 14;
    for (let i = 0; i < spotCount; i++) {
      const angle = detailRng() * Math.PI * 2;
      const dist = Math.sqrt(detailRng()) * 0.8;
      spots.push({
        angle,
        dist,
        size: rngRange(detailRng, 0.05, 0.22),
        shade: detailRng() < 0.5 ? 'dark' : 'accent',
      });
    }
    const bands = [];
    if (def.kind === 'gas giant') {
      for (let i = 0; i < 7; i++) bands.push(rngRange(detailRng, -0.9, 0.9));
    }
    return {
      ...def,
      scanned: false,
      scanProgress: 0,
      spin: rngRange(detailRng, 0.02, 0.12),
      angle: rngRange(detailRng, 0, Math.PI * 2),
      spots,
      bands,
    };
  });

  // The asteroid belt: mineable rocks drifting slowly around the belt centre.
  const belt = bodies.find((b) => b.id === 'shatter');
  const rocks = [];
  for (let i = 0; i < 26; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = rngRange(rng, 60, belt.radius);
    rocks.push({
      id: `rock-${i}`,
      x: belt.x + Math.cos(angle) * dist,
      y: belt.y + Math.sin(angle) * dist,
      radius: rngRange(rng, 12, 26),
      ore: 6,
      oreMax: 6,
      angle: rng() * Math.PI * 2,
      spin: rngRange(rng, -0.5, 0.5),
      driftX: rngRange(rng, -4, 4),
      driftY: rngRange(rng, -4, 4),
      respawnIn: 0,
    });
  }

  const homeStation = {
    id: 'home',
    name: 'Kestrel Anchorage',
    x: 520,
    y: 620,
    radius: 46,
    angle: 0,
  };

  return {
    star: { x: 0, y: 0, radius: 430 },
    bodies,
    rocks,
    homeStation,
    starfield,
    nebulae,
    // The trader's lane: a straight crossing the sector, end to end.
    traderLane: { x1: -5200, y1: -3400, x2: 5200, y2: 3400 },
  };
}

// Survey targets are the twelve named bodies, in the order the log lists them.
export function surveyTargets(sector) {
  return sector.bodies;
}

export function bodyById(sector, id) {
  return sector.bodies.find((b) => b.id === id);
}
