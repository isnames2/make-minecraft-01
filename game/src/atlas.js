// The one texture the isle uses: a small painted atlas drawn into a canvas at load, eight tiles
// across and four down, three tiles per block kind (side, top, underside). It is grey detail only —
// the block's colour comes from the mesh's vertex colours — and it is built from a seeded random so
// every load looks the same. No image file is loaded.
import * as THREE from 'three';
import { BLOCKS, CRYSTAL, DEEP, HEART, LEAF, SAND, SLATE, TURF, WOOD } from './config.js';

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

/** A grey pixel at a level of light, 0 to about 1.2 (over-bright reads as a highlight). */
function grey(level) {
  const value = Math.max(0, Math.min(255, Math.round(level * 255)));
  return `rgb(${value},${value},${value})`;
}

function grain(ctx, ox, oy, random, strength) {
  for (let py = 0; py < TILE; py += 1) {
    for (let px = 0; px < TILE; px += 1) {
      const level = 0.86 + random() * strength;
      ctx.fillStyle = grey(level);
      ctx.fillRect(ox + px, oy + py, 1, 1);
    }
  }
}

function flecks(ctx, ox, oy, random, dark, light) {
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  for (let i = 0; i < dark; i += 1) {
    ctx.fillRect(ox + Math.floor(random() * (TILE - 3)), oy + Math.floor(random() * (TILE - 2)), 2, 1);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  for (let i = 0; i < light; i += 1) {
    ctx.fillRect(ox + Math.floor(random() * (TILE - 2)), oy + Math.floor(random() * (TILE - 2)), 1, 1);
  }
}

/** Horizontal strata: the slate reads as layered rock rather than a printed field. */
function strata(ctx, ox, oy, random) {
  for (let y = 1; y < TILE; y += 4) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(ox, oy + y, TILE, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.fillRect(ox, oy + y + 1, TILE, 1);
  }
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(ox + Math.floor(random() * TILE), oy + Math.floor(random() * TILE), 1, 3);
  }
}

/** A crystal face: dark facets cut by bright veins and a hot core, so it reads as a gem in a still. */
function crystalTile(ctx, ox, oy, variant, random) {
  ctx.fillStyle = grey(variant === 1 ? 1.02 : 0.9);
  ctx.fillRect(ox, oy, TILE, TILE);
  // A cut-gem pattern: alternating bright and dark triangular facets.
  for (let i = 0; i < 7; i += 1) {
    const x0 = Math.floor(random() * TILE);
    const y0 = Math.floor(random() * TILE);
    const x1 = Math.max(0, Math.min(TILE - 1, x0 + (random() - 0.5) * 12));
    const y1 = Math.max(0, Math.min(TILE - 1, y0 + (random() - 0.5) * 12));
    const x2 = Math.max(0, Math.min(TILE - 1, x0 + (random() - 0.5) * 12));
    const y2 = Math.max(0, Math.min(TILE - 1, y0 + (random() - 0.5) * 12));
    ctx.beginPath();
    ctx.moveTo(ox + x0, oy + y0);
    ctx.lineTo(ox + x1, oy + y1);
    ctx.lineTo(ox + x2, oy + y2);
    ctx.closePath();
    ctx.fillStyle = random() < 0.55 ? 'rgba(255,255,255,0.34)' : 'rgba(0,0,0,0.24)';
    ctx.fill();
  }
  // Veins of light running out of the middle, the part that survives at a distance.
  ctx.strokeStyle = 'rgba(255,255,255,0.72)';
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(ox + TILE / 2, oy + TILE / 2);
    ctx.lineTo(ox + TILE / 2 + Math.cos(angle) * 7.5, oy + TILE / 2 + Math.sin(angle) * 7.5);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fillRect(ox + 6, oy + 6, 4, 4);
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1;
  ctx.strokeRect(ox + 0.5, oy + 0.5, TILE - 1, TILE - 1);
}

/** A heartseed face: a glowing seed core wrapped in rings and veins, unmistakably pink at a glance. */
function heartseedTile(ctx, ox, oy, variant, random) {
  ctx.fillStyle = grey(0.95);
  ctx.fillRect(ox, oy, TILE, TILE);
  // Concentric rings around the seed, like a stone dropped in water.
  for (let ring = 3; ring >= 1; ring -= 1) {
    ctx.strokeStyle = ring === 1 ? 'rgba(255,255,255,0.72)' : 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.arc(ox + TILE / 2, oy + TILE / 2, ring * 2.1, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Veins reaching the rim, so the glow looks like it is growing out of the block.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 7; i += 1) {
    const angle = (i / 7) * Math.PI * 2 + variant * 0.6;
    ctx.beginPath();
    ctx.moveTo(ox + TILE / 2 + Math.cos(angle) * 3, oy + TILE / 2 + Math.sin(angle) * 3);
    ctx.lineTo(ox + TILE / 2 + Math.cos(angle) * 8, oy + TILE / 2 + Math.sin(angle) * 8);
    ctx.stroke();
  }
  // The seed itself: a bright knot with a dark heart, the brightest pixel in the atlas.
  ctx.fillStyle = 'rgba(255,255,255,0.98)';
  ctx.fillRect(ox + 5, oy + 5, 6, 6);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(ox + 7, oy + 7, 2, 2);
  ctx.fillStyle = grey(0.7);
  for (let i = 0; i < 6; i += 1) {
    ctx.fillRect(ox + Math.floor(random() * TILE), oy + Math.floor(random() * TILE), 1, 1);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(ox + 0.5, oy + 0.5, TILE - 1, TILE - 1);
}

function paintTile(ctx, ox, oy, id, variant, random) {
  if (id === CRYSTAL) return crystalTile(ctx, ox, oy, variant, random);
  if (id === HEART) return heartseedTile(ctx, ox, oy, variant, random);

  grain(ctx, ox, oy, random, 0.14);
  if (variant === 1) {
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(ox, oy, TILE, TILE);
  }
  if (variant === 2) {
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    ctx.fillRect(ox, oy, TILE, TILE);
  }
  // A soft vertical falloff on the sides makes a wall of blocks read as stacked, not printed.
  if (variant === 0) {
    const gradient = ctx.createLinearGradient(0, oy, 0, oy + TILE);
    gradient.addColorStop(0, 'rgba(0,0,0,0)');
    gradient.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = gradient;
    ctx.fillRect(ox, oy, TILE, TILE);
  }

  if (id === TURF) {
    // Moss: short tufts and a few pale seed heads on top, root streaks down the sides.
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    for (let i = 0; i < (variant === 1 ? 9 : 4); i += 1) {
      const x = Math.floor(random() * (TILE - 1));
      const y = Math.floor(random() * (TILE - 3));
      ctx.fillRect(ox + x, oy + y, 1, 2 + (i % 2));
    }
    ctx.fillStyle = 'rgba(255,255,255,0.26)';
    for (let i = 0; i < (variant === 1 ? 7 : 2); i += 1) {
      ctx.fillRect(ox + Math.floor(random() * TILE), oy + Math.floor(random() * (TILE - 2)), 1, 1);
    }
  } else if (id === SLATE) {
    strata(ctx, ox, oy, random);
  } else if (id === DEEP) {
    // The deep stone: darker, with cold veins and a scatter of small facets.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    for (let i = 0; i < 10; i += 1) {
      ctx.fillRect(ox + Math.floor(random() * (TILE - 2)), oy + Math.floor(random() * (TILE - 2)), 2, 1);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    for (let i = 0; i < 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(ox + Math.floor(random() * TILE), oy + Math.floor(random() * TILE));
      ctx.lineTo(ox + Math.floor(random() * TILE), oy + Math.floor(random() * TILE));
      ctx.stroke();
    }
  } else if (id === SAND) {
    // Fine grain with a ripple, warmer and lighter than the turf.
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let i = 0; i < 6; i += 1) {
      const y = Math.floor(random() * TILE);
      ctx.fillRect(ox + Math.floor(random() * 6), oy + y, 8, 1);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.24)';
    for (let i = 0; i < 8; i += 1) {
      ctx.fillRect(ox + Math.floor(random() * TILE), oy + Math.floor(random() * TILE), 1, 1);
    }
  } else if (id === WOOD) {
    // Grain along the trunk, rings on a cut top.
    if (variant === 1) {
      for (let r = 2; r < 8; r += 2) {
        ctx.strokeStyle = `rgba(0,0,0,${0.16 + r * 0.02})`;
        ctx.beginPath();
        ctx.arc(ox + 8, oy + 8, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.24)';
      for (let i = 0; i < 5; i += 1) {
        const x = Math.floor(random() * (TILE - 2));
        ctx.fillRect(ox + x, oy, 1, TILE);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      for (let i = 0; i < 3; i += 1) {
        ctx.fillRect(ox + Math.floor(random() * TILE), oy + Math.floor(random() * TILE), 1, 4);
      }
    }
  } else if (id === LEAF) {
    // Dabs of leaf, denser than the turf so a canopy reads as a mass.
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    for (let i = 0; i < 12; i += 1) {
      ctx.fillRect(ox + Math.floor(random() * (TILE - 2)), oy + Math.floor(random() * (TILE - 1)), 2, 2);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    for (let i = 0; i < 6; i += 1) {
      ctx.fillRect(ox + Math.floor(random() * TILE), oy + Math.floor(random() * TILE), 1, 1);
    }
  } else {
    flecks(ctx, ox, oy, random, 7, 5);
  }

  // A darker rim on the tile reads as the seam between two blocks at any distance.
  ctx.strokeStyle = 'rgba(0,0,0,0.26)';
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
      paintTile(ctx, (index % COLS) * TILE, Math.floor(index / COLS) * TILE, id, variant, random);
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
