// Feedback that is not terrain: the dust a broken block or a collapsing rim throws up, and the
// floating crystal beacons that mark where the six sky crystals wait until someone digs them out.
import * as THREE from 'three';
import { BLOCKS } from './config.js';

const MAX_DUST = 700;

/** A fixed-size point cloud recycled as dust puffs, each with a colour taken from the block it came from. */
export function createDust(scene) {
  const positions = new Float32Array(MAX_DUST * 3);
  const colors = new Float32Array(MAX_DUST * 3);
  const velocity = new Float32Array(MAX_DUST * 3);
  const life = new Float32Array(MAX_DUST);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({ size: 0.17, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);
  let cursor = 0;
  let live = 0;

  const tint = (id) => {
    const hex = BLOCKS[id]?.side ?? '#ffffff';
    return [Number.parseInt(hex.slice(1, 3), 16) / 255, Number.parseInt(hex.slice(3, 5), 16) / 255, Number.parseInt(hex.slice(5, 7), 16) / 255];
  };

  /** Throw a few puffs out of one voxel. `spread` scales their sideways speed. */
  function burst(x, y, z, id, count = 6, spread = 1) {
    const [r, g, b] = tint(id);
    for (let i = 0; i < count; i += 1) {
      const slot = cursor;
      cursor = (cursor + 1) % MAX_DUST;
      live = Math.min(MAX_DUST, live + 1);
      positions[slot * 3] = x + 0.2 + Math.random() * 0.6;
      positions[slot * 3 + 1] = y + 0.2 + Math.random() * 0.6;
      positions[slot * 3 + 2] = z + 0.2 + Math.random() * 0.6;
      velocity[slot * 3] = (Math.random() - 0.5) * 3.4 * spread;
      velocity[slot * 3 + 1] = 1.2 + Math.random() * 3.2;
      velocity[slot * 3 + 2] = (Math.random() - 0.5) * 3.4 * spread;
      const shade = 0.75 + Math.random() * 0.4;
      colors[slot * 3] = r * shade;
      colors[slot * 3 + 1] = g * shade;
      colors[slot * 3 + 2] = b * shade;
      life[slot] = 0.7 + Math.random() * 0.6;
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
      velocity[slot * 3 + 1] -= 11 * dt;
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
 * A crystal's marker: a tall shaft of light rising off the spot, a ring on the ground, a floating
 * octahedron and a halo. The beam is the part that carries across the isle, so a player can see the
 * thing to dig for (or bridge to) from anywhere on the main island.
 */
export function createBeacons(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const items = [];
  const BEAM_HEIGHT = 15;
  const gemGeometry = new THREE.OctahedronGeometry(0.5, 0);
  const haloGeometry = new THREE.SphereGeometry(1.2, 12, 8);
  const beamGeometry = new THREE.CylinderGeometry(0.17, 0.52, BEAM_HEIGHT, 8, 1, true);
  const coreGeometry = new THREE.CylinderGeometry(0.06, 0.15, BEAM_HEIGHT, 6, 1, true);
  const ringGeometry = new THREE.RingGeometry(0.85, 1.55, 28);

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
      const gem = new THREE.Mesh(gemGeometry, new THREE.MeshBasicMaterial({ color: 0xd8fdff }));
      const halo = new THREE.Mesh(haloGeometry, new THREE.MeshBasicMaterial({ color: 0x8fe6ff, transparent: true, opacity: 0.22, depthWrite: false }));
      const beam = new THREE.Mesh(beamGeometry, new THREE.MeshBasicMaterial({
        color: 0x2fc2e8, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide,
      }));
      const core = new THREE.Mesh(coreGeometry, new THREE.MeshBasicMaterial({
        color: 0xddfcff, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide,
      }));
      beam.position.y = BEAM_HEIGHT / 2 - 0.5;
      core.position.y = BEAM_HEIGHT / 2 - 0.5;
      // A flat ring on the ground: the shaft marks the direction, the ring marks the dig spot.
      const mark = new THREE.Mesh(ringGeometry, new THREE.MeshBasicMaterial({
        color: 0x9fefff, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide,
      }));
      mark.rotation.x = -Math.PI / 2;
      mark.position.y = -1.42;
      // A second crystal floating at the top of the shaft: the diamond reads before the beam does.
      const crown = new THREE.Mesh(gemGeometry, new THREE.MeshBasicMaterial({ color: 0xc8fbff }));
      crown.scale.setScalar(1.25);
      crown.position.y = BEAM_HEIGHT - 1.1;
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
      const pulse = 1 + Math.sin(time * 2.2 + item.phase) * 0.1;
      item.halo.scale.setScalar(pulse);
      const shimmer = 0.5 + 0.5 * Math.sin(time * 1.9 + item.phase);
      item.beam.material.opacity = 0.2 + shimmer * 0.12;
      item.core.material.opacity = 0.46 + shimmer * 0.16;
      item.mark.material.opacity = 0.4 + shimmer * 0.24;
    }
  }

  return { reset, update, group };
}
