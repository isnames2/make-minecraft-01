// Feedback that is not terrain: the dust a broken block or collapsing rim throws up, the block-sized
// chunks that fall out of a crumbling rim, the pink pulse of a planted heartseed, and the floating
// crystal beacons that mark where the six sky crystals wait until someone digs them out.
import * as THREE from 'three';
import { BLOCKS } from './config.js';

const MAX_DUST = 900;
const MAX_DEBRIS = 160;

function tintOf(id, shade = 1) {
  const hex = BLOCKS[id]?.side ?? '#ffffff';
  return [
    (Number.parseInt(hex.slice(1, 3), 16) / 255) * shade,
    (Number.parseInt(hex.slice(3, 5), 16) / 255) * shade,
    (Number.parseInt(hex.slice(5, 7), 16) / 255) * shade,
  ];
}

/** A fixed-size point cloud recycled as dust puffs, each with a colour taken from the block it came from. */
export function createDust(scene) {
  const positions = new Float32Array(MAX_DUST * 3);
  const colors = new Float32Array(MAX_DUST * 3);
  const velocity = new Float32Array(MAX_DUST * 3);
  const life = new Float32Array(MAX_DUST);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({
    size: 0.36, vertexColors: true, transparent: true, opacity: 0.92, depthWrite: false, sizeAttenuation: true,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);
  let cursor = 0;
  let live = 0;

  /** Throw a few puffs out of one voxel. `spread` scales their sideways speed. */
  function burst(x, y, z, id, count = 6, spread = 1) {
    const [r, g, b] = tintOf(id, 1.1);
    for (let i = 0; i < count; i += 1) {
      const slot = cursor;
      cursor = (cursor + 1) % MAX_DUST;
      live = Math.min(MAX_DUST, live + 1);
      positions[slot * 3] = x + 0.2 + Math.random() * 0.6;
      positions[slot * 3 + 1] = y + 0.2 + Math.random() * 0.6;
      positions[slot * 3 + 2] = z + 0.2 + Math.random() * 0.6;
      velocity[slot * 3] = (Math.random() - 0.5) * 4.4 * spread;
      velocity[slot * 3 + 1] = 1.4 + Math.random() * 3.8;
      velocity[slot * 3 + 2] = (Math.random() - 0.5) * 4.4 * spread;
      const shade = 0.8 + Math.random() * 0.4;
      colors[slot * 3] = r * shade;
      colors[slot * 3 + 1] = g * shade;
      colors[slot * 3 + 2] = b * shade;
      life[slot] = 0.8 + Math.random() * 0.8;
    }
  }

  function update(dt) {
    if (live === 0) return;
    for (let slot = 0; slot < MAX_DUST; slot += 1) {
      if (life[slot] <= 0) continue;
      life[slot] -= dt;
      if (life[slot] <= 0) {
        positions[slot * 3 + 1] = -999;
        continue;
      }
      velocity[slot * 3 + 1] -= 10 * dt;
      positions[slot * 3] += velocity[slot * 3] * dt;
      positions[slot * 3 + 1] += velocity[slot * 3 + 1] * dt;
      positions[slot * 3 + 2] += velocity[slot * 3 + 2] * dt;
      velocity[slot * 3] *= 1 - 1.6 * dt;
      velocity[slot * 3 + 2] *= 1 - 1.6 * dt;
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.color.needsUpdate = true;
  }

  function clear() {
    life.fill(0);
    for (let slot = 0; slot < MAX_DUST; slot += 1) positions[slot * 3 + 1] = -999;
    geometry.attributes.position.needsUpdate = true;
    live = 0;
  }

  return { burst, update, clear };
}

/**
 * The chunks a falling band leaves behind: block-sized cubes that tumble into the sky under gravity,
 * whole enough to read in a still frame where a point of dust would not. One instanced draw.
 */
export function createDebris(scene) {
  const geometry = new THREE.BoxGeometry(0.44, 0.44, 0.44);
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const mesh = new THREE.InstancedMesh(geometry, material, MAX_DEBRIS);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const chunks = Array.from({ length: MAX_DEBRIS }, () => ({
    x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, spin: 0, life: 0, size: 1,
  }));
  let cursor = 0;
  let live = 0;

  for (let i = 0; i < MAX_DEBRIS; i += 1) {
    dummy.scale.setScalar(0);
    dummy.position.set(0, -999, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color.setHex(0xffffff));
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  /** Throw a handful of chunks out of one voxel; they fall, spin and shrink away. */
  function burst(x, y, z, id, count = 1, spread = 1.6, up = 2.5) {
    const [r, g, b] = tintOf(id, 1);
    for (let i = 0; i < count; i += 1) {
      const slot = cursor;
      cursor = (cursor + 1) % MAX_DEBRIS;
      const chunk = chunks[slot];
      chunk.x = x + 0.5 + (Math.random() - 0.5) * 0.5;
      chunk.y = y + 0.5 + (Math.random() - 0.5) * 0.5;
      chunk.z = z + 0.5 + (Math.random() - 0.5) * 0.5;
      chunk.vx = (Math.random() - 0.5) * spread * 2.4;
      chunk.vy = 0.3 + Math.random() * up;
      chunk.vz = (Math.random() - 0.5) * spread * 2.2;
      chunk.rx = Math.random() * Math.PI;
      chunk.ry = Math.random() * Math.PI;
      chunk.rz = Math.random() * Math.PI;
      chunk.spin = (Math.random() - 0.5) * 5;
      chunk.life = 2.4 + Math.random() * 1.8;
      chunk.size = 0.55 + Math.random() * 0.85;
      color.setRGB(r * (0.85 + Math.random() * 0.3), g * (0.85 + Math.random() * 0.3), b * (0.85 + Math.random() * 0.3));
      mesh.setColorAt(slot, color);
      live = Math.min(MAX_DEBRIS, live + 1);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  function update(dt) {
    if (live === 0) return;
    for (let i = 0; i < MAX_DEBRIS; i += 1) {
      const chunk = chunks[i];
      if (chunk.life <= 0) continue;
      chunk.life -= dt;
      chunk.vy -= 13 * dt;
      chunk.x += chunk.vx * dt;
      chunk.y += chunk.vy * dt;
      chunk.z += chunk.vz * dt;
      chunk.rx += chunk.spin * dt;
      chunk.ry += chunk.spin * 0.7 * dt;
      const fade = Math.min(1, chunk.life / 0.5);
      dummy.position.set(chunk.x, chunk.y, chunk.z);
      dummy.rotation.set(chunk.rx, chunk.ry, chunk.rz);
      dummy.scale.setScalar(chunk.life > 0 ? chunk.size * fade : 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (chunk.life <= 0) {
        dummy.scale.setScalar(0);
        dummy.position.set(0, -999, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        live -= 1;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  function clear() {
    for (const chunk of chunks) chunk.life = 0;
    for (let i = 0; i < MAX_DEBRIS; i += 1) {
      dummy.scale.setScalar(0);
      dummy.position.set(0, -999, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    live = 0;
  }

  return { burst, update, clear };
}

/**
 * The pink shock-ring a heartseed throws when it is planted and whenever it adds a block, so the
 * growing dome has a colour of its own against the teal isle.
 */
export function createSeedGlow(scene) {
  const geometry = new THREE.RingGeometry(0.8, 1.15, 36);
  const pool = [];
  for (let i = 0; i < 6; i += 1) {
    const ring = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      color: 0xff7cc4, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }));
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    scene.add(ring);
    pool.push({ ring, life: 0, max: 1 });
  }
  let cursor = 0;

  function mark(x, y, z, strength = 1) {
    const item = pool[cursor];
    cursor = (cursor + 1) % pool.length;
    item.ring.position.set(x + 0.5, y + 0.1, z + 0.5);
    item.ring.scale.setScalar(1.1);
    item.ring.material.opacity = 0.9 * strength;
    item.ring.visible = true;
    item.life = 1;
    item.max = 1.6;
  }

  function update(dt) {
    for (const item of pool) {
      if (item.life <= 0) continue;
      item.life -= dt / item.max;
      if (item.life <= 0) {
        item.ring.visible = false;
        continue;
      }
      const grown = 1 - item.life;
      item.ring.scale.setScalar(1.1 + grown * 4.6);
      item.ring.material.opacity = 0.9 * item.life;
    }
  }

  function clear() {
    for (const item of pool) {
      item.life = 0;
      item.ring.visible = false;
    }
  }

  return { mark, update, clear };
}

/**
 * A crystal's marker: a tall shaft of light rising off the spot, a ring on the ground, a floating
 * octahedron and a halo. The beam is the part that carries across the isle, so a player can see the
 * thing to dig for (or bridge to) from anywhere on the main island.
 */
export function createBeacons(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const items = [];
  const BEAM_HEIGHT = 19;
  const gemGeometry = new THREE.OctahedronGeometry(0.55, 0);
  const haloGeometry = new THREE.SphereGeometry(1.35, 14, 10);
  const beamGeometry = new THREE.CylinderGeometry(0.26, 0.86, BEAM_HEIGHT, 10, 1, true);
  const coreGeometry = new THREE.CylinderGeometry(0.08, 0.2, BEAM_HEIGHT, 6, 1, true);
  const ringGeometry = new THREE.RingGeometry(0.9, 1.7, 30);
  // The shafts ignore the haze: a crystal on a far shard should still read as cold cyan light.
  const glow = { blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false };

  function reset(crystals, world) {
    for (const item of items) {
      group.remove(item.root);
      item.root.traverse((child) => { if (child.material) child.material.dispose(); });
    }
    items.length = 0;
    for (const crystal of crystals) {
      const surface = world.surfaceAt(crystal.x, crystal.z);
      const y = Math.max(crystal.y + 0.6, surface + 1.5);
      const root = new THREE.Group();
      root.position.set(crystal.x + 0.5, y, crystal.z + 0.5);
      const gem = new THREE.Mesh(gemGeometry, new THREE.MeshBasicMaterial({ color: 0xc8fbff, fog: false }));
      const halo = new THREE.Mesh(haloGeometry, new THREE.MeshBasicMaterial({ ...glow, color: 0x2fbcea, opacity: 0.32 }));
      // The beam is drawn opaque-ish rather than added, so it stays cyan instead of washing out white.
      const beam = new THREE.Mesh(beamGeometry, new THREE.MeshBasicMaterial({
        color: 0x2bb8dc, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide, fog: false,
      }));
      const core = new THREE.Mesh(coreGeometry, new THREE.MeshBasicMaterial({
        ...glow, color: 0x7fe8ff, opacity: 0.45, side: THREE.DoubleSide,
      }));
      beam.position.y = BEAM_HEIGHT / 2 - 0.5;
      core.position.y = BEAM_HEIGHT / 2 - 0.5;
      // A flat ring on the ground: the shaft marks the direction, the ring marks the dig spot.
      const mark = new THREE.Mesh(ringGeometry, new THREE.MeshBasicMaterial({
        ...glow, color: 0x9fefff, opacity: 0.6, side: THREE.DoubleSide,
      }));
      mark.rotation.x = -Math.PI / 2;
      mark.position.y = -1.42;
      // A second crystal floating at the top of the shaft: the diamond reads before the beam does.
      const crown = new THREE.Mesh(gemGeometry, new THREE.MeshBasicMaterial({ color: 0xa9f5ff, fog: false }));
      crown.scale.setScalar(1.6);
      crown.position.y = BEAM_HEIGHT - 1.2;
      root.add(gem, halo, beam, core, mark, crown);
      group.add(root);
      items.push({ root, gem, halo, beam, core, mark, crown, crystal, phase: items.length * 1.7 });
    }
  }

  function update(time) {
    for (const item of items) {
      if (!item.crystal.alive) {
        item.root.visible = false;
        continue;
      }
      // The shaft and ground ring stay put; only the gem turns and the halo breathes.
      item.gem.rotation.y = time * 0.9 + item.phase;
      item.gem.rotation.x = time * 0.4;
      item.crown.rotation.y = -time * 0.6 + item.phase;
      item.crown.rotation.x = time * 0.25;
      item.root.position.y += Math.sin(time * 1.6 + item.phase) * 0.0018;
      const pulse = 1 + Math.sin(time * 2.2 + item.phase) * 0.12;
      item.halo.scale.setScalar(pulse);
      const shimmer = 0.5 + 0.5 * Math.sin(time * 1.9 + item.phase);
      item.beam.material.opacity = 0.26 + shimmer * 0.14;
      item.core.material.opacity = 0.5 + shimmer * 0.18;
      item.mark.material.opacity = 0.45 + shimmer * 0.3;
    }
  }

  return { reset, update, group };
}
