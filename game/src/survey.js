// Astral Atlas — survey, mining and the station economy.
// One job: scanning bodies, mining rocks, scooping helium-3, selling cargo
// and buying upgrades. This is where a discovery becomes a number.

import { SURVEY, MINING, SCOOP, ECONOMY, UPGRADES } from './config.js';
import { distanceTo } from './physics.js';
import { addLog } from './log.js';

export function makeCargo() {
  return {
    fuel: 100,
    fuelMax: 100,
    hull: 100,
    hullMax: 100,
    ore: 0,
    helium: 0,
    credits: 0,
    upgrades: { scanner: false, tank: false, hull: false },
  };
}

export function scanRange(cargo) {
  return SURVEY.baseScanRangeBonus * (cargo.upgrades.scanner ? 1.7 : 1);
}

export function scanSeconds(cargo) {
  return SURVEY.baseScanSeconds * (cargo.upgrades.scanner ? 0.65 : 1);
}

export function surveyedCount(sector) {
  return sector.bodies.filter((b) => b.scanned).length;
}

export function surveyPercent(sector) {
  return Math.round((surveyedCount(sector) / SURVEY.targetCount) * 100);
}

// Nearest unscanned body, for the compass. Null when the survey is done.
export function nearestUnscanned(sector, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const body of sector.bodies) {
    if (body.scanned) continue;
    const d = distanceTo(x, y, body.x, body.y) - body.radius;
    if (d < bestD) {
      bestD = d;
      best = body;
    }
  }
  return best ? { body: best, distance: Math.max(0, Math.round(bestD)) } : null;
}

// Hold-to-scan: returns the body being scanned this tick, or null.
// Completing a scan writes the discovery into the log and the survey count.
export function updateScanning(game, dt, onDiscovered) {
  const { ship, sector, cargo, log } = game;
  let active = null;
  for (const body of sector.bodies) {
    if (body.scanned) continue;
    const d = distanceTo(ship.x, ship.y, body.x, body.y);
    if (d < body.radius + scanRange(cargo)) {
      active = body;
      break;
    }
  }
  game.scanTarget = active;
  if (!active) return;
  if (!game.input.scan) {
    active.scanProgress = Math.max(0, active.scanProgress - dt * 0.4);
    return;
  }
  if (cargo.fuel <= 0) return;
  active.scanProgress += dt / scanSeconds(cargo);
  cargo.fuel = Math.max(0, cargo.fuel - 0.25 * dt);
  if (active.scanProgress >= 1) {
    active.scanned = true;
    active.scanProgress = 1;
    addLog(log, `SURVEYED ${active.name} — ${active.blurb}`, 'discovery');
    addLog(log, `  ${active.resource}`, 'info');
    if (onDiscovered) onDiscovered(active);
  }
}

// Hold-to-mine near a rock in the belt. Returns the rock being mined, or null.
export function updateMining(game, dt, onMined) {
  const { ship, sector, cargo } = game;
  let active = null;
  for (const rock of sector.rocks) {
    if (rock.ore <= 0) continue;
    if (distanceTo(ship.x, ship.y, rock.x, rock.y) < MINING.range + rock.radius) {
      active = rock;
      break;
    }
  }
  game.mineTarget = active;
  if (!active || !game.input.mine || cargo.fuel <= 0) return;
  const gained = MINING.orePerSecond * dt;
  cargo.ore += gained;
  active.ore = Math.max(0, active.ore - gained);
  cargo.fuel = Math.max(0, cargo.fuel - 0.15 * dt);
  if (active.ore <= 0) {
    active.respawnIn = MINING.respawnSeconds;
    if (onMined) onMined(active);
  }
}

// Rocks drift a little and come back after their respawn timer.
export function updateRocks(sector, dt) {
  for (const rock of sector.rocks) {
    rock.x += rock.driftX * dt;
    rock.y += rock.driftY * dt;
    rock.angle += rock.spin * dt;
    if (rock.ore <= 0) {
      rock.respawnIn -= dt;
      if (rock.respawnIn <= 0) rock.ore = rock.oreMax;
    }
  }
}

// Scooping helium-3 and fuel inside Marlowe's ring band.
export function updateScooping(game, dt, onScoop) {
  const { ship, cargo } = game;
  const marlowe = game.sector.bodies.find((b) => b.id === 'marlowe');
  const d = distanceTo(ship.x, ship.y, marlowe.x, marlowe.y);
  const inBand = d > SCOOP.innerRadius && d < SCOOP.outerRadius;
  game.scooping = inBand;
  if (!inBand) return;
  const before = cargo.helium;
  cargo.fuel = Math.min(cargo.fuelMax, cargo.fuel + SCOOP.fuelPerSec * dt);
  cargo.helium = Math.min(40, cargo.helium + SCOOP.heliumPerSec * dt);
  if (Math.floor(cargo.helium) > Math.floor(before) && onScoop) onScoop();
}

// Docked at the home station: refuel, sell cargo, buy upgrades.
export function dockedAtHome(game) {
  const { ship, sector } = game;
  const s = sector.homeStation;
  return distanceTo(ship.x, ship.y, s.x, s.y) < 170;
}

export function updateDocking(game, dt, onDocked) {
  const { ship, cargo, log } = game;
  const wasDocked = game.docked;
  game.docked = dockedAtHome(game);
  if (game.docked) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed < 70) {
      if (cargo.fuel < cargo.fuelMax) {
        cargo.fuel = Math.min(cargo.fuelMax, cargo.fuel + 40 * dt);
      }
      if (!wasDocked && onDocked) onDocked();
    }
  }
}

// Press F while docked: sell everything in the hold.
export function sellCargo(game) {
  const { cargo, log } = game;
  const oreUnits = Math.floor(cargo.ore);
  const heUnits = Math.floor(cargo.helium);
  const earned = oreUnits * ECONOMY.orePrice + heUnits * ECONOMY.heliumPrice;
  if (earned <= 0) {
    addLog(log, 'Hold is empty — nothing to sell at the Anchorage.', 'info');
    return 0;
  }
  cargo.credits += earned;
  cargo.ore -= oreUnits;
  cargo.helium -= heUnits;
  addLog(
    log,
    `Sold ${oreUnits} ore + ${heUnits} helium-3 for ${earned} credits.`,
    'money',
  );
  return earned;
}

// Press 1/2/3 while docked: buy an upgrade.
export function buyUpgrade(game, key) {
  const { cargo, log } = game;
  const up = UPGRADES.find((u) => u.key === key);
  if (!up) return false;
  if (cargo.upgrades[up.id]) {
    addLog(log, `${up.name} is already fitted.`, 'info');
    return false;
  }
  if (cargo.credits < up.cost) {
    addLog(log, `${up.name} costs ${up.cost} cr — you hold ${cargo.credits} cr.`, 'info');
    return false;
  }
  cargo.credits -= up.cost;
  cargo.upgrades[up.id] = true;
  if (up.id === 'tank') {
    cargo.fuelMax += 60;
    cargo.fuel = cargo.fuelMax;
  }
  if (up.id === 'hull') {
    cargo.hullMax += 60;
    cargo.hull = cargo.hullMax;
  }
  addLog(log, `Fitted ${up.name} at the Anchorage. ${up.desc}`, 'money');
  return true;
}
