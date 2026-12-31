import * as THREE from 'three';

export function createAtmosphere(scene) {
  scene.background = new THREE.Color(0xaab7bd);
  scene.fog = new THREE.FogExp2(0xaab7bd, 0.0018);
  const hemisphere = new THREE.HemisphereLight(0xcfe4ff, 0x4c5a3c, 1.25);
  scene.add(hemisphere);
  const sun = new THREE.DirectionalLight(0xffe0b0, 3);
  sun.position.set(-120, 180, 80);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -300;
  sun.shadow.camera.right = 300;
  sun.shadow.camera.top = 300;
  sun.shadow.camera.bottom = -300;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 600;
  scene.add(sun, sun.target);
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(4000, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x6f96b5) },
        bottomColor: { value: new THREE.Color(0xd7d0b8) },
      },
      vertexShader: 'varying vec3 vPosition; void main() { vPosition = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 vPosition; uniform vec3 topColor; uniform vec3 bottomColor; void main() { float h = normalize(vPosition).y * 0.5 + 0.5; gl_FragColor = vec4(mix(bottomColor, topColor, h), 1.0); }',
    }),
  );
  sky.frustumCulled = false;
  scene.add(sky);
  return { sun, sky };
}
