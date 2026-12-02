// DUSTLINE GP — shared constants. One job: the numbers every module agrees on.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2400;
export const WORLD_H = 1500;
export const TOTAL_LAPS = 3;
export const ROAD_HALF = 46;
export const CAR_LEN = 46;
export const CAR_WID = 22;
export const DT = 1 / 60;
export const MAX_SPEED = 560; // world units per second at full chat
export const KMH_PER_UNIT = 0.62; // display conversion: 560 u/s reads ~347 km/h
export const CHECKPOINTS = 8;

// The field: the player plus five rivals, each with its own pace and silhouette.
export const DRIVERS = [
  { name: 'YOU', number: 7, color: '#f5a623', roof: '#c47f0e', top: 566, accel: 306, grip: 3.4, skill: 0.99, player: true },
  { name: 'VEX', number: 23, color: '#19b8a6', roof: '#0f7a6e', top: 552, accel: 292, grip: 3.3, skill: 0.95 },
  { name: 'ROOK', number: 11, color: '#e5484d', roof: '#a92c30', top: 548, accel: 296, grip: 3.35, skill: 0.93 },
  { name: 'NOVA', number: 44, color: '#8b5cf6', roof: '#5f38b8', top: 556, accel: 288, grip: 3.25, skill: 0.96 },
  { name: 'PIP', number: 8, color: '#84cc16', roof: '#5a8f0e', top: 544, accel: 300, grip: 3.45, skill: 0.9 },
  { name: 'DUNE', number: 31, color: '#f97316', roof: '#b45309', top: 550, accel: 290, grip: 3.3, skill: 0.94 },
];

// Boost pads sit on the main straight, at these fractions of a lap.
export const BOOST_S = [0.045, 0.09, 0.135];
export const BOOST_LANE = [-16, 14, -16];
