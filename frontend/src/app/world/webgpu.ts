import { InjectionToken } from '@angular/core';

/** True on the server (so the notice is never prerendered) and in browsers that expose WebGPU. */
export function hasWebGPU(): boolean {
  return typeof navigator === 'undefined' || 'gpu' in navigator;
}

/** The WebGPU check, injectable so tests can replace it. */
export const WEBGPU_CHECK = new InjectionToken<() => boolean>('WEBGPU_CHECK', { factory: () => hasWebGPU });
