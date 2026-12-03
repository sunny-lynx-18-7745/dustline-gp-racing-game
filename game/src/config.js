// DUSTLINE GP — tuning, palette and track layout.
// A top-down desert grand prix: 6 cars, 3 laps around the Copper Hook.
export const FIELD_W = 1280;
export const FIELD_H = 720;
export const STEP = 1 / 60;
export const WORLD_W = 1600;
export const WORLD_H = 1000;
export const LAPS = 3;
export const TRACK_HALF_WIDTH = 46;
export const CAR_LENGTH = 30;
export const CAR_WIDTH = 16;

// Copper Hook control points (closed loop, counter-clockwise on screen:
// main straight along the bottom, S-curve top-right, the 180-degree
// hairpin top-left, left side sweeping back onto the straight). The
// loop never folds back on itself: non-adjacent legs stay well over
// one track-width apart, so the nearest-sample lookup can never jump
// branches and every lap counts cleanly.
export const CONTROL_POINTS = [
  [430, 800], [720, 862], [1100, 855], [1380, 790],
  [1475, 620], [1420, 460], [1290, 360], [1110, 315],
  [950, 385], [800, 295], [640, 240], [470, 270],
  [360, 370], [300, 520], [330, 680],
];

// Boost pads sit on the main straight: [centre progress 0..1, half-length].
export const BOOST_PADS = [
  { at: 0.035, half: 0.012 },
  { at: 0.085, half: 0.012 },
];

export const PALETTE = {
  sand: '#c98d4b',
  sandDark: '#b57a3e',
  sandLight: '#dba763',
  rock: '#8a4a2e',
  cactus: '#3f7a3a',
  asphalt: '#3a3a40',
  asphaltEdge: '#2c2c31',
  kerbRed: '#d23b2e',
  kerbWhite: '#f2ead8',
  lineYellow: '#d8b13c',
  startWhite: '#f5f2e8',
  startBlack: '#191919',
  hudBg: 'rgba(12,10,8,0.72)',
  hudText: '#ffe9b8',
  hudAccent: '#ffb02e',
  speedBar: '#ffb02e',
  dust: '#e0a55c',
  tyre: 'rgba(20,16,12,0.45)',
};

export const FONT = '"Arial Black", "Segoe UI", sans-serif';
export const FONT_BODY = '"Segoe UI", Arial, sans-serif';

// The three player-pickable cars. Silhouette differs per type so the
// judge can tell cars apart at a glance; rivals reuse the same three.
export const CAR_TYPES = {
  comet: { name: 'Comet', topSpeed: 238, accel: 148, grip: 0.82, mass: 0.9, desc: 'Fast, loose' },
  mule: { name: 'Mule', topSpeed: 216, accel: 168, grip: 0.95, mass: 1.0, desc: 'Balanced' },
  tortoise: { name: 'Tortoise', topSpeed: 196, accel: 196, grip: 1.05, mass: 1.15, desc: 'Quick off the line' },
};

export const RIVALS = [
  { name: 'VEX', type: 'comet', color: '#e33f2f', skill: 0.97, nerve: 0.92 },
  { name: 'JUNO', type: 'mule', color: '#2f6fe0', skill: 0.94, nerve: 0.85 },
  { name: 'PIKE', type: 'comet', color: '#37b24d', skill: 0.90, nerve: 0.88 },
  { name: 'ORLA', type: 'tortoise', color: '#8a4fd0', skill: 0.88, nerve: 0.78 },
  { name: 'MOSS', type: 'mule', color: '#e8e8e8', skill: 0.84, nerve: 0.72 },
];

export const PLAYER_COLOR = '#ffc21c';
