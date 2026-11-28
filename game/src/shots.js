// The staged frames behind ?shot=title|play|twist|goal. Each one is a real state of this game's own
// rules: the same generator, the same crumble, the same crystals, just advanced without a player at
// the keyboard, so the screenshot shows exactly what the code does.
import { BODY, CRYSTALS, ISLE, SLATE, TURF, WOOD } from './config.js';

const SEED = 7;

/** Aim the walker's head at a point in the world. */
function lookAt(body, x, y, z) {
  const eyeY = body.y + BODY.eye;
  const dx = x - body.x;
  const dy = y - eyeY;
  const dz = z - body.z;
  body.yaw = Math.atan2(-dx, -dz);
  body.pitch = Math.max(-1.2, Math.min(1.2, Math.atan2(dy, Math.hypot(dx, dz))));
}

/** The height to stand at on a column, with a safe height for a column the crumble already took. */
function standHeight(world, x, z) {
  const top = world.surfaceAt(x, z);
  return (top < 0 ? ISLE.top : top) + 1.02;
}

function standOn(game, x, z) {
  const body = game.player.body;
  body.x = x;
  body.z = z;
  body.y = standHeight(game.world, Math.floor(x), Math.floor(z));
  body.vx = 0;
  body.vz = 0;
  body.vy = 0;
}

/** Mine a crystal's voxel and count it, the way breakBlock does when the crosshair is on it. */
function takeCrystal(game) {
  const world = game.world;
  const crystal = world.state.crystals.find((item) => item.alive);
  if (!crystal) return;
  world.mine(crystal.x, crystal.y, crystal.z);
  crystal.alive = false;
  game.run.crystals += 1;
}

/** A dug pit to the walker's right and a short stack of placed blocks beyond it. */
function workTheGround(game) {
  const body = game.player.body;
  const world = game.world;
  const rightX = Math.cos(body.yaw);
  const rightZ = -Math.sin(body.yaw);
  const fx = -Math.sin(body.yaw);
  const fz = -Math.cos(body.yaw);
  const px = Math.floor(body.x + rightX * 3.2 + fx * 2.4);
  const pz = Math.floor(body.z + rightZ * 3.2 + fz * 2.4);
  const top = world.surfaceAt(px, pz);
  if (top > 0) {
    for (let dz = 0; dz <= 1; dz += 1) {
      for (let dx = 0; dx <= 1; dx += 1) {
        world.mine(px + dx, top, pz + dz);
        world.mine(px + dx, top - 1, pz + dz);
      }
    }
  }
  const sx = Math.floor(body.x + rightX * 6 + fx * 1.5);
  const sz = Math.floor(body.z + rightZ * 6 + fz * 1.5);
  const base = world.surfaceAt(sx, sz);
  if (base > 0) {
    world.build(sx, base + 1, sz, SLATE);
    world.build(sx, base + 2, sz, SLATE);
    world.build(sx, base + 3, sz, WOOD);
    world.build(sx + 1, base + 1, sz, TURF);
  }
}

export function stageShot(name, { game, hud, scene }) {
  game.reset(SEED);
  game.run.mode = 'play';
  hud.setScreen(null);
  const world = game.world;

  if (name === 'play') {
    // On the stone shoulder of the middle crag, looking back across the isle at a buried crystal.
    standOn(game, 41.5, 47.8);
    lookAt(game.player.body, 33.5, 34.2, 44.5);
    workTheGround(game);
    takeCrystal(game);
    takeCrystal(game);
    game.run.time = 63;
    game.run.mined = 38;
    game.run.placed = 9;
    hud.say('Six sky crystals are buried in the isle', 4);
  }

  if (name === 'twist') {
    // Let the rim fall away, then bridge out over the gap it left toward a far shard.
    for (let i = 0; i < 12; i += 1) world.crumble();
    const shardAngle = 0.55;
    const standAngle = shardAngle - 0.34;
    standOn(game, ISLE.cx + Math.cos(standAngle) * 13.5, ISLE.cz + Math.sin(standAngle) * 13.5);
    const walkY = Math.floor(game.player.body.y) - 1;
    for (let step = 0; step <= 8; step += 1) {
      const radius = 16.5 + step;
      const x = Math.floor(ISLE.cx + Math.cos(shardAngle) * radius);
      const z = Math.floor(ISLE.cz + Math.sin(shardAngle) * radius);
      for (let dz = -1; dz <= 1; dz += 1) {
        world.build(x, walkY, z + dz, dz === 0 ? TURF : SLATE);
      }
    }
    takeCrystal(game);
    takeCrystal(game);
    takeCrystal(game);
    // The frame holds the eaten rim, the bridge just laid off it, and the drop on both sides.
    const body = game.player.body;
    lookAt(body, ISLE.cx + Math.cos(shardAngle) * 26, walkY + 1.6, ISLE.cz + Math.sin(shardAngle) * 26);
    game.run.time = 112;
    game.run.mined = 71;
    game.run.placed = 31;
    hud.say('The rim is going — bridge out or grow it back', 5);
    for (let i = 0; i < 10; i += 1) {
      const angle = standAngle - 0.42 + i * 0.09;
      scene.dust.burst(
        ISLE.cx + Math.cos(angle) * 17.4,
        walkY + 0.2 + (i % 3) * 0.45,
        ISLE.cz + Math.sin(angle) * 17.4,
        SLATE,
        5,
        1.3,
      );
    }
  }

  if (name === 'goal') {
    while (game.run.crystals < CRYSTALS) takeCrystal(game);
    standOn(game, 41.5, 47.8);
    lookAt(game.player.body, 33.5, 34.2, 44.5);
    game.run.time = 196;
    game.run.mined = 104;
    game.run.placed = 31;
    game.run.mode = 'won';
    game.changed();
    scene.beacons.reset(world.state.crystals, world);
    hud.showWin(game.run, game.integrity());
    hud.sync(game);
    return;
  }

  if (name === 'title') {
    game.run.mode = 'title';
    hud.setScreen('title');
    game.run.time = 0;
  }

  game.changed();
  scene.beacons.reset(world.state.crystals, world);
  hud.sync(game);
}
