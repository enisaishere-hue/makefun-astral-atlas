// Astral Atlas — the sector fighting back.
// One job: solar flares, asteroid storms and the passing trader. Hazards
// run on the seeded clock so a replay sees the same sky at the same time.

import { FLARE, STORM } from './config.js';
import { rngRange } from './random.js';
import { distanceTo } from './physics.js';
import { addLog } from './log.js';

export function makeHazards() {
  return {
    flare: {
      nextAt: FLARE.firstAtSeconds,
      state: 'quiet', // quiet | warning | active
      warnLeft: 0,
      activeLeft: 0,
    },
    storm: { rocks: [], nextAt: 150, active: false },
    trader: { x: 0, y: 0, active: false, t: 0, tipped: false, nextAt: 160 },
  };
}

function scheduleNextFlare(hazards, rng) {
  hazards.flare.nextAt += rngRange(rng, FLARE.gapMinSeconds, FLARE.gapMaxSeconds);
}

// A flare: six seconds of warning, then seven seconds of hard radiation.
// The home station's shield covers ships close to it.
export function updateFlare(game, dt) {
  const { hazards, cargo, ship, sector, log } = game;
  const flare = hazards.flare;
  const rng = game.eventRng;
  if (flare.state === 'quiet') {
    if (game.missionTime >= flare.nextAt) {
      flare.state = 'warning';
      flare.warnLeft = FLARE.warnSeconds;
      addLog(log, 'WARNING — Solar flare building on Veyl. Seek the Anchorage shield.', 'danger');
    }
    return;
  }
  if (flare.state === 'warning') {
    flare.warnLeft -= dt;
    if (flare.warnLeft <= 0) {
      flare.state = 'active';
      flare.activeLeft = FLARE.activeSeconds;
    }
    return;
  }
  // active
  flare.activeLeft -= dt;
  const shielded = distanceTo(ship.x, ship.y, sector.homeStation.x, sector.homeStation.y) < FLARE.shieldRadius;
  if (!shielded && cargo.hull > 0) {
    cargo.hull = Math.max(0, cargo.hull - FLARE.hullPerSec * dt);
  }
  if (flare.activeLeft <= 0) {
    flare.state = 'quiet';
    scheduleNextFlare(hazards, rng);
    addLog(log, 'Flare spent. Veyl settles — for now.', 'info');
  }
}

// A storm: rocks cross the sector on a seeded line. Hitting one hurts.
export function updateStorm(game, dt) {
  const { hazards, ship, cargo, log } = game;
  const storm = hazards.storm;
  if (!storm.active && game.missionTime >= storm.nextAt) {
    const rng = game.eventRng;
    const angle = rng() * Math.PI * 2;
    const sx = Math.cos(angle) * 5600;
    const sy = Math.sin(angle) * 5600;
    const tx = -sx + rngRange(rng, -600, 600);
    const ty = -sy + rngRange(rng, -600, 600);
    storm.rocks = [];
    for (let i = 0; i < STORM.rockCount; i++) {
      storm.rocks.push({
        x: sx + rngRange(rng, -500, 500),
        y: sy + rngRange(rng, -500, 500),
        vx: ((tx - sx) / 5600) * rngRange(rng, STORM.rockSpeedMin, STORM.rockSpeedMax),
        vy: ((ty - sy) / 5600) * rngRange(rng, STORM.rockSpeedMin, STORM.rockSpeedMax),
        radius: rngRange(rng, 14, 30),
        angle: rng() * Math.PI * 2,
      });
    }
    storm.active = true;
    addLog(log, 'ASTEROID STORM crossing the sector — keep clear of the rocks.', 'danger');
  }
  if (!storm.active) return;
  let anyLeft = false;
  for (const rock of storm.rocks) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.angle += dt * 0.4;
    if (Math.abs(rock.x) < 6500 && Math.abs(rock.y) < 6500) anyLeft = true;
    const d = distanceTo(ship.x, ship.y, rock.x, rock.y);
    if (d < rock.radius + ship.radius && !rock.hit) {
      rock.hit = true;
      cargo.hull = Math.max(0, cargo.hull - STORM.collisionDamage);
      ship.vx += ((ship.x - rock.x) / d) * 160;
      ship.vy += ((ship.y - rock.y) / d) * 160;
      addLog(log, `Storm rock struck the hull! −${STORM.collisionDamage} hull.`, 'danger');
    }
  }
  if (!anyLeft) {
    storm.active = false;
    storm.rocks = [];
    storm.nextAt = game.missionTime + rngRange(game.eventRng, 170, 260);
  }
}

// The trader SS Gullwing crosses on its lane and hails the pilot.
export function updateTrader(game, dt) {
  const { hazards, ship, cargo, log, sector } = game;
  const trader = hazards.trader;
  const lane = sector.traderLane;
  if (!trader.active && game.missionTime >= trader.nextAt) {
    trader.active = true;
    trader.t = 0;
    trader.tipped = false;
    addLog(log, 'Trader SS Gullwing is crossing the sector on the long lane.', 'info');
  }
  if (!trader.active) return;
  trader.t += dt / 150; // about 150 seconds a crossing
  trader.x = lane.x1 + (lane.x2 - lane.x1) * trader.t;
  trader.y = lane.y1 + (lane.y2 - lane.y1) * trader.t;
  if (!trader.tipped && trader.t > 0.45 && trader.t < 0.55) {
    const d = distanceTo(ship.x, ship.y, trader.x, trader.y);
    if (d < 600) {
      trader.tipped = true;
      cargo.credits += 10;
      addLog(log, 'Gullwing hailed you: “Charts for the far rim, friend — 10 cr for the trouble.”', 'money');
    }
  }
  if (trader.t >= 1) {
    trader.active = false;
    trader.nextAt = game.missionTime + rngRange(game.eventRng, 140, 220);
  }
}
