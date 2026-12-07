// Starlight Survey — the economy: cargo hold, credits, banking.
// Mined resources sit in the hold until sold at Haven Station. Selling
// banks the haul (score) and pays credits; credits buy fuel and hull repair.
// Nothing here touches the DOM — game.js calls in, render.js reads out.
import { CONFIG } from './config.js';

export class Resources {
  constructor() {
    this.reset();
  }

  reset() {
    this.cargo = 0; // units in the hold right now
    this.cargoKind = null; // resource name of the current load
    this.credits = 20; // starting stake from the Survey Guild
    this.banked = 0; // total units sold at Haven (the score's backbone)
    this.earned = 0; // total credits earned from sales
  }

  get cargoFree() {
    return CONFIG.cargoMax - this.cargo;
  }

  get cargoFull() {
    return this.cargo >= CONFIG.cargoMax;
  }

  // Stow mined units. Mixed loads are allowed; the kind shown is the latest.
  stow(amount, kind) {
    const room = this.cargoFree;
    const taken = Math.min(amount, room);
    this.cargo += taken;
    if (taken > 0) this.cargoKind = kind;
    return taken;
  }

  // Sell everything in the hold at `value` credits a unit.
  sellAll(valuePerUnit) {
    const units = this.cargo;
    const paid = units * valuePerUnit;
    this.credits += paid;
    this.earned += paid;
    this.banked += units;
    this.cargo = 0;
    this.cargoKind = null;
    return { units, paid };
  }

  // Buy fuel at the station price. Returns units actually bought.
  buyFuel(ship, wantUnits) {
    const affordable = Math.floor(this.credits / CONFIG.fuelPrice);
    const room = CONFIG.fuelMax - ship.fuel;
    const units = Math.max(0, Math.min(wantUnits, affordable, room));
    this.credits -= units * CONFIG.fuelPrice;
    ship.refuel(units);
    return units;
  }

  // Hull repair at the station: 1 credit per 2 hull, rounded down.
  buyRepair(ship) {
    const missing = CONFIG.hullMax - ship.hull;
    if (missing <= 0) return 0;
    const afford = Math.floor(this.credits * 2);
    const fixed = Math.min(missing, afford);
    this.credits -= Math.ceil(fixed / 2);
    ship.repair(fixed);
    return fixed;
  }

  // Discovery bonus paid when a scan completes.
  discoveryBonus() {
    this.credits += CONFIG.creditsPerDiscovery;
    return CONFIG.creditsPerDiscovery;
  }

  // Final score: banked haul, discoveries and a time bonus added by game.js.
  // Rounded so the results screen never shows a fraction.
  score(discoveries, timeBonus) {
    return Math.round(this.banked * 2 + discoveries * 100 + timeBonus);
  }
}
