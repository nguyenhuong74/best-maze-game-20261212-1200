// Lantern Labyrinth — configuration: levels, palette, tuning.
// One job: every number the rest of the game reads, in one place.

export const GAME_TITLE = 'Lantern Labyrinth';

export const PALETTE = {
  background: '#0d0b16',
  floor: '#241f38',
  floorAlt: '#2b2544',
  floorSeen: '#221c33',
  wall: '#6b5b95',
  wallTop: '#8f7cc0',
  wallEdge: '#4a3f6e',
  player: '#ffd166',
  playerRing: '#fff3c4',
  exit: '#3ddc97',
  exitGlow: '#9ff5cf',
  door: '#f4a259',
  doorFrame: '#c97b2d',
  key: '#ffe066',
  oil: '#4cc9f0',
  compass: '#e07a5f',
  warden: '#ef476f',
  wardenEye: '#ffffff',
  text: '#f4f1de',
  muted: '#a89fc7',
  danger: '#ff5d5d',
  gold: '#ffd166',
};

// Five levels; each one is bigger, darker and busier than the last.
// cols/rows are cell counts (walls sit between cells).
export const LEVELS = [
  { name: 'The Gatehouse',  cols: 13, rows: 9,  keys: 1, doors: 1, oilFlasks: 3, wardens: 0, oilDrain: 0.55, wardenSpeed: 0 },
  { name: 'The Cellars',    cols: 17, rows: 11, keys: 1, doors: 1, oilFlasks: 3, wardens: 1, oilDrain: 0.7,  wardenSpeed: 900 },
  { name: 'The Archives',   cols: 21, rows: 13, keys: 2, doors: 2, oilFlasks: 4, wardens: 1, oilDrain: 0.85, wardenSpeed: 800 },
  { name: 'The Deep Halls', cols: 25, rows: 15, keys: 2, doors: 2, oilFlasks: 4, wardens: 2, oilDrain: 1.0,  wardenSpeed: 720 },
  { name: 'The Heart',      cols: 29, rows: 17, keys: 3, doors: 3, oilFlasks: 5, wardens: 2, oilDrain: 1.15, wardenSpeed: 650 },
];

export const TUNING = {
  cellPx: 44,            // base cell size in pixels (canvas scales to fit)
  moveMs: 130,           // milliseconds per cell step — snappy on purpose
  lanternRadius: 4.2,    // cells of light at full oil
  lanternMinRadius: 1.6, // cells of light when the oil runs dry
  oilMax: 100,
  oilPickup: 45,
  compassUsesPerLevel: 3,
  compassSeconds: 3.5,
  wardenPenaltySeconds: 15, // wrong turn into the warden costs this much time
  wardenCatchRadius: 0.55,  // cells
  startOil: 100,
  autoWalkMs: 120,
};
