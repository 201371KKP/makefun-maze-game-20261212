/* Level definitions and tuning for Crystal Cavern. */
export const LEVELS = [
  { cols: 13, rows: 9, keys: 1, crystals: 8, spikes: 4, seed: 12012026, par: 75 },
  { cols: 17, rows: 11, keys: 2, crystals: 11, spikes: 7, seed: 7712026, par: 120 },
  { cols: 21, rows: 13, keys: 3, crystals: 14, spikes: 10, seed: 424242, par: 180 },
];

export const TUNING = {
  fogRadius: 2.35,
  crystalScore: 100,
  keyScore: 250,
  spikePenaltySeconds: 5,
  stepMs: 118,
  bestKey: 'crystal-cavern-best-seconds',
};

export const PALETTE = {
  floor: '#2a1656',
  floorAlt: '#311b63',
  exploredFloor: '#211145',
  wall: '#9d6bff',
  wallCore: '#e6d4ff',
  wallDim: '#6d4fc2',
  gold: '#ffd54f',
  crystal: '#80deea',
  portal: '#69f0ae',
  portalLocked: '#ffb74d',
};
