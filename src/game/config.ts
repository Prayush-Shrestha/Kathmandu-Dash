export const PALETTE = {
  white: "#FFFFFF",
  accent: "#E86A33",
  slate: "#1E293B",
  slateDark: "#0F172A",
  slateMid: "#334155",
  skyTop: "#1E293B",
  skyMid: "#3B4F6B",
  skyHorizon: "#F4A261",
  brick: "#A84432",
  brickDark: "#7C2D22",
  wood: "#4A2C1D",
  gold: "#F59E0B",
  goldLight: "#FDE68A",
  teal: "#14B8A6",
  cyan: "#38BDF8",
  crimson: "#DC2626",
  road: "#2B3445",
  roadLine: "#E2E8F0",
  sidewalk: "#94A3B8",
} as const;

export const HEX_COLORS = {
  white: 0xffffff,
  accent: 0xe86a33,
  slate: 0x1e293b,
  slateDark: 0x0f172a,
  skyTop: 0x1e293b,
  skyMid: 0x3b4f6b,
  skyHorizon: 0xf4a261,
  brick: 0xa84432,
  brickDark: 0x7c2d22,
  wood: 0x4a2c1d,
  gold: 0xf59e0b,
  goldLight: 0xfde68a,
  teal: 0x14b8a6,
  cyan: 0x38bdf8,
  crimson: 0xdc2626,
  road: 0x2b3445,
  roadLine: 0xe2e8f0,
  sidewalk: 0x94a3b8,
  mountainFar: 0x334155,
  mountainSnow: 0xf8fafc,
} as const;

export const WORLD = {
  baseHeight: 720,
  minVisibleWidth: 680,
  groundY: 590,
  playerX: 170,
  playerStandWidth: 46,
  playerStandHeight: 88,
  playerSlideWidth: 58,
  playerSlideHeight: 44, // 50% of standing height
} as const;

export const PHYSICS = {
  gravityY: 2350,
  jumpVelocity: -840,
  doubleJumpVelocity: -760,
  fastFallVelocity: 920,
  slideDurationMs: 600,
  swipeThresholdPx: 34,
} as const;

export const DIFFICULTY = {
  baseSpeed: 360,
  maxSpeed: 780,
  // Distance (meters) at which speed reaches maxSpeed
  maxSpeedDistanceM: 1800,
  // Pixels traveled per meter
  pxPerMeter: 28,
  minSpawnIntervalMs: 680,
  maxSpawnIntervalMs: 1650,
  minGapPxBase: 260,
  minGapPxMax: 440,
} as const;

export const COLLECTIBLES = {
  coinPoints: 10,
  multiplierFactor: 2,
  multiplierDurationMs: 8000,
  magnetDurationMs: 8000,
  magnetRadiusPx: 280,
  magnetPullSpeed: 980,
  powerUpSpawnChance: 0.24,
} as const;

export type GameStatus = "menu" | "playing" | "paused" | "gameover";

export type PowerUpKind = "momo" | "chiya" | "khukuri";

export type GroundObstacleKind = "doko" | "rickshaw" | "barricade" | "dog";
export type AerialObstacleKind = "wire" | "pigeon";
export type ObstacleKind = GroundObstacleKind | AerialObstacleKind;

export interface PowerUpState {
  multiplierRemainingMs: number;
  multiplierTotalMs: number;
  magnetRemainingMs: number;
  magnetTotalMs: number;
  hasShield: boolean;
}

export interface HudSnapshot {
  status: GameStatus;
  distanceM: number;
  score: number;
  coins: number;
  highScore: number;
  isNewHighScore: boolean;
  speedPxPerSec: number;
  powerUps: PowerUpState;
}

export interface GameEventBridge {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onStatusChange: (status: GameStatus) => void;
}

export const STORAGE_KEYS = {
  highScore: "kathmandu_dash_high_score_v1",
  muted: "kathmandu_dash_muted_v1",
} as const;

export function computeScrollSpeed(distanceM: number): number {
  const t = Math.min(1, Math.max(0, distanceM / DIFFICULTY.maxSpeedDistanceM));
  // Smooth ease-out curve so early game ramps briskly and late game approaches cap smoothly
  const eased = 1 - Math.pow(1 - t, 1.65);
  return DIFFICULTY.baseSpeed + (DIFFICULTY.maxSpeed - DIFFICULTY.baseSpeed) * eased;
}

export function computeSpawnIntervalMs(speed: number): number {
  const progress = Math.min(
    1,
    Math.max(0, (speed - DIFFICULTY.baseSpeed) / (DIFFICULTY.maxSpeed - DIFFICULTY.baseSpeed))
  );
  const baseInterval =
    DIFFICULTY.maxSpawnIntervalMs -
    (DIFFICULTY.maxSpawnIntervalMs - DIFFICULTY.minSpawnIntervalMs) * progress;

  // Guarantee a fair horizontal landing gap at current scroll speed
  const requiredGapPx =
    DIFFICULTY.minGapPxBase + (DIFFICULTY.minGapPxMax - DIFFICULTY.minGapPxBase) * progress;
  const minSafeMs = (requiredGapPx / speed) * 1000;

  return Math.max(baseInterval, minSafeMs);
}
