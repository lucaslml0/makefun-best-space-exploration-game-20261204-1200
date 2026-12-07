// Starlight Survey — sector configuration.
// Every tunable number for the game lives here: world size, ship handling,
// the six survey targets, the home station, hazards and the economy.
export const CONFIG = {
  // Logical canvas size (the game renders at this resolution and scales).
  viewW: 1280,
  viewH: 720,
  // Sector the ship flies in, in world pixels.
  worldW: 4200,
  worldH: 3000,
  // Ship handling.
  shipRadius: 14,
  thrustAccel: 240,
  turnSpeed: 3.4,
  maxSpeed: 340,
  brakeDamp: 1.6,
  // Fuel: 100 units full. Thrust burns fuel; scanning and mining do not.
  fuelMax: 100,
  fuelBurnPerSec: 1.35,
  fuelPrice: 2, // credits per unit bought at Haven Station.
  // Hull: 100 full. Asteroid hits and solar flares damage it.
  hullMax: 100,
  asteroidHitDamage: 12,
  flareDamagePerSec: 2.5,
  flareCycleSec: 48,
  flareDurationSec: 9,
  // Survey + mining.
  scanRange: 240,
  scanTimeSec: 4,
  scanDecayPerSec: 0.12, // how fast an interrupted scan fades
  mineRange: 200,
  mineRatePerSec: 9,
  cargoMax: 100,
  // Docking at the home station.
  dockRange: 220,
  stationShieldRange: 420,
  // Scoring.
  creditsPerDiscovery: 50,
  winBankedTarget: 0, // win = all six surveyed and docked home; banked is score.
};

// The six planets of the Kestrel Sector. Each has a distinct resource, a
// distinct look (see render.js) and a hazard waiting nearby.
export const PLANETS = [
  {
    id: 'aurelia', name: 'Aurelia', kind: 'Ice World',
    resource: 'Water Ice', yield: 120, value: 3,
    x: 1150, y: 620, radius: 64,
    palette: ['#bfe6ff', '#7fc4ee', '#eaf7ff'],
    hazard: 'Ice shards drift in a belt just spinward of Aurelia.',
    blurb: 'A frozen ocean world. Its ice feeds the sector\'s water recyclers.',
  },
  {
    id: 'pyrrhos', name: 'Pyrrhos', kind: 'Lava World',
    resource: 'Magma Ore', yield: 150, value: 5,
    x: 3350, y: 520, radius: 58,
    palette: ['#ff9a3d', '#d63c1e', '#ffd23d'],
    hazard: 'Solar flares lash this side of the sector. Shelter near Haven.',
    blurb: 'Rivers of molten rock. Magma ore is the sector\'s best-paying haul.',
  },
  {
    id: 'zephyria', name: 'Zephyria', kind: 'Gas Giant',
    resource: 'Helium-3', yield: 180, value: 4,
    x: 3650, y: 2250, radius: 96,
    palette: ['#e8c37a', '#c98f4e', '#f4e3b2'],
    hazard: 'Zephyria\'s ring shepherds a dense rock field.',
    blurb: 'A banded giant. Skim Helium-3 from its upper clouds.',
  },
  {
    id: 'varkesh', name: 'Varkesh', kind: 'Derelict Station',
    resource: 'Salvage', yield: 90, value: 6,
    x: 1850, y: 2520, radius: 46,
    palette: ['#9aa7b5', '#5d6b7a', '#c7d2dd'],
    hazard: 'The derelict sheds debris. Fly slow through its field.',
    blurb: 'A dead orbital ring, dark for forty years. Its salvage is priceless.',
  },
  {
    id: 'thalassa', name: 'Thalassa', kind: 'Ocean World',
    resource: 'Bio Samples', yield: 140, value: 4,
    x: 2650, y: 1450, radius: 72,
    palette: ['#3fa7d6', '#1d6fa8', '#9fe0f5'],
    hazard: 'Thalassa\'s storms throw spray — and rocks — into low orbit.',
    blurb: 'One endless sea. Its plankton blooms are a xenobiologist\'s dream.',
  },
  {
    id: 'kargath', name: 'Kargath', kind: 'Desert World',
    resource: 'Rare Metals', yield: 160, value: 5,
    x: 950, y: 2450, radius: 60,
    palette: ['#d99a4e', '#a8642c', '#f2cf8f'],
    hazard: 'Dust storms scour Kargath\'s orbit. Keep your hull up.',
    blurb: 'Red dunes hide veins of rare metals the foundries crave.',
  },
];

// Home base. Dock here to sell cargo, buy fuel and finish the survey.
export const STATION = {
  id: 'haven', name: 'Haven Station', x: 620, y: 1500, radius: 52,
};

// Three drifting asteroid belts, placed near (but not on top of) planets.
export const ASTEROID_BELTS = [
  { cx: 1500, cy: 800, r: 260, count: 14 },
  { cx: 3300, cy: 2050, r: 300, count: 16 },
  { cx: 2100, cy: 2350, r: 240, count: 12 },
];

// Mission briefing shown on the title screen and in the log at launch.
export const BRIEFING = [
  'Survey all 6 planets of the Kestrel Sector.',
  'Scan a planet (hold E nearby), then mine it (hold F).',
  'Dock at Haven Station (F) to sell cargo and refuel.',
  'Watch fuel and hull. Flares hurt — shelter near Haven.',
];
