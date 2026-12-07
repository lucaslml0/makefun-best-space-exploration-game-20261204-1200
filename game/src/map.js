// Starlight Survey — the sector map: planets, station, asteroid belts,
// starfield and nebulae, all generated from one seed.
import { CONFIG, PLANETS, STATION, ASTEROID_BELTS } from './config.js';
import { mulberry32, range, rangeInt } from './random.js';

// Build the whole sector from a seed. Returns plain data; planets.js owns
// the mutable survey state that sits on top of these definitions.
export function buildSector(seed) {
  const rng = mulberry32(seed);
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [150, 90, 50][layer];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng() * CONFIG.worldW,
        y: rng() * CONFIG.worldH,
        r: range(rng, 0.6, 1.4 + layer * 0.7),
        tw: range(rng, 0, Math.PI * 2),
        layer,
        warm: rng() < 0.22,
      });
    }
  }
  const nebulae = [];
  const nebulaColors = ['#1c2f5e', '#3d1c4e', '#123f3a', '#4e2c1c'];
  for (let i = 0; i < 7; i++) {
    nebulae.push({
      x: rng() * CONFIG.worldW,
      y: rng() * CONFIG.worldH,
      r: range(rng, 320, 620),
      color: nebulaColors[i % nebulaColors.length],
    });
  }
  const asteroids = [];
  for (const belt of ASTEROID_BELTS) {
    for (let i = 0; i < belt.count; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * belt.r;
      const verts = [];
      const n = rangeInt(rng, 7, 10);
      for (let v = 0; v < n; v++) verts.push(range(rng, 0.7, 1.3));
      asteroids.push({
        x: belt.cx + Math.cos(a) * d,
        y: belt.cy + Math.sin(a) * d,
        r: range(rng, 10, 26),
        rot: rng() * Math.PI * 2,
        spin: range(rng, -0.25, 0.25),
        vx: range(rng, -6, 6),
        vy: range(rng, -6, 6),
        verts,
      });
    }
  }
  const planets = PLANETS.map((p) => ({ ...p }));
  return {
    seed,
    stars,
    nebulae,
    asteroids,
    planets,
    station: { ...STATION },
  };
}

// Distance between two points.
export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

// Nearest planet to a point, with its distance, or null beyond maxRange.
export function nearestPlanet(sector, x, y, maxRange) {
  let best = null;
  let bestD = maxRange;
  for (const p of sector.planets) {
    const d = dist(x, y, p.x, p.y) - p.radius;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best ? { planet: best, gap: bestD } : null;
}
