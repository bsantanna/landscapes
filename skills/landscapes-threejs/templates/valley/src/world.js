export const CAMERAS = {
  hero: { position: [-28, 3.4, -40], target: [40, 6, 400], fov: 42 },
  detail: { position: [6, 1.7, -18], target: [30, 1.5, 60], fov: 38 },
  wide: { position: [-260, 70, -520], target: [40, 10, 300], fov: 38 },
  away: { position: [40, 3.2, 60], target: [-60, 25, -500], fov: 42 },
  motion: { position: [5, 2, 8], target: [0, 1, 0], fov: 40 },
};

export const WORLD = {
  seed: 7,
  waterLevel: -1.2,
  size: 1200,
  treeCount: 180,
};

export function heightAt(x, z) {
  const broad = Math.sin(x / 180) * 18 + Math.cos(z / 240) * 24;
  const ridge = Math.sin((x + z) / 95) * 7 + Math.cos((x - z) / 130) * 5;
  const detail = Math.sin(x * 0.08 + z * 0.03) * 1.8 + Math.cos(z * 0.07) * 1.2;
  const lake = Math.exp(-((x - 40) ** 2 + (z - 120) ** 2) / 18000) * -10;
  return broad + ridge + detail + lake;
}
