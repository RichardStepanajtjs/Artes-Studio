export interface RingTheme {
  keyframes: Array<{ wire: number, solid: number, metal: number, rough: number, warm: number, grid: number, color: string }>;
  wireColor: string;
  ambient: number;
  keyIntensity: number;
  keyColor: number;
  fillIntensity: number;
  fillColor: number;
  rimColor: number;
  rimMultiplier: number;
}