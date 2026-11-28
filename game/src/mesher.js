// Turning the voxel grid into triangles: one quad per exposed face with a tile from the painted
// atlas, corner ambient occlusion baked into vertex colours so the isle reads as solid without
// shadows, and a second, unlit buffer for the blocks that glow (crystals and heartseeds).
import { faceUv } from './atlas.js';
import { AIR, BLOCKS, CRYSTAL, HEART } from './config.js';
import { voxelHash } from './random.js';

/** Scalar light for each occlusion step, from fully open to fully pinched. */
const AO_LIGHT = [0.52, 0.7, 0.86, 1.0];

/**
 * One face of a unit cube: `normal` names the neighbour in front of it, `corners` are the four
 * positions in winding order seen from outside, and `signs` are the tangent directions that corner
 * touches, used to look up the three cells around it for occlusion.
 */
const FACES = [
  { normal: [1, 0, 0], corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], axis1: [0, 1, 0], axis2: [0, 0, 1], signs: [[-1, -1], [1, -1], [1, 1], [-1, 1]], light: 0.88 },
  { normal: [-1, 0, 0], corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], axis1: [0, 1, 0], axis2: [0, 0, 1], signs: [[-1, -1], [-1, 1], [1, 1], [1, -1]], light: 0.76 },
  { normal: [0, 1, 0], corners: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], axis1: [1, 0, 0], axis2: [0, 0, 1], signs: [[-1, -1], [-1, 1], [1, 1], [1, -1]], light: 1.0 },
  { normal: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], axis1: [1, 0, 0], axis2: [0, 0, 1], signs: [[-1, -1], [1, -1], [1, 1], [-1, 1]], light: 0.54 },
  { normal: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], axis1: [1, 0, 0], axis2: [0, 1, 0], signs: [[-1, -1], [1, -1], [1, 1], [-1, 1]], light: 0.92 },
  { normal: [0, 0, -1], corners: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], axis1: [1, 0, 0], axis2: [0, 1, 0], signs: [[-1, -1], [-1, 1], [1, 1], [1, -1]], light: 0.8 },
];

/** Parsed RGB for one block's three kinds of face, so the mesh never parses a hex string. */
function faceColours(block) {
  const parse = (hex) => [
    Number.parseInt(hex.slice(1, 3), 16) / 255,
    Number.parseInt(hex.slice(3, 5), 16) / 255,
    Number.parseInt(hex.slice(5, 7), 16) / 255,
  ];
  const top = parse(block.top);
  const side = parse(block.side);
  const bottom = parse(block.bottom);
  return [side, side, top, bottom, side, side];
}

const PALETTE = BLOCKS.map((block) => (block.solid || block.glow ? faceColours(block) : null));

export function buildMesh(world) {
  const { width: W, height: H, depth: D } = world;
  const cells = world.state.cells;
  const solidAt = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D && BLOCKS[cells[x + W * (z + D * y)]].solid;
  const idAt = (x, y, z) => (x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D ? cells[x + W * (z + D * y)] : AIR);

  const counts = { opaque: 0, glow: 0 };
  for (let y = 0; y < H; y += 1) {
    for (let z = 0; z < D; z += 1) {
      for (let x = 0; x < W; x += 1) {
        const id = cells[x + W * (z + D * y)];
        if (id === AIR) continue;
        const target = BLOCKS[id].glow ? 'glow' : 'opaque';
        for (let f = 0; f < FACES.length; f += 1) {
          const n = FACES[f].normal;
          if (!solidAt(x + n[0], y + n[1], z + n[2])) counts[target] += 1;
        }
      }
    }
  }

  const buffers = {};
  for (const target of ['opaque', 'glow']) {
    const quads = counts[target];
    const positions = new Float32Array(quads * 12);
    const normals = new Float32Array(quads * 12);
    const colors = new Float32Array(quads * 12);
    const uvs = new Float32Array(quads * 8);
    const indices = new Uint32Array(quads * 6);
    buffers[target] = { positions, normals, colors, uvs, indices, quads, cursor: 0 };
  }
  const cornerUv = [[0, 1], [0, 0], [1, 0], [1, 1]];

  for (let y = 0; y < H; y += 1) {
    for (let z = 0; z < D; z += 1) {
      for (let x = 0; x < W; x += 1) {
        const id = cells[x + W * (z + D * y)];
        if (id === AIR) continue;
        const block = BLOCKS[id];
        const target = block.glow ? 'glow' : 'opaque';
        const palette = PALETTE[id];
        const buffer = buffers[target];
        const { positions, normals, colors, uvs, indices } = buffer;
        const tint = 0.86 + voxelHash(x, y, z) * 0.28;

        for (let f = 0; f < FACES.length; f += 1) {
          const face = FACES[f];
          const [nx, ny, nz] = face.normal;
          if (solidAt(x + nx, y + ny, z + nz)) continue;
          const base = palette[f];
          const variant = f === 2 ? 1 : f === 3 ? 2 : 0;
          const [uA, vA, uB, vB] = faceUv(id, variant);
          const vertex = buffer.cursor * 4;
          for (let k = 0; k < 4; k += 1) {
            const corner = face.corners[k];
            const at = buffer.cursor * 12 + k * 3;
            positions[at] = x + corner[0];
            positions[at + 1] = y + corner[1];
            positions[at + 2] = z + corner[2];
            normals[at] = nx;
            normals[at + 1] = ny;
            normals[at + 2] = nz;

            let light = face.light * tint;
            if (!block.glow) {
              const [s1, s2] = face.signs[k];
              const ax = face.axis1;
              const az = face.axis2;
              const open1 = solidAt(x + nx + ax[0] * s1, y + ny + ax[1] * s1, z + nz + ax[2] * s1) ? 0 : 1;
              const open2 = solidAt(x + nx + az[0] * s2, y + ny + az[1] * s2, z + nz + az[2] * s2) ? 0 : 1;
              const openC = solidAt(
                x + nx + ax[0] * s1 + az[0] * s2,
                y + ny + ax[1] * s1 + az[1] * s2,
                z + nz + ax[2] * s1 + az[2] * s2,
              ) ? 0 : 1;
              const ao = open1 && open2 ? 3 : open1 + open2 + openC;
              light *= AO_LIGHT[ao];
            } else {
              light = 1;
            }
            colors[at] = base[0] * light;
            colors[at + 1] = base[1] * light;
            colors[at + 2] = base[2] * light;

            const [cu, cv] = cornerUv[k];
            const uvAt = buffer.cursor * 8 + k * 2;
            uvs[uvAt] = cu === 0 ? uA : uB;
            uvs[uvAt + 1] = cv === 0 ? vA : vB;
          }
          const index = buffer.cursor * 6;
          indices[index] = vertex;
          indices[index + 1] = vertex + 1;
          indices[index + 2] = vertex + 2;
          indices[index + 3] = vertex;
          indices[index + 4] = vertex + 2;
          indices[index + 5] = vertex + 3;
          buffer.cursor += 1;
        }
      }
    }
  }

  return { opaque: buffers.opaque, glow: buffers.glow };
}

/** The ids worth drawing unlit; used by the renderer to size the glow material's tint. */
export const GLOWING = new Set([CRYSTAL, HEART]);
