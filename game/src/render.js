// Astral Atlas — everything the player sees.
// One job: draw the sector, the ship, the HUD, the minimap, the log and the
// menus on one canvas. It reads game state and changes nothing.

import { CANVAS_W, CANVAS_H, PALETTE, STAR, FLARE } from './config.js';
import { surveyPercent, nearestUnscanned, scanRange } from './survey.js';
import { recentLog } from './log.js';

function worldToScreen(game, x, y) {
  return { x: x - game.camera.x + CANVAS_W / 2, y: y - game.camera.y + CANVAS_H / 2 };
}

function onScreen(game, x, y, margin) {
  const s = worldToScreen(game, x, y);
  return s.x > -margin && s.x < CANVAS_W + margin && s.y > -margin && s.y < CANVAS_H + margin;
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function ring(ctx, x, y, r, width, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

// --- background -------------------------------------------------------------

function drawBackground(ctx, game) {
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, PALETTE.spaceTop);
  grad.addColorStop(1, PALETTE.spaceBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Nebulae drift with the camera at half speed: far away, barely moving.
  for (const neb of game.sector.nebulae) {
    const s = worldToScreen(game, neb.x * 0.5, neb.y * 0.5);
    const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, neb.radius);
    g.addColorStop(0, neb.color + '30');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(s.x - neb.radius, s.y - neb.radius, neb.radius * 2, neb.radius * 2);
  }

  // Starfield with a slow twinkle.
  const t = game.renderTime;
  for (const star of game.sector.starfield) {
    const s = worldToScreen(game, star.x, star.y);
    if (s.x < -4 || s.x > CANVAS_W + 4 || s.y < -4 || s.y > CANVAS_H + 4) continue;
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * 0.7 + star.twinkle));
    ctx.globalAlpha = tw;
    ctx.fillStyle = star.warm ? '#ffe6b8' : '#dfeaff';
    circle(ctx, s.x, s.y, star.size);
  }
  ctx.globalAlpha = 1;
}

// --- the star -----------------------------------------------------------------

function drawStar(ctx, game) {
  const s = worldToScreen(game, STAR.x, STAR.y);
  if (!onScreen(game, STAR.x, STAR.y, 900)) return;
  const pulse = 1 + 0.02 * Math.sin(game.renderTime * 0.8);
  const glow = ctx.createRadialGradient(s.x, s.y, STAR.radius * 0.4, s.x, s.y, STAR.radius * 1.9);
  glow.addColorStop(0, 'rgba(255, 170, 70, 0.55)');
  glow.addColorStop(0.5, 'rgba(255, 120, 40, 0.14)');
  glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(s.x - STAR.radius * 1.9, s.y - STAR.radius * 1.9, STAR.radius * 3.8, STAR.radius * 3.8);
  const core = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, STAR.radius * pulse);
  core.addColorStop(0, '#fff3d0');
  core.addColorStop(0.55, PALETTE.starCore);
  core.addColorStop(1, PALETTE.starGlow);
  ctx.fillStyle = core;
  circle(ctx, s.x, s.y, STAR.radius * pulse);
  ctx.fillStyle = 'rgba(255, 240, 200, 0.9)';
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('VEYL', s.x, s.y + STAR.radius + 26);
}

// --- bodies -------------------------------------------------------------------

function drawBodySurface(ctx, s, body, time) {
  // The Shatter is a diffuse dust cloud, not a solid world: a faint disc
  // with a dashed rim, and no shaded globe underneath it.
  if (body.kind === 'asteroid belt') {
    ctx.fillStyle = 'rgba(168, 154, 122, 0.10)';
    circle(ctx, s.x, s.y, body.radius);
    ctx.strokeStyle = 'rgba(232, 220, 192, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 10]);
    ctx.beginPath();
    ctx.arc(s.x, s.y, body.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    drawBodyChrome(ctx, s, body, time);
    return;
  }
  // Base disc with a lit side: light always comes from the star.
  const lightAngle = Math.atan2(-body.y, -body.x);
  const lx = Math.cos(lightAngle);
  const ly = Math.sin(lightAngle);
  const shade = ctx.createRadialGradient(
    s.x + lx * body.radius * 0.45, s.y + ly * body.radius * 0.45, body.radius * 0.1,
    s.x, s.y, body.radius,
  );
  shade.addColorStop(0, body.color);
  shade.addColorStop(1, body.dark);
  ctx.fillStyle = shade;
  circle(ctx, s.x, s.y, body.radius);

  ctx.save();
  ctx.beginPath();
  ctx.arc(s.x, s.y, body.radius, 0, Math.PI * 2);
  ctx.clip();

  if (body.kind === 'gas giant') {
    for (const band of body.bands) {
      ctx.fillStyle = band > 0 ? 'rgba(255, 220, 170, 0.20)' : 'rgba(90, 45, 20, 0.25)';
      ctx.fillRect(s.x - body.radius, s.y + band * body.radius, body.radius * 2, body.radius * 0.12);
    }
    // The great storm spot.
    ctx.fillStyle = 'rgba(255, 120, 60, 0.5)';
    ctx.beginPath();
    ctx.ellipse(s.x + body.radius * 0.35, s.y - body.radius * 0.25, 34, 18, 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (body.kind === 'anomaly') {
    // A slow violet swirl.
    ctx.strokeStyle = 'rgba(227, 204, 255, 0.7)';
    for (let i = 0; i < 3; i++) {
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, body.radius * (0.3 + i * 0.22), time * 0.4 + i, time * 0.4 + i + 4.2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    circle(ctx, s.x, s.y, 5 + Math.sin(time * 2) * 1.5);
  } else if (body.kind === 'derelict station') {
    // A broken ring station, dark with one blinking light.
    ctx.strokeStyle = '#aebac6';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(s.x, s.y, body.radius * 0.62, 0.4, Math.PI * 1.7);
    ctx.stroke();
    ctx.fillStyle = '#5a6672';
    ctx.fillRect(s.x - 8, s.y - 8, 16, 16);
    const blink = Math.sin(time * 3) > 0.6;
    ctx.fillStyle = blink ? '#ffd27d' : '#7a5a20';
    circle(ctx, s.x + body.radius * 0.45, s.y - body.radius * 0.3, 4);
  } else if (body.kind === 'comet') {
    // A pale tail streaming away from the star.
    const tailAngle = Math.atan2(body.y, body.x);
    const grad = ctx.createLinearGradient(s.x, s.y, s.x + Math.cos(tailAngle) * 260, s.y + Math.sin(tailAngle) * 260);
    grad.addColorStop(0, 'rgba(220, 230, 255, 0.5)');
    grad.addColorStop(1, 'rgba(220, 230, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 12);
    ctx.lineTo(s.x + Math.cos(tailAngle) * 260, s.y + Math.sin(tailAngle) * 260);
    ctx.lineTo(s.x, s.y + 12);
    ctx.closePath();
    ctx.fill();
  } else {
    // Rocky / desert / ocean / volcanic / frozen / belt worlds: seeded spots.
    for (const spot of body.spots) {
      const a = spot.angle + body.angle;
      const px = s.x + Math.cos(a) * spot.dist * body.radius;
      const py = s.y + Math.sin(a) * spot.dist * body.radius;
      ctx.fillStyle = spot.shade === 'dark' ? 'rgba(0, 0, 0, 0.28)' : body.accent + '55';
      circle(ctx, px, py, Math.max(2, spot.size * body.radius));
    }
    if (body.detail === 'lava') {
      ctx.fillStyle = 'rgba(255, 140, 50, 0.75)';
      ctx.beginPath();
      ctx.ellipse(s.x - body.radius * 0.3, s.y + body.radius * 0.4, 22, 8, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(s.x + body.radius * 0.4, s.y - body.radius * 0.2, 14, 6, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (body.detail === 'cracks') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(s.x - body.radius * 0.7, s.y - body.radius * 0.2);
      ctx.lineTo(s.x, s.y + body.radius * 0.1);
      ctx.lineTo(s.x + body.radius * 0.6, s.y - body.radius * 0.4);
      ctx.stroke();
    }
  }
  ctx.restore();
  drawBodyChrome(ctx, s, body, time);
}

// Rings, rims, labels and scan arcs: shared by solid worlds and the belt cloud.
function drawBodyChrome(ctx, s, body, time) {
  // Rings around the gas giant.
  if (body.rings) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(-0.35);
    ctx.strokeStyle = 'rgba(255, 220, 170, 0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, body.radius * 1.55, body.radius * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 220, 170, 0.28)';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.ellipse(0, 0, body.radius * 1.75, body.radius * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Atmosphere rim on the living worlds.
  if (body.kind === 'ocean' || body.kind === 'ice moon' || body.kind === 'frozen dwarf') {
    ctx.strokeStyle = 'rgba(160, 210, 255, 0.5)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(s.x, s.y, body.radius + 1, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Scan ring: a body already surveyed wears a calm green circlet.
  if (body.scanned) {
    ring(ctx, s.x, s.y, body.radius + 10, 2, 'rgba(125, 255, 176, 0.8)');
  }

  // Name label, and a marker on unscanned targets.
  ctx.fillStyle = body.scanned ? '#9fd8b8' : '#cfe8ff';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(body.name.toUpperCase(), s.x, s.y - body.radius - 14);
  if (!body.scanned) {
    ctx.fillStyle = PALETTE.hudAmber;
    ctx.font = '11px monospace';
    ctx.fillText('◇ UNSURVEYED', s.x, s.y - body.radius - 30);
  }

  // Scan progress arc while a scan is running on this body.
  if (body.scanProgress > 0 && !body.scanned) {
    ctx.strokeStyle = PALETTE.hudGreen;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(s.x, s.y, body.radius + 18, -Math.PI / 2, -Math.PI / 2 + body.scanProgress * Math.PI * 2);
    ctx.stroke();
  }
}

function drawBodies(ctx, game) {
  for (const body of game.sector.bodies) {
    if (!onScreen(game, body.x, body.y, body.radius + 90)) continue;
    const s = worldToScreen(game, body.x, body.y);
    drawBodySurface(ctx, s, body, game.renderTime);
  }
  // Belt rocks.
  for (const rock of game.sector.rocks) {
    if (rock.ore <= 0) continue;
    if (!onScreen(game, rock.x, rock.y, 60)) continue;
    const s = worldToScreen(game, rock.x, rock.y);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(rock.angle);
    ctx.fillStyle = '#9a8a6a';
    ctx.beginPath();
    ctx.moveTo(-rock.radius, -rock.radius * 0.5);
    ctx.lineTo(-rock.radius * 0.4, -rock.radius);
    ctx.lineTo(rock.radius, -rock.radius * 0.4);
    ctx.lineTo(rock.radius * 0.6, rock.radius * 0.7);
    ctx.lineTo(-rock.radius * 0.5, rock.radius);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d8b36a';
    circle(ctx, -rock.radius * 0.2, 0, 3);
    ctx.restore();
    if (game.mineTarget === rock) {
      ring(ctx, s.x, s.y, rock.radius + 10, 2, PALETTE.hudAmber);
    }
  }
}

// --- station and trader -------------------------------------------------------

function drawStation(ctx, game) {
  const st = game.sector.homeStation;
  if (!onScreen(game, st.x, st.y, 200)) return;
  const s = worldToScreen(game, st.x, st.y);
  // Docking ring.
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(game.renderTime * 0.15);
  ctx.strokeStyle = '#8fb8dd';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, st.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#3a5a7a';
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.fillRect(Math.cos(a) * st.radius - 6, Math.sin(a) * st.radius - 6, 12, 12);
  }
  ctx.restore();
  ctx.fillStyle = '#d7e6f5';
  ctx.beginPath();
  ctx.arc(s.x, s.y, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#22405e';
  circle(ctx, s.x, s.y, 8);
  ctx.fillStyle = '#cfe8ff';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('KESTREL ANCHORAGE', s.x, s.y - st.radius - 14);
  ctx.fillStyle = PALETTE.hudGreen;
  ctx.font = '11px monospace';
  ctx.fillText('◆ HOME — DOCK TO REFUEL & SELL', s.x, s.y - st.radius - 30);
  if (game.docked) {
    ring(ctx, s.x, s.y, st.radius + 14, 2, PALETTE.hudGreen);
  }
}

function drawTrader(ctx, game) {
  const t = game.hazards.trader;
  if (!t.active) return;
  if (!onScreen(game, t.x, t.y, 120)) return;
  const s = worldToScreen(game, t.x, t.y);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.atan2(3400 - -3400, 5200 - -5200));
  ctx.fillStyle = '#c9a35a';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -9);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffe1a0';
  ctx.font = '12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SS GULLWING — TRADER', s.x, s.y - 24);
}

function drawStorm(ctx, game) {
  const storm = game.hazards.storm;
  if (!storm.active) return;
  for (const rock of storm.rocks) {
    if (!onScreen(game, rock.x, rock.y, 80)) continue;
    const s = worldToScreen(game, rock.x, rock.y);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(rock.angle);
    ctx.fillStyle = '#7a6a4a';
    ctx.beginPath();
    ctx.moveTo(-rock.radius, 0);
    ctx.lineTo(-rock.radius * 0.3, -rock.radius);
    ctx.lineTo(rock.radius, -rock.radius * 0.3);
    ctx.lineTo(rock.radius * 0.5, rock.radius);
    ctx.lineTo(-rock.radius * 0.6, rock.radius * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

// --- the ship -----------------------------------------------------------------

function drawShip(ctx, game) {
  const ship = game.ship;
  const s = worldToScreen(game, ship.x, ship.y);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(ship.angle);
  // Engine flame while thrusting. The flicker is a function of render time,
  // so a posed frame draws the same flame every time it is captured.
  if (ship.thrusting && game.phase === 'playing') {
    const flick = 14 + 8 * Math.abs(Math.sin(game.renderTime * 9));
    const grad = ctx.createLinearGradient(-12, 0, -12 - flick - 14, 0);
    grad.addColorStop(0, 'rgba(255, 220, 130, 0.95)');
    grad.addColorStop(0.5, 'rgba(255, 140, 50, 0.7)');
    grad.addColorStop(1, 'rgba(255, 80, 20, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - flick - 14, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  // The Kestrel: a dart hull, swept wings, amber canopy — one silhouette.
  ctx.fillStyle = '#dfe9f5';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -8);
  ctx.lineTo(-14, -16);
  ctx.lineTo(-8, -4);
  ctx.lineTo(-8, 4);
  ctx.lineTo(-14, 16);
  ctx.lineTo(-10, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2c4a6b';
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-4, -5);
  ctx.lineTo(-4, 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.hudAmber;
  circle(ctx, 6, 0, 3);
  ctx.restore();

  // Scan beam while scanning.
  if (game.scanTarget && game.input.scan && game.phase === 'playing') {
    const t = worldToScreen(game, game.scanTarget.x, game.scanTarget.y);
    ctx.strokeStyle = 'rgba(125, 255, 176, 0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Scoop shimmer.
  if (game.scooping) {
    ctx.fillStyle = 'rgba(183, 140, 255, 0.8)';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SCOOPING HELIUM-3…', s.x, s.y - 26);
  }
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    const s = worldToScreen(game, p.x, p.y);
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    circle(ctx, s.x, s.y, p.size);
  }
  ctx.globalAlpha = 1;
}

// --- HUD ----------------------------------------------------------------------

function bar(ctx, x, y, w, h, frac, color, label, text) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 4, y + h - 4);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 4, y + h - 4);
}

function drawHud(ctx, game) {
  const { cargo } = game;
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(0, 0, CANVAS_W, 52);
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 52.5);
  ctx.lineTo(CANVAS_W, 52.5);
  ctx.stroke();

  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('ASTRAL ATLAS', 14, 21);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '11px monospace';
  ctx.fillText('SS KESTREL · VEYL SECTOR', 14, 38);

  bar(ctx, 250, 10, 170, 14, cargo.fuel / cargo.fuelMax, PALETTE.fuel, 'FUEL', `${Math.floor(cargo.fuel)}/${cargo.fuelMax}`);
  bar(ctx, 250, 30, 170, 14, cargo.hull / cargo.hullMax, PALETTE.hull, 'HULL', `${Math.ceil(cargo.hull)}/${cargo.hullMax}`);
  bar(ctx, 440, 10, 170, 14, surveyPercent(game.sector) / 100, PALETTE.hudGreen, 'SURVEY', `${surveyPercent(game.sector)}%`);

  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`⛏ ORE ${Math.floor(cargo.ore)}`, 630, 21);
  ctx.fillStyle = PALETTE.helium;
  ctx.fillText(`◆ He-3 ${cargo.helium.toFixed(1)}`, 630, 38);
  ctx.fillStyle = PALETTE.credits;
  ctx.fillText(`◈ ${cargo.credits} CR`, 760, 21);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '11px monospace';
  ctx.fillText(`MISSION ${formatTime(game.missionTime)}`, 760, 38);

  // Low fuel / low hull warnings.
  if (cargo.fuel < 20 && game.phase === 'playing') {
    ctx.fillStyle = Math.sin(game.renderTime * 6) > 0 ? PALETTE.hudRed : PALETTE.hudAmber;
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ LOW FUEL — DOCK AT THE ANCHORAGE OR SCOOP AT MARLOWE', CANVAS_W / 2, 74);
  } else if (cargo.hull < 30 && game.phase === 'playing') {
    ctx.fillStyle = PALETTE.hudRed;
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ HULL CRITICAL', CANVAS_W / 2, 74);
  }

  // Flare banner.
  const flare = game.hazards.flare;
  if (flare.state !== 'quiet') {
    const warn = flare.state === 'warning';
    ctx.fillStyle = warn ? 'rgba(255, 120, 40, 0.9)' : 'rgba(255, 60, 40, 0.95)';
    ctx.fillRect(0, 84, CANVAS_W, 26);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      warn
        ? `☀ SOLAR FLARE IN ${Math.ceil(flare.warnLeft)}s — GET WITHIN 780 OF THE ANCHORAGE`
        : '☀ SOLAR FLARE ACTIVE — RADIATION BURNING THE HULL',
      CANVAS_W / 2,
      102,
    );
  }

  // Flare wash over the whole frame while active.
  if (flare.state === 'active') {
    ctx.fillStyle = 'rgba(255, 90, 30, 0.08)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  drawMinimap(ctx, game);
  drawCompass(ctx, game);
  drawLogPanel(ctx, game);
  drawDockPanel(ctx, game);
  drawScanHint(ctx, game);
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function drawMinimap(ctx, game) {
  const size = 168;
  const x0 = CANVAS_W - size - 14;
  const y0 = 66;
  const scale = size / 13600; // world spans about ±6800
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(x0, y0, size, size);
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.strokeRect(x0 + 0.5, y0 + 0.5, size, size);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR MAP', x0 + 6, y0 + 13);

  const px = (wx) => x0 + size / 2 + wx * scale;
  const py = (wy) => y0 + size / 2 + wy * scale;

  ctx.fillStyle = PALETTE.starGlow;
  circle(ctx, px(0), py(0), 5);
  for (const body of game.sector.bodies) {
    ctx.fillStyle = body.scanned ? PALETTE.hudGreen : body.accent;
    circle(ctx, px(body.x), py(body.y), body.kind === 'gas giant' ? 5 : 3);
  }
  ctx.fillStyle = '#8fb8dd';
  ctx.fillRect(px(game.sector.homeStation.x) - 3, py(game.sector.homeStation.y) - 3, 6, 6);
  // The ship, always centred on the map's truth.
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(px(game.ship.x), py(game.ship.y));
  ctx.rotate(game.ship.angle);
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -4);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Viewport box.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.strokeRect(px(game.camera.x - CANVAS_W / 2), py(game.camera.y - CANVAS_H / 2), CANVAS_W * scale, CANVAS_H * scale);
}

function drawCompass(ctx, game) {
  const target = nearestUnscanned(game.sector, game.ship.x, game.ship.y);
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(CANVAS_W / 2 - 190, CANVAS_H - 34, 380, 24);
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.strokeRect(CANVAS_W / 2 - 190 + 0.5, CANVAS_H - 34 + 0.5, 380, 24);
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  if (!target) {
    ctx.fillStyle = PALETTE.hudGreen;
    ctx.fillText('SURVEY COMPLETE — RETURN TO KESTREL ANCHORAGE', CANVAS_W / 2, CANVAS_H - 17);
    return;
  }
  const angle = Math.atan2(target.body.y - game.ship.y, target.body.x - game.ship.x);
  const deg = Math.round(((angle * 180) / Math.PI + 360) % 360);
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.fillText(`➤ NEXT SURVEY: ${target.body.name.toUpperCase()} · ${deg}° · ${target.distance} u`, CANVAS_W / 2, CANVAS_H - 17);
}

function drawLogPanel(ctx, game) {
  const entries = recentLog(game.log, 5);
  const x0 = 14;
  const y0 = CANVAS_H - 34 - 5 * 17 - 30;
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(x0, y0, 420, 5 * 17 + 30);
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.strokeRect(x0 + 0.5, y0 + 0.5, 420, 5 * 17 + 30);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('— SURVEY LOG —', x0 + 8, y0 + 15);
  const colors = { info: PALETTE.hudText, discovery: PALETTE.hudGreen, danger: PALETTE.hudRed, money: PALETTE.credits, system: PALETTE.hudDim };
  entries.forEach((entry, i) => {
    ctx.fillStyle = colors[entry.kind] || PALETTE.hudText;
    ctx.font = '12px monospace';
    ctx.fillText(entry.text.slice(0, 56), x0 + 8, y0 + 34 + i * 17);
  });
  if (entries.length === 0) {
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '12px monospace';
    ctx.fillText('No discoveries yet. Fly close and hold E to scan.', x0 + 8, y0 + 34);
  }
}

function drawDockPanel(ctx, game) {
  if (!game.docked || game.phase !== 'playing') return;
  const x0 = CANVAS_W - 168 - 14 - 250;
  const y0 = CANVAS_H - 34 - 150;
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(x0, y0, 250, 140);
  ctx.strokeStyle = PALETTE.hudGreen;
  ctx.strokeRect(x0 + 0.5, y0 + 0.5, 250, 140);
  ctx.fillStyle = PALETTE.hudGreen;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('◆ DOCKED — KESTREL ANCHORAGE', x0 + 10, y0 + 18);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '12px monospace';
  ctx.fillText('[F] Sell cargo', x0 + 10, y0 + 40);
  ctx.fillText('[1] Scanner Mk II — 120 cr', x0 + 10, y0 + 60);
  ctx.fillText('[2] Fuel Tank +60 — 90 cr', x0 + 10, y0 + 80);
  ctx.fillText('[3] Hull Plating +60 — 110 cr', x0 + 10, y0 + 100);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('Fuel refills automatically here.', x0 + 10, y0 + 124);
}

function drawScanHint(ctx, game) {
  if (game.phase !== 'playing' || game.docked) return;
  const t = game.scanTarget;
  if (!t) return;
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(CANVAS_W / 2 - 170, 60, 340, 26);
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.strokeRect(CANVAS_W / 2 - 170 + 0.5, 60 + 0.5, 340, 26);
  ctx.fillStyle = PALETTE.hudGreen;
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    t.scanned ? '' : `HOLD [E] TO SCAN ${t.name.toUpperCase()} — ${Math.floor(t.scanProgress * 100)}%`,
    CANVAS_W / 2,
    78,
  );
}

// --- menus ----------------------------------------------------------------------

function dimScreen(ctx) {
  ctx.fillStyle = 'rgba(2, 4, 10, 0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
}

function menuTitle(ctx, y) {
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = 'bold 54px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ASTRAL ATLAS', CANVAS_W / 2, y);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '20px monospace';
  ctx.fillText('— Survey of the Veyl Sector —', CANVAS_W / 2, y + 34);
}

export function drawTitle(ctx, game) {
  dimScreen(ctx);
  menuTitle(ctx, 190);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '15px monospace';
  ctx.textAlign = 'center';
  const lines = [
    'You are the survey pilot of the SS Kestrel. The Veyl sector is unmapped,',
    'and twelve named worlds, wrecks and wonders are waiting for a name in the atlas.',
    '',
    'Scan all 12 survey targets, then bring the Kestrel home to the Anchorage.',
    'Mind your fuel: dock to refuel, or scoop helium-3 in Marlowe’s rings.',
    'Sell ore and helium-3 to fit better scanners, tanks and hull plating.',
    'Solar flares burn — the Anchorage shield is the only safe harbour.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, CANVAS_W / 2, 280 + i * 24));
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '14px monospace';
  const controls = [
    'W / ↑  thrust      A / D  steer      E (hold)  scan      SPACE (hold)  mine',
    'F  sell cargo (docked)      1 / 2 / 3  buy upgrades (docked)',
    'P  pause      M  mute      R  restart',
  ];
  controls.forEach((line, i) => ctx.fillText(line, CANVAS_W / 2, 490 + i * 22));
  ctx.fillStyle = Math.sin(game.renderTime * 3) > 0 ? PALETTE.hudGreen : '#4a7a5a';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', CANVAS_W / 2, 600);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '12px monospace';
  ctx.fillText('A complete survey game — fuel, scans, mining, trade, flares, one living sector.', CANVAS_W / 2, 640);
}

export function drawPaused(ctx, game) {
  dimScreen(ctx);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 40px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', CANVAS_W / 2, CANVAS_H / 2 - 20);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '15px monospace';
  ctx.fillText('Press P to resume · R to restart the survey', CANVAS_W / 2, CANVAS_H / 2 + 16);
}

export function drawEnd(ctx, game) {
  dimScreen(ctx);
  const won = game.phase === 'won';
  ctx.fillStyle = won ? PALETTE.hudGreen : PALETTE.hudRed;
  ctx.font = 'bold 46px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(won ? 'SURVEY COMPLETE' : 'SURVEY LOST', CANVAS_W / 2, 220);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '16px monospace';
  const lines = won
    ? [
        'All twelve targets mapped, and the Kestrel is home safe.',
        'The Veyl sector finally has an atlas — and your name is on it.',
      ]
    : game.loseReason === 'stranded'
      ? [
          'The tanks ran dry far from help, and the Kestrel drifts silent.',
          'Fuel is a route decision: refuel at the Anchorage, or scoop at Marlowe.',
        ]
      : [
          'The hull gave out under the sector’s teeth.',
          'Flares burn, rocks bite — dock, upgrade, and watch the sky.',
        ];
  lines.forEach((line, i) => ctx.fillText(line, CANVAS_W / 2, 280 + i * 26));
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = 'bold 18px monospace';
  ctx.fillText(
    `SURVEY ${surveyPercent(game.sector)}% · ORE ${Math.floor(game.cargo.ore)} · He-3 ${game.cargo.helium.toFixed(1)} · ${game.cargo.credits} CR · TIME ${formatTime(game.missionTime)}`,
    CANVAS_W / 2,
    380,
  );
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '15px monospace';
  ctx.fillText('Press R or click to fly the survey again', CANVAS_W / 2, 430);
}

// --- frame ------------------------------------------------------------------------

export function drawFrame(ctx, game) {
  drawBackground(ctx, game);
  if (game.phase !== 'title') {
    drawStar(ctx, game);
    drawBodies(ctx, game);
    drawStation(ctx, game);
    drawTrader(ctx, game);
    drawStorm(ctx, game);
    drawParticles(ctx, game);
    drawShip(ctx, game);
    drawHud(ctx, game);
  }
  if (game.phase === 'title') drawTitle(ctx, game);
  if (game.phase === 'paused') drawPaused(ctx, game);
  if (game.phase === 'won' || game.phase === 'lost') drawEnd(ctx, game);
}
