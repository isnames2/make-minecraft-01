// The voxel grid of Driftstone Isle: one seeded island generated in a lens of turf, loam, slate and
// deep stone, hung with sand beaches and trees, ringed by the radius bands the crumble eats, dotted
// with buried heartseed pods and six sky crystals (two of them on far outer shards). It also owns
// the crumble: a front that walks inward one ring at a time.
import {
  AIR, BLOCKS, CRUMBLE, CRUMBLE_START, CRYSTAL, DEEP, HEART, ISLE, LEAF, LOAM, SAND, SLATE, TURF,
  WOOD, WORLD,
} from './config.js';
import { createNoise2D, createRandom } from './random.js';

const { w: W, h: H, d: D } = WORLD;
const RING_MAX = 40;

export function createWorld(seed) {
  const cells = new Uint8Array(W * H * D);
  /** 1 = the main isle, 2 = an outer shard; the crumble leaves shards alone. */
  const land = new Uint8Array(W * D);
  /** Columns a crystal sits in, which the crumble never eats, so every crystal stays findable. */
  const keep = new Uint8Array(W * D);
  const top = new Int16Array(W * D).fill(-1);
  const rings = Array.from({ length: RING_MAX }, () => []);
  const crystals = [];
  const pods = [];

  const index = (x, y, z) => x + W * (z + D * y);
  const column = (x, z) => x + z * W;
  const inside = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D;
  const get = (x, y, z) => (inside(x, y, z) ? cells[index(x, y, z)] : AIR);
  const solid = (x, y, z) => BLOCKS[get(x, y, z)].solid;
  const set = (x, y, z, id) => {
    if (inside(x, y, z)) cells[index(x, y, z)] = id;
  };

  function stamp(x, y, z, id) {
    set(x, y, z, id);
    const c = column(x, z);
    if (id !== AIR && y > top[c]) top[c] = y;
  }

  function topAt(x, z) {
    if (x < 0 || z < 0 || x >= W || z >= D) return -1;
    return top[column(x, z)];
  }

  /** A tower of wood and a ball of leaves above a turf column, the isle's only tall thing. */
  function tree(x, z) {
    const ground = topAt(x, z);
    if (ground < 0) return;
    const trunk = 3 + ((x * 7 + z * 13) % 2);
    for (let i = 1; i <= trunk; i += 1) stamp(x, ground + i, z, WOOD);
    const crown = ground + trunk;
    for (let dy = -1; dy <= 2; dy += 1) {
      for (let dz = -2; dz <= 2; dz += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          if (dx * dx + dz * dz + dy * dy * 2 > 5.4) continue;
          if (get(x + dx, crown + dy, z + dz) === AIR) stamp(x + dx, crown + dy, z + dz, LEAF);
        }
      }
    }
  }

  function generate() {
    cells.fill(AIR);
    land.fill(0);
    keep.fill(0);
    top.fill(-1);
    rings.forEach((ring) => { ring.length = 0; });
    crystals.length = 0;
    pods.length = 0;
    const random = createRandom(state.seed);
    const coast = createNoise2D(random, 13, 1);
    const bumps = createNoise2D(random, 4.5, 2);
    const ridge = createNoise2D(random, 7.5, 3);
    const patch = createNoise2D(random, 9, 4);

    // The main isle: a lens whose rim thins to a sheet while its middle hangs deep.
    let rim = 0;
    for (let x = 0; x < W; x += 1) {
      for (let z = 0; z < D; z += 1) {
        const dx = x - ISLE.cx;
        const dz = z - ISLE.cz;
        const distance = Math.hypot(dx, dz);
        const edge = distance / ISLE.radius + (coast(x, z) - 0.5) * 0.3 + (bumps(x, z) - 0.5) * 0.07;
        if (edge >= 1) continue;
        if (distance > rim) rim = distance;
        const dome = Math.sqrt(Math.max(0, 1 - edge * edge));
        // Ridged noise for the spine of hills, a second octave for the shoulders, and a low dome
        // underneath so the rim always falls away toward the drop.
        const crest = Math.pow(1 - Math.abs(ridge(x, z) * 2 - 1), 1.5);
        const spine = (crest - 0.42) * 9 * dome;
        const shoulder = (bumps(x, z) - 0.5) * 3.4 * dome;
        const surface = Math.round(ISLE.top + dome * 3 + spine + shoulder - edge * edge * edge * 6);
        const depth = Math.round(2 + dome * 18);
        const floor = Math.max(1, surface - depth);
        const soil = edge > 0.8 || patch(x, z) > 0.67 ? SAND : patch(x, z) < 0.32 ? LOAM : TURF;
        for (let y = floor; y <= surface; y += 1) {
          let id;
          if (y === surface) id = soil;
          else if (y >= surface - 2) id = soil === SAND ? SAND : LOAM;
          else if (y >= 15) id = SLATE;
          else id = DEEP;
          cells[index(x, y, z)] = id;
        }
        top[column(x, z)] = surface;
        land[column(x, z)] = 1;
        rings[Math.min(RING_MAX - 1, Math.round(distance))].push(column(x, z));
      }
    }

    // A few outer shards drifting off the rim: small, thin, and the home of two crystals.
    const shardAngles = [0.55, 2.5, 4.4];
    shardAngles.forEach((angle, i) => {
      const distance = 27 + i * 2.5;
      const cx = Math.round(ISLE.cx + Math.cos(angle) * distance);
      const cz = Math.round(ISLE.cz + Math.sin(angle) * distance);
      const radius = 3.4 + i * 0.6;
      const surface = 20 + i * 3;
      for (let x = cx - 6; x <= cx + 6; x += 1) {
        for (let z = cz - 6; z <= cz + 6; z += 1) {
          if (x < 1 || z < 1 || x >= W - 1 || z >= D - 1) continue;
          const edge = Math.hypot(x - cx, z - cz) / radius + (bumps(x + 31, z + 17) - 0.5) * 0.35;
          if (edge >= 1) continue;
          const dome = Math.sqrt(Math.max(0, 1 - edge * edge));
          const shardTop = Math.round(surface + dome * 1.6);
          const shardFloor = shardTop - Math.round(2 + dome * 7);
          for (let y = shardFloor; y <= shardTop; y += 1) {
            const id = y === shardTop ? TURF : y >= shardTop - 1 ? LOAM : SLATE;
            cells[index(x, y, z)] = id;
          }
          top[column(x, z)] = Math.max(top[column(x, z)], shardTop);
          land[column(x, z)] = 2;
        }
      }
      if (i < 2) {
        const y = Math.min(H - 2, Math.max(surface + 1, surfaceAt(cx, cz) + 1));
        stamp(cx, y, cz, CRYSTAL);
        keep[column(cx, cz)] = 1;
        crystals.push({ x: cx, y, z: cz, alive: true, home: 'shard' });
      } else {
        // The third shard is only a stepping stone out to the far one.
        stamp(cx, surface + 1, cz, HEART);
      }
    });

    // The four crystals buried in the isle itself: two just under the turf where a beacon's ground
    // ring sits, and two a short shaft down under open ground, so a first run can find one quickly.
    const buried = [
      [5, 3, 1], [-6, 2, 2], [2, 9, 5], [-10, -7, 6],
    ];
    buried.forEach(([ox, oz, drop]) => {
      const x = ISLE.cx + ox;
      const z = ISLE.cz + oz;
      const ground = topAt(x, z);
      if (ground < 0) return;
      const y = Math.max(2, ground - drop);
      set(x, y, z, CRYSTAL);
      keep[column(x, z)] = 1;
      crystals.push({ x, y, z, alive: true, home: 'isle' });
    });

    // Heartseed pods: two buried in the isle, one on the stepping shard above.
    [[5, -3, 7], [-6, -8, 9]].forEach(([ox, oz, drop]) => {
      const x = ISLE.cx + ox;
      const z = ISLE.cz + oz;
      const ground = topAt(x, z);
      if (ground < 0) return;
      const y = Math.max(2, ground - drop);
      set(x, y, z, HEART);
      pods.push({ x, y, z });
    });

    // A handful of stone crags breaking the turf, so the isle has landmarks to walk toward.
    const crags = [[-8, 3, 1.2], [-2, -9, 1.6], [7, 9, 1], [-13, 7, 0.9], [11, -5, 1.3], [1, 14, 0.8]];
    crags.forEach(([ox, oz, scale]) => {
      const cx = ISLE.cx + ox;
      const cz = ISLE.cz + oz;
      const ground = topAt(cx, cz);
      if (ground < 0) return;
      // Broad, low shoulders rather than a tower: a crag is a landmark to walk over, not a wall.
      const reach = 4;
      for (let dz = -reach; dz <= reach; dz += 1) {
        for (let dx = -reach; dx <= reach; dx += 1) {
          const dist = Math.hypot(dx, dz);
          if (dist > reach || keep[column(cx + dx, cz + dz)]) continue;
          const height = Math.round((1 - dist / (reach + 1.2)) * 3.4 * scale);
          if (height <= 0) continue;
          for (let dy = 1; dy <= height; dy += 1) {
            const id = dy === height ? TURF : dy === 1 ? LOAM : SLATE;
            stamp(cx + dx, ground + dy, cz + dz, id);
          }
        }
      }
    });

    // Loose stones and sand pockets scattered over the turf, so the ground is not one green sheet.
    for (let i = 0; i < 40; i += 1) {
      const angle = random() * Math.PI * 2;
      const radius = Math.sqrt(random()) * 15;
      const x = Math.round(ISLE.cx + Math.cos(angle) * radius);
      const z = Math.round(ISLE.cz + Math.sin(angle) * radius);
      const ground = topAt(x, z);
      if (ground < 0 || get(x, ground, z) !== TURF) continue;
      if (i % 4 === 0) {
        set(x, ground, z, SAND);
        if (get(x + 1, ground, z) === TURF) set(x + 1, ground, z, SAND);
      } else if (i % 4 === 1) {
        set(x, ground, z, LOAM);
      } else {
        stamp(x, ground + 1, z, i % 3 === 0 ? SLATE : LOAM);
      }
    }

    // Trees on the softer ground, kept off the crystals' columns.
    [[-9, 2], [4, -11], [12, 6], [-3, 12], [-14, -4], [9, 11], [1, 5], [-6, -5], [15, -2], [-16, 4], [6, -15], [-11, 10]].forEach(([ox, oz]) => {
      const x = ISLE.cx + ox;
      const z = ISLE.cz + oz;
      if (keep[column(x, z)] || land[column(x, z)] !== 1) return;
      if (get(x, topAt(x, z), z) !== TURF) return;
      tree(x, z);
    });

    const solidCount = countSolids(true);
    state.startSolid = Math.max(1, solidCount);
    state.isleSolid = solidCount;
    // Start the front at the real, noise-broken rim so the very first band drops solid edge blocks.
    state.front = Math.max(CRUMBLE_START, rim);
    state.removed = 0;
  }

  function countSolids(isleOnly) {
    let count = 0;
    for (let x = 0; x < W; x += 1) {
      for (let z = 0; z < D; z += 1) {
        const c = column(x, z);
        if (isleOnly && land[c] !== 1) continue;
        for (let y = 0; y < H; y += 1) if (cells[index(x, y, z)] !== AIR) count += 1;
      }
    }
    return count;
  }

  /** Dig one voxel. Returns the id removed (AIR when there was nothing to dig). */
  function mine(x, y, z) {
    const id = get(x, y, z);
    if (id === AIR || !inside(x, y, z)) return AIR;
    cells[index(x, y, z)] = AIR;
    state.isleSolid = Math.max(0, state.isleSolid - 1);
    const c = column(x, z);
    if (top[c] === y) top[c] = surfaceAt(x, z);
    return id;
  }

  /** Place one voxel, refusing a taken cell or one outside the sky; new stone counts toward integrity. */
  function build(x, y, z, id) {
    if (!inside(x, y, z) || get(x, y, z) !== AIR) return false;
    cells[index(x, y, z)] = id;
    state.isleSolid += 1;
    const c = column(x, z);
    if (y > top[c]) top[c] = y;
    if (land[c] === 0) {
      land[c] = 1;
      rings[Math.min(RING_MAX - 1, Math.round(Math.hypot(x - ISLE.cx, z - ISLE.cz)))].push(c);
    }
    return true;
  }

  /** The highest solid voxel of a column, or -1 for a column with nothing in it. */
  function surfaceAt(x, z) {
    for (let y = H - 1; y >= 0; y -= 1) if (cells[index(x, y, z)] !== AIR) return y;
    return -1;
  }

  /**
   * One beat of the crumble: the front moves in by `CRUMBLE.step`, every column now beyond it loses
   * its blocks, and the surviving columns' heights are refreshed. Outer shards are spared, and so is
   * the single voxel of any crystal still waiting to be dug out — everything else goes, so the isle
   * can wear all the way down to nothing. Returns the removed voxels so the caller can raise debris.
   */
  function crumble() {
    const removed = [];
    const before = state.front;
    state.front = Math.max(0, state.front - CRUMBLE.step);
    const from = Math.floor(state.front);
    const to = Math.ceil(before);
    const held = new Set();
    for (const crystal of crystals) {
      if (crystal.alive) held.add(crystal.x + W * (crystal.z + D * crystal.y));
    }
    for (let r = Math.max(0, from); r < Math.min(RING_MAX, to + 1); r += 1) {
      if (r < state.front) continue;
      for (const c of rings[r]) {
        if (land[c] !== 1) continue;
        const x = c % W;
        const z = Math.floor(c / W);
        let lost = 0;
        for (let y = 0; y < H; y += 1) {
          const id = cells[index(x, y, z)];
          if (id === AIR || held.has(index(x, y, z))) continue;
          cells[index(x, y, z)] = AIR;
          lost += 1;
          if (removed.length < 900 && (lost === 1 || y % 3 === 0)) removed.push({ x, y, z, id });
        }
        if (lost) {
          state.removed += lost;
          state.isleSolid -= lost;
          top[c] = surfaceAt(x, z);
        }
      }
    }
    return removed;
  }

  const state = {
    cells, seed, top, land, keep, rings, crystals, pods,
    isleSolid: 0, startSolid: 1, front: CRUMBLE_START, removed: 0,
  };

  generate();

  return {
    state,
    width: W,
    height: H,
    depth: D,
    get,
    set,
    solid,
    inside,
    mine,
    build,
    topAt,
    surfaceAt,
    column,
    crumble,
    countSolids,
    /** 100 at a fresh isle, 0 when the crumble has eaten every block of it. */
    integrity: () => Math.max(0, Math.min(100, Math.round((state.isleSolid / state.startSolid) * 100))),
    generate,
  };
}
