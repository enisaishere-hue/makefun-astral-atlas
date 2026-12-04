// Astral Atlas — the game itself, wired together.
// One job: own the state machine (title / playing / paused / won / lost),
// run the fixed loop, and connect input, physics, survey, hazards, audio
// and render. Everything specific lives in the module that owns it.

import { CANVAS_W, CANVAS_H, WORLD_SEED, SHIP, STAR, STRANDED, CAMERA_LERP } from './config.js';
import { mulberry32 } from './random.js';
import { buildSector } from './sector.js';
import { makeShip, updateShip, shipSpeed, collideWithBody, collideWithStation, distanceToStar, distanceTo } from './physics.js';
import { makeInput, attachInput, clearPressed } from './input.js';
import { makeLog, addLog } from './log.js';
import { makeCargo, updateScanning, updateMining, updateRocks, updateScooping, updateDocking, sellCargo, buyUpgrade, surveyPercent, surveyedCount } from './survey.js';
import { makeHazards, updateFlare, updateStorm, updateTrader } from './hazards.js';
import { makeAudio, unlockAudio, setThrustSound, playScanTick, playDiscovery, playDock, playSell, playAlarm, playMine, playFlareWarning, playExplosion, toggleMute } from './audio.js';
import { drawFrame } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function freshGame() {
  const sector = buildSector();
  return {
    phase: 'title',
    sector,
    ship: makeShip(700, 800),
    cargo: makeCargo(),
    log: makeLog(),
    input: makeInput(),
    hazards: makeHazards(),
    audio: makeAudio(),
    particles: [],
    camera: { x: 700, y: 800 },
    missionTime: 0,
    renderTime: 0,
    docked: false,
    scanTarget: null,
    mineTarget: null,
    scooping: false,
    loseReason: null,
    strandedTimer: 0,
    lastBumpAt: -10,
    lastAlarmAt: -10,
    lastScanTickAt: -10,
    eventRng: mulberry32(WORLD_SEED + 555),
    shotReady: false,
    frozen: false,
  };
}

let game = freshGame();
attachInput(game.input, canvas);

function startRun() {
  const keepInput = game.input;
  const keepShot = new URLSearchParams(window.location.search).get('shot');
  game = freshGame();
  game.input = keepInput;
  game.phase = 'playing';
  game.missionTime = 0;
  addLog(game.log, 'SS Kestrel launched from Kestrel Anchorage. Survey the Veyl sector.', 'system');
  addLog(game.log, 'Scan 12 targets, then come home. Watch your fuel.', 'system');
  unlockAudio(game.audio);
  if (keepShot) applyShot(game, keepShot);
}

function spawnThrustParticles(dt) {
  const ship = game.ship;
  if (!ship.thrusting) return;
  for (let i = 0; i < 2; i++) {
    game.particles.push({
      x: ship.x - Math.cos(ship.angle) * 16 + (Math.random() - 0.5) * 6,
      y: ship.y - Math.sin(ship.angle) * 16 + (Math.random() - 0.5) * 6,
      vx: -Math.cos(ship.angle) * 60 + (Math.random() - 0.5) * 30,
      vy: -Math.sin(ship.angle) * 60 + (Math.random() - 0.5) * 30,
      life: 0.45,
      maxLife: 0.45,
      size: 2.5,
      color: '#ffb347',
    });
  }
}

function updateParticles(dt) {
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  if (game.particles.length > 400) game.particles.splice(0, game.particles.length - 400);
}

function burstExplosion() {
  for (let i = 0; i < 60; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 160;
    game.particles.push({
      x: game.ship.x,
      y: game.ship.y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.9,
      maxLife: 0.9,
      size: 3,
      color: i % 2 ? '#ff6b6b' : '#ffc46b',
    });
  }
}

function updatePlaying(dt) {
  const { input, ship, cargo } = game;
  game.missionTime += dt;

  // Steering and thrust, with fuel as the price of every burn. No fuel means
  // no thrust — and a dead ship sheds speed to the dust until it strands.
  const drive = {
    thrust: input.thrust && cargo.fuel > 0,
    turnLeft: input.turnLeft,
    turnRight: input.turnRight,
  };
  updateShip(ship, drive, dt);
  if (ship.thrusting) {
    cargo.fuel = Math.max(0, cargo.fuel - SHIP.thrustFuelPerSec * dt);
    spawnThrustParticles(dt);
  }
  if (cargo.fuel <= 0) {
    const drag = Math.pow(0.45, dt);
    ship.vx *= drag;
    ship.vy *= drag;
  }
  setThrustSound(game.audio, ship.thrusting);

  // The star burns ships that fly too close.
  const dStar = distanceToStar(ship.x, ship.y);
  if (dStar < STAR.killRadius) {
    cargo.hull = Math.max(0, cargo.hull - STAR.burnPerSec * dt);
    if (game.missionTime - game.lastAlarmAt > 3) {
      game.lastAlarmAt = game.missionTime;
      addLog(game.log, 'WARNING — Too close to Veyl! Hull burning!', 'danger');
      playAlarm(game.audio);
    }
  }

  // Bumping a world hurts, harder the faster you hit it.
  for (const body of game.sector.bodies) {
    if (body.kind === 'anomaly') continue; // the Whisper has no surface to hit
    if (body.kind === 'asteroid belt') continue; // the Shatter is a diffuse cloud, not a wall
    if (collideWithBody(ship, body)) {
      const speed = shipSpeed(ship);
      if (speed > 140 && game.missionTime - game.lastBumpAt > 1) {
        game.lastBumpAt = game.missionTime;
        const dmg = Math.min(12, Math.round((speed - 140) / 12));
        cargo.hull = Math.max(0, cargo.hull - dmg);
        addLog(game.log, `Hull scrape on ${body.name} — −${dmg} hull.`, 'danger');
        playAlarm(game.audio);
      }
    }
  }
  collideWithStation(ship, game.sector.homeStation);

  // Survey, mining, scooping, docking.
  updateScanning(game, dt, (body) => {
    playDiscovery(game.audio);
  });
  if (game.scanTarget && input.scan && game.missionTime - game.lastScanTickAt > 0.25) {
    game.lastScanTickAt = game.missionTime;
    playScanTick(game.audio);
  }
  updateMining(game, dt, (rock) => {
    addLog(game.log, 'Rock depleted — its ore is in the hold now.', 'info');
    playMine(game.audio);
  });
  updateRocks(game.sector, dt);
  updateScooping(game, dt, () => {
    if (game.missionTime - game.lastScanTickAt > 1) {
      game.lastScanTickAt = game.missionTime;
      addLog(game.log, 'Scooping helium-3 from Marlowe’s rings.', 'info');
    }
  });
  updateDocking(game, dt, () => {
    playDock(game.audio);
    addLog(game.log, 'Docked at Kestrel Anchorage. Fuel refilling — F sells cargo.', 'info');
  });

  // Docked actions, on the press edge only.
  if (game.docked && input.pressed.interact) {
    if (sellCargo(game) > 0) playSell(game.audio);
  }
  if (game.docked && input.pressed.upgrade) {
    if (buyUpgrade(game, input.upgradeKey)) playSell(game.audio);
  }

  // Hazards and the trader.
  const flareBefore = game.hazards.flare.state;
  updateFlare(game, dt);
  if (flareBefore === 'quiet' && game.hazards.flare.state === 'warning') playFlareWarning(game.audio);
  updateStorm(game, dt);
  updateTrader(game, dt);

  // Low-fuel alarm, at most once every five seconds.
  if (cargo.fuel < 20 && cargo.fuel > 0 && game.missionTime - game.lastAlarmAt > 5) {
    game.lastAlarmAt = game.missionTime;
    addLog(game.log, 'Fuel low. Anchorage refuel or Marlowe scoop — choose now.', 'danger');
    playAlarm(game.audio);
  }

  // Stranded: no fuel, barely moving, far from help.
  if (cargo.fuel <= 0 && shipSpeed(ship) < STRANDED.fuelZeroSpeed && !game.docked) {
    game.strandedTimer += dt;
    if (game.strandedTimer >= STRANDED.graceSeconds) endRun('lost', 'stranded');
  } else {
    game.strandedTimer = 0;
  }

  // Win: survey done, and the Kestrel is home.
  if (surveyedCount(game.sector) >= 12 && game.docked) {
    addLog(game.log, 'Survey complete. The Veyl sector is mapped — welcome home, pilot.', 'discovery');
    endRun('won');
  }

  // Hull gone.
  if (cargo.hull <= 0) {
    burstExplosion();
    playExplosion(game.audio);
    endRun('lost', 'hull');
  }

  updateParticles(dt);

  // Camera chases the ship, smoothly.
  game.camera.x += (ship.x - game.camera.x) * CAMERA_LERP;
  game.camera.y += (ship.y - game.camera.y) * CAMERA_LERP;
}

function endRun(phase, reason) {
  game.phase = phase;
  game.loseReason = reason || null;
  setThrustSound(game.audio, false);
}

function update(dt) {
  game.renderTime += dt;
  const input = game.input;

  if (input.pressed.mute) {
    const muted = toggleMute(game.audio);
    addLog(game.log, muted ? 'Sound muted.' : 'Sound on.', 'system');
  }

  if (game.phase === 'title') {
    if (input.pressed.confirm || input.clicked) startRun();
    return;
  }
  if (game.phase === 'playing') {
    if (input.pressed.pause) {
      game.phase = 'paused';
      setThrustSound(game.audio, false);
      return;
    }
    if (input.pressed.restart) {
      startRun();
      return;
    }
    updatePlaying(dt);
    return;
  }
  if (game.phase === 'paused') {
    if (input.pressed.pause) game.phase = 'playing';
    if (input.pressed.restart) startRun();
    return;
  }
  // won / lost
  if (input.pressed.restart || input.pressed.confirm || input.clicked) startRun();
}

// --- test and screenshot hooks -------------------------------------------------

function snapshot() {
  const target = game.scanTarget;
  return {
    phase: game.phase,
    title: 'ASTRAL ATLAS',
    ship: {
      x: Math.round(game.ship.x),
      y: Math.round(game.ship.y),
      vx: Math.round(game.ship.vx * 10) / 10,
      vy: Math.round(game.ship.vy * 10) / 10,
      speed: Math.round(shipSpeed(game.ship) * 10) / 10,
      angle: Math.round(game.ship.angle * 100) / 100,
    },
    fuel: Math.round(game.cargo.fuel * 10) / 10,
    fuelMax: game.cargo.fuelMax,
    hull: Math.round(game.cargo.hull * 10) / 10,
    hullMax: game.cargo.hullMax,
    ore: Math.round(game.cargo.ore * 10) / 10,
    helium: Math.round(game.cargo.helium * 10) / 10,
    credits: game.cargo.credits,
    surveyed: surveyedCount(game.sector),
    surveyPercent: surveyPercent(game.sector),
    docked: game.docked,
    scanTarget: target ? target.id : null,
    scanProgress: target ? Math.round(target.scanProgress * 100) / 100 : 0,
    logCount: game.log.entries.length,
    lastLog: game.log.entries.length ? game.log.entries[game.log.entries.length - 1].text : '',
    missionTime: Math.round(game.missionTime * 10) / 10,
    loseReason: game.loseReason,
    flare: game.hazards.flare.state,
    shotReady: game.shotReady,
  };
}

// Debug helpers are only wired when ?debug=1 is in the URL, so normal play
// never sees them. The playtest uses them to set up win/lose preconditions;
// the game logic itself still decides the outcome.
function wireDebug() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('debug') !== '1') return;
  window.__atlas.debug = {
    teleport(x, y) {
      game.ship.x = x;
      game.ship.y = y;
      game.ship.vx = 0;
      game.ship.vy = 0;
      game.camera.x = x;
      game.camera.y = y;
    },
    teleportToBody(id) {
      const body = game.sector.bodies.find((b) => b.id === id);
      if (!body) return false;
      this.teleport(body.x + body.radius + 120, body.y);
      game.ship.angle = Math.PI;
      return true;
    },
    setFuel(v) {
      game.cargo.fuel = v;
    },
    setHull(v) {
      game.cargo.hull = v;
    },
    setCredits(v) {
      game.cargo.credits = v;
    },
    scanBody(id) {
      const body = game.sector.bodies.find((b) => b.id === id);
      if (!body || body.scanned) return false;
      body.scanned = true;
      body.scanProgress = 1;
      addLog(game.log, `SURVEYED ${body.name} — ${body.blurb}`, 'discovery');
      return true;
    },
    dock() {
      const s = game.sector.homeStation;
      this.teleport(s.x + 60, s.y);
    },
    rockNear() {
      const rock = game.sector.rocks.find((r) => r.ore > 0);
      if (!rock) return false;
      this.teleport(rock.x + 40, rock.y);
      return true;
    },
    start() {
      startRun();
    },
    state() {
      return snapshot();
    },
  };
}

window.__atlas = {
  version: 'astral-atlas-1.0.0',
  state: snapshot,
  start: startRun,
};
window.__shotReady = false;
wireDebug();

// A posed screenshot (?shot=1..4) is staged once, then frozen: the frame the
// test captures is the same frame every time.
const shotParam = new URLSearchParams(window.location.search).get('shot');
if (shotParam) {
  game.phase = 'playing';
  applyShot(game, shotParam);
  game.frozen = true;
}

let last = performance.now();
let firstFrame = true;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!game.frozen) update(dt);
  drawFrame(ctx, game);
  if (firstFrame) {
    firstFrame = false;
    if (!shotParam) window.__shotReady = true;
  }
  clearPressed(game.input);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
