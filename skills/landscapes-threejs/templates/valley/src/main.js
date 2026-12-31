import * as THREE from 'three';
import { installLandscapesThree } from '../tools/landscape-hook.js';
import { CAMERAS } from './world.js';
import { createRenderer, resizeRenderer } from './lib/renderer.js';
import { createTerrain } from './lib/terrain.js';
import { createAtmosphere } from './lib/atmosphere.js';
import { createWater } from './lib/water.js';
import { createVegetation } from './lib/vegetation.js';

const container = document.querySelector('#app');
const renderer = createRenderer(container);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 5000);
scene.add(createTerrain().mesh);
createAtmosphere(scene);
const water = createWater();
scene.add(water.mesh, createVegetation());

let timeScale = 1;
let elapsed = 0;
const hook = installLandscapesThree({
  camera,
  cameras: CAMERAS,
  setTimeScale: (value) => { timeScale = value; },
  setTime: (value) => { elapsed = value; },
  stats: () => ({ drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
});
if (!new URLSearchParams(location.search).get('cam')) hook.setCamera('hero');

const resize = () => resizeRenderer(renderer, camera, container);
globalThis.addEventListener('resize', resize);
resize();
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const delta = Math.min(clock.getDelta(), 0.05) * timeScale;
  elapsed += delta;
  water.mesh.rotation.y = elapsed * 0.005;
  renderer.render(scene, camera);
});
