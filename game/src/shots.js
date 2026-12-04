// Astral Atlas — deterministic screenshot poses.
// One job: place the ship, the camera and the log exactly the same way for
// each ?shot= pose, so a screenshot can be retaken byte-identical. Poses are
// staged states, not gameplay: they show the game at its best in one frame.

import { surveyPercent } from './survey.js';
import { addLog } from './log.js';

// Shared staging: put the ship somewhere worth looking at, settle the camera.
function stageShip(game, x, y, angle, vx, vy) {
  game.ship.x = x;
  game.ship.y = y;
  game.ship.vx = vx || 0;
  game.ship.vy = vy || 0;
  game.ship.angle = angle;
  game.ship.thrusting = false;
  game.camera.x = x;
  game.camera.y = y;
}

function stageLog(game, lines) {
  game.log.entries = [];
  game.log.total = 0;
  for (const line of lines) addLog(game.log, line.text, line.kind);
}

function stageScan(game, bodyId, progress) {
  const body = game.sector.bodies.find((b) => b.id === bodyId);
  if (body) body.scanProgress = progress;
  game.scanTarget = body || null;
}

export function applyShot(game, shot) {
  const sector = game.sector;
  const marlowe = sector.bodies.find((b) => b.id === 'marlowe');
  const lantern = sector.bodies.find((b) => b.id === 'lantern');
  const whisper = sector.bodies.find((b) => b.id === 'whisper');
  const cindral = sector.bodies.find((b) => b.id === 'cindral');

  // The cover: the Kestrel closing on Marlowe's rings, HUD and log alive.
  if (shot === '1' || shot === 'cover') {
    stageShip(game, marlowe.x + 560, marlowe.y + 260, Math.PI + 0.44, -18, -9);
    // Frame the giant, not just the ship: pull the camera toward Marlowe
    // so its rings and the moon Ivo share the frame with the Kestrel.
    game.camera.x = marlowe.x + 350;
    game.camera.y = marlowe.y + 150;
    game.ship.thrusting = true;
    stageScan(game, 'marlowe', 0.62);
    game.input.scan = true;
    game.cargo.fuel = 74;
    game.cargo.hull = 92;
    game.cargo.ore = 7;
    game.cargo.helium = 4.2;
    game.cargo.credits = 148;
    cindral.scanned = true;
    sector.bodies.find((b) => b.id === 'thessa').scanned = true;
    sector.bodies.find((b) => b.id === 'ivo').scanned = true;
    stageLog(game, [
      { text: 'SURVEYED Cindral — A rust-red world of basalt mesas.', kind: 'discovery' },
      { text: '  Iron ore seams thread the mesas — rich pickings.', kind: 'info' },
      { text: 'SURVEYED Thessa — Endless dunes under a pale sky.', kind: 'discovery' },
      { text: 'SURVEYED Ivo — Pressure ridges crack a frozen ocean.', kind: 'discovery' },
      { text: 'Mined 6 ore from The Shatter belt.', kind: 'info' },
    ]);
    game.missionTime = 612;
  }

  // The title screen, untouched: the briefing as a new pilot sees it.
  if (shot === '2' || shot === 'menu') {
    game.phase = 'title';
    stageShip(game, 700, 800, -Math.PI / 2, 0, 0);
  }

  // A scan in progress on the anomaly: the strangest find in the sector.
  if (shot === '3' || shot === 'scan') {
    stageShip(game, whisper.x + 300, whisper.y + 190, Math.PI * 0.6, -8, -4);
    game.ship.thrusting = true;
    stageScan(game, 'whisper', 0.45);
    game.input.scan = true;
    game.cargo.fuel = 58;
    game.cargo.hull = 81;
    game.cargo.ore = 12;
    game.cargo.helium = 1.5;
    game.cargo.credits = 96;
    for (const id of ['cindral', 'thessa', 'marlowe', 'ivo', 'pell', 'voss']) {
      sector.bodies.find((b) => b.id === id).scanned = true;
    }
    stageLog(game, [
      { text: 'SURVEYED Pell — One unbroken ocean, one green archipelago.', kind: 'discovery' },
      { text: 'SURVEYED Marlowe — Its upper air is thick with helium-3.', kind: 'discovery' },
      { text: '  Scoop helium-3 from the ring band — fuel and fortune.', kind: 'info' },
      { text: 'WARNING — Solar flare building on Veyl.', kind: 'danger' },
      { text: 'Flare spent. Veyl settles — for now.', kind: 'info' },
    ]);
    game.missionTime = 1240;
  }

  // Docked at the Anchorage: selling, upgrading, refuelling — the loop's hub.
  if (shot === '4' || shot === 'station') {
    // Parked beside the ring: ship and station share the frame, nose to the dock.
    stageShip(game, sector.homeStation.x + 95, sector.homeStation.y + 25, Math.PI + 0.22, 0, 0);
    game.camera.x = sector.homeStation.x + 45;
    game.camera.y = sector.homeStation.y + 10;
    game.docked = true;
    game.cargo.fuel = 160;
    game.cargo.fuelMax = 160;
    game.cargo.hull = 160;
    game.cargo.hullMax = 160;
    game.cargo.ore = 0;
    game.cargo.helium = 0;
    game.cargo.credits = 214;
    game.cargo.upgrades.scanner = true;
    game.cargo.upgrades.tank = true;
    game.cargo.upgrades.hull = true;
    for (const id of ['cindral', 'thessa', 'marlowe', 'ivo', 'pell', 'quorra', 'nyx', 'voss', 'shatter']) {
      sector.bodies.find((b) => b.id === id).scanned = true;
    }
    stageLog(game, [
      { text: 'Sold 14 ore + 6 helium-3 for 234 credits.', kind: 'money' },
      { text: 'Fitted Scanner Mk II at the Anchorage.', kind: 'money' },
      { text: 'Fitted Fuel Tank +60 at the Anchorage.', kind: 'money' },
      { text: 'SURVEYED Nyx — A dim snowball at the sector’s edge.', kind: 'discovery' },
      { text: 'SURVEYED The Shatter — Ore floats here for the taking.', kind: 'discovery' },
    ]);
    game.missionTime = 1980;
  }

  // Settle the world a few fixed frames so particles and spin look alive,
  // then declare the frame ready for the screenshot.
  game.renderTime = 3.5;
  for (const body of sector.bodies) body.angle += body.spin * 3.5;
  game.phase = game.phase === 'title' ? 'title' : 'playing';
  game.shotReady = true;
  window.__shotReady = true;
  return surveyPercent(sector);
}
