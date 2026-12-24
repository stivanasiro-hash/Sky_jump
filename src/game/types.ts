export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface DifficultyConfig {
  id: Difficulty;
  label: string;
  description: string;
  gravity: number;
  autoBounceVy: number;
  goldenBounceVy: number;
  tapJumpVy: number;
  airFlapVy: number;
  startSpeed: number;
  maxSpeed: number;
  speedRamp: number;
  startCloudWidth: number;
  minCloudWidth: number;
  cloudHeight: number;
  startGapMin: number;
  startGapMax: number;
  lateGapMin: number;
  lateGapMax: number;
  airJumps: number;
  allowWispyFromScore: number | null;
  movingFromScore: number;
}

export const DIFFICULTY_CONFIGS: Record<Difficulty, DifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    description: 'Big clouds, close gaps, slow floaty falls & 2 air jumps',
    gravity: 780,
    autoBounceVy: -410,
    goldenBounceVy: -585,
    tapJumpVy: -500,
    airFlapVy: -450,
    startSpeed: 145,
    maxSpeed: 215,
    speedRamp: 0.85,
    startCloudWidth: 196,
    minCloudWidth: 142,
    cloudHeight: 44,
    startGapMin: 18,
    startGapMax: 44,
    lateGapMin: 46,
    lateGapMax: 105,
    airJumps: 2,
    allowWispyFromScore: null,
    movingFromScore: 22,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    description: 'Balanced speed, smooth clouds & classic sky challenge',
    gravity: 960,
    autoBounceVy: -435,
    goldenBounceVy: -620,
    tapJumpVy: -535,
    airFlapVy: -475,
    startSpeed: 165,
    maxSpeed: 255,
    speedRamp: 1.15,
    startCloudWidth: 172,
    minCloudWidth: 112,
    cloudHeight: 40,
    startGapMin: 26,
    startGapMax: 58,
    lateGapMin: 60,
    lateGapMax: 155,
    airJumps: 1,
    allowWispyFromScore: 26,
    movingFromScore: 14,
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    description: 'Faster pace, smaller clouds & wider gaps for pros',
    gravity: 1180,
    autoBounceVy: -455,
    goldenBounceVy: -650,
    tapJumpVy: -565,
    airFlapVy: -495,
    startSpeed: 192,
    maxSpeed: 310,
    speedRamp: 1.5,
    startCloudWidth: 146,
    minCloudWidth: 88,
    cloudHeight: 36,
    startGapMin: 38,
    startGapMax: 76,
    lateGapMin: 78,
    lateGapMax: 205,
    airJumps: 1,
    allowWispyFromScore: 10,
    movingFromScore: 6,
  },
};

export type CloudKind = 'normal' | 'golden' | 'moving' | 'wispy';

export interface CloudPlatform {
  id: number;
  x: number;
  y: number;
  baseY: number;
  width: number;
  height: number;
  kind: CloudKind;
  scored: boolean;
  bobPhase: number;
  bobSpeed: number;
  bobAmp: number;
  fadeTimer: number;
  fading: boolean;
  gone: boolean;
  bounceAnim: number;
}

export interface CoinItem {
  id: number;
  x: number;
  y: number;
  radius: number;
  collected: boolean;
  collectAnim: number;
  spinOffset: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  alpha: number;
  scale: number;
}

export interface SkyPalette {
  name: string;
  top: [number, number, number];
  mid: [number, number, number];
  bottom: [number, number, number];
  sunColor: string;
  starAlpha: number;
}

export const SKY_PALETTES: SkyPalette[] = [
  {
    name: 'Sunny Morning',
    top: [32, 166, 248],
    mid: [125, 211, 252],
    bottom: [254, 243, 199],
    sunColor: 'rgba(255, 245, 175, 0.92)',
    starAlpha: 0,
  },
  {
    name: 'Coral Sunset',
    top: [124, 58, 237],
    mid: [244, 114, 182],
    bottom: [253, 186, 116],
    sunColor: 'rgba(255, 214, 130, 0.92)',
    starAlpha: 0.25,
  },
  {
    name: 'Aurora Breeze',
    top: [15, 118, 178],
    mid: [56, 189, 248],
    bottom: [167, 243, 208],
    sunColor: 'rgba(224, 242, 254, 0.9)',
    starAlpha: 0.45,
  },
  {
    name: 'Starlight Sky',
    top: [30, 27, 75],
    mid: [67, 56, 202],
    bottom: [219, 39, 119],
    sunColor: 'rgba(254, 249, 195, 0.92)',
    starAlpha: 0.9,
  },
];

export interface RunStats {
  score: number;
  jumps: number;
  coins: number;
  bestScore: number;
  isNewBest: boolean;
  difficulty: Difficulty;
}

export interface LeaderboardEntry {
  id: string;
  playerName: string;
  score: number;
  jumps: number;
  coins: number;
  difficulty: Difficulty;
  createdAt: string;
}
