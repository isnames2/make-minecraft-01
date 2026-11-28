// Deterministic randomness for the isle: a seeded generator (mulberry32) so one seed always builds
// the same world and the screenshot scenes repeat, plus smooth value noise for the coastline, and a
// stable per-voxel hash for colour variation.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable value in [0, 1) for a voxel, used for colour variation in the mesh. */
export function voxelHash(x, y, z) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Smooth value noise over the x/z plane, built from a seeded lattice and sampled with a cosine
 * fade. `scale` is the feature size in tiles; `salt` gives a different field from one lattice.
 */
export function createNoise2D(random, scale, salt = 0) {
  const size = 256;
  const lattice = new Float32Array(size * size);
  for (let i = 0; i < lattice.length; i += 1) lattice[i] = random();
  const at = (ix, iz) => lattice[(((iz + salt * 31) & 255) * size + ((ix + salt * 17) & 255)) % lattice.length];
  const fade = (t) => t * t * (3 - 2 * t);
  return function noise(x, z) {
    const fx = x / scale;
    const fz = z / scale;
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = fade(fx - ix);
    const tz = fade(fz - iz);
    const a = at(ix, iz) * (1 - tx) + at(ix + 1, iz) * tx;
    const b = at(ix, iz + 1) * (1 - tx) + at(ix + 1, iz + 1) * tx;
    return a * (1 - tz) + b * tz;
  };
}
