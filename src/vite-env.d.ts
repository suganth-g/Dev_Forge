/// <reference types="vite/client" />

import type { DevForgeBridge } from '../electron/preload';

declare global {
  interface Window {
    devforge?: DevForgeBridge;
  }
}

export {};
