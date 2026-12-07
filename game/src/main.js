// Starlight Survey — bootstrap: canvas sizing, input wiring, the frame
// loop, and the ?shot= staging hook used for screenshots.
import { CONFIG } from './config.js';
import { Game } from './game.js';
import { Input } from './input.js';
import { hashSeed } from './random.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');

function fitCanvas() {
  // Fixed logical resolution; CSS scales it to the window.
  canvas.width = CONFIG.viewW;
  canvas.height = CONFIG.viewH;
}

fitCanvas();

const params = new URLSearchParams(window.location.search);
const seedParam = params.get('seed');
const seed = seedParam ? hashSeed(seedParam) : 1;
const shot = params.get('shot');

const input = new Input(canvas);
input.reset(); // start with a clean slate, no keys held from page load
const game = new Game(canvas, seed);

// Test hook for the headless play-test: read-only state, no cheats.
window.__starlight = {
  get state() { return game.state; },
  get ship() {
    return { x: game.ship.x, y: game.ship.y, fuel: game.ship.fuel, hull: game.ship.hull, speed: game.ship.speed };
  },
  get resources() {
    return { cargo: game.resources.cargo, credits: game.resources.credits, banked: game.resources.banked };
  },
  get log() { return game.log.entries.map((e) => e.text); },
  get surveyed() { return game.surveys.filter((s) => s.surveyed).length; },
  get result() { return game.result; },
  get hint() { return game.hint; },
  // Drive the game one frame with synthetic keys (used by the play-test).
  step(keys, dt = 1 / 60) {
    for (const k of keys) input.held.add(k);
    game.update(dt, input);
    for (const k of keys) input.held.delete(k);
    game.render();
  },
  // Teleport the ship next to a named planet (play-test convenience).
  teleport(planetId) {
    const p = game.sector.planets.find((x) => x.id === planetId);
    if (!p) return false;
    game.ship.x = p.x - p.radius - 120;
    game.ship.y = p.y;
    game.ship.vx = 0;
    game.ship.vy = 0;
    return true;
  },
  dock() {
    game.ship.x = game.sector.station.x + game.sector.station.radius + 60;
    game.ship.y = game.sector.station.y;
    game.ship.vx = 0;
    game.ship.vy = 0;
    return true;
  },
};

if (shot) {
  // Staged scene: build the fixed state and render one frame at once, so a
  // screenshot taken after load shows exactly the staged scene.
  game.applyShot(shot);
  game.render();
  status.textContent = `Starlight Survey — staged scene: ${shot}.`;
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.update(dt, input);
    game.render();
    input.endFrame();
    const done = game.surveys.filter((s) => s.surveyed).length;
    status.textContent =
      game.state === 'title'
        ? 'Starlight Survey — press Enter to launch.'
        : `Starlight Survey — ${done} of 6 planets surveyed, ${game.resources.cargo} cargo, ${Math.ceil(game.ship.fuel)} fuel.`;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
