// Every number Driftstone Isle is tuned by: the sky's size, the island's shape, the nine block
// kinds with their colours, the walker's body, and how fast the isle eats itself. One tile is one
// metre and one second is one second; the world is a grid of cubic tiles.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;

/** The voxel grid, in tiles. The isle sits in the middle; the outer shards float inside the rim. */
export const WORLD = { w: 80, h: 44, d: 80 };

/** The main isle: centre column and the radius its rim starts at, and the height of its middle. */
export const ISLE = { cx: 40, cz: 40, radius: 19.5, top: 24 };

/** The walker. `eye` is how far the camera sits above the feet. */
export const BODY = { half: 0.3, height: 1.75, eye: 1.62 };
export const MOVE = { walk: 5.4, sprint: 8.2, jump: 8.4, gravity: 26, maxFall: 34, stepUp: 1.02 };
export const REACH = 6;
export const FOV = 70;

/**
 * The crumble: a fresh band of rim falls every `every` seconds, and the front moves in by `step`.
 * The front starts right at the island's rim (see ISLE.radius) so the first band already drops
 * visible edge blocks, then walks inward for roughly eight minutes, leaving time to bridge out and
 * dig up all six crystals.
 */
export const CRUMBLE = { every: 6, step: 0.24, dust: 26 };

/** The radius the crumble front starts at: just inside the rim, so the first beat bites rock. */
export const CRUMBLE_START = 19.4;

/** Sky crystals to find, and the blocks the walker can carry. */
export const CRYSTALS = 6;

export const AIR = 0;
export const TURF = 1;
export const LOAM = 2;
export const SLATE = 3;
export const DEEP = 4;
export const SAND = 5;
export const WOOD = 6;
export const LEAF = 7;
export const CRYSTAL = 8;
export const HEART = 9;

/**
 * Every block kind: the name the HUD shows, whether it stops the walker, the colour its top, side
 * and underside faces mix from, and whether it glows (and so is drawn without shading).
 */
export const BLOCKS = [
  { name: 'Air', solid: false, top: '#000000', side: '#000000', bottom: '#000000', glow: false },
  { name: 'Turf', solid: true, top: '#3f9e8d', side: '#5d5040', bottom: '#493e33', glow: false },
  { name: 'Loam', solid: true, top: '#a35c3c', side: '#8e5537', bottom: '#6a3d2b', glow: false },
  { name: 'Slate', solid: true, top: '#5c7b93', side: '#557388', bottom: '#3c5266', glow: false },
  { name: 'Deep', solid: true, top: '#36435c', side: '#2f3b51', bottom: '#1f2839', glow: false },
  { name: 'Sand', solid: true, top: '#e6c184', side: '#d9b172', bottom: '#ae8b52', glow: false },
  { name: 'Wood', solid: true, top: '#7f5b4f', side: '#64443d', bottom: '#4d332f', glow: false },
  { name: 'Leaf', solid: true, top: '#2f8f78', side: '#2a7f6b', bottom: '#1d6153', glow: false },
  { name: 'Crystal', solid: true, top: '#c6feff', side: '#8df5ff', bottom: '#52dcf4', glow: true },
  { name: 'Heartseed', solid: true, top: '#ffc2e4', side: '#ff86c4', bottom: '#d64f96', glow: true },
];

/** The hotbar, in key order (1 to 6): what the walker can place. */
export const HOTBAR = [LOAM, SLATE, SAND, WOOD, TURF, HEART];

/** How many of each the walker starts with, so a fresh start can build at once. */
export const START_BAG = { [LOAM]: 24, [SLATE]: 20, [SAND]: 10, [WOOD]: 6, [TURF]: 8, [HEART]: 1 };

export const BEST_KEY = 'driftstone-best';
