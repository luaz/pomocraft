export type PondMode = 'chill' | 'performance';

export interface Pond {
  start(): void;
  pause(): void;
  /** While on, a click drops food; otherwise it makes a ripple. */
  setFeeding(on: boolean): void;
  /** Splash and eating sounds. */
  setEffects(on: boolean): void;
  /** For frogs jumping in, 0 to 1. Nobody asked for that sound with a click, so it follows the ambience. */
  setSplashVolume(volume: number): void;
  setMode(mode: PondMode): void;
  /** How far the lotus flowers are open, 0 to 1. */
  setBloom(amount: number): void;
  /** Frogs on the lily pads. Off at first. */
  setFrogs(on: boolean): void;
  setKoi(count: number): void;
  /** Adds one koi with a ripple. The ninth is the king. */
  welcomeKoi(): void;
  /** A quiet ripple, at a place in the window. None for people who prefer less motion. */
  ripple(x: number, y: number): void;
  destroy(): void;
  readonly koi: number;
}

export function createPond(options: {
  canvas: HTMLCanvasElement;
  surface: HTMLCanvasElement;
  /** For the frogs, above the surface. */
  frogs: HTMLCanvasElement;
  koi?: number;
  mode?: PondMode;
  sounds: { ripple: string; feed: string; eat: string; splash: string };
}): Pond;
