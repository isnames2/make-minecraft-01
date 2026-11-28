// The walker: a small box that falls, walks, steps up a single block and is stopped by the voxel
// grid, plus the camera's yaw and pitch and the ray the mouse aims down the screen's centre.
import { BODY, MOVE, REACH } from './config.js';

const EPS = 1e-5;

export function createPlayer(world) {
  const body = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, onGround: false };

  /** Whether a body placed with its feet at (x, y, z) would overlap a solid voxel. */
  function collides(x, y, z) {
    const x0 = Math.floor(x - BODY.half);
    const x1 = Math.floor(x + BODY.half - EPS);
    const y0 = Math.floor(y);
    const y1 = Math.floor(y + BODY.height - EPS);
    const z0 = Math.floor(z - BODY.half);
    const z1 = Math.floor(z + BODY.half - EPS);
    for (let yy = y0; yy <= y1; yy += 1) {
      for (let zz = z0; zz <= z1; zz += 1) {
        for (let xx = x0; xx <= x1; xx += 1) if (world.solid(xx, yy, zz)) return true;
      }
    }
    return false;
  }

  function spawn(x, z) {
    const ground = world.surfaceAt(x, z);
    body.x = x + 0.5;
    body.z = z + 0.5;
    body.y = (ground < 0 ? 30 : ground + 1) + 0.02;
    body.vx = 0;
    body.vy = 0;
    body.vz = 0;
    body.yaw = 0;
    body.pitch = -0.16;
    body.onGround = true;
  }

  /** One step of walking and falling. `input` is {forward, strafe, jump, sprint}. */
  function update(dt, input) {
    const sin = Math.sin(body.yaw);
    const cos = Math.cos(body.yaw);
    let ax = -sin * input.forward + cos * input.strafe;
    let az = -cos * input.forward - sin * input.strafe;
    const length = Math.hypot(ax, az);
    if (length > 1) {
      ax /= length;
      az /= length;
    }
    const speed = input.sprint ? MOVE.sprint : MOVE.walk;
    const grip = body.onGround ? 18 : 6;
    body.vx += (ax * speed - body.vx) * Math.min(1, grip * dt);
    body.vz += (az * speed - body.vz) * Math.min(1, grip * dt);

    if (input.jump && body.onGround) {
      body.vy = MOVE.jump;
      body.onGround = false;
    }
    body.vy = Math.max(-MOVE.maxFall, body.vy - MOVE.gravity * dt);

    // Slide along x, stepping up onto a single block if that is what is in the way.
    const nx = body.x + body.vx * dt;
    if (!collides(nx, body.y, body.z)) body.x = nx;
    else if (body.onGround && !collides(nx, body.y + MOVE.stepUp, body.z) && !collides(body.x, body.y + MOVE.stepUp, body.z)) {
      body.y += MOVE.stepUp;
      body.x = nx;
    } else body.vx = 0;

    const nz = body.z + body.vz * dt;
    if (!collides(body.x, body.y, nz)) body.z = nz;
    else if (body.onGround && !collides(body.x, body.y + MOVE.stepUp, nz) && !collides(body.x, body.y + MOVE.stepUp, body.z)) {
      body.y += MOVE.stepUp;
      body.z = nz;
    } else body.vz = 0;

    const ny = body.y + body.vy * dt;
    if (!collides(body.x, ny, body.z)) body.y = ny;
    else {
      if (body.vy <= 0) body.y = Math.floor(ny) + 1;
      else body.y = Math.floor(ny + BODY.height) - BODY.height - EPS;
      body.vy = 0;
    }

    body.onGround = collides(body.x, body.y - 0.03, body.z);
    if (body.onGround && body.vy < 0) body.vy = 0;
    // Pushed into a block by one placed under the feet: lift out rather than stay stuck.
    if (collides(body.x, body.y, body.z)) body.y = Math.floor(body.y + BODY.height) + EPS;
  }

  function eye() {
    return { x: body.x, y: body.y + BODY.eye, z: body.z };
  }

  /** The voxel under the screen's centre, with the face normal, or null when nothing is in reach. */
  function raycast(reach = REACH) {
    const origin = eye();
    const cosPitch = Math.cos(body.pitch);
    const dx = -Math.sin(body.yaw) * cosPitch;
    const dy = Math.sin(body.pitch);
    const dz = -Math.cos(body.yaw) * cosPitch;
    let ix = Math.floor(origin.x);
    let iy = Math.floor(origin.y);
    let iz = Math.floor(origin.z);
    const stepX = dx > 0 ? 1 : -1;
    const stepY = dy > 0 ? 1 : -1;
    const stepZ = dz > 0 ? 1 : -1;
    const deltaX = dx === 0 ? Infinity : Math.abs(1 / dx);
    const deltaY = dy === 0 ? Infinity : Math.abs(1 / dy);
    const deltaZ = dz === 0 ? Infinity : Math.abs(1 / dz);
    let maxX = dx === 0 ? Infinity : ((dx > 0 ? ix + 1 - origin.x : origin.x - ix) * deltaX);
    let maxY = dy === 0 ? Infinity : ((dy > 0 ? iy + 1 - origin.y : origin.y - iy) * deltaY);
    let maxZ = dz === 0 ? Infinity : ((dz > 0 ? iz + 1 - origin.z : origin.z - iz) * deltaZ);
    let normal = [0, 0, 0];
    let travelled = 0;
    while (travelled <= reach) {
      if (world.solid(ix, iy, iz)) return { x: ix, y: iy, z: iz, normal };
      if (maxX < maxY && maxX < maxZ) {
        ix += stepX;
        travelled = maxX;
        maxX += deltaX;
        normal = [-stepX, 0, 0];
      } else if (maxY < maxZ) {
        iy += stepY;
        travelled = maxY;
        maxY += deltaY;
        normal = [0, -stepY, 0];
      } else {
        iz += stepZ;
        travelled = maxZ;
        maxZ += deltaZ;
        normal = [0, 0, -stepZ];
      }
    }
    return null;
  }

  /** Whether a whole voxel sits inside the walker (no placing a block in one's own feet). */
  function overlaps(x, y, z) {
    return (
      x + 1 > body.x - BODY.half &&
      x < body.x + BODY.half &&
      y + 1 > body.y &&
      y < body.y + BODY.height &&
      z + 1 > body.z - BODY.half &&
      z < body.z + BODY.half
    );
  }

  return { body, spawn, collides, update, eye, raycast, overlaps };
}
