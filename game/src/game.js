// The rules of a run: what the walker can mine and build, how a heartseed grows a mound of fresh
// stone back, when the rim gives way, and how a run ends. It owns the world, the walker and the bag,
// rebuilds the mesh after every change, and reports events to whoever wants to make noise or UI.
import {
  AIR, BLOCKS, CRUMBLE, CRYSTALS, CRYSTAL, HEART, HOTBAR, LOAM, SLATE, START_BAG, TURF, WORLD,
} from './config.js';
import { buildMesh } from './mesher.js';
import { createPlayer } from './player.js';
import { createWorld } from './world.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';

const VOID_Y = -18;
const LOOK_SPEED = 0.0022;

export function createGame(seed, handlers = {}) {
  const world = createWorld(seed);
  const player = createPlayer(world);
  const run = {
    mode: MODE_TITLE,
    seed,
    time: 0,
    crystals: 0,
    slot: 0,
    bag: { ...START_BAG },
    mined: 0,
    placed: 0,
    crumbleClock: 0,
    shake: 0,
    reason: '',
    detail: '',
    growths: [],
  };

  const say = (text) => handlers.onMessage?.(text);
  const changed = () => handlers.onTerrain?.(buildMesh(world));

  function reset(nextSeed = run.seed) {
    run.seed = nextSeed;
    world.state.seed = nextSeed;
    world.generate();
    player.spawn(WORLD.w >> 1, WORLD.d >> 1);
    Object.assign(run, {
      mode: MODE_TITLE,
      time: 0,
      crystals: 0,
      slot: 0,
      bag: { ...START_BAG },
      mined: 0,
      placed: 0,
      crumbleClock: 0,
      shake: 0,
      reason: '',
      detail: '',
      growths: [],
    });
    changed();
    handlers.onReset?.(world);
  }

  function collectCrystal(hit) {
    const crystal = world.state.crystals.find((item) => item.alive && item.x === hit.x && item.y === hit.y && item.z === hit.z);
    if (crystal) crystal.alive = false;
    run.crystals += 1;
    handlers.onCrystal?.(run.crystals, hit);
    if (run.crystals >= CRYSTALS) {
      run.mode = MODE_WON;
      handlers.onWin?.(run, world.integrity());
    } else {
      say(`Sky crystal ${run.crystals} of ${CRYSTALS} — ${CRYSTALS - run.crystals} to find`);
    }
  }

  /** Mine the voxel under the crosshair. Crystal voxels are collected, the rest go into the bag. */
  function breakBlock() {
    const hit = player.raycast();
    if (!hit) return false;
    const id = world.mine(hit.x, hit.y, hit.z);
    if (id === AIR) return false;
    run.mined += 1;
    if (id === CRYSTAL) {
      collectCrystal(hit);
    } else {
      run.bag[id] = (run.bag[id] ?? 0) + 1;
      if (id === HEART) say('A heartseed pod — Q plants it');
    }
    handlers.onMine?.(id, hit);
    changed();
    return true;
  }

  /** Place the selected block against the face under the crosshair. */
  function placeBlock() {
    const id = HOTBAR[run.slot];
    if (!run.bag[id] || run.bag[id] <= 0) {
      say(`No ${BLOCKS[id].name.toLowerCase()} left — mine some first`);
      return false;
    }
    const hit = player.raycast();
    if (!hit) return false;
    const x = hit.x + hit.normal[0];
    const y = hit.y + hit.normal[1];
    const z = hit.z + hit.normal[2];
    if (!world.inside(x, y, z) || world.get(x, y, z) !== AIR) return false;
    if (player.overlaps(x, y, z)) return false;
    world.build(x, y, z, id);
    run.bag[id] -= 1;
    run.placed += 1;
    handlers.onPlace?.(id, { x, y, z });
    changed();
    return true;
  }

  /**
   * Plant a heartseed where the crosshair points (or at the feet when it points at nothing) and
   * queue the mound it grows: a dome of turf over loam over slate, laid down a few blocks a second.
   */
  function plantSeed() {
    if (!run.bag[HEART] || run.bag[HEART] <= 0) {
      say('No heartseeds — dig one out of the deep stone');
      return false;
    }
    const hit = player.raycast();
    const body = player.body;
    const spot = hit
      ? { x: hit.x + hit.normal[0], y: hit.y + hit.normal[1], z: hit.z + hit.normal[2] }
      : { x: Math.floor(body.x), y: Math.floor(body.y) - 1, z: Math.floor(body.z) };
    if (!world.inside(spot.x, spot.y, spot.z) || world.get(spot.x, spot.y, spot.z) !== AIR) {
      say('Plant the seed on open ground');
      return false;
    }
    world.build(spot.x, spot.y, spot.z, HEART);
    run.bag[HEART] -= 1;

    const cells = [];
    const heights = new Map();
    for (let dy = -3; dy <= 2; dy += 1) {
      for (let dz = -4; dz <= 4; dz += 1) {
        for (let dx = -4; dx <= 4; dx += 1) {
          if ((dx * dx) / 17 + (dz * dz) / 17 + (dy * dy) / 9 > 1) continue;
          const x = spot.x + dx;
          const y = spot.y + dy;
          const z = spot.z + dz;
          if (!world.inside(x, y, z) || world.get(x, y, z) !== AIR) continue;
          cells.push({ x, y, z, distance: dx * dx + dz * dz + dy * dy * 1.4 });
          const key = `${x},${z}`;
          if (!heights.has(key) || heights.get(key) < y) heights.set(key, y);
        }
      }
    }
    cells.sort((a, b) => a.distance - b.distance);
    const grown = cells.map((cell) => {
      const key = `${cell.x},${cell.z}`;
      const top = heights.get(key);
      let id = SLATE;
      if (cell.y === top) id = TURF;
      else if (cell.y >= top - 2) id = LOAM;
      return { ...cell, id };
    });
    run.growths.push({ cells: grown, cursor: 0, timer: 0, x: spot.x, y: spot.y, z: spot.z });
    handlers.onPlant?.(spot);
    changed();
    return true;
  }

  function grow(dt) {
    if (run.growths.length === 0) return;
    let placedAny = false;
    for (let i = run.growths.length - 1; i >= 0; i -= 1) {
      const growth = run.growths[i];
      growth.timer += dt;
      while (growth.timer >= 0.05 && growth.cursor < growth.cells.length) {
        growth.timer -= 0.05;
        const cell = growth.cells[growth.cursor];
        growth.cursor += 1;
        if (world.get(cell.x, cell.y, cell.z) === AIR) {
          world.build(cell.x, cell.y, cell.z, cell.id);
          placedAny = true;
        }
      }
      if (growth.cursor >= growth.cells.length) {
        run.growths.splice(i, 1);
        handlers.onGrown?.();
      }
    }
    if (placedAny) changed();
  }

  function lose(reason, detail) {
    if (run.mode !== MODE_PLAY) return;
    run.mode = MODE_LOST;
    run.reason = reason;
    run.detail = detail;
    handlers.onLose?.(run, world.integrity(), reason, detail);
  }

  function step(dt, controls) {
    if (run.mode !== MODE_PLAY) return;
    run.time += dt;
    run.shake = Math.max(0, run.shake - dt * 1.4);

    const body = player.body;
    body.yaw -= (controls.lookX ?? 0) * LOOK_SPEED;
    body.pitch = Math.max(-1.45, Math.min(1.45, body.pitch - (controls.lookY ?? 0) * LOOK_SPEED));
    if (controls.slot >= 0 && controls.slot < HOTBAR.length) run.slot = controls.slot;

    player.update(dt, controls);

    if (controls.mine) breakBlock();
    if (controls.place) placeBlock();
    if (controls.plant) plantSeed();
    grow(dt);

    run.crumbleClock += dt;
    if (run.crumbleClock >= CRUMBLE.every) {
      run.crumbleClock -= CRUMBLE.every;
      const removed = world.crumble();
      if (removed.length) {
        run.shake = 0.7;
        handlers.onCrumble?.(removed);
        changed();
      }
    }

    // Integrity alone decides whether there is still an isle, so a beat that removes nothing but
    // leaves the count at zero still ends the run.
    if (world.integrity() <= 0) {
      lose('THE ISLE IS GONE', 'The core wore through: there is nothing left to stand on.');
      return;
    }

    if (player.body.y < VOID_Y) {
      lose('LOST TO THE VOID', 'You stepped off the driftstone and the sky kept you.');
    }
  }

  function startPlay() {
    run.mode = MODE_PLAY;
  }

  reset(seed);

  return {
    world,
    player,
    run,
    reset,
    step,
    startPlay,
    breakBlock,
    placeBlock,
    plantSeed,
    grow,
    changed,
    integrity: () => world.integrity(),
    blockName: (id) => BLOCKS[id].name,
  };
}
