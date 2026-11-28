// The three.js side of Driftstone Isle: the renderer, a painted sky dome, the sun and its fog, the
// far rocks that give the sky depth, one mesh per material rebuilt whenever the grid changes, and
// the block held in the walker's hand.
import * as THREE from 'three';
import { createAtlas } from './atlas.js';
import { FOV } from './config.js';
import { createBeacons, createDust } from './effects.js';

const HORIZON = 0xd9eaf0;

const SKY_VERT = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SKY_FRAG = `
uniform vec3 zenith;
uniform vec3 horizon;
uniform vec3 nadir;
uniform vec3 sunDir;
uniform vec3 sunTint;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(horizon, zenith, smoothstep(0.0, 0.7, h));
  col = mix(nadir, col, smoothstep(-0.5, 0.02, h));
  float disc = pow(max(dot(d, normalize(sunDir)), 0.0), 220.0);
  float halo = pow(max(dot(d, normalize(sunDir)), 0.0), 16.0);
  col += sunTint * (disc * 1.2 + halo * 0.1);
  gl_FragColor = vec4(col, 1.0);
}`;

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.setClearColor(HORIZON, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(HORIZON, 58, 185);

  const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.05, 700);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(420, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        zenith: { value: new THREE.Color('#39709f') },
        horizon: { value: new THREE.Color('#e8f3f6') },
        nadir: { value: new THREE.Color('#b3d0dc') },
        sunDir: { value: new THREE.Vector3(-0.5, 0.42, -0.76) },
        sunTint: { value: new THREE.Color('#ffeac2') },
      },
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
    }),
  );
  sky.frustumCulled = false;
  scene.add(sky);

  scene.add(new THREE.HemisphereLight(0xe6f2ff, 0x54646f, 1.15));
  const sun = new THREE.DirectionalLight(0xfff0cf, 1.25);
  sun.position.set(-48, 72, 30);
  scene.add(sun);
  const bounce = new THREE.DirectionalLight(0x9fc8e0, 0.35);
  bounce.position.set(30, -40, -20);
  scene.add(bounce);

  // Far scenery: low cloud banks and a scatter of broken rocks adrift below the isle.
  const distance = new THREE.Group();
  scene.add(distance);
  // A far ring of broken stone adrift in the haze, small enough to read as distance, not debris.
  const rockMaterial = new THREE.MeshLambertMaterial({ color: 0x8fa6b6 });
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * Math.PI * 2 + 0.9;
    const radius = 120 + (i % 4) * 26;
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6 + (i % 3) * 1.6, 0), rockMaterial);
    rock.position.set(Math.cos(angle) * radius, -46 - (i % 5) * 9, Math.sin(angle) * radius);
    rock.rotation.set(i * 0.7, i * 1.3, i * 0.2);
    rock.scale.set(1, 0.6 + (i % 3) * 0.18, 1);
    distance.add(rock);
  }

  const terrainMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, map: createAtlas() });
  const glowMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
  let terrainMesh = null;
  let glowMesh = null;

  function geometryFrom(data) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(data.colors, 3));
    if (data.uvs) geometry.setAttribute('uv', new THREE.BufferAttribute(data.uvs, 2));
    geometry.setIndex(new THREE.BufferAttribute(data.indices, 1));
    geometry.computeBoundingSphere();
    return geometry;
  }

  /** Swap in a freshly meshed island; the old buffers go back to the driver. */
  function setTerrain(mesh) {
    if (terrainMesh) {
      scene.remove(terrainMesh, glowMesh);
      terrainMesh.geometry.dispose();
      glowMesh.geometry.dispose();
    }
    terrainMesh = new THREE.Mesh(geometryFrom(mesh.opaque), terrainMaterial);
    glowMesh = new THREE.Mesh(geometryFrom(mesh.glow), glowMaterial);
    terrainMesh.frustumCulled = false;
    glowMesh.frustumCulled = false;
    scene.add(terrainMesh, glowMesh);
  }

  // The walk's bob, applied to the camera rather than to a held model, so the view breathes.
  let bobPhase = 0;
  let bobAmount = 0;

  function updateWalk(dt, speed, grounded) {
    bobPhase += dt * (grounded ? speed * 1.9 : 2);
    const target = grounded ? Math.min(1, speed / 6) : 0;
    bobAmount += (target - bobAmount) * Math.min(1, dt * 8);
  }

  /** The camera's own small bounce, so a step has weight without a held model in the way. */
  function bob() {
    return {
      x: Math.sin(bobPhase) * 0.028 * bobAmount,
      y: Math.abs(Math.cos(bobPhase)) * 0.045 * bobAmount,
    };
  }

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  const dust = createDust(scene);
  const beacons = createBeacons(scene);

  function render() {
    renderer.render(scene, camera);
  }

  return { renderer, scene, camera, setTerrain, updateWalk, bob, resize, render, dust, beacons };
}
