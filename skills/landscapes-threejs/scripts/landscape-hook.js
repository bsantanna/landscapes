const CAMERA_ID = /^[a-z0-9_-]+$/;
const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

function validateCameraId(value) {
  if (typeof value !== 'string' || value.length > 64 || !CAMERA_ID.test(value)) {
    throw new TypeError('Invalid landscape camera ID');
  }
  return value;
}

export function installLandscapesThree({ camera, controls, cameras, setView, setTimeScale, setTime, beforeShot, ready, stats } = {}) {
  if (!cameras || typeof cameras !== 'object' || (!camera && !setView)) {
    throw new Error('installLandscapesThree needs cameras and either a camera or setView');
  }
  if (!setView && !camera?.isObject3D) {
    throw new Error('A Three.js camera or setView is required');
  }
  const names = Object.keys(cameras).map(validateCameraId);
  const scheduleFrame = globalThis.requestAnimationFrame?.bind(globalThis) ?? ((callback) => setTimeout(callback, 0));
  const place = setView ?? ((preset) => {
    camera.position.set(...preset.position);
    if (controls?.target) {
      controls.target.set(...preset.target);
      controls.update();
    } else {
      camera.lookAt(...preset.target);
    }
    if (preset.fov) {
      camera.fov = preset.fov;
      camera.updateProjectionMatrix();
    }
  });
  const api = {
    ready: ready ?? new Promise((resolve) => scheduleFrame(() => scheduleFrame(resolve))),
    cameras: names,
    setCamera(name) {
      const id = validateCameraId(name);
      if (!hasOwn(cameras, id)) throw new Error(`Unknown landscape camera: ${id}`);
      if (beforeShot) beforeShot(id);
      return place(cameras[id], id);
    },
    setTimeScale: setTimeScale || undefined,
    setTime: setTime || undefined,
    stats: stats || undefined,
  };
  globalThis.window.__landscapesThree = api;
  const start = new URLSearchParams(globalThis.location?.search ?? '').get('cam');
  if (start && hasOwn(cameras, start)) api.setCamera(start);
  return api;
}
