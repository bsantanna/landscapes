import * as THREE from 'three';
import { heightAt, WORLD } from '../world.js';

export function createTerrain() {
  const geometry = new THREE.PlaneGeometry(WORLD.size, WORLD.size, 160, 160);
  geometry.rotateX(-Math.PI / 2);
  const positions = geometry.attributes.position;
  const colors = [];
  const low = new THREE.Color(0x53684a);
  const high = new THREE.Color(0x8b9474);
  for (let index = 0; index < positions.count; index++) {
    const x = positions.getX(index);
    const z = positions.getZ(index);
    const y = heightAt(x, z);
    positions.setY(index, y);
    const color = low.clone().lerp(high, THREE.MathUtils.clamp((y + 25) / 70, 0, 1));
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, heightAt };
}
