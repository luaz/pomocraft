export type PondMode = 'chill' | 'performance';

export interface Pond {
  start(): void;
  pause(): void;
  /** While on, a click drops food; otherwise it makes a ripple. */
  setFeeding(on: boolean): void;
  /** For what a click touches, and the koi eating, 0 to 1. */
  setTouchVolume(volume: number): void;
  /** For frogs that jump in by themselves, 0 to 1. Nobody clicked, so it follows the ambience. */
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
  /** For the moving water and plants, below everything else. */
  water: HTMLCanvasElement;
  /** The address of the background picture, which the water and plants are taken from. */
  picture: string;
  koi?: number;
  mode?: PondMode;
}): Pond;
