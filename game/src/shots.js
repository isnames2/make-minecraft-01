// The staged frames behind ?shot=title|play|twist|goal. Each one is a real state of this game's own
// rules: the same generator, the same crumble, the same crystals, just advanced without a player at
// the keyboard, so the screenshot shows exactly what the code does.
import { BODY, ISLE, SAND, SLATE, TURF } from './config.js';

const SEED = 7;

/** Aim the walker's head at a point in the world. */
function lookAt(body, x, y, z) {
  const eyeY = body.y + BODY.eye;
  const dx = x - body.x;
  const dy = y - eyeY;
  const dz = z - body.z;
  body.yaw = Math.atan2(-dx, -dz);
  body.pitch = Math.max(-1.3, Math.min(1.3, Math.atan2(dy, Math.hypot(dx, dz))));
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

/** Let the rim fall a beat at a time, the way the run does every six seconds. */
function stageCrumble(game, beats) {
  for (let i = 0; i < beats; i += 1) game.world.crumble();
}

/** Mine a crystal's voxel and count it, the way breakBlock does when the crosshair is on it. */
function takeCrystal(game, home) {
  const world = game.world;
  const crystal = world.state.crystals.find((item) => item.alive && (!home || item.home === home));
  if (!crystal) return;
  world.mine(crystal.x, crystal.y, crystal.z);
  crystal.alive = false;
  game.run.crystals += 1;
}

/**
 * Block-sized chunks and dust coming off the eaten rim, then aged a little so the still catches them
 * in the air rather than at the instant they were made.
 */
function spillRim(scene, a0, a1, radius, count, baseY, age = 0.85) {
  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const angle = a0 + (a1 - a0) * t;
    const x = Math.round(ISLE.cx + Math.cos(angle) * radius);
    const z = Math.round(ISLE.cz + Math.sin(angle) * radius);
    const y = Math.round(baseY - (i % 5) * 1.9);
    const id = i % 3 === 0 ? TURF : SLATE;
    scene.debris.burst(x, y, z, id, 1, 2.2, 1.8);
    scene.dust.burst(x, y, z, id, 2, 1.4);
  }
  const step = 0.06;
  for (let t = 0; t < age; t += step) {
    scene.debris.update(step);
    scene.dust.update(step);
  }
}

/** A dug pit and a short run of placed blocks near the walker, so the ground shows it has been worked. */
function workTheGround(game) {
  const body = game.player.body;
  const world = game.world;
  const rightX = Math.cos(body.yaw);
  const rightZ = -Math.sin(body.yaw);
  const fx = -Math.sin(body.yaw);
  const fz = -Math.cos(body.yaw);
  const px = Math.floor(body.x + rightX * 3.4 + fx * 3.2);
  const pz = Math.floor(body.z + rightZ * 3.4 + fz * 3.2);
  const top = world.surfaceAt(px, pz);
  if (top > 0) {
    for (let dz = 0; dz <= 1; dz += 1) {
      for (let dx = 0; dx <= 1; dx += 1) {
        world.mine(px + dx, top, pz + dz);
        world.mine(px + dx, top - 1, pz + dz);
      }
    }
  }
  const sx = Math.floor(body.x - rightX * 4 + fx * 3);
  const sz = Math.floor(body.z - rightZ * 4 + fz * 3);
  const base = world.surfaceAt(sx, sz);
  if (base > 0) {
    for (let i = 0; i < 3; i += 1) world.build(sx + i, base + 1, sz, i === 1 ? TURF : SLATE);
    world.build(sx + 1, base + 2, sz, SLATE);
  }
}

export function stageShot(name, { game, hud, scene }) {
  game.reset(SEED);
  game.run.mode = 'play';
  hud.setScreen(null);
  scene.dust.clear();
  scene.debris.clear();
  scene.seeds.clear();
  const world = game.world;
  const body = game.player.body;
  let camera = null;

  if (name === 'play') {
    // Earlier in a run: the rim is eaten back a little, and the isle is still worth crossing.
    stageCrumble(game, 26);
    standOn(game, ISLE.cx + 0.5, ISLE.cz + 6.5);
    lookAt(body, ISLE.cx - 9, ISLE.top + 2, ISLE.cz - 5);
    workTheGround(game);
    takeCrystal(game, 'isle');
    takeCrystal(game, 'isle');
    game.changed();
    game.run.time = 84;
    game.run.mined = 51;
    game.run.placed = 7;
    hud.say('Six sky crystals are buried in the isle', 4);
  }

  if (name === 'twist') {
    // The rim has been eaten back to the middle: bridge out, and grow the gap back with a heartseed.
    const shardAngle = 0.55;
    const shardX = 63;
    const shardZ = 54;
    stageCrumble(game, 40);
    standOn(game, ISLE.cx + Math.cos(shardAngle) * 7, ISLE.cz + Math.sin(shardAngle) * 7);

    // A slate landing adrift in the gap, and a heartseed planted on it to grow fresh ground.
    const padAngle = shardAngle - 0.3;
    const padX = Math.round(ISLE.cx + Math.cos(padAngle) * 18);
    const padZ = Math.round(ISLE.cz + Math.sin(padAngle) * 18);
    const padY = 24;
    for (let dz = -1; dz <= 1; dz += 1) {
      for (let dx = -1; dx <= 1; dx += 1) world.build(padX + dx, padY, padZ + dz, SLATE);
    }
    body.x = padX + 0.5;
    body.z = padZ + 0.5;
    body.y = padY + 1.02;
    body.vx = 0;
    body.vy = 0;
    body.vz = 0;
    lookAt(body, padX + 1.4, padY + 1, padZ + 1.4);
    game.plantSeed();
    for (let i = 0; i < 26 && game.run.growths.length; i += 1) game.grow(0.5);
    // The dome closes over its own seed; set a second heartseed on the crown, the way a player would.
    const crownY = world.surfaceAt(padX, padZ) + 1;
    world.build(padX, crownY, padZ, 9);
    scene.seeds.mark(padX, crownY, padZ, 1);

    // A bridge of placed blocks stepping out from the isle's lip toward the far shard.
    for (let step = 0; step <= 14; step += 1) {
      const radius = 13 + step;
      const x = Math.round(ISLE.cx + Math.cos(shardAngle) * radius);
      const z = Math.round(ISLE.cz + Math.sin(shardAngle) * radius);
      const y = step > 11 ? 23 : 24;
      world.build(x, y, z, SAND);
      world.build(x, y, z + 1, step % 2 === 0 ? SAND : SLATE);
    }
    takeCrystal(game, 'isle');
    takeCrystal(game, 'isle');
    takeCrystal(game, 'isle');
    game.changed();

    // Stand back from the lip on what is left, so the frame holds the isle, the gap and the shard.
    const viewAngle = 0.35;
    const viewX = Math.round(ISLE.cx + Math.cos(viewAngle) * 8);
    const viewZ = Math.round(ISLE.cz + Math.sin(viewAngle) * 8);
    const perchY = world.surfaceAt(viewX, viewZ);
    // A single placed column under the walker's feet: a lookout that lifts the eye over the crags.
    for (let lift = 1; lift <= 3; lift += 1) world.build(viewX, perchY + lift, viewZ, SLATE);
    standOn(game, viewX + 0.5, viewZ + 0.5);
    lookAt(body, shardX + 0.5, 23.5, shardZ + 0.5);
    spillRim(scene, -0.32, -0.08, 14.5, 6, 26, 0.55);
    spillRim(scene, 0.92, 1.16, 14.5, 5, 25, 0.55);
    // Chunks tumbling off the broken lip, silhouetted against the sky over the drop.
    // Chunks in the gap between the bridge and the drop, where the camera can see them fall.
    const falling = [[54, 30, 50], [56, 28, 51], [53, 27, 48], [57, 26, 50], [55, 24, 52]];
    for (const [x, y, z] of falling) {
      scene.debris.burst(x, y, z, SLATE, 1, 1.6, 1);
      scene.dust.burst(x, y, z, SLATE, 2, 1.1);
    }
    for (let t = 0; t < 0.8; t += 0.06) {
      scene.debris.update(0.06);
      scene.dust.update(0.06);
    }
    game.run.time = 246;
    game.run.mined = 88;
    game.run.placed = 46;
    hud.say('The rim is going — bridge out or grow it back', 5);
  }

  if (name === 'goal') {
    // A run that ended in the void: the card sits over the drop the walker just stepped into.
    stageCrumble(game, 40);
    takeCrystal(game, 'isle');
    takeCrystal(game, 'isle');
    takeCrystal(game, 'shard');
    standOn(game, ISLE.cx + Math.cos(0.62) * 9.5, ISLE.cz + Math.sin(0.62) * 9.5);
    lookAt(body, ISLE.cx + Math.cos(0.62) * 30, ISLE.top - 14, ISLE.cz + Math.sin(0.62) * 30);
    game.changed();
    spillRim(scene, 0.2, 1.1, 12.8, 8, 24);
    game.run.time = 214;
    game.run.mined = 63;
    game.run.placed = 18;
    game.run.mode = 'lost';
    game.run.reason = 'LOST TO THE VOID';
    game.run.detail = 'The rim let go and the sky kept you.';
    hud.showLose(game.run, game.integrity(), game.run.reason, game.run.detail);
  }

  if (name === 'title') {
    // The cover shows the isle's real identity: a bitten rim, the far shards and their light shafts.
    stageCrumble(game, 30);
    game.changed();
    game.run.mode = 'title';
    hud.setScreen('title');
    game.run.time = 0;
    camera = {
      position: [
        ISLE.cx + Math.cos(2.15) * 50,
        ISLE.top + 13,
        ISLE.cz + Math.sin(2.15) * 50,
      ],
      target: [ISLE.cx, ISLE.top - 8, ISLE.cz],
    };
  }

  if (name !== 'goal') game.changed();
  scene.beacons.reset(world.state.crystals, world);
  hud.sync(game);
  return camera ? { camera } : null;
}
