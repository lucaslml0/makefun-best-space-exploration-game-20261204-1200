// Starlight Survey — game state machine and update loop.
// States: title → playing ⇄ map ⇄ paused → complete | gameover.
// Owns the ship, sector, surveys, resources, log, flares and the dock.
// Shot staging (?shot=start|play|end|map) builds fixed scenes for screenshots.
import { CONFIG, BRIEFING } from './config.js';
import { buildSector, nearestPlanet, dist } from './map.js';
import { buildSurveys, surveyedCount, allSurveyed } from './planets.js';
import { Ship } from './ship.js';
import { integrate, hitsBody, bounceOff, driftAsteroids } from './physics.js';
import { Resources } from './resources.js';
import { DiscoveryLog } from './log.js';
import { Renderer } from './render.js';
import { AudioEngine } from './audio.js';

export class Game {
  constructor(canvas, seed = 1) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.audio = new AudioEngine();
    this.seed = seed;
    this.state = 'title';
    this.time = 0; // wall-clock-ish render time (visuals only)
    this.missionTime = 0;
    this.newGame();
  }

  newGame() {
    this.sector = buildSector(this.seed);
    this.surveys = buildSurveys(this.sector);
    this.ship = new Ship(this.sector.station.x + 140, this.sector.station.y);
    this.resources = new Resources();
    this.log = new DiscoveryLog();
    this.flare = { active: false, warning: 0, timer: CONFIG.flareCycleSec, alarmed: false };
    this.navTarget = null;
    this.docked = false;
    this.dockMessage = '';
    this.hint = '';
    this.mineTick = 0;
    this.mineAcc = 0; // fractional mining progress; only whole units are stowed
    this.result = null;
    this.gameOverReason = null;
    this.missionTime = 0;
    for (const line of BRIEFING) this.log.add(0, 'info', line);
    this.log.add(0, 'info', 'Haven Station: tanks full, hull sound. Good hunting, Surveyor.');
  }

  // ---- per-frame update -------------------------------------------------

  update(dt, input) {
    this.time += dt;
    if (this.state === 'title') {
      if (input.wasPressed('Enter') || input.takeClick()) this.start();
      return;
    }
    if (this.state === 'complete' || this.state === 'gameover') {
      if (input.wasPressed('KeyR') || input.takeClick()) {
        this.newGame();
        this.state = 'title';
      }
      return;
    }
    if (input.wasPressed('KeyP')) {
      this.state = this.state === 'paused' ? 'playing' : 'paused';
      return;
    }
    if (input.wasPressed('KeyN')) {
      const on = this.audio.setEnabled(!this.audio.enabled);
      this.log.add(this.missionTime, 'info', on ? 'Sound on.' : 'Sound muted.');
    }
    if (this.state === 'paused') return;
    if (input.wasPressed('KeyM')) {
      this.state = this.state === 'map' ? 'playing' : 'map';
      if (this.state === 'map') return;
    }
    if (this.state === 'map') {
      this._handleMapClick(input);
      return;
    }
    this.missionTime += dt;
    this._updateFlare(dt);
    this._updateShip(dt, input);
    this._updateInteractions(dt, input);
    this._updateHazards(dt);
    this.ship.tick(dt);
    this.audio.setThrust(this.ship.thrusting ? 1 : 0);
    if (this.ship.dead) {
      this._endGame(this.ship.outOfFuel && this.ship.hull > 0 ? 'fuel' : 'hull');
    }
  }

  start() {
    this.state = 'playing';
    this.audio.ensure();
  }

  _updateFlare(dt) {
    const f = this.flare;
    if (f.active) {
      f.timer -= dt;
      const nearStation = dist(this.ship.x, this.ship.y, this.sector.station.x, this.sector.station.y) < CONFIG.stationShieldRange;
      if (!nearStation) this.ship.flareDamage(CONFIG.flareDamagePerSec * dt);
      if (f.timer <= 0) {
        f.active = false;
        f.timer = CONFIG.flareCycleSec;
        f.alarmed = false;
        this.log.add(this.missionTime, 'info', 'Solar flare passed. Skies clear.');
      }
      return;
    }
    f.timer -= dt;
    if (f.timer <= 5 && !f.alarmed) {
      f.alarmed = true;
      f.warning = 5;
      this.audio.alarm();
      this.log.add(this.missionTime, 'hazard', 'WARNING: solar flare inbound — shelter near Haven.');
    }
    if (f.timer <= 5) f.warning = Math.max(0, f.timer);
    if (f.timer <= 0) {
      f.active = true;
      f.warning = 0;
      f.timer = CONFIG.flareDurationSec;
    }
  }

  _updateShip(dt, input) {
    const ship = this.ship;
    if (input.isDown('KeyA') || input.isDown('ArrowLeft')) ship.turn(-1, dt);
    if (input.isDown('KeyD') || input.isDown('ArrowRight')) ship.turn(1, dt);
    if (input.isDown('KeyW') || input.isDown('ArrowUp')) {
      if (ship.thrust(dt)) {
        // thrust() already burned fuel; integrate() applies the accel.
      } else {
        ship.coast();
        if (ship.outOfFuel && ship.speed < 1) this._endGame('fuel');
      }
    } else {
      ship.coast();
    }
    if (input.isDown('KeyS') || input.isDown('ArrowDown')) ship.brake(dt);
    integrate(ship, dt);
    driftAsteroids(this.sector, dt);
    // Mouse click: set a nav target on the nearest planet/station.
    const click = input.takeClick();
    if (click) this._handleWorldClick(click);
  }

  _handleWorldClick(click) {
    const cam = this.renderer.cameraFor(this.ship);
    const wx = click.x + cam.x;
    const wy = click.y + cam.y;
    let best = null;
    let bestD = 120;
    for (const p of this.sector.planets) {
      const d = dist(wx, wy, p.x, p.y);
      if (d < bestD + p.radius) { bestD = d; best = p; }
    }
    const sd = dist(wx, wy, this.sector.station.x, this.sector.station.y);
    if (sd < bestD + this.sector.station.radius) { bestD = sd; best = this.sector.station; }
    if (best) {
      this.navTarget = best;
      this.log.add(this.missionTime, 'info', `Course set: ${best.name}.`);
      this.audio.ensure();
    }
  }

  _handleMapClick(input) {
    const click = input.takeClick();
    if (!click) return;
    const { scale, ox, oy } = this.renderer.mapTransform();
    const wx = (click.x - ox) / scale;
    const wy = (click.y - oy) / scale;
    for (const p of this.sector.planets) {
      if (dist(wx, wy, p.x, p.y) < p.radius + 60) {
        this.navTarget = p;
        this.state = 'playing';
        return;
      }
    }
    if (dist(wx, wy, this.sector.station.x, this.sector.station.y) < 160) {
      this.navTarget = this.sector.station;
      this.state = 'playing';
    }
  }

  _updateInteractions(dt, input) {
    const ship = this.ship;
    const near = nearestPlanet(this.sector, ship.x, ship.y, Math.max(CONFIG.scanRange, CONFIG.mineRange));
    const nearStation = dist(ship.x, ship.y, this.sector.station.x, this.sector.station.y) - this.sector.station.radius;
    this.hint = '';
    // Docking: F near Haven sells cargo, refuels and repairs.
    if (nearStation < CONFIG.dockRange) {
      this.hint = 'Press F to dock at Haven Station';
      if (input.wasPressed('KeyF')) this._dock();
      return;
    }
    this.docked = false;
    if (!near) {
      // Scanning decays when the beam breaks.
      for (const s of this.surveys) s.holdScan(0);
      return;
    }
    const survey = this.surveys.find((s) => s.planet.id === near.planet.id);
    if (!survey.surveyed) {
      this.hint = `Hold E to scan ${survey.name} (${survey.kind})`;
      if (input.isDown('KeyE')) {
        const done = survey.scan(dt, CONFIG.scanTimeSec);
        if (done) {
          const bonus = this.resources.discoveryBonus();
          this.log.add(this.missionTime, 'scan', `SURVEYED ${survey.name}: ${survey.resource} ×${survey.remaining} (+${bonus}◈)`);
          this.audio.scanPing();
          if (allSurveyed(this.surveys)) {
            this.log.add(this.missionTime, 'info', 'All 6 worlds charted! Return to Haven Station.');
          }
        }
      } else {
        survey.holdScan(0);
      }
      return;
    }
    if (survey.depleted) {
      this.hint = `${survey.name} is mined out — ${survey.mined} units taken.`;
      return;
    }
    this.hint = `Hold F to mine ${survey.resource} (${survey.remaining} left)`;
    if (input.isDown('KeyF') && !this.resources.cargoFull) {
      // Mine whole units only, so cargo and banked stay integers.
      this.mineAcc += CONFIG.mineRatePerSec * dt;
      const whole = Math.floor(this.mineAcc);
      if (whole > 0) {
        this.mineAcc -= whole;
        const mined = survey.mine(whole);
        const stowed = this.resources.stow(mined, survey.resource);
        if (stowed > 0) {
          this.mineTick += dt;
          if (this.mineTick > 0.35) {
            this.mineTick = 0;
            this.audio.mineClink();
          }
        }
      }
      if (survey.depleted) {
        this.log.add(this.missionTime, 'mine', `Mined out ${survey.name}: ${survey.mined} ${survey.resource} aboard.`);
      }
    }
  }

  _dock() {
    const ship = this.ship;
    const parts = [];
    // Win check first: all surveyed + docked home = mission complete.
    const wasComplete = allSurveyed(this.surveys);
    if (this.resources.cargo > 0) {
      // Average value of the load: use the last kind's value, default 4.
      const last = this.surveys.find((s) => s.resource === this.resources.cargoKind);
      const value = last ? last.value : 4;
      const sale = this.resources.sellAll(value);
      parts.push(`sold ${sale.units} ${this.resources.cargoKind ?? 'cargo'} for ${sale.paid}◈`);
      this.log.add(this.missionTime, 'sale', `Sold ${sale.units} units at Haven for ${sale.paid}◈ (banked ${this.resources.banked}).`);
    }
    const bought = this.resources.buyFuel(ship, CONFIG.fuelMax);
    if (bought > 0) parts.push(`refuelled +${bought}`);
    const fixed = this.resources.buyRepair(ship);
    if (fixed > 0) parts.push(`hull repaired +${Math.round(fixed)}`);
    this.docked = true;
    this.audio.dockChime();
    this.dockMessage = parts.length > 0
      ? `Docked at Haven — ${parts.join(' · ')}.`
      : 'Docked at Haven Station — tanks full, hull sound.';
    if (wasComplete) {
      this._endGame(null);
      return;
    }
    this.log.add(this.missionTime, 'info', this.dockMessage);
  }

  _updateHazards(dt) {
    const ship = this.ship;
    // Planets and the station are solid: bounce off, no damage (gentle).
    for (const p of this.sector.planets) {
      if (hitsBody(ship, p)) bounceOff(ship, p);
    }
    if (hitsBody(ship, this.sector.station)) bounceOff(ship, this.sector.station);
    // Asteroids hurt.
    for (const a of this.sector.asteroids) {
      const dx = ship.x - a.x;
      const dy = ship.y - a.y;
      const r = CONFIG.shipRadius + a.r;
      if (dx * dx + dy * dy < r * r) {
        if (ship.damage(CONFIG.asteroidHitDamage)) {
          this.audio.thud();
          this.log.add(this.missionTime, 'hazard', `Asteroid strike! Hull ${Math.ceil(ship.hull)}%.`);
        }
        bounceOff(ship, a);
      }
    }
  }

  _endGame(reason) {
    const discoveries = surveyedCount(this.surveys);
    const timeBonus = reason === null ? Math.max(0, 1800 - Math.floor(this.missionTime) * 2) : 0;
    this.result = {
      discoveries,
      banked: this.resources.banked,
      earned: this.resources.earned,
      time: this.missionTime,
      hull: this.ship.hull,
      score: this.resources.score(discoveries, timeBonus),
    };
    if (reason === null) {
      this.state = 'complete';
      this.audio.fanfare();
      this.log.add(this.missionTime, 'win', `MISSION COMPLETE — score ${this.result.score}.`);
    } else {
      this.state = 'gameover';
      this.gameOverReason = reason;
      this.audio.thud();
      this.log.add(this.missionTime, 'lose', reason === 'fuel' ? 'Out of fuel.' : 'Ship destroyed.');
    }
  }

  // ---- rendering ----------------------------------------------------------

  render() {
    const ctx = this.renderer.ctx;
    const cam = this.renderer.cameraFor(this.ship);
    ctx.save();
    this.renderer.drawBackground(ctx, this.sector, cam, this.time);
    ctx.translate(-cam.x, -cam.y);
    for (const a of this.sector.asteroids) this.renderer.drawAsteroid(ctx, a);
    this.renderer.drawStation(ctx, this.sector.station, this.time);
    for (const s of this.surveys) this.renderer.drawPlanet(ctx, s.planet, s, this.time);
    this.renderer.drawNavTarget(ctx, this.ship, this.navTarget);
    const near = nearestPlanet(this.sector, this.ship.x, this.ship.y, CONFIG.scanRange);
    if (near) {
      const survey = this.surveys.find((x) => x.planet.id === near.planet.id);
      if (survey && !survey.surveyed && survey.scanProgress > 0) {
        this.renderer.drawScanBeam(ctx, this.ship, near.planet, survey.scanProgress);
      }
    }
    this.renderer.drawShip(ctx, this.ship, this.time);
    ctx.restore();
    // Screen-space HUD and overlays.
    const s = {
      ship: this.ship,
      resources: this.resources,
      log: this.log,
      surveys: this.surveys,
      missionTime: this.missionTime,
      flare: this.flare,
      hint: this.hint,
      dockMessage: this.dockMessage,
    };
    if (this.state === 'title') {
      this.renderer.drawHud(ctx, { ...s, hint: '' });
      this.renderer.drawTitle(ctx, this.sector, this.surveys);
    } else if (this.state === 'map') {
      // Map is a full-screen overlay; the HUD stays hidden behind it so
      // nothing overlaps the map's own labels.
      this.renderer.drawMap(ctx, this.sector, this.surveys, this.ship);
    } else if (this.state === 'complete') {
      this.renderer.drawHud(ctx, s);
      this.renderer.drawEnd(ctx, this.result);
    } else if (this.state === 'gameover') {
      this.renderer.drawHud(ctx, s);
      this.renderer.drawGameOver(ctx, this.gameOverReason, this.result);
    } else if (this.state === 'paused') {
      this.renderer.drawHud(ctx, s);
      this.renderer.drawPaused(ctx);
    } else {
      this.renderer.drawHud(ctx, s);
      if (this.docked) this.renderer.drawDocked(ctx, s);
    }
  }

  // ---- screenshot staging -------------------------------------------------
  // Deterministic scenes for ?shot=. Each builds a fixed state and renders
  // one frame; the play-test drives the same code paths live instead.

  applyShot(shot) {
    this.newGame();
    if (shot === 'start') {
      this.state = 'title';
      this.ship.x = this.sector.station.x + 260;
      this.ship.y = this.sector.station.y - 40;
      return;
    }
    if (shot === 'play') {
      this.state = 'playing';
      this.missionTime = 342;
      const pyrrhos = this.surveys.find((s) => s.planet.id === 'pyrrhos');
      const aurelia = this.surveys.find((s) => s.planet.id === 'aurelia');
      const thalassa = this.surveys.find((s) => s.planet.id === 'thalassa');
      aurelia.surveyed = true;
      aurelia.scanProgress = 1;
      aurelia.remaining = 78;
      aurelia.mined = 42;
      thalassa.surveyed = true;
      thalassa.scanProgress = 1;
      thalassa.remaining = 96;
      thalassa.mined = 44;
      pyrrhos.scanProgress = 0.62;
      this.ship.x = pyrrhos.planet.x - 190;
      this.ship.y = pyrrhos.planet.y + 120;
      this.ship.angle = Math.atan2(pyrrhos.planet.y - this.ship.y, pyrrhos.planet.x - this.ship.x);
      this.ship.vx = 60;
      this.ship.vy = -25;
      this.ship.thrusting = true;
      this.ship.fuel = 68;
      this.ship.hull = 87;
      this.resources.cargo = 42;
      this.resources.cargoKind = 'Water Ice';
      this.resources.credits = 214;
      this.resources.banked = 86;
      this.resources.earned = 258;
      this.log.add(41, 'scan', 'SURVEYED Aurelia: Water Ice ×120 (+50◈)');
      this.log.add(118, 'mine', 'Mined 42 Water Ice from Aurelia.');
      this.log.add(203, 'sale', 'Sold 86 units at Haven · 258◈.');
      this.log.add(277, 'scan', 'SURVEYED Thalassa: Bio Samples ×140 (+50◈)');
      this.log.add(318, 'info', 'Course set: Pyrrhos.');
      this.log.add(342, 'info', 'Scanning Pyrrhos — hold the beam…');
      this.navTarget = pyrrhos.planet;
      return;
    }
    if (shot === 'map') {
      this.state = 'map';
      this.missionTime = 512;
      for (const id of ['aurelia', 'thalassa', 'kargath', 'varkesh']) {
        const sv = this.surveys.find((s) => s.planet.id === id);
        sv.surveyed = true;
        sv.scanProgress = 1;
        sv.remaining = 60 + (id.length % 5) * 11;
        sv.mined = 40;
      }
      this.ship.x = 2100;
      this.ship.y = 1750;
      this.ship.fuel = 74;
      this.ship.hull = 91;
      this.resources.cargo = 58;
      this.resources.cargoKind = 'Rare Metals';
      this.resources.credits = 431;
      this.resources.banked = 204;
      this.resources.earned = 612;
      this.log.add(512, 'info', 'Sector map open — 4 of 6 worlds charted.');
      return;
    }
    if (shot === 'end') {
      this.state = 'complete';
      this.missionTime = 893;
      for (const sv of this.surveys) {
        sv.surveyed = true;
        sv.scanProgress = 1;
        sv.remaining = 12 + (sv.planet.yield % 40);
        sv.mined = sv.planet.yield - sv.remaining;
      }
      this.ship.x = this.sector.station.x + 120;
      this.ship.y = this.sector.station.y + 60;
      this.ship.fuel = 41;
      this.ship.hull = 72;
      this.resources.cargo = 0;
      this.resources.banked = 412;
      this.resources.earned = 1684;
      this.resources.credits = 1704;
      this.result = {
        discoveries: 6,
        banked: 412,
        earned: 1684,
        time: 893,
        hull: 72,
        score: 412 * 2 + 6 * 100 + Math.max(0, 1800 - 893 * 2),
      };
      this.log.add(893, 'win', 'MISSION COMPLETE — score 1438.');
      return;
    }
  }
}
