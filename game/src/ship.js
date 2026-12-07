// Starlight Survey — the survey ship: position, velocity, fuel and hull.
// The ship is a point with a heading; physics.js integrates it. This file
// owns the ship's state and the thrust/brake commands the player issues.
import { CONFIG } from './config.js';

export class Ship {
  constructor(x, y) {
    this.reset(x, y);
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = -Math.PI / 2; // nose up, away from the station ring
    this.fuel = CONFIG.fuelMax;
    this.hull = CONFIG.hullMax;
    this.thrusting = false;
    this.invuln = 0; // seconds of post-hit grace
    this.dead = false;
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  get outOfFuel() {
    return this.fuel <= 0;
  }

  // Rotate the nose. dir is -1 (left) or +1 (right).
  turn(dir, dt) {
    this.angle += dir * CONFIG.turnSpeed * dt;
  }

  // Fire the main engine. Returns false when the tanks are dry.
  thrust(dt) {
    if (this.fuel <= 0) {
      this.thrusting = false;
      return false;
    }
    this.thrusting = true;
    this.fuel = Math.max(0, this.fuel - CONFIG.fuelBurnPerSec * dt);
    return true;
  }

  coast() {
    this.thrusting = false;
  }

  // Strong retro burn: kills velocity fast, costs no fuel.
  brake(dt) {
    const damp = Math.exp(-CONFIG.brakeDamp * dt);
    this.vx *= damp;
    this.vy *= damp;
    if (this.speed < 4) {
      this.vx = 0;
      this.vy = 0;
    }
  }

  damage(amount) {
    if (this.invuln > 0 || this.dead) return false;
    this.hull = Math.max(0, this.hull - amount);
    this.invuln = 1.2;
    if (this.hull <= 0) this.dead = true;
    return true;
  }

  // Flare damage ignores the post-hit grace (it is environmental, not a hit).
  flareDamage(amount) {
    if (this.dead) return;
    this.hull = Math.max(0, this.hull - amount);
    if (this.hull <= 0) this.dead = true;
  }

  refuel(amount) {
    this.fuel = Math.min(CONFIG.fuelMax, this.fuel + amount);
  }

  repair(amount) {
    this.hull = Math.min(CONFIG.hullMax, this.hull + amount);
  }

  tick(dt) {
    if (this.invuln > 0) this.invuln -= dt;
  }
}
