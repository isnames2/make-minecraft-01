// The one texture the isle uses: a small painted atlas drawn into a canvas at load, eight tiles
// across and four down, three tiles per block kind (side, top, underside). It is grey detail only —
// the block's colour comes from the mesh's vertex colours — and it is built from a seeded random so
// every load looks the same. No image file is loaded.
import * as THREE from 'three';
import { BLOCKS } from './config.js';

const TILE = 16;
const COLS = 8;
const ROWS = 4;
const WIDTH = COLS * TILE;
const HEIGHT = ROWS * TILE;

/** A tiny deterministic generator, kept local so the atlas never shifts with the world seed. */
function makeRandom(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function paintTile(ctx, ox, oy, variant, random) {
  for (let py = 0; py < TILE; py += 1) {
    for (let px = 0; px < TILE; px += 1) {
      let level = 0.86 + random() * 0.16;
      if (random() < 0.06) level *= 0.76;
      if (variant === 1) level *= 1.04;
      if (variant === 2) level *= 0.92;
      // A soft vertical falloff on the sides makes a wall of blocks read as stacked, not printed.
      if (variant === 0) level *= 1 - (py / TILE) * 0.07;
      const value = Math.max(0, Math.min(255, Math.round(level * 255)));
      ctx.fillStyle = `rgb(${value},${value},${value})`;
      ctx.fillRect(ox + px, oy + py, 1, 1);
    }
  }
  // Dark flecks and a few lit grains, so no tile is a flat field of noise.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  for (let i = 0; i < 7; i += 1) {
    ctx.fillRect(ox + Math.floor(random() * (TILE - 3)), oy + Math.floor(random() * (TILE - 2)), 2, 1);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let i = 0; i < 5; i += 1) {
    ctx.fillRect(ox + Math.floor(random() * (TILE - 2)), oy + Math.floor(random() * (TILE - 2)), 1, 1);
  }
  // A darker rim on the tile reads as the seam between two blocks at any distance.
  ctx.strokeStyle = 'rgba(0,0,0,0.24)';
  ctx.lineWidth = 1;
  ctx.strokeRect(ox + 0.5, oy + 0.5, TILE - 1, TILE - 1);
}

/** The UV rectangle of a block's face variant, inset half a pixel so mipmaps do not bleed. */
export function faceUv(id, variant) {
  const index = id * 3 + variant;
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  const inset = 0.5 / WIDTH;
  const insetV = 0.5 / HEIGHT;
  const u0 = (col * TILE) / WIDTH + inset;
  const u1 = ((col + 1) * TILE) / WIDTH - inset;
  const v1 = 1 - (row * TILE) / HEIGHT - insetV;
  const v0 = 1 - ((row + 1) * TILE) / HEIGHT + insetV;
  return [u0, v0, u1, v1];
}

/** Build the atlas once and hand back a texture ready for a Lambert material. */
export function createAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  const random = makeRandom(0x51ce);
  for (let id = 1; id < BLOCKS.length; id += 1) {
    for (let variant = 0; variant < 3; variant += 1) {
      const index = id * 3 + variant;
      paintTile(ctx, (index % COLS) * TILE, Math.floor(index / COLS) * TILE, variant, random);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
