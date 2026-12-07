// Starlight Survey — planet survey and mining state.
// A planet starts unknown: name and kind known from the charts, resource
// hidden until scanned. Scanning reveals the yield; mining drains it into
// the ship's cargo hold. All mutable survey state lives here.
import { CONFIG } from './config.js';

const CONFIG_SCAN_DECAY = CONFIG.scanDecayPerSec;
export class PlanetSurvey {
  constructor(planet) {
    this.planet = planet;
    this.surveyed = false;
    this.scanProgress = 0; // 0..1 while the scan beam is on the planet
    this.remaining = planet.yield; // resource units left to mine
    this.mined = 0;
  }

  get name() { return this.planet.name; }
  get kind() { return this.planet.kind; }
  get resource() { return this.planet.resource; }
  get value() { return this.planet.value; }

  // Advance a scan by dt seconds. Returns true the moment it completes.
  scan(dt, scanTimeSec) {
    if (this.surveyed) return false;
    this.scanProgress = Math.min(1, this.scanProgress + dt / scanTimeSec);
    if (this.scanProgress >= 1) {
      this.surveyed = true;
      return true;
    }
    return false;
  }

  // Mining decays if the beam is broken; call with dt while mining, 0 to cool.
  holdScan(dt, scanTimeSec) {
    if (this.surveyed) return false;
    if (dt <= 0) {
      this.scanProgress = Math.max(0, this.scanProgress - CONFIG_SCAN_DECAY);
      return false;
    }
    return this.scan(dt, scanTimeSec);
  }

  // Mine `amount` units. Returns how much actually came out.
  mine(amount) {
    const taken = Math.min(amount, this.remaining);
    this.remaining -= taken;
    this.mined += taken;
    return taken;
  }

  get depleted() { return this.remaining <= 0; }
}

// Build the survey table for a sector's planets.
export function buildSurveys(sector) {
  return sector.planets.map((p) => new PlanetSurvey(p));
}

export function surveyedCount(surveys) {
  return surveys.filter((s) => s.surveyed).length;
}

export function allSurveyed(surveys) {
  return surveys.length > 0 && surveys.every((s) => s.surveyed);
}
