import React, { useEffect, useRef, useCallback } from 'react';
import {
  CloudKind,
  CloudPlatform,
  CoinItem,
  DIFFICULTY_CONFIGS,
  Difficulty,
  FloatingText,
  GameState,
  Particle,
  RunStats,
  SKY_PALETTES,
} from '../game/types';
import { sound } from '../utils/sound';

interface SkyJumpCanvasProps {
  gameState: GameState;
  difficulty: Difficulty;
  bestScore: number;
  runKey: number;
  onScoreUpdate: (score: number, jumps: number, coins: number) => void;
  onGameOver: (stats: RunStats) => void;
}

const LOGICAL_HEIGHT = 640;

interface BgDecoCloud {
  x: number;
  y: number;
  scale: number;
  speed: number;
  opacity: number;
}

interface BgBalloon {
  x: number;
  y: number;
  color: string;
  accent: string;
  speed: number;
  bobPhase: number;
}

interface BgStar {
  xFrac: number;
  yFrac: number;
  size: number;
  twinkleOffset: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number
): string {
  const r = Math.round(lerp(c1[0], c2[0], t));
  const g = Math.round(lerp(c1[1], c2[1], t));
  const b = Math.round(lerp(c1[2], c2[2], t));
  return `rgb(${r}, ${g}, ${b})`;
}

export const SkyJumpCanvas: React.FC<SkyJumpCanvasProps> = ({
  gameState,
  difficulty,
  bestScore,
  runKey,
  onScoreUpdate,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameStateRef = useRef<GameState>(gameState);
  const difficultyRef = useRef<Difficulty>(difficulty);
  const bestScoreRef = useRef<number>(bestScore);
  const onScoreUpdateRef = useRef(onScoreUpdate);
  const onGameOverRef = useRef(onGameOver);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    difficultyRef.current = difficulty;
  }, [difficulty]);

  useEffect(() => {
    bestScoreRef.current = bestScore;
  }, [bestScore]);

  useEffect(() => {
    onScoreUpdateRef.current = onScoreUpdate;
  }, [onScoreUpdate]);

  useEffect(() => {
    onGameOverRef.current = onGameOver;
  }, [onGameOver]);

  const simRef = useRef({
    logicalWidth: 480,
    cameraX: 0,
    player: {
      x: 160,
      y: 350,
      vx: 155,
      vy: 0,
      radius: 22,
      scaleX: 1,
      scaleY: 1,
      wingAnim: 0,
      blinkTimer: 2.5,
      isBlinking: false,
      coyoteTimer: 0,
      airJumpsLeft: 1,
      boostedThisHop: false,
      scarfHistory: [] as { x: number; y: number }[],
    },
    clouds: [] as CloudPlatform[],
    coins: [] as CoinItem[],
    particles: [] as Particle[],
    floatingTexts: [] as FloatingText[],
    bgClouds: [] as BgDecoCloud[],
    bgBalloons: [] as BgBalloon[],
    bgStars: [] as BgStar[],
    nextId: 1,
    furthestCloudX: 0,
    score: 0,
    jumps: 0,
    coinsCollected: 0,
    newBestCelebrated: false,
    time: 0,
    gameOverTriggered: false,
  });

  const spawnParticles = useCallback(
    (x: number, y: number, color: string, count: number, speed = 130, size = 5) => {
      const sim = simRef.current;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
        const mag = speed * (0.45 + Math.random() * 0.75);
        sim.particles.push({
          x,
          y,
          vx: Math.cos(angle) * mag,
          vy: Math.sin(angle) * mag - 30,
          size: size * (0.7 + Math.random() * 0.6),
          color,
          alpha: 1,
          life: 0,
          maxLife: 0.35 + Math.random() * 0.3,
        });
      }
    },
    []
  );

  const spawnFloatingText = useCallback((x: number, y: number, text: string, color: string) => {
    simRef.current.floatingTexts.push({
      x,
      y,
      vy: -75,
      text,
      color,
      alpha: 1,
      scale: 1,
    });
  }, []);

  const generateNextCloud = useCallback((isStarterZone = false) => {
    const sim = simRef.current;
    const cfg = DIFFICULTY_CONFIGS[difficultyRef.current];
    const prevCloud = sim.clouds[sim.clouds.length - 1];
    const progress = Math.min(1, sim.score / 95);

    const minGap = isStarterZone
      ? cfg.startGapMin
      : lerp(cfg.startGapMin, cfg.lateGapMin, progress);
    const maxGap = isStarterZone
      ? cfg.startGapMax
      : lerp(cfg.startGapMax, cfg.lateGapMax, progress);
    const gap = minGap + Math.random() * (maxGap - minGap);

    const cloudWidth = isStarterZone
      ? cfg.startCloudWidth
      : Math.max(
          cfg.minCloudWidth,
          lerp(cfg.startCloudWidth, cfg.minCloudWidth, progress) + (Math.random() - 0.5) * 20
        );

    const prevY = prevCloud ? prevCloud.baseY : 440;
    const deltaScale = isStarterZone ? 58 : lerp(82, 160, progress);
    const deltaY = (Math.random() - 0.48) * deltaScale;
    const baseY = Math.max(220, Math.min(510, prevY + deltaY));

    const x = (prevCloud ? prevCloud.x + prevCloud.width : 80) + gap;

    let kind: CloudKind = 'normal';
    if (!isStarterZone) {
      const roll = Math.random();
      if (sim.score >= 4 && roll < 0.14) {
        kind = 'golden';
      } else if (sim.score >= cfg.movingFromScore && roll < 0.31) {
        kind = 'moving';
      } else if (
        cfg.allowWispyFromScore !== null &&
        sim.score >= cfg.allowWispyFromScore &&
        roll < 0.44
      ) {
        kind = 'wispy';
      }
    }

    const cloud: CloudPlatform = {
      id: sim.nextId++,
      x,
      y: baseY,
      baseY,
      width: cloudWidth,
      height: cfg.cloudHeight,
      kind,
      scored: false,
      bobPhase: Math.random() * Math.PI * 2,
      bobSpeed: 1.6 + Math.random() * 0.9,
      bobAmp: kind === 'moving' ? 24 + Math.random() * 14 : 0,
      fadeTimer: 0,
      fading: false,
      gone: false,
      bounceAnim: 0,
    };

    sim.clouds.push(cloud);
    sim.furthestCloudX = x + cloudWidth;

    if (prevCloud) {
      const coinRoll = Math.random();
      if (!isStarterZone && coinRoll < 0.65) {
        const coinCount = coinRoll < 0.25 ? 3 : 2;
        const startX = prevCloud.x + prevCloud.width * 0.72;
        const endX = x + cloudWidth * 0.28;
        const peakY = Math.min(prevCloud.baseY, baseY) - (kind === 'golden' ? 120 : 98);

        for (let i = 0; i < coinCount; i++) {
          const frac = (i + 1) / (coinCount + 1);
          const cx = lerp(startX, endX, frac);
          const arcLift = Math.sin(frac * Math.PI) * 52;
          const cy = Math.max(115, lerp(prevCloud.baseY - 56, baseY - 56, frac) - arcLift);
          sim.coins.push({
            id: sim.nextId++,
            x: cx,
            y: Math.min(cy, peakY + 42),
            radius: 15,
            collected: false,
            collectAnim: 0,
            spinOffset: i * 0.65,
          });
        }
      } else if (coinRoll < 0.88) {
        sim.coins.push({
          id: sim.nextId++,
          x: x + cloudWidth * 0.5,
          y: baseY - 64,
          radius: 15,
          collected: false,
          collectAnim: 0,
          spinOffset: Math.random() * 3,
        });
      }
    }
  }, []);

  const resetWorld = useCallback(() => {
    const sim = simRef.current;
    const cfg = DIFFICULTY_CONFIGS[difficultyRef.current];
    sim.cameraX = 0;
    sim.score = 0;
    sim.jumps = 0;
    sim.coinsCollected = 0;
    sim.newBestCelebrated = false;
    sim.gameOverTriggered = false;
    sim.clouds = [];
    sim.coins = [];
    sim.particles = [];
    sim.floatingTexts = [];
    sim.nextId = 1;

    sim.player = {
      x: 155,
      y: 375,
      vx: cfg.startSpeed,
      vy: -190,
      radius: 22,
      scaleX: 1,
      scaleY: 1,
      wingAnim: 0,
      blinkTimer: 2.2,
      isBlinking: false,
      coyoteTimer: 0.18,
      airJumpsLeft: cfg.airJumps,
      boostedThisHop: false,
      scarfHistory: Array.from({ length: 6 }, () => ({ x: 155, y: 375 })),
    };

    // Extra wide, forgiving starter cloud under Pip
    const firstCloud: CloudPlatform = {
      id: sim.nextId++,
      x: 40,
      y: 455,
      baseY: 455,
      width: Math.max(240, cfg.startCloudWidth + 55),
      height: cfg.cloudHeight + 4,
      kind: 'normal',
      scored: true,
      bobPhase: 0,
      bobSpeed: 1,
      bobAmp: 0,
      fadeTimer: 0,
      fading: false,
      gone: false,
      bounceAnim: 0,
    };
    sim.clouds.push(firstCloud);
    sim.furthestCloudX = firstCloud.x + firstCloud.width;

    // First 5 clouds use starter zone settings (bigger + closer together)
    for (let i = 0; i < 14; i++) {
      generateNextCloud(i < 5);
    }

    if (sim.bgClouds.length === 0) {
      for (let i = 0; i < 8; i++) {
        sim.bgClouds.push({
          x: i * 240 + Math.random() * 120,
          y: 70 + Math.random() * 320,
          scale: 0.5 + Math.random() * 0.85,
          speed: 14 + Math.random() * 18,
          opacity: 0.25 + Math.random() * 0.28,
        });
      }
      const balloonColors = [
        { color: '#FF6B6B', accent: '#FFE66D' },
        { color: '#4ECDC4', accent: '#FFFFFF' },
        { color: '#FF9F1C', accent: '#FFF3B0' },
      ];
      for (let i = 0; i < 3; i++) {
        const pal = balloonColors[i % balloonColors.length];
        sim.bgBalloons.push({
          x: 240 + i * 480,
          y: 110 + Math.random() * 180,
          color: pal.color,
          accent: pal.accent,
          speed: 10 + Math.random() * 8,
          bobPhase: Math.random() * Math.PI * 2,
        });
      }
      for (let i = 0; i < 48; i++) {
        sim.bgStars.push({
          xFrac: Math.random(),
          yFrac: Math.random() * 0.72,
          size: 1.2 + Math.random() * 2.2,
          twinkleOffset: Math.random() * Math.PI * 2,
        });
      }
    }

    onScoreUpdateRef.current(0, 0, 0);
  }, [generateNextCloud]);

  useEffect(() => {
    resetWorld();
  }, [runKey, difficulty, resetWorld]);

  const performPlayerJump = useCallback(() => {
    if (gameStateRef.current !== 'PLAYING') return;
    const sim = simRef.current;
    const cfg = DIFFICULTY_CONFIGS[difficultyRef.current];
    const p = sim.player;
    if (sim.gameOverTriggered) return;

    sound.unlock();

    if ((p.coyoteTimer > 0 || (p.vy < -240 && !p.boostedThisHop)) && !p.boostedThisHop) {
      p.vy = cfg.tapJumpVy;
      p.boostedThisHop = true;
      p.coyoteTimer = 0;
      p.scaleX = 0.78;
      p.scaleY = 1.28;
      p.wingAnim = 1;
      sim.jumps += 1;
      sim.score += 1;

      if (bestScoreRef.current > 0 && sim.score > bestScoreRef.current && !sim.newBestCelebrated) {
        sim.newBestCelebrated = true;
        sound.playNewBest();
        spawnFloatingText(p.x, p.y - 45, 'NEW BEST!', '#FDE047');
      } else {
        sound.playTapJump();
      }

      spawnParticles(p.x, p.y + p.radius, '#FFFFFF', 9, 140, 5);
      onScoreUpdateRef.current(sim.score, sim.jumps, sim.coinsCollected);
      return;
    }

    if (p.airJumpsLeft > 0) {
      p.vy = Math.min(p.vy, 0) * 0.15 + cfg.airFlapVy;
      p.airJumpsLeft -= 1;
      p.scaleX = 0.82;
      p.scaleY = 1.22;
      p.wingAnim = 1;
      sim.jumps += 1;
      sim.score += 1;

      if (bestScoreRef.current > 0 && sim.score > bestScoreRef.current && !sim.newBestCelebrated) {
        sim.newBestCelebrated = true;
        sound.playNewBest();
        spawnFloatingText(p.x, p.y - 45, 'NEW BEST!', '#FDE047');
      } else {
        sound.playDoubleJump();
      }

      spawnParticles(p.x, p.y + 10, '#FEF08A', 8, 120, 4.5);
      onScoreUpdateRef.current(sim.score, sim.jumps, sim.coinsCollected);
    }
  }, [spawnFloatingText, spawnParticles]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        if (gameStateRef.current === 'PLAYING') {
          e.preventDefault();
          performPlayerJump();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [performPlayerJump]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const handleResize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      const aspect = rect.width / Math.max(1, rect.height);
      simRef.current.logicalWidth = LOGICAL_HEIGHT * aspect;
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    const update = (dt: number) => {
      const sim = simRef.current;
      const state = gameStateRef.current;
      const cfg = DIFFICULTY_CONFIGS[difficultyRef.current];
      sim.time += dt;

      if (state === 'PAUSED' || state === 'GAME_OVER') {
        for (let i = sim.particles.length - 1; i >= 0; i--) {
          const pt = sim.particles[i];
          pt.life += dt;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vy += 320 * dt;
          pt.alpha = Math.max(0, 1 - pt.life / pt.maxLife);
          if (pt.life >= pt.maxLife) sim.particles.splice(i, 1);
        }
        return;
      }

      const p = sim.player;
      const isTitleDemo = state === 'TITLE_MENU';

      const targetSpeed = isTitleDemo
        ? cfg.startSpeed
        : Math.min(cfg.maxSpeed, cfg.startSpeed + sim.score * cfg.speedRamp);
      p.vx = lerp(p.vx, targetSpeed, dt * 3);

      for (const c of sim.clouds) {
        if (c.kind === 'moving') {
          c.bobPhase += c.bobSpeed * dt;
          c.y = c.baseY + Math.sin(c.bobPhase) * c.bobAmp;
        }
        if (c.bounceAnim > 0) {
          c.bounceAnim = Math.max(0, c.bounceAnim - dt * 4.5);
        }
        if (c.fading && !c.gone) {
          c.fadeTimer += dt;
          if (c.fadeTimer > 0.6) {
            c.gone = true;
            spawnParticles(c.x + c.width / 2, c.y + 12, '#FFFFFF', 10, 90, 6);
          }
        }
      }

      if (isTitleDemo) {
        const nextCloud = sim.clouds.find(
          (c) => !c.gone && c.x + c.width > p.x + 15
        );
        if (
          nextCloud &&
          p.y > nextCloud.y - 30 &&
          p.vy > 0 &&
          p.x + 70 < nextCloud.x + nextCloud.width
        ) {
          if (p.y > 480) {
            p.vy = cfg.tapJumpVy;
            p.wingAnim = 1;
          }
        }
        if (p.y > 540) {
          p.vy = cfg.tapJumpVy;
          p.wingAnim = 1;
        }
      }

      // Gentle falling early on: soften downward gravity slightly during first 8 points
      const earlyEase = isTitleDemo ? 0.9 : lerp(0.84, 1.0, Math.min(1, sim.score / 12));
      const effectiveGravity =
        p.vy > 0 ? cfg.gravity * earlyEase : cfg.gravity;

      const prevBottom = p.y + p.radius;
      p.vy += effectiveGravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.coyoteTimer > 0) {
        p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
      }

      p.scaleX = lerp(p.scaleX, 1, dt * 11);
      p.scaleY = lerp(p.scaleY, 1, dt * 11);
      if (p.wingAnim > 0) p.wingAnim = Math.max(0, p.wingAnim - dt * 4);

      p.blinkTimer -= dt;
      if (p.blinkTimer <= 0) {
        p.isBlinking = !p.isBlinking;
        p.blinkTimer = p.isBlinking ? 0.12 : 2.1 + Math.random() * 2.2;
      }

      p.scarfHistory.unshift({ x: p.x - 10, y: p.y + 5 });
      if (p.scarfHistory.length > 7) p.scarfHistory.pop();

      if (p.vy > 0) {
        const currBottom = p.y + p.radius;
        for (const c of sim.clouds) {
          if (c.gone) continue;
          const withinX = p.x + p.radius * 0.65 >= c.x && p.x - p.radius * 0.65 <= c.x + c.width;
          const crossedTop = prevBottom <= c.y + 16 && currBottom >= c.y;

          if (withinX && crossedTop) {
            p.y = c.y - p.radius;
            const isGolden = c.kind === 'golden';
            p.vy = isGolden ? cfg.goldenBounceVy : cfg.autoBounceVy;
            p.scaleX = 1.28;
            p.scaleY = 0.74;
            p.coyoteTimer = 0.18;
            p.airJumpsLeft = cfg.airJumps;
            p.boostedThisHop = false;
            c.bounceAnim = 1;

            if (c.kind === 'wispy' && !c.fading) {
              c.fading = true;
            }

            if (!isTitleDemo) {
              if (!c.scored) {
                c.scored = true;
                sim.jumps += 1;
                sim.score += isGolden ? 2 : 1;

                if (
                  bestScoreRef.current > 0 &&
                  sim.score > bestScoreRef.current &&
                  !sim.newBestCelebrated
                ) {
                  sim.newBestCelebrated = true;
                  sound.playNewBest();
                  spawnFloatingText(p.x, p.y - 45, 'NEW BEST!', '#FDE047');
                }
                onScoreUpdateRef.current(sim.score, sim.jumps, sim.coinsCollected);
              }

              if (isGolden) {
                sound.playGoldenBoost();
                spawnFloatingText(c.x + c.width / 2, c.y - 24, 'SUPER BOOST!', '#FDE047');
                spawnParticles(p.x, c.y, '#FDE047', 12, 160, 5.5);
              } else {
                sound.playBounce();
                spawnParticles(p.x, c.y, '#FFFFFF', 7, 100, 4.5);
              }
            }
            break;
          }
        }
      }

      if (!isTitleDemo) {
        for (const coin of sim.coins) {
          if (coin.collected) continue;
          const dx = p.x - coin.x;
          const dy = p.y - coin.y;
          const hitDist = p.radius + coin.radius + 8;
          if (dx * dx + dy * dy <= hitDist * hitDist) {
            coin.collected = true;
            sim.coinsCollected += 1;
            sim.score += 5;
            sound.playCoin();
            spawnParticles(coin.x, coin.y, '#FACC15', 10, 150, 4.5);
            spawnFloatingText(coin.x, coin.y - 16, '+5', '#FEF08A');

            if (
              bestScoreRef.current > 0 &&
              sim.score > bestScoreRef.current &&
              !sim.newBestCelebrated
            ) {
              sim.newBestCelebrated = true;
              sound.playNewBest();
              spawnFloatingText(p.x, p.y - 48, 'NEW BEST!', '#FDE047');
            }
            onScoreUpdateRef.current(sim.score, sim.jumps, sim.coinsCollected);
          }
        }
      }

      const desiredCamX = p.x - sim.logicalWidth * 0.28;
      sim.cameraX = Math.max(sim.cameraX, desiredCamX);

      while (sim.furthestCloudX < sim.cameraX + sim.logicalWidth + 550) {
        generateNextCloud(false);
      }

      sim.clouds = sim.clouds.filter((c) => c.x + c.width > sim.cameraX - 200);
      sim.coins = sim.coins.filter(
        (coin) => !coin.collected && coin.x + 40 > sim.cameraX - 150
      );

      for (let i = sim.particles.length - 1; i >= 0; i--) {
        const pt = sim.particles[i];
        pt.life += dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 300 * dt;
        pt.alpha = Math.max(0, 1 - pt.life / pt.maxLife);
        if (pt.life >= pt.maxLife) sim.particles.splice(i, 1);
      }

      for (let i = sim.floatingTexts.length - 1; i >= 0; i--) {
        const ft = sim.floatingTexts[i];
        ft.y += ft.vy * dt;
        ft.alpha -= dt * 1.25;
        if (ft.alpha <= 0) sim.floatingTexts.splice(i, 1);
      }

      for (const bg of sim.bgClouds) {
        bg.x -= bg.speed * dt;
        if (bg.x < sim.cameraX * 0.22 - 220) {
          bg.x = sim.cameraX * 0.22 + sim.logicalWidth + 180 + Math.random() * 140;
          bg.y = 65 + Math.random() * 320;
        }
      }
      for (const bal of sim.bgBalloons) {
        bal.x -= bal.speed * dt;
        bal.bobPhase += dt * 1.4;
        if (bal.x < sim.cameraX * 0.14 - 120) {
          bal.x = sim.cameraX * 0.14 + sim.logicalWidth + 240 + Math.random() * 280;
        }
      }

      if (!isTitleDemo && p.y - p.radius > LOGICAL_HEIGHT + 30 && !sim.gameOverTriggered) {
        sim.gameOverTriggered = true;
        sound.playGameOver();
        const isNewBest = sim.score > bestScoreRef.current;
        const finalBest = Math.max(bestScoreRef.current, sim.score);
        onGameOverRef.current({
          score: sim.score,
          jumps: sim.jumps,
          coins: sim.coinsCollected,
          bestScore: finalBest,
          isNewBest,
          difficulty: difficultyRef.current,
        });
      }
    };

    const drawCloudShape = (
      x: number,
      y: number,
      w: number,
      h: number,
      kind: CloudKind,
      bounceOffset: number,
      alpha: number
    ) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      const drawY = y + bounceOffset;

      const underColor =
        kind === 'golden'
          ? '#F59E0B'
          : kind === 'moving'
          ? '#BAE6FD'
          : kind === 'wispy'
          ? '#E2E8F0'
          : '#CBD5E1';

      const mainColor =
        kind === 'golden'
          ? '#FEF08A'
          : kind === 'moving'
          ? '#E0F2FE'
          : kind === 'wispy'
          ? '#F8FAFC'
          : '#FFFFFF';

      const highlightColor = kind === 'golden' ? '#FFFBEB' : '#FFFFFF';

      ctx.fillStyle = underColor;
      ctx.beginPath();
      ctx.roundRect(x + 4, drawY + 10, w - 8, h - 4, (h - 4) / 2);
      ctx.fill();

      ctx.fillStyle = mainColor;
      ctx.beginPath();
      ctx.roundRect(x, drawY + 6, w, h - 6, (h - 6) / 2);
      ctx.fill();

      const puffCount = Math.max(3, Math.floor(w / 34));
      for (let i = 0; i < puffCount; i++) {
        const frac = (i + 0.5) / puffCount;
        const px = x + frac * w;
        const r =
          i === Math.floor(puffCount / 2)
            ? h * 0.62
            : h * (0.44 + (i % 2) * 0.08);
        ctx.beginPath();
        ctx.arc(px, drawY + 8, r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = highlightColor;
      ctx.beginPath();
      ctx.roundRect(x + 12, drawY + 4, w - 24, 6, 3);
      ctx.fill();

      if (kind === 'golden') {
        ctx.fillStyle = '#D97706';
        ctx.font = 'bold 14px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', x + w / 2, drawY + h * 0.58);
      }

      ctx.restore();
    };

    const draw = () => {
      const sim = simRef.current;
      const dprScale = canvas.height / LOGICAL_HEIGHT;
      const viewW = sim.logicalWidth;

      ctx.save();
      ctx.scale(dprScale, dprScale);

      const cyclePos = (sim.score / 22) % SKY_PALETTES.length;
      const idxA = Math.floor(cyclePos) % SKY_PALETTES.length;
      const idxB = (idxA + 1) % SKY_PALETTES.length;
      const t = cyclePos - Math.floor(cyclePos);
      const palA = SKY_PALETTES[idxA];
      const palB = SKY_PALETTES[idxB];

      const skyGrad = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
      skyGrad.addColorStop(0, lerpRgb(palA.top, palB.top, t));
      skyGrad.addColorStop(0.58, lerpRgb(palA.mid, palB.mid, t));
      skyGrad.addColorStop(1, lerpRgb(palA.bottom, palB.bottom, t));
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, viewW, LOGICAL_HEIGHT);

      const starOpacity = lerp(palA.starAlpha, palB.starAlpha, t);
      if (starOpacity > 0.05) {
        for (const st of sim.bgStars) {
          const twinkle = 0.5 + 0.5 * Math.sin(sim.time * 2.5 + st.twinkleOffset);
          ctx.fillStyle = `rgba(255, 255, 255, ${starOpacity * twinkle})`;
          ctx.beginPath();
          ctx.arc(st.xFrac * viewW, st.yFrac * LOGICAL_HEIGHT, st.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const sunX = viewW * 0.8;
      const sunY = 105;
      const glowGrad = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 95);
      glowGrad.addColorStop(0, palA.sunColor);
      glowGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 95, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 253, 232, 0.9)';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
      ctx.fill();

      for (const bal of sim.bgBalloons) {
        const bx = bal.x - sim.cameraX * 0.14;
        const by = bal.y + Math.sin(bal.bobPhase) * 8;
        if (bx < -80 || bx > viewW + 80) continue;

        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(bx - 7, by + 18);
        ctx.lineTo(bx - 4, by + 29);
        ctx.moveTo(bx + 7, by + 18);
        ctx.lineTo(bx + 4, by + 29);
        ctx.stroke();

        ctx.fillStyle = '#B45309';
        ctx.beginPath();
        ctx.roundRect(bx - 6, by + 28, 12, 9, 2);
        ctx.fill();

        ctx.fillStyle = bal.color;
        ctx.beginPath();
        ctx.arc(bx, by, 20, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = bal.accent;
        ctx.beginPath();
        ctx.ellipse(bx, by, 8, 20, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (const bg of sim.bgClouds) {
        const bx = bg.x - sim.cameraX * 0.22;
        if (bx < -180 || bx > viewW + 180) continue;
        drawCloudShape(bx, bg.y, 115 * bg.scale, 30 * bg.scale, 'normal', 0, bg.opacity);
      }

      const mistGrad = ctx.createLinearGradient(0, LOGICAL_HEIGHT - 95, 0, LOGICAL_HEIGHT);
      mistGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      mistGrad.addColorStop(1, 'rgba(255, 255, 255, 0.52)');
      ctx.fillStyle = mistGrad;
      ctx.fillRect(0, LOGICAL_HEIGHT - 95, viewW, 95);

      ctx.save();
      ctx.translate(-sim.cameraX, 0);

      for (const c of sim.clouds) {
        if (c.gone) continue;
        const bounceOffset = Math.sin(c.bounceAnim * Math.PI) * 9;
        const alpha = c.fading ? Math.max(0.25, 1 - c.fadeTimer / 0.6) : 1;
        drawCloudShape(c.x, c.y, c.width, c.height, c.kind, bounceOffset, alpha);
      }

      for (const coin of sim.coins) {
        if (coin.collected) continue;
        const spin = Math.cos(sim.time * 4.5 + coin.spinOffset);
        const bob = Math.sin(sim.time * 3.2 + coin.spinOffset) * 4;
        const rx = Math.max(4, Math.abs(spin) * coin.radius);

        ctx.save();
        ctx.translate(coin.x, coin.y + bob);

        ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
        ctx.beginPath();
        ctx.arc(0, 0, coin.radius + 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#D97706';
        ctx.beginPath();
        ctx.ellipse(2, 1, rx, coin.radius, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, coin.radius, 0, 0, Math.PI * 2);
        ctx.fill();

        if (rx > 7) {
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.ellipse(-rx * 0.2, -2, rx * 0.45, coin.radius * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      for (const pt of sim.particles) {
        ctx.save();
        ctx.globalAlpha = pt.alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const p = sim.player;
      ctx.save();

      if (p.scarfHistory.length > 1) {
        ctx.strokeStyle = '#FF5E4D';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < p.scarfHistory.length - 1; i++) {
          const pt1 = p.scarfHistory[i];
          const pt2 = p.scarfHistory[i + 1];
          ctx.lineWidth = Math.max(4, 11 - i * 1.4);
          ctx.beginPath();
          ctx.moveTo(pt1.x, pt1.y + i * 1.2);
          ctx.lineTo(pt2.x - i * 3.5, pt2.y + i * 2);
          ctx.stroke();
        }
      }

      ctx.translate(p.x, p.y);
      const tilt = Math.max(-0.22, Math.min(0.28, p.vy * 0.00038));
      ctx.rotate(tilt);
      ctx.scale(p.scaleX, p.scaleY);

      const wingAngle = -0.2 - p.wingAnim * 0.95;
      ctx.save();
      ctx.translate(-10, 2);
      ctx.rotate(wingAngle);
      ctx.fillStyle = '#FDBA74';
      ctx.beginPath();
      ctx.ellipse(-4, 2, 11, 7, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.ellipse(-7, 21, 5, 3.5, 0, 0, Math.PI * 2);
      ctx.ellipse(8, 21, 5, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      const bodyGrad = ctx.createRadialGradient(-5, -8, 4, 0, 0, p.radius + 4);
      bodyGrad.addColorStop(0, '#FFFBEB');
      bodyGrad.addColorStop(0.65, '#FEF3C7');
      bodyGrad.addColorStop(1, '#FDE68A');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.fillStyle = '#FF5E4D';
      ctx.beginPath();
      ctx.ellipse(-2, -p.radius - 2, 6, 4, -0.4, 0, Math.PI * 2);
      ctx.ellipse(4, -p.radius - 1, 5, 3.5, 0.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FF5E4D';
      ctx.beginPath();
      ctx.roundRect(-17, 6, 34, 8, 4);
      ctx.fill();

      ctx.fillStyle = 'rgba(251, 113, 133, 0.55)';
      ctx.beginPath();
      ctx.ellipse(-7, 2, 4.5, 3, 0, 0, Math.PI * 2);
      ctx.ellipse(15, 2, 4.5, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      const worried = p.y > 515 && p.vy > 180;
      if (p.isBlinking && !worried) {
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-4, -5);
        ctx.lineTo(1, -5);
        ctx.moveTo(10, -5);
        ctx.lineTo(15, -5);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#1E293B';
        const eyeRadius = worried ? 4.6 : 3.8;
        ctx.beginPath();
        ctx.arc(-1, -5, eyeRadius, 0, Math.PI * 2);
        ctx.arc(12, -5, eyeRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(0.2, -6.4, 1.5, 0, Math.PI * 2);
        ctx.arc(13.2, -6.4, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#FB923C';
      ctx.beginPath();
      ctx.moveTo(4, -2);
      ctx.lineTo(11, 0.5);
      ctx.lineTo(4, 3);
      ctx.closePath();
      ctx.fill();

      ctx.restore();

      for (const ft of sim.floatingTexts) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.alpha);
        ctx.font = '700 20px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.6)';
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      ctx.restore();
      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.035, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      update(dt);
      draw();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, [generateNextCloud, spawnFloatingText, spawnParticles]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameStateRef.current === 'PLAYING') {
      e.preventDefault();
      performPlayerJump();
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      className="block w-full h-full touch-manipulation cursor-pointer"
      aria-label="Sky Jump game canvas"
    />
  );
};
