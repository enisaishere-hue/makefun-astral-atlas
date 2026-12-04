// Astral Atlas — ship motion and the world's pull.
// One job: turn thrust, turning, gravity and collisions into a new ship
// position each tick. It never draws, never scores, never logs.

import { SHIP, STAR } from './config.js';

export function makeShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // nose up at launch
    radius: SHIP.radius,
    thrusting: false,
  };
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

// Distance from a point to the star's centre.
export function distanceToStar(x, y) {
  return Math.hypot(x - STAR.x, y - STAR.y);
}

// Gravity from Veyl: an inverse pull softened near the core so a slingshot
// bends the path without snapping the ship into the star.
export function starGravity(x, y) {
  const dx = STAR.x - x;
  const dy = STAR.y - y;
  const d = Math.hypot(dx, dy) || 1;
  const pull = STAR.gravityStrength / (d * d + STAR.gravityFalloff * STAR.gravityFalloff);
  return { ax: (dx / d) * pull, ay: (dy / d) * pull };
}

export function updateShip(ship, input, dt) {
  ship.thrusting = false;
  if (input.thrust) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
    ship.thrusting = true;
  }
  if (input.turnLeft) ship.angle -= SHIP.turnRate * dt;
  if (input.turnRight) ship.angle += SHIP.turnRate * dt;

  const g = starGravity(ship.x, ship.y);
  ship.vx += g.ax * dt;
  ship.vy += g.ay * dt;

  const speed = shipSpeed(ship);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
}

// Push the ship out of a solid body and kill the inward velocity.
// Returns true when a bounce happened.
export function collideWithBody(ship, body) {
  const dx = ship.x - body.x;
  const dy = ship.y - body.y;
  const d = Math.hypot(dx, dy);
  const min = body.radius + ship.radius;
  if (d >= min || d === 0) return false;
  const nx = dx / d;
  const ny = dy / d;
  ship.x = body.x + nx * min;
  ship.y = body.y + ny * min;
  const inward = ship.vx * nx + ship.vy * ny;
  if (inward < 0) {
    ship.vx -= inward * nx * 1.6;
    ship.vy -= inward * ny * 1.6;
  }
  return true;
}

// Same for the home station's hull ring.
export function collideWithStation(ship, station) {
  const dx = ship.x - station.x;
  const dy = ship.y - station.y;
  const d = Math.hypot(dx, dy);
  const min = station.radius + ship.radius;
  if (d >= min || d === 0) return false;
  const nx = dx / d;
  const ny = dy / d;
  ship.x = station.x + nx * min;
  ship.y = station.y + ny * min;
  const inward = ship.vx * nx + ship.vy * ny;
  if (inward < 0) {
    ship.vx -= inward * nx * 1.4;
    ship.vy -= inward * ny * 1.4;
  }
  return true;
}

export function distanceTo(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
