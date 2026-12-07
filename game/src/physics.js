// Starlight Survey — movement physics: thrust integration, world bounds,
// drag, and circle collisions with planets, the station and asteroids.
import { CONFIG } from './config.js';

// Keep a body inside the sector: soft bounce off the edge.
export function clampToWorld(ship) {
  const m = CONFIG.shipRadius + 4;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > CONFIG.worldW - m) { ship.x = CONFIG.worldW - m; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > CONFIG.worldH - m) { ship.y = CONFIG.worldH - m; ship.vy = -Math.abs(ship.vy) * 0.5; }
}

// Integrate one step: apply thrust along the heading, clamp speed, move,
// and keep the ship inside the sector (soft bounce at the edge).
export function integrate(ship, dt) {
  if (ship.thrusting) {
    ship.vx += Math.cos(ship.angle) * CONFIG.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * CONFIG.thrustAccel * dt;
  }
  // Gentle space drag so the ship eventually coasts to a stop.
  const drag = Math.exp(-0.12 * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.maxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.maxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  clampToWorld(ship);
}

// Circle-vs-circle test between the ship and a world body.
export function hitsBody(ship, body) {
  const dx = ship.x - body.x;
  const dy = ship.y - body.y;
  const r = CONFIG.shipRadius + body.radius;
  return dx * dx + dy * dy < r * r;
}

// Push the ship out of a body it overlaps and bounce it off, so it never
// gets stuck inside a planet or the station ring.
export function bounceOff(ship, body) {
  const dx = ship.x - body.x;
  const dy = ship.y - body.y;
  const d = Math.hypot(dx, dy) || 1;
  const nx = dx / d;
  const ny = dy / d;
  const minD = CONFIG.shipRadius + body.radius + 2;
  ship.x = body.x + nx * minD;
  ship.y = body.y + ny * minD;
  const dot = ship.vx * nx + ship.vy * ny;
  if (dot < 0) {
    ship.vx -= 2 * dot * nx;
    ship.vy -= 2 * dot * ny;
    ship.vx *= 0.55;
    ship.vy *= 0.55;
  }
}

// Drift asteroids slowly and wrap them inside their belt's radius.
export function driftAsteroids(sector, dt) {
  for (const a of sector.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.spin * dt;
  }
}
