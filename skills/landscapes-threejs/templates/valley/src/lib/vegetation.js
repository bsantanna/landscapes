import * as THREE from 'three';
import { heightAt, WORLD } from '../world.js';

function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function createVegetation() {
  const group = new THREE.Group();
  const rng = random(WORLD.seed);
  const dummy = new THREE.Object3D();
  const trunkGeometry = new THREE.CylinderGeometry(0.18, 0.28, 2.4, 7);
  const crownGeometry = new THREE.ConeGeometry(1.4, 4.5, 8);
  const trunks = new THREE.InstancedMesh(trunkGeometry, new THREE.MeshStandardMaterial({ color: 0x49372a, roughness: 1 }), WORLD.treeCount);
  const crowns = new THREE.InstancedMesh(crownGeometry, new THREE.MeshStandardMaterial({ color: 0x304f3b, roughness: 0.9 }), WORLD.treeCount);
  for (let index = 0; index < WORLD.treeCount; index++) {
    const x = (rng() - 0.5) * 900;
    const z = (rng() - 0.5) * 900;
    const y = heightAt(x, z);
    const scale = 0.7 + rng() * 1.4;
    dummy.position.set(x, y + 1.2 * scale, z);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(index, dummy.matrix);
    dummy.position.set(x, y + 3.8 * scale, z);
    dummy.updateMatrix();
    crowns.setMatrixAt(index, dummy.matrix);
  }
  trunks.castShadow = true;
  crowns.castShadow = true;
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  group.add(trunks, crowns);
  return group;
}
