// Boot and the one loop of Driftstone Isle: it builds the scene, the HUD, the sound and the input,
// wires the game's events to them, and runs the world in fixed 1/60 s steps. The pointer lock is the
// pause switch: lose it mid-run and the isle waits. ?shot=title|play|twist|goal stages a screenshot
// frame instead of the loop and sets window.__shotReady when it is painted.
import { BODY, ISLE, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createGame } from './game.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { createScene } from './scene.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.2;
const LOOK = 0.0022;

const canvas = document.getElementById('game');
const scene = createScene(canvas);
const hud = createHud();
const audio = createAudio();
const input = createInput(canvas);

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : (Math.random() * 1e9) >>> 0;

const game = createGame(seed, {
  onTerrain: (mesh) => scene.setTerrain(mesh),
  onReset: (world) => {
    scene.dust.clear();
    scene.debris.clear();
    scene.seeds.clear();
    scene.beacons.reset(world.state.crystals, world);
    hud.resetCache();
  },
  onMine: (id, hit) => {
    audio.mine();
    scene.dust.burst(hit.x, hit.y, hit.z, id, 7, 1);
  },
  onPlace: (id, at) => {
    audio.place();
    scene.dust.burst(at.x, at.y, at.z, id, 3, 0.5);
  },
  onCrystal: (count, hit) => {
    audio.crystal();
    scene.dust.burst(hit.x, hit.y, hit.z, 8, 18, 1.6);
  },
  onCrumble: (removed) => {
    audio.crumble();
    // A band lets go: block-sized chunks tumble into the sky, with dust behind them.
    for (let i = 0; i < removed.length; i += 3) {
      const voxel = removed[i];
      scene.debris.burst(voxel.x, voxel.y, voxel.z, voxel.id, 1, 2.4, 2.2);
      if (i % 6 === 0) scene.dust.burst(voxel.x, voxel.y, voxel.z, voxel.id, 3, 1.8);
    }
  },
  onPlant: (spot) => {
    audio.heart();
    scene.seeds.mark(spot.x, spot.y, spot.z, 1);
    scene.dust.burst(spot.x, spot.y, spot.z, 9, 14, 1.2);
  },
  onGrown: () => audio.grow(),
  onMessage: (text) => hud.say(text),
  onWin: (run, integrity) => {
    audio.win();
    hud.showWin(run, integrity);
    input.state.mineHeld = false;
    document.exitPointerLock?.();
  },
  onLose: (run, integrity, reason, detail) => {
    audio.lose();
    hud.showLose(run, integrity, reason, detail);
    hud.flashDamage(true);
    input.state.mineHeld = false;
    document.exitPointerLock?.();
  },
});

const player = game.player;
// A small handle for the console and for the screenshot tooling: the whole running game in one place.
window.driftstone = { game, scene, hud, audio, input };
let accumulator = 0;
let last = performance.now();
let mineTimer = 0;
let placeTimer = 0;
let stepTimer = 0;
let titleAngle = 0.4;

function beginRun(nextSeed) {
  game.reset(nextSeed);
  game.startPlay();
  hud.setScreen(null);
  audio.unlock();
  input.requestLock();
  accumulator = 0;
  hud.flashDamage(false);
}

hud.el('title').addEventListener('click', () => beginRun(game.run.seed));
hud.el('paused').addEventListener('click', () => {
  game.run.mode = 'play';
  hud.setScreen(null);
  audio.unlock();
  input.requestLock();
});
hud.el('win').addEventListener('click', () => beginRun((Math.random() * 1e9) >>> 0));
hud.el('lose').addEventListener('click', () => beginRun((Math.random() * 1e9) >>> 0));
canvas.addEventListener('click', () => {
  if (game.run.mode === 'play' && !input.state.locked) input.requestLock();
});
window.addEventListener('keydown', (event) => {
  if (!['Space', 'Enter', 'KeyW'].includes(event.code)) return;
  if (game.run.mode === 'title') beginRun(game.run.seed);
});
document.addEventListener('pointerlockchange', () => {
  if (!input.state.locked && game.run.mode === 'play') {
    game.run.mode = 'paused';
    hud.setScreen('paused');
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.run.mode === 'play') {
    game.run.mode = 'paused';
    hud.setScreen('paused');
    document.exitPointerLock?.();
  }
});

function placeCamera(dt) {
  const { run } = game;
  const camera = scene.camera;
  const body = player.body;
  if (run.mode === 'title') {
    titleAngle += dt * 0.075;
    camera.position.set(
      ISLE.cx + Math.cos(titleAngle) * 31,
      ISLE.top + 7 + Math.sin(titleAngle * 0.7) * 1.2,
      ISLE.cz + Math.sin(titleAngle) * 31,
    );
    camera.lookAt(ISLE.cx, ISLE.top - 8, ISLE.cz);
    return;
  }
  const sway = scene.bob();
  camera.position.set(body.x + sway.x, body.y + BODY.eye + sway.y, body.z);
  camera.rotation.set(body.pitch, body.yaw, 0);
  if (run.shake > 0) {
    const shake = run.shake;
    camera.position.x += Math.sin(run.time * 47) * shake * 0.05;
    camera.position.y += Math.cos(run.time * 53) * shake * 0.04;
    camera.rotation.z = Math.sin(run.time * 39) * shake * 0.006;
  } else {
    camera.rotation.z = 0;
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(MAX_FRAME, (now - last) / 1000);
  last = now;
  const { run } = game;
  const playing = run.mode === 'play';

  if (playing) {
    const look = input.takeLook();
    const clicks = input.takeClicks();
    const slot = input.takeSlot();
    const held = input.heldActions();
    const body = player.body;

    if (look.x || look.y) {
      body.yaw -= look.x * LOOK;
      body.pitch = Math.max(-1.45, Math.min(1.45, body.pitch - look.y * LOOK));
    }
    if (slot >= 0) run.slot = slot;
    if (clicks.plant) game.plantSeed();

    mineTimer -= dt;
    placeTimer -= dt;
    if (clicks.mine) {
      game.breakBlock();
      mineTimer = 0.24;
    } else if (held.mine && mineTimer <= 0) {
      game.breakBlock();
      mineTimer = 0.24;
    }
    if (clicks.place) {
      game.placeBlock();
      placeTimer = 0.2;
    } else if (held.place && placeTimer <= 0) {
      game.placeBlock();
      placeTimer = 0.2;
    }

    accumulator = Math.min(accumulator + dt, MAX_FRAME);
    const move = input.move();
    while (accumulator >= STEP) {
      game.step(STEP, { ...move, lookX: 0, lookY: 0, slot: -1, mine: false, place: false, plant: false });
      accumulator -= STEP;
    }

    const speed = Math.hypot(body.vx, body.vz);
    stepTimer -= dt;
    if (body.onGround && speed > 1.6 && stepTimer <= 0) {
      audio.step();
      stepTimer = 0.44;
    }
    scene.updateWalk(dt, speed, body.onGround);
  } else {
    input.takeLook();
    accumulator = 0;
    scene.updateWalk(dt, 0, true);
  }

  placeCamera(dt);
  scene.dust.update(dt);
  scene.debris.update(dt);
  scene.seeds.update(dt);
  scene.beacons.update(run.time + performance.now() * 0.001);
  hud.sync(game);
  scene.render();
}

if (shot) {
  const staged = stageShot(shot, { game, hud, scene });
  const body = game.player.body;
  if (staged?.camera) {
    scene.camera.position.set(...staged.camera.position);
    scene.camera.lookAt(...staged.camera.target);
  } else {
    scene.camera.position.set(body.x, body.y + BODY.eye, body.z);
    scene.camera.rotation.set(body.pitch, body.yaw, 0);
  }
  scene.beacons.update(1.6);
  scene.dust.update(0.016);
  scene.debris.update(0.016);
  scene.seeds.update(0.016);
  hud.sync(game);
  const paint = () => {
    scene.render();
    window.__shotReady = true;
  };
  requestAnimationFrame(() => requestAnimationFrame(paint));
} else {
  requestAnimationFrame(frame);
}
