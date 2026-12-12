// Lantern Deep tuning: five gardens that grow wider, darker and better guarded.
// Every number the world, renderer and screenshot staging share lives here.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const STEP = 1 / 60;
export const BEST_KEY = 'lantern-deep-best-score';

export const LEVELS = [
  { name: 'Dawn Hedge',      cols: 19, rows: 13, keys: 2, sentinels: 1, traps: 4,  gems: 10, seconds: 110, braid: 0.10, hue: 96 },
  { name: 'Sunken Court',    cols: 21, rows: 15, keys: 2, sentinels: 2, traps: 7,  gems: 12, seconds: 125, braid: 0.12, hue: 168 },
  { name: 'Thorn Vault',     cols: 23, rows: 15, keys: 3, sentinels: 3, traps: 10, gems: 14, seconds: 140, braid: 0.14, hue: 268 },
  { name: 'Ember Deep',      cols: 25, rows: 17, keys: 3, sentinels: 4, traps: 13, gems: 16, seconds: 160, braid: 0.15, hue: 24 },
  { name: 'Crown of Roots',  cols: 27, rows: 19, keys: 4, sentinels: 5, traps: 16, gems: 18, seconds: 180, braid: 0.16, hue: 44 },
];

export const PLAYER_SPEED = 4.35;      // cells per second
export const SPRINT_SPEED = 6.05;
export const PLAYER_RADIUS = 0.31;
export const LANTERN_RADIUS = 1.8;     // cells revealed around the keeper
export const FLARE_RADIUS = 6.5;
export const MAX_HEARTS = 3;
export const START_OIL = 2;            // lantern flares carried into a level

export const SCORE = { gem: 50, key: 250, oil: 40, hourglass: 40, heart: 100, level: 1000, perSecondLeft: 10, perMapPercent: 5 };

export const PALETTE = {
  ink: '#071018',
  panel: '#0d1b26',
  panelEdge: '#274b5c',
  parchment: '#f4e3b2',
  parchmentDim: '#b8a67c',
  gold: '#ffc94d',
  ember: '#ff8a3d',
  teal: '#35d0ba',
  rose: '#ff5d73',
  violet: '#b18cff',
  floor: '#17384a',
  floorSeen: '#1f4c5e',
  wall: '#0a2e2a',
  wallTop: '#1d6a4a',
};
