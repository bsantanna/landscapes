import assert from 'node:assert/strict';
import test from 'node:test';
import { installLandscapesThree } from '../scripts/landscape-hook.js';

const cameras = {
  hero: { position: [0, 2, 12], target: [0, 1, 0], fov: 40 },
  detail: { position: [2, 1.6, 4], target: [0, 1, -2], fov: 35 },
  wide: { position: [30, 20, 30], target: [0, 0, 0], fov: 45 },
  away: { position: [-8, 3, -14], target: [0, 1, 0], fov: 42 },
  motion: { position: [5, 2, 8], target: [0, 1, 0], fov: 40 },
};

function browserGlobals(t, search = '') {
  const previous = {
    window: globalThis.window,
    location: globalThis.location,
    requestAnimationFrame: globalThis.requestAnimationFrame,
  };
  globalThis.window = {};
  globalThis.location = { search };
  globalThis.requestAnimationFrame = (callback) => setTimeout(callback, 0);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });
}

function cameraDouble() {
  const calls = [];
  return {
    calls,
    camera: {
      isObject3D: true,
      position: { set: (...values) => calls.push(['position', values]) },
      lookAt: (...values) => calls.push(['lookAt', values]),
      updateProjectionMatrix: () => calls.push(['projection']),
    },
  };
}

test('installLandscapesThree exposes approved presets and places a Three.js camera', async (t) => {
  browserGlobals(t);
  const { camera, calls } = cameraDouble();
  const setTimeScale = () => {};
  installLandscapesThree({ camera, cameras, setTimeScale });
  assert.deepEqual(window.__landscapesThree.cameras, ['hero', 'detail', 'wide', 'away', 'motion']);
  assert.equal(window.__landscapesThree.setTimeScale, setTimeScale);
  await window.__landscapesThree.setCamera('detail');
  assert.deepEqual(calls[0], ['position', [2, 1.6, 4]]);
  assert.deepEqual(calls[1], ['lookAt', [0, 1, -2]]);
  assert.equal(camera.fov, 35);
  assert.ok(calls.some(([name]) => name === 'projection'));
});

test('installLandscapesThree supports setView and the cam query parameter', async (t) => {
  browserGlobals(t, '?cam=hero');
  const calls = [];
  installLandscapesThree({
    cameras,
    setView: (preset, name) => {
      calls.push([name, preset]);
      return 'placed';
    },
  });
  assert.equal(calls[0][0], 'hero');
  assert.equal(await window.__landscapesThree.setCamera('wide'), 'placed');
  assert.equal(calls[1][0], 'wide');
});

test('installLandscapesThree rejects invalid cameras and camera IDs', (t) => {
  browserGlobals(t);
  assert.throws(() => installLandscapesThree({ cameras }), /camera|setView/i);
  assert.throws(() => installLandscapesThree({ camera: { isObject3D: false }, cameras }), /setView/i);
  const { camera } = cameraDouble();
  assert.throws(() => installLandscapesThree({ camera, cameras: { '../hero': cameras.hero } }));
  installLandscapesThree({ camera, cameras });
  assert.throws(() => window.__landscapesThree.setCamera('../hero'));
});
