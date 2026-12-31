import * as THREE from 'three';
import { WORLD } from '../world.js';

export function createWater() {
  const geometry = new THREE.PlaneGeometry(420, 420);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.MeshPhysicalMaterial({
    color: 0x4f7f8c,
    roughness: 0.18,
    metalness: 0.05,
    transparent: true,
    opacity: 0.84,
    clearcoat: 1,
    clearcoatRoughness: 0.15,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(40, WORLD.waterLevel, 120);
  mesh.receiveShadow = true;
  return { mesh };
}
