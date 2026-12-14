"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { soundEngine } from "@/lib/soundEngine";

export interface RunRecord {
  id: string;
  distanceM: number;
  coins: number;
  score: number;
  date: string;
}

export interface KathmanduDashGameProps {
  bestScore: number;
  muted: boolean;
  onToggleMute: () => void;
  onRunComplete: (run: RunRecord) => void;
}

type GameStatus = "menu" | "playing" | "paused" | "gameover";
type ObstacleKind = "doko" | "rickshaw" | "barricade" | "wire" | "pigeon";
type PowerUpKind = "momo" | "chiya" | "khukuri";

interface Obstacle {
  kind: ObstacleKind;
  x: number;
  y: number;
  w: number;
  h: number;
  speedMult: number;
  phase: number;
}

interface Coin {
  x: number;
  y: number;
  baseY: number;
  phase: number;
}

interface PowerUp {
  kind: PowerUpKind;
  x: number;
  y: number;
  baseY: number;
  phase: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
}

interface HudState {
  distanceM: number;
  coins: number;
  score: number;
  isNewBest: boolean;
  hasShield: boolean;
  multiplierMs: number;
  magnetMs: number;
}

const LOGICAL_HEIGHT = 600;
const GROUND_Y = 505;
const PLAYER_X = 165;
const STAND_W = 42;
const STAND_H = 84;
const SLIDE_W = 56;
const SLIDE_H = 42;

const GRAVITY = 2400;
const JUMP_VY = -830;
const DOUBLE_JUMP_VY = -760;
const FAST_FALL_VY = 940;
const SLIDE_DURATION_MS = 600;

const BASE_SPEED = 360;
const MAX_SPEED = 780;
const PX_PER_METER = 28;
const POWERUP_DURATION_MS = 8000;
const MAGNET_RADIUS = 280;

const LUNGTA_COLORS = ["#2563EB", "#F8FAFC", "#DC2626", "#16A34A", "#FACC15"] as const;

const INITIAL_HUD: HudState = {
  distanceM: 0,
  coins: 0,
  score: 0,
  isNewBest: false,
  hasShield: false,
  multiplierMs: 0,
  magnetMs: 0,
};

function computeSpeed(distanceM: number): number {
  const t = Math.min(1, Math.max(0, distanceM / 1700));
  const eased = 1 - Math.pow(1 - t, 1.6);
  return BASE_SPEED + (MAX_SPEED - BASE_SPEED) * eased;
}

function computeSpawnIntervalMs(speed: number): number {
  const t = Math.min(1, Math.max(0, (speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)));
  const raw = 1620 - (1620 - 690) * t;
  const safeGapPx = 270 + 160 * t;
  return Math.max(raw, (safeGapPx / speed) * 1000);
}

export default function KathmanduDashGame({
  bestScore,
  muted,
  onToggleMute,
  onRunComplete,
}: KathmanduDashGameProps) {
  const arenaRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [status, setStatus] = useState<GameStatus>("menu");
  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [heroError, setHeroError] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const bestScoreRef = useRef(bestScore);
  bestScoreRef.current = bestScore;

  const onRunCompleteRef = useRef(onRunComplete);
  onRunCompleteRef.current = onRunComplete;

  // Mutable 60-FPS engine state stored in a single ref to avoid React re-renders per frame
  const stateRef = useRef({
    status: "menu" as GameStatus,
    viewW: 1066,
    viewH: LOGICAL_HEIGHT,
    timeSec: 0,
    scrollSpeed: BASE_SPEED,
    distancePx: 0,
    distanceM: 0,
    distanceScore: 0,
    bonusScore: 0,
    coins: 0,
    isNewBest: false,

    // Parallax offsets
    cloudOffset: 0,
    mountainOffset: 0,
    stupaOffset: 0,
    newariOffset: 0,
    roadOffset: 0,

    // Player physics
    playerY: GROUND_Y,
    playerVy: 0,
    jumpsUsed: 0,
    somersaultAngle: 0,
    isSomersaulting: false,
    isSliding: false,
    slideMs: 0,
    slideHeld: false,
    pendingAirSlide: false,
    invulnMs: 0,
    stridePhase: 0,
    footstepTimerMs: 0,
    slideDustTimerMs: 0,
    shakeMs: 0,
    shakeIntensity: 0,

    // Power-ups
    hasShield: false,
    multiplierMs: 0,
    magnetMs: 0,

    // Entities
    obstacles: [] as Obstacle[],
    coinItems: [] as Coin[],
    powerUps: [] as PowerUp[],
    particles: [] as Particle[],
    spawnTimerMs: 900,
    hudSyncMs: 0,

    // Touch gesture tracking
    touchActive: false,
    touchStartY: 0,
    swipeTriggered: false,
  });

  const emitParticles = useCallback(
    (
      x: number,
      y: number,
      count: number,
      color: string,
      speedMin: number,
      speedMax: number,
      angleMin: number,
      angleMax: number,
      sizeMin: number,
      sizeMax: number,
      gravity = 240
    ) => {
      const list = stateRef.current.particles;
      for (let i = 0; i < count; i += 1) {
        const ang = angleMin + Math.random() * (angleMax - angleMin);
        const spd = speedMin + Math.random() * (speedMax - speedMin);
        const maxLife = 0.28 + Math.random() * 0.26;
        list.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: sizeMin + Math.random() * (sizeMax - sizeMin),
          color,
          alpha: 1,
          life: maxLife,
          maxLife,
          gravity,
        });
      }
    },
    []
  );

  const syncHudState = useCallback(() => {
    const s = stateRef.current;
    setHud({
      distanceM: s.distanceM,
      coins: s.coins,
      score: Math.floor(s.distanceScore) + s.bonusScore,
      isNewBest: s.isNewBest,
      hasShield: s.hasShield,
      multiplierMs: s.multiplierMs,
      magnetMs: s.magnetMs,
    });
  }, []);

  const resetAndStart = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playButtonClick();
    const s = stateRef.current;
    s.status = "playing";
    s.scrollSpeed = BASE_SPEED;
    s.distancePx = 0;
    s.distanceM = 0;
    s.distanceScore = 0;
    s.bonusScore = 0;
    s.coins = 0;
    s.isNewBest = false;

    s.playerY = GROUND_Y;
    s.playerVy = 0;
    s.jumpsUsed = 0;
    s.somersaultAngle = 0;
    s.isSomersaulting = false;
    s.isSliding = false;
    s.slideMs = 0;
    s.slideHeld = false;
    s.pendingAirSlide = false;
    s.invulnMs = 0;
    s.shakeMs = 0;

    s.hasShield = false;
    s.multiplierMs = 0;
    s.magnetMs = 0;

    s.obstacles = [];
    s.coinItems = [];
    s.powerUps = [];
    s.particles = [];
    s.spawnTimerMs = 850;
    s.hudSyncMs = 0;

    setStatus("playing");
    syncHudState();
  }, [syncHudState]);

  const togglePause = useCallback(() => {
    const s = stateRef.current;
    if (s.status === "playing") {
      s.status = "paused";
      setStatus("paused");
    } else if (s.status === "paused") {
      s.status = "playing";
      setStatus("playing");
    }
  }, []);

  const triggerJump = useCallback(() => {
    const s = stateRef.current;
    if (s.status !== "playing") return;

    const onGround = s.playerY >= GROUND_Y - 1;
    if (onGround) {
      s.isSliding = false;
      s.slideMs = 0;
      s.pendingAirSlide = false;
      s.jumpsUsed = 1;
      s.playerVy = JUMP_VY;
      s.isSomersaulting = false;
      s.somersaultAngle = 0;
      soundEngine.playJump();
      emitParticles(PLAYER_X, GROUND_Y - 2, 9, "#FDE68A", 50, 150, Math.PI * 0.85, Math.PI * 1.45, 3, 6, 180);
    } else if (s.jumpsUsed < 2) {
      s.isSliding = false;
      s.slideMs = 0;
      s.pendingAirSlide = false;
      s.jumpsUsed = 2;
      s.playerVy = DOUBLE_JUMP_VY;
      s.isSomersaulting = true;
      s.somersaultAngle = 0;
      soundEngine.playDoubleJump();
      emitParticles(PLAYER_X, s.playerY - 14, 15, "#FEF3C7", 70, 210, 0, Math.PI * 2, 3.5, 7, 120);
    }
  }, [emitParticles]);

  const triggerSlide = useCallback(() => {
    const s = stateRef.current;
    if (s.status !== "playing") return;

    const onGround = s.playerY >= GROUND_Y - 1;
    if (!onGround) {
      s.playerVy = Math.max(s.playerVy, FAST_FALL_VY);
      s.pendingAirSlide = true;
      s.isSomersaulting = false;
      s.somersaultAngle = 0;
      return;
    }

    if (!s.isSliding) {
      soundEngine.playSlide();
      emitParticles(PLAYER_X - 10, GROUND_Y - 2, 8, "#FDE68A", 60, 140, Math.PI * 0.9, Math.PI * 1.35, 3, 5.5, 160);
    }
    s.isSliding = true;
    s.slideMs = SLIDE_DURATION_MS;
  }, [emitParticles]);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const s = stateRef.current;

      if (e.code === "KeyP" || e.code === "Escape") {
        if (s.status === "playing" || s.status === "paused") {
          e.preventDefault();
          togglePause();
        }
        return;
      }

      if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
        if (s.status === "playing") {
          e.preventDefault();
          triggerJump();
        } else if (s.status === "gameover" && e.code === "Space") {
          e.preventDefault();
          resetAndStart();
        }
        return;
      }

      if (e.code === "ArrowDown" || e.code === "KeyS") {
        if (s.status === "playing") {
          e.preventDefault();
          s.slideHeld = true;
          triggerSlide();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "ArrowDown" || e.code === "KeyS") {
        stateRef.current.slideHeld = false;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [resetAndStart, togglePause, triggerJump, triggerSlide]);

  // Main 60-FPS Canvas loop & DPR resize observer
  useEffect(() => {
    const canvas = canvasRef.current;
    const arena = arenaRef.current;
    if (!canvas || !arena) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resizeCanvas = () => {
      const rect = arena.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      const aspect = rect.width / rect.height;
      stateRef.current.viewH = LOGICAL_HEIGHT;
      stateRef.current.viewW = Math.max(640, LOGICAL_HEIGHT * aspect);
    };

    resizeCanvas();
    const observer = new ResizeObserver(resizeCanvas);
    observer.observe(arena);

    const spawnWave = () => {
      const s = stateRef.current;
      const spawnX = s.viewW + 130;
      const roll = Math.random();

      if (roll < 0.34) {
        const aerialKind: ObstacleKind = Math.random() < 0.55 ? "wire" : "pigeon";
        if (aerialKind === "wire") {
          s.obstacles.push({
            kind: "wire",
            x: spawnX,
            y: GROUND_Y - 54,
            w: 96,
            h: 42,
            speedMult: 1,
            phase: 0,
          });
        } else {
          s.obstacles.push({
            kind: "pigeon",
            x: spawnX,
            y: GROUND_Y - 56,
            w: 44,
            h: 28,
            speedMult: 1.18,
            phase: Math.random() * Math.PI * 2,
          });
        }
        // Low coin line rewarding a slide underneath
        for (let i = 0; i < 4; i += 1) {
          s.coinItems.push({
            x: spawnX - 64 + i * 44,
            y: GROUND_Y - 24,
            baseY: GROUND_Y - 24,
            phase: i * 0.45,
          });
        }
      } else {
        const groundChoices: readonly ObstacleKind[] = ["doko", "rickshaw", "barricade"];
        const kind = groundChoices[Math.floor(Math.random() * groundChoices.length)];
        const dims =
          kind === "rickshaw"
            ? { w: 94, h: 64 }
            : kind === "barricade"
              ? { w: 58, h: 48 }
              : { w: 42, h: 52 };

        s.obstacles.push({
          kind,
          x: spawnX,
          y: GROUND_Y,
          w: dims.w,
          h: dims.h,
          speedMult: 1,
          phase: 0,
        });

        // Parabolic arc of Mohar coins over the obstacle
        const peak = kind === "rickshaw" ? 155 : 125;
        const count = 5;
        const half = (count - 1) * 0.5;
        for (let i = 0; i < count; i += 1) {
          const norm = (i - half) / half;
          const cx = spawnX + (i - half) * 42;
          const cy = GROUND_Y - 38 - peak * (1 - norm * norm);
          s.coinItems.push({ x: cx, y: cy, baseY: cy, phase: i * 0.5 });
        }
      }

      // Power-up spawn chance
      if (Math.random() < 0.25) {
        const allKinds: readonly PowerUpKind[] = ["momo", "chiya", "khukuri"];
        const pool = s.hasShield ? allKinds.filter((k) => k !== "chiya") : allKinds;
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        const puY = GROUND_Y - (78 + Math.random() * 68);
        s.powerUps.push({
          kind: chosen,
          x: spawnX + 190 + Math.random() * 60,
          y: puY,
          baseY: puY,
          phase: Math.random() * Math.PI * 2,
        });
      }
    };

    const updateSimulation = (dt: number) => {
      const s = stateRef.current;
      const dtMs = dt * 1000;
      s.timeSec += dt;

      if (s.status === "menu") {
        // Gentle golden-hour background motion behind Start Screen
        const previewSpd = 120;
        s.cloudOffset += previewSpd * 0.04 * dt;
        s.mountainOffset += previewSpd * 0.1 * dt;
        s.stupaOffset += previewSpd * 0.22 * dt;
        s.newariOffset += previewSpd * 0.45 * dt;
        s.roadOffset += previewSpd * dt;
        s.stridePhase += dt * 10;
        return;
      }

      if (s.status !== "playing") return;

      // 1. Speed & distance progression
      const stepPx = s.scrollSpeed * dt;
      s.distancePx += stepPx;
      s.distanceM = Math.floor(s.distancePx / PX_PER_METER);
      const mult = s.multiplierMs > 0 ? 2 : 1;
      s.distanceScore += (stepPx / PX_PER_METER) * mult;
      s.scrollSpeed = computeSpeed(s.distanceM);

      // 2. Parallax offsets
      s.cloudOffset += s.scrollSpeed * 0.04 * dt;
      s.mountainOffset += s.scrollSpeed * 0.1 * dt;
      s.stupaOffset += s.scrollSpeed * 0.22 * dt;
      s.newariOffset += s.scrollSpeed * 0.45 * dt;
      s.roadOffset += s.scrollSpeed * 1.0 * dt;

      // 3. Player vertical physics
      const wasInAir = s.playerY < GROUND_Y - 1;
      s.playerVy += GRAVITY * dt;
      s.playerY += s.playerVy * dt;

      if (s.playerY >= GROUND_Y) {
        s.playerY = GROUND_Y;
        s.playerVy = 0;
        if (wasInAir) {
          s.jumpsUsed = 0;
          s.isSomersaulting = false;
          s.somersaultAngle = 0;
          emitParticles(PLAYER_X, GROUND_Y - 2, 10, "#FDE68A", 50, 150, Math.PI * 0.85, Math.PI * 1.45, 3, 6, 200);
          if (s.pendingAirSlide) {
            s.pendingAirSlide = false;
            s.isSliding = true;
            s.slideMs = SLIDE_DURATION_MS;
            soundEngine.playSlide();
          }
        }
      }

      if (s.isSomersaulting) {
        s.somersaultAngle += dt * Math.PI * 4.4;
        if (s.somersaultAngle >= Math.PI * 2) {
          s.somersaultAngle = 0;
          s.isSomersaulting = false;
        }
      }

      // Stride & dust trails
      const onGround = s.playerY >= GROUND_Y - 1;
      if (s.isSliding) {
        s.slideMs -= dtMs;
        s.slideDustTimerMs += dtMs;
        if (s.slideDustTimerMs >= 55) {
          s.slideDustTimerMs = 0;
          emitParticles(PLAYER_X - 18, GROUND_Y - 2, 2, "#FDE68A", 40, 100, Math.PI * 0.9, Math.PI * 1.25, 2.5, 5, 100);
        }
        if (s.slideMs <= 0 && !s.slideHeld) {
          s.isSliding = false;
        }
      } else if (onGround) {
        s.stridePhase += dt * (11 + (s.scrollSpeed - BASE_SPEED) * 0.015);
        s.footstepTimerMs += dtMs;
        const stepEvery = Math.max(135, 260 - (s.scrollSpeed - BASE_SPEED) * 0.25);
        if (s.footstepTimerMs >= stepEvery) {
          s.footstepTimerMs = 0;
          emitParticles(PLAYER_X - 10, GROUND_Y - 2, 2, "#FDE68A", 35, 90, Math.PI * 0.9, Math.PI * 1.3, 2, 4.5, 110);
        }
      }

      if (s.invulnMs > 0) s.invulnMs = Math.max(0, s.invulnMs - dtMs);
      if (s.shakeMs > 0) s.shakeMs = Math.max(0, s.shakeMs - dtMs);
      if (s.multiplierMs > 0) s.multiplierMs = Math.max(0, s.multiplierMs - dtMs);
      if (s.magnetMs > 0) s.magnetMs = Math.max(0, s.magnetMs - dtMs);

      // 4. Spawning
      s.spawnTimerMs -= dtMs;
      if (s.spawnTimerMs <= 0) {
        spawnWave();
        const interval = computeSpawnIntervalMs(s.scrollSpeed);
        s.spawnTimerMs = interval * (0.92 + Math.random() * 0.22);
      }

      // Player hitbox
      const pW = s.isSliding ? SLIDE_W : STAND_W;
      const pH = s.isSliding ? SLIDE_H : STAND_H;
      const pLeft = PLAYER_X - pW * 0.45;
      const pRight = PLAYER_X + pW * 0.45;
      const pTop = s.playerY - pH + 4;
      const pBottom = s.playerY - 2;

      // 5. Obstacles update & collision
      for (let i = s.obstacles.length - 1; i >= 0; i -= 1) {
        const obs = s.obstacles[i];
        obs.x -= s.scrollSpeed * obs.speedMult * dt;
        obs.phase += dt * 10;

        if (obs.x < -160) {
          s.obstacles.splice(i, 1);
          continue;
        }

        if (s.invulnMs <= 0) {
          const oLeft = obs.x - obs.w * 0.42;
          const oRight = obs.x + obs.w * 0.42;
          const oTop = obs.y - obs.h + 4;
          const oBottom = obs.y - 2;

          const hit = pRight > oLeft && pLeft < oRight && pBottom > oTop && pTop < oBottom;
          if (hit) {
            if (s.hasShield) {
              s.hasShield = false;
              s.invulnMs = 750;
              s.shakeMs = 200;
              s.shakeIntensity = 7;
              s.obstacles.splice(i, 1);
              soundEngine.playShieldShatter();
              emitParticles(PLAYER_X + 12, s.playerY - 40, 24, "#38BDF8", 110, 320, 0, Math.PI * 2, 3, 7, 420);
              syncHudState();
            } else {
              // Game over
              s.status = "gameover";
              s.shakeMs = 280;
              s.shakeIntensity = 10;
              soundEngine.playCrash();
              emitParticles(PLAYER_X, s.playerY - 36, 22, "#FDE68A", 90, 280, 0, Math.PI * 2, 3, 7, 360);

              const finalScore = Math.floor(s.distanceScore) + s.bonusScore;
              s.isNewBest = finalScore > bestScoreRef.current && finalScore > 0;
              setStatus("gameover");
              syncHudState();

              onRunCompleteRef.current({
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                distanceM: s.distanceM,
                coins: s.coins,
                score: finalScore,
                date: new Date().toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                }),
              });
              return;
            }
          }
        }
      }

      // 6. Coins update, magnet pull & collection
      const pCenterY = s.playerY - pH * 0.5;
      for (let i = s.coinItems.length - 1; i >= 0; i -= 1) {
        const coin = s.coinItems[i];
        if (s.magnetMs > 0) {
          const dx = PLAYER_X - coin.x;
          const dy = pCenterY - coin.y;
          const dist = Math.hypot(dx, dy);
          if (dist < MAGNET_RADIUS && dist > 1) {
            const pull = 980 * dt;
            coin.x += (dx / dist) * pull;
            coin.y += (dy / dist) * pull;
            coin.baseY = coin.y;
          } else {
            coin.x -= s.scrollSpeed * dt;
            coin.y = coin.baseY + Math.sin(s.timeSec * 5 + coin.phase) * 5;
          }
        } else {
          coin.x -= s.scrollSpeed * dt;
          coin.y = coin.baseY + Math.sin(s.timeSec * 5 + coin.phase) * 5;
        }

        if (coin.x < -60) {
          s.coinItems.splice(i, 1);
          continue;
        }

        const dx = PLAYER_X - coin.x;
        const dy = pCenterY - coin.y;
        if (Math.hypot(dx, dy) < 34) {
          s.coins += 1;
          s.bonusScore += 10 * (s.multiplierMs > 0 ? 2 : 1);
          soundEngine.playCoin();
          emitParticles(coin.x, coin.y, 8, "#FDE047", 60, 190, 0, Math.PI * 2, 2.5, 5, 120);
          s.coinItems.splice(i, 1);
        }
      }

      // 7. Power-ups update & collection
      for (let i = s.powerUps.length - 1; i >= 0; i -= 1) {
        const pu = s.powerUps[i];
        pu.x -= s.scrollSpeed * dt;
        pu.y = pu.baseY + Math.sin(s.timeSec * 4.5 + pu.phase) * 8;

        if (pu.x < -80) {
          s.powerUps.splice(i, 1);
          continue;
        }

        if (Math.hypot(PLAYER_X - pu.x, pCenterY - pu.y) < 42) {
          if (pu.kind === "momo") s.multiplierMs = POWERUP_DURATION_MS;
          else if (pu.kind === "chiya") s.hasShield = true;
          else if (pu.kind === "khukuri") s.magnetMs = POWERUP_DURATION_MS;
          soundEngine.playPowerUp();
          emitParticles(pu.x, pu.y, 18, "#FBBF24", 80, 240, 0, Math.PI * 2, 3, 6, 150);
          s.powerUps.splice(i, 1);
          syncHudState();
        }
      }

      // 8. Particles
      for (let i = s.particles.length - 1; i >= 0; i -= 1) {
        const pt = s.particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          s.particles.splice(i, 1);
          continue;
        }
        pt.vy += pt.gravity * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.alpha = Math.max(0, pt.life / pt.maxLife);
      }

      // 9. Throttled HUD sync
      s.hudSyncMs += dtMs;
      if (s.hudSyncMs >= 50) {
        s.hudSyncMs = 0;
        syncHudState();
      }
    };

    // ==================== ILLUSTRATED 2D CANVAS RENDERER ====================
    const drawSkyAndSun = (w: number, h: number, t: number) => {
      const grad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      grad.addColorStop(0.0, "#1E1B4B");
      grad.addColorStop(0.35, "#7C2D12");
      grad.addColorStop(0.72, "#EA580C");
      grad.addColorStop(1.0, "#FBBF24");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Glowing golden-hour sun
      const sunX = w * 0.68;
      const sunY = 175;
      const halo = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 180);
      halo.addColorStop(0.0, "rgba(255, 251, 235, 0.96)");
      halo.addColorStop(0.25, "rgba(253, 224, 71, 0.72)");
      halo.addColorStop(0.55, "rgba(234, 88, 12, 0.25)");
      halo.addColorStop(1.0, "rgba(234, 88, 12, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 180, 0, Math.PI * 2);
      ctx.fill();

      // Drifting warm clouds
      const tileW = 900;
      const shift = stateRef.current.cloudOffset % tileW;
      for (let base = -shift; base < w + tileW; base += tileW) {
        const clouds = [
          { x: base + 120, y: 92, s: 1.0 },
          { x: base + 420, y: 64, s: 0.85 },
          { x: base + 710, y: 112, s: 1.15 },
        ];
        clouds.forEach(({ x, y, s }) => {
          const cGrad = ctx.createLinearGradient(x, y - 35 * s, x, y + 24 * s);
          cGrad.addColorStop(0, "rgba(255, 247, 237, 0.45)");
          cGrad.addColorStop(1, "rgba(251, 191, 36, 0.16)");
          ctx.fillStyle = cGrad;
          ctx.beginPath();
          ctx.arc(x - 36 * s, y + 5 * s, 22 * s, 0, Math.PI * 2);
          ctx.arc(x - 6 * s, y - 8 * s, 32 * s, 0, Math.PI * 2);
          ctx.arc(x + 28 * s, y - 2 * s, 25 * s, 0, Math.PI * 2);
          ctx.arc(x + 52 * s, y + 8 * s, 18 * s, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Subtle floating golden motes
      ctx.fillStyle = "rgba(254, 240, 138, 0.35)";
      for (let i = 0; i < 14; i += 1) {
        const mx = ((i * 113 - t * (16 + (i % 4) * 5)) % (w + 40) + w + 40) % (w + 40) - 20;
        const my = 70 + ((i * 67) % 340) + Math.sin(t * 2 + i) * 10;
        ctx.beginPath();
        ctx.arc(mx, my, 1.8 + (i % 3) * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawHimalayasLayer = (w: number) => {
      const tileW = 960;
      const shift = stateRef.current.mountainOffset % tileW;
      const peaks = [
        { x: 90, y: 215, span: 300 },
        { x: 290, y: 138, span: 350 },
        { x: 520, y: 175, span: 310 },
        { x: 750, y: 108, span: 400 },
      ];

      for (let base = -shift; base < w + tileW; base += tileW) {
        peaks.forEach(({ x, y, span }) => {
          const px = base + x;
          // Cool alpine blue shadow face
          const sGrad = ctx.createLinearGradient(px - span * 0.5, y, px, GROUND_Y);
          sGrad.addColorStop(0, "#2B3A67");
          sGrad.addColorStop(1, "#311B47");
          ctx.fillStyle = sGrad;
          ctx.beginPath();
          ctx.moveTo(px - span * 0.55, GROUND_Y);
          ctx.lineTo(px, y);
          ctx.lineTo(px + span * 0.06, GROUND_Y);
          ctx.closePath();
          ctx.fill();

          // Warm sunlit golden-orange face
          const lGrad = ctx.createLinearGradient(px, y, px + span * 0.5, GROUND_Y);
          lGrad.addColorStop(0, "#FBBF24");
          lGrad.addColorStop(0.35, "#EA580C");
          lGrad.addColorStop(1, "#6B2D5C");
          ctx.fillStyle = lGrad;
          ctx.beginPath();
          ctx.moveTo(px, y);
          ctx.lineTo(px + span * 0.55, GROUND_Y);
          ctx.lineTo(px + span * 0.04, GROUND_Y);
          ctx.closePath();
          ctx.fill();

          // Snow cap
          ctx.fillStyle = "rgba(255, 247, 237, 0.92)";
          ctx.beginPath();
          ctx.moveTo(px, y);
          ctx.lineTo(px + span * 0.16, y + 66);
          ctx.lineTo(px + span * 0.06, y + 54);
          ctx.lineTo(px, y + 74);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = "rgba(186, 210, 245, 0.78)";
          ctx.beginPath();
          ctx.moveTo(px, y);
          ctx.lineTo(px, y + 74);
          ctx.lineTo(px - span * 0.07, y + 54);
          ctx.lineTo(px - span * 0.15, y + 68);
          ctx.closePath();
          ctx.fill();
        });
      }

      // Warm atmospheric valley haze
      const haze = ctx.createLinearGradient(0, 290, 0, GROUND_Y);
      haze.addColorStop(0, "rgba(251, 191, 36, 0)");
      haze.addColorStop(1, "rgba(251, 191, 36, 0.28)");
      ctx.fillStyle = haze;
      ctx.fillRect(0, 290, w, GROUND_Y - 290);
    };

    const drawSwayambhunathLayer = (w: number) => {
      const tileW = 1040;
      const shift = stateRef.current.stupaOffset % tileW;

      for (let base = -shift; base < w + tileW; base += tileW) {
        // Hilltop silhouette
        const hillGrad = ctx.createLinearGradient(0, 280, 0, GROUND_Y);
        hillGrad.addColorStop(0, "#4A1D3D");
        hillGrad.addColorStop(1, "#1E102B");
        ctx.fillStyle = hillGrad;
        ctx.beginPath();
        ctx.moveTo(base, GROUND_Y);
        ctx.lineTo(base, 390);
        ctx.quadraticCurveTo(base + 180, 320, base + 340, 362);
        ctx.quadraticCurveTo(base + 540, 278, base + 700, 355);
        ctx.quadraticCurveTo(base + 880, 330, base + tileW, 390);
        ctx.lineTo(base + tileW, GROUND_Y);
        ctx.closePath();
        ctx.fill();

        // Swayambhunath Stupa on hill crest
        const sx = base + 540;
        const sy = 316;

        // Flanking chaityas
        [-78, 78].forEach((dx) => {
          ctx.fillStyle = "#E2E8F0";
          ctx.beginPath();
          ctx.arc(sx + dx, sy + 14, 11, Math.PI, 0);
          ctx.fill();
          ctx.fillStyle = "#F59E0B";
          ctx.beginPath();
          ctx.moveTo(sx + dx - 4, sy + 3);
          ctx.lineTo(sx + dx, sy - 11);
          ctx.lineTo(sx + dx + 4, sy + 3);
          ctx.closePath();
          ctx.fill();
        });

        // Whitewashed dome
        const domeGrad = ctx.createRadialGradient(sx + 14, sy - 20, 6, sx, sy, 46);
        domeGrad.addColorStop(0, "#FFFBEB");
        domeGrad.addColorStop(0.6, "#E2E8F0");
        domeGrad.addColorStop(1, "#94A3B8");
        ctx.fillStyle = domeGrad;
        ctx.beginPath();
        ctx.arc(sx, sy + 4, 44, Math.PI, 0);
        ctx.closePath();
        ctx.fill();

        // Golden Harmika with Buddha Eyes
        const gGrad = ctx.createLinearGradient(sx - 18, sy - 58, sx + 18, sy - 38);
        gGrad.addColorStop(0, "#FDE68A");
        gGrad.addColorStop(0.5, "#F59E0B");
        gGrad.addColorStop(1, "#B45309");
        ctx.fillStyle = gGrad;
        ctx.fillRect(sx - 18, sy - 58, 36, 22);

        // Buddha Eyes
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.ellipse(sx - 7.5, sy - 48, 5, 2.2, 0, 0, Math.PI * 2);
        ctx.ellipse(sx + 7.5, sy - 48, 5, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#1E293B";
        ctx.beginPath();
        ctx.arc(sx - 7.5, sy - 48, 1.8, 0, Math.PI * 2);
        ctx.arc(sx + 7.5, sy - 48, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#DC2626";
        ctx.beginPath();
        ctx.arc(sx, sy - 53, 2, 0, Math.PI * 2);
        ctx.fill();

        // Stepped brass spire
        for (let step = 0; step < 9; step += 1) {
          const sw = 28 - step * 2.6;
          ctx.fillStyle = step % 2 === 0 ? "#FCD34D" : "#D97706";
          ctx.fillRect(sx - sw * 0.5, sy - 63 - step * 5, sw, 4.5);
        }
        ctx.fillStyle = "#FEF08A";
        ctx.beginPath();
        ctx.arc(sx, sy - 112, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawPrayerFlags = (w: number, t: number) => {
      const drawRope = (y1: number, y2: number, sag: number, fW: number, fH: number, phase: number) => {
        const steps = 26;
        ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i <= steps; i += 1) {
          const u = i / steps;
          const x = -20 + u * (w + 40);
          const y = y1 + (y2 - y1) * u + Math.sin(u * Math.PI) * sag;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        for (let i = 1; i < steps; i += 1) {
          const u = i / steps;
          const x = -20 + u * (w + 40);
          const y = y1 + (y2 - y1) * u + Math.sin(u * Math.PI) * sag;
          const wave = Math.sin(t * 5.2 + i * 0.65 + phase) * 5.5;
          const lift = Math.abs(wave) * 0.3;

          ctx.fillStyle = LUNGTA_COLORS[i % LUNGTA_COLORS.length];
          ctx.globalAlpha = 0.9;
          ctx.beginPath();
          ctx.moveTo(x - fW * 0.5, y + 1);
          ctx.lineTo(x + fW * 0.5, y + 1);
          ctx.lineTo(x + fW * 0.5 + wave, y + fH - lift);
          ctx.lineTo(x - fW * 0.5 + wave * 0.85, y + fH - lift * 0.6);
          ctx.closePath();
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      };

      drawRope(18, 46, 52, 15, 19, 0);
      drawRope(62, 28, 38, 12, 15, 2.1);
    };

    const drawNewariLayer = (w: number) => {
      const tileW = 860;
      const shift = stateRef.current.newariOffset % tileW;
      const houses = [
        { x: 0, w: 140, h: 175, pagoda: false },
        { x: 142, w: 132, h: 148, pagoda: false },
        { x: 276, w: 162, h: 198, pagoda: true },
        { x: 440, w: 134, h: 158, pagoda: false },
        { x: 576, w: 148, h: 184, pagoda: false },
        { x: 726, w: 132, h: 166, pagoda: true },
      ];

      for (let base = -shift; base < w + tileW; base += tileW) {
        houses.forEach((b) => {
          const bx = base + b.x;
          const topY = GROUND_Y - b.h;
          const grad = ctx.createLinearGradient(bx, topY, bx, GROUND_Y);
          grad.addColorStop(0, "#B4472C");
          grad.addColorStop(1, "#5E1E16");
          ctx.fillStyle = grad;
          ctx.fillRect(bx, topY, b.w, b.h);

          // Curved tiled roof
          ctx.fillStyle = "#1E293B";
          ctx.beginPath();
          ctx.moveTo(bx - 8, topY + 8);
          ctx.quadraticCurveTo(bx + 12, topY - 12, bx + 18, topY - 16);
          ctx.lineTo(bx + b.w - 18, topY - 16);
          ctx.quadraticCurveTo(bx + b.w - 12, topY - 12, bx + b.w + 8, topY + 8);
          ctx.closePath();
          ctx.fill();

          if (b.pagoda) {
            const cx = bx + b.w * 0.5;
            ctx.fillStyle = "#7C2D12";
            ctx.fillRect(cx - 28, topY - 34, 56, 18);
            ctx.fillStyle = "#0F172A";
            ctx.beginPath();
            ctx.moveTo(cx - 42, topY - 30);
            ctx.lineTo(cx, topY - 52);
            ctx.lineTo(cx + 42, topY - 30);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = "#FBBF24";
            ctx.beginPath();
            ctx.moveTo(cx - 4, topY - 52);
            ctx.lineTo(cx, topY - 66);
            ctx.lineTo(cx + 4, topY - 52);
            ctx.closePath();
            ctx.fill();
          }

          // Carved Aankhijhyal windows with warm amber glow
          const floors = b.h > 170 ? 2 : 1;
          for (let f = 0; f < floors; f += 1) {
            const wy = topY + 26 + f * 52;
            for (let i = 0; i < 2; i += 1) {
              const wx = bx + 20 + i * (b.w - 64);
              ctx.fillStyle = "#2C140C";
              ctx.fillRect(wx - 4, wy - 4, 28, 32);
              ctx.fillStyle = "#FBBF24";
              ctx.fillRect(wx, wy, 20, 24);
              ctx.strokeStyle = "#2C140C";
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.moveTo(wx + 10, wy);
              ctx.lineTo(wx + 10, wy + 24);
              ctx.moveTo(wx, wy + 8);
              ctx.lineTo(wx + 20, wy + 8);
              ctx.moveTo(wx, wy + 16);
              ctx.lineTo(wx + 20, wy + 16);
              ctx.stroke();
            }
          }

          // Warm glowing shopfront lantern
          const lx = bx + b.w * 0.5;
          const ly = GROUND_Y - 34;
          const lGlow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 22);
          lGlow.addColorStop(0, "rgba(254, 240, 138, 0.9)");
          lGlow.addColorStop(1, "rgba(232, 106, 51, 0)");
          ctx.fillStyle = lGlow;
          ctx.beginPath();
          ctx.arc(lx, ly, 22, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#FBBF24";
          ctx.beginPath();
          ctx.ellipse(lx, ly, 4, 6, 0, 0, Math.PI * 2);
          ctx.fill();
        });

        // Hanging street utility wires
        ctx.strokeStyle = "rgba(15, 23, 42, 0.5)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(base, GROUND_Y - 145);
        ctx.quadraticCurveTo(base + tileW * 0.5, GROUND_Y - 110, base + tileW, GROUND_Y - 145);
        ctx.stroke();
      }
    };

    const drawRoadLayer = (w: number, h: number) => {
      const tileW = 128;
      const shift = stateRef.current.roadOffset % tileW;

      // Sidewalk & painted curb
      ctx.fillStyle = "#94A3B8";
      ctx.fillRect(0, GROUND_Y - 14, w, 14);
      for (let x = -shift; x < w + tileW; x += 64) {
        ctx.fillStyle = "#E86A33";
        ctx.fillRect(x, GROUND_Y - 5, 32, 5);
        ctx.fillStyle = "#F8FAFC";
        ctx.fillRect(x + 32, GROUND_Y - 5, 32, 5);
      }

      // Cobblestone / asphalt road
      const rGrad = ctx.createLinearGradient(0, GROUND_Y, 0, h);
      rGrad.addColorStop(0, "#334155");
      rGrad.addColorStop(0.3, "#1E293B");
      rGrad.addColorStop(1, "#0F172A");
      ctx.fillStyle = rGrad;
      ctx.fillRect(0, GROUND_Y, w, h - GROUND_Y);

      // Cobblestone pattern along road surface
      ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
      ctx.lineWidth = 1;
      for (let x = -shift; x < w + tileW; x += 32) {
        ctx.strokeRect(x, GROUND_Y + 4, 32, 12);
        ctx.strokeRect(x + 16, GROUND_Y + 16, 32, 12);
      }

      // Dashed white center markings
      ctx.fillStyle = "rgba(248, 250, 252, 0.72)";
      for (let x = -shift; x < w + tileW; x += 128) {
        ctx.beginPath();
        ctx.roundRect(x + 20, GROUND_Y + 48, 60, 6, 3);
        ctx.fill();
      }
    };

    const drawShadow = (x: number, radiusX: number, alpha: number) => {
      const grad = ctx.createRadialGradient(x, GROUND_Y + 3, 2, x, GROUND_Y + 3, radiusX);
      grad.addColorStop(0, `rgba(15, 23, 42, ${alpha})`);
      grad.addColorStop(1, "rgba(15, 23, 42, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(x, GROUND_Y + 3, radiusX, radiusX * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawDhakaTopi = (cx: number, cy: number, tilt: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);

      const grad = ctx.createLinearGradient(-14, -11, 14, 7);
      grad.addColorStop(0, "#DC2626");
      grad.addColorStop(1, "#991B1B");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-14, 6);
      ctx.lineTo(-11, -10);
      ctx.lineTo(10, -11);
      ctx.lineTo(15, 6);
      ctx.closePath();
      ctx.fill();

      // Traditional red/white/gold geometric Dhaka pattern
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(-12, -2, 25, 2.5);
      ctx.fillStyle = "#FACC15";
      ctx.fillRect(-11, -6, 23, 2);
      ctx.fillStyle = "#14B8A6";
      ctx.fillRect(-12, 2, 25, 2);

      ctx.fillStyle = "#FFFFFF";
      for (let dx = -8; dx <= 8; dx += 8) {
        ctx.beginPath();
        ctx.moveTo(dx, -9.5);
        ctx.lineTo(dx + 2.5, -7);
        ctx.lineTo(dx, -4.5);
        ctx.lineTo(dx - 2.5, -7);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    };

    const drawRunner = () => {
      const s = stateRef.current;
      const heightAbove = Math.max(0, GROUND_Y - s.playerY);
      const shadowScale = Math.max(0.35, 1 - heightAbove / 260);
      drawShadow(PLAYER_X, (s.isSliding ? 36 : 28) * shadowScale, 0.55 * shadowScale);

      // Power-up visual auras
      const auraY = s.playerY - (s.isSliding ? 22 : 44);
      if (s.magnetMs > 0) {
        ctx.strokeStyle = "rgba(232, 106, 51, 0.65)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(PLAYER_X, auraY, 54 + Math.sin(s.timeSec * 7) * 5, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (s.multiplierMs > 0) {
        const mGlow = ctx.createRadialGradient(PLAYER_X, auraY, 10, PLAYER_X, auraY, 52);
        mGlow.addColorStop(0, "rgba(251, 191, 36, 0.38)");
        mGlow.addColorStop(1, "rgba(251, 191, 36, 0)");
        ctx.fillStyle = mGlow;
        ctx.beginPath();
        ctx.arc(PLAYER_X, auraY, 52, 0, Math.PI * 2);
        ctx.fill();
      }
      if (s.hasShield) {
        ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
        ctx.strokeStyle = "rgba(56, 189, 248, 0.9)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(PLAYER_X, auraY, 50 + Math.sin(s.timeSec * 8) * 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.save();
      if (s.invulnMs > 0 && Math.sin(s.timeSec * 40) < 0) {
        ctx.globalAlpha = 0.45;
      }

      if (s.isSomersaulting) {
        ctx.translate(PLAYER_X, s.playerY - 40);
        ctx.rotate(s.somersaultAngle);
        ctx.translate(-PLAYER_X, -(s.playerY - 40));
      }

      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      if (s.isSliding) {
        // Low aerodynamic slide pose
        const sy = s.playerY;
        // Extended legs
        ctx.fillStyle = "#1E293B";
        ctx.beginPath();
        ctx.roundRect(PLAYER_X - 4, sy - 16, 36, 12, 6);
        ctx.fill();
        // Sneaker
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.roundRect(PLAYER_X + 26, sy - 18, 14, 12, 4);
        ctx.fill();
        ctx.fillStyle = "#E86A33";
        ctx.fillRect(PLAYER_X + 28, sy - 9, 11, 3);

        // Dark streetwear jacket with red/blue trim
        ctx.fillStyle = "#1E293B";
        ctx.beginPath();
        ctx.roundRect(PLAYER_X - 28, sy - 28, 30, 18, 7);
        ctx.fill();
        ctx.fillStyle = "#DC2626";
        ctx.fillRect(PLAYER_X - 26, sy - 26, 10, 5);
        ctx.fillStyle = "#2563EB";
        ctx.fillRect(PLAYER_X - 26, sy - 16, 20, 4);

        // Head & Dhaka Topi
        ctx.fillStyle = "#E9AF85";
        ctx.beginPath();
        ctx.arc(PLAYER_X - 20, sy - 33, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#0F172A";
        ctx.beginPath();
        ctx.arc(PLAYER_X - 15, sy - 34, 2, 0, Math.PI * 2);
        ctx.fill();
        drawDhakaTopi(PLAYER_X - 22, sy - 42, -0.2);
        ctx.restore();
        return;
      }

      // Standing / Running / Jumping articulated pose
      const inAir = s.playerY < GROUND_Y - 1;
      const phase = s.stridePhase;
      const bob = inAir ? -3 : Math.abs(Math.sin(phase)) * -5;
      const hipX = PLAYER_X;
      const hipY = s.playerY - 34 + bob;
      const shX = PLAYER_X + 4;
      const shY = s.playerY - 58 + bob;

      const strideA = Math.sin(phase);
      const strideB = Math.sin(phase + Math.PI);

      const drawLeg = (stride: number, back: boolean) => {
        let kx: number;
        let ky: number;
        let fx: number;
        let fy: number;
        if (inAir) {
          kx = back ? hipX - 10 : hipX + 14;
          ky = back ? hipY + 12 : hipY + 6;
          fx = back ? hipX - 17 : hipX + 10;
          fy = back ? hipY + 23 : hipY + 22;
        } else {
          const thigh = stride * 0.68;
          const kneeBend = Math.max(0, -stride * 0.72) + 0.2;
          kx = hipX + Math.sin(thigh) * 16;
          ky = hipY + Math.cos(thigh) * 16;
          fx = kx + Math.sin(thigh - kneeBend) * 17;
          fy = Math.min(s.playerY - 3, ky + Math.cos(thigh - kneeBend) * 17);
        }
        ctx.strokeStyle = back ? "#0F172A" : "#334155";
        ctx.lineWidth = 8.5;
        ctx.beginPath();
        ctx.moveTo(hipX, hipY);
        ctx.lineTo(kx, ky);
        ctx.lineTo(fx, fy);
        ctx.stroke();

        // Sneaker
        ctx.fillStyle = back ? "#CBD5E1" : "#FFFFFF";
        ctx.beginPath();
        ctx.roundRect(fx - 5, fy - 4, 16, 7, 3.5);
        ctx.fill();
        ctx.fillStyle = "#E86A33";
        ctx.fillRect(fx - 4, fy + 1, 14, 2.5);
      };

      // Back arm
      ctx.strokeStyle = "#1D4ED8";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(shX - 2, shY + 2);
      ctx.lineTo(
        shX - 9 + (inAir ? -10 : strideA * 14),
        shY + (inAir ? -10 : 15 - Math.abs(strideA) * 5)
      );
      ctx.stroke();

      drawLeg(strideB, true);

      // Torso: Dark streetwear jacket with red/blue accents & white tee
      ctx.save();
      ctx.translate(PLAYER_X + 1, hipY - 12);
      ctx.rotate(0.14);
      ctx.fillStyle = "#1E293B";
      ctx.beginPath();
      ctx.roundRect(-12, -15, 24, 29, 7);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(-3, -13, 8, 25);
      ctx.fillStyle = "#DC2626";
      ctx.fillRect(-12, -14, 7, 6);
      ctx.fillStyle = "#2563EB";
      ctx.fillRect(5, -14, 7, 6);
      ctx.fillStyle = "#E86A33";
      ctx.fillRect(-12, 9, 24, 3.5);
      ctx.restore();

      drawLeg(strideA, false);

      // Front arm
      const faX = shX + 9 + (inAir ? 10 : strideB * 15);
      const faY = shY + (inAir ? -12 : 14 - Math.abs(strideB) * 6);
      ctx.strokeStyle = "#DC2626";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(shX + 2, shY + 2);
      ctx.lineTo(faX, faY);
      ctx.stroke();
      ctx.fillStyle = "#E9AF85";
      ctx.beginPath();
      ctx.arc(faX, faY, 3.6, 0, Math.PI * 2);
      ctx.fill();

      // Head
      const headX = shX + 2;
      const headY = shY - 14;
      ctx.fillStyle = "#E9AF85";
      ctx.beginPath();
      ctx.arc(headX, headY, 11.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1E293B";
      ctx.beginPath();
      ctx.arc(headX - 7, headY - 1, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#0F172A";
      ctx.beginPath();
      ctx.arc(headX + 5.5, headY - 1, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(headX + 6.2, headY - 1.8, 0.8, 0, Math.PI * 2);
      ctx.fill();

      // Patterned Dhaka Topi
      drawDhakaTopi(headX - 1, headY - 10 + (inAir ? -2 : Math.sin(phase * 2) * -1.4), 0.05);
      ctx.restore();
    };

    const drawObstacles = () => {
      const s = stateRef.current;
      s.obstacles.forEach((obs) => {
        if (obs.kind === "doko") {
          drawShadow(obs.x, 26, 0.5);
          const bx = obs.x;
          const by = obs.y;
          const grad = ctx.createLinearGradient(bx - 22, by - 56, bx + 22, by);
          grad.addColorStop(0, "#E3B26F");
          grad.addColorStop(1, "#7C4A1D");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(bx - 22, by - 48);
          ctx.lineTo(bx + 22, by - 48);
          ctx.lineTo(bx + 12, by - 2);
          ctx.lineTo(bx - 12, by - 2);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = "rgba(69, 36, 12, 0.72)";
          ctx.lineWidth = 1.8;
          for (let y = by - 40; y < by - 6; y += 9) {
            ctx.beginPath();
            ctx.moveTo(bx - 18, y);
            ctx.lineTo(bx + 18, y);
            ctx.stroke();
          }
          ctx.fillStyle = "#8C5423";
          ctx.beginPath();
          ctx.roundRect(bx - 25, by - 53, 50, 8, 4);
          ctx.fill();
          ctx.strokeStyle = "#E86A33";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(bx - 18, by - 47);
          ctx.quadraticCurveTo(bx - 28, by - 28, bx - 15, by - 14);
          ctx.stroke();
        } else if (obs.kind === "rickshaw") {
          drawShadow(obs.x, 54, 0.52);
          const rx = obs.x;
          const ry = obs.y;
          // Crimson & gold canopy
          ctx.fillStyle = "#DC2626";
          ctx.beginPath();
          ctx.moveTo(rx - 10, ry - 68);
          ctx.quadraticCurveTo(rx + 22, ry - 74, rx + 46, ry - 64);
          ctx.lineTo(rx + 52, ry - 32);
          ctx.lineTo(rx - 6, ry - 32);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#FACC15";
          ctx.fillRect(rx - 10, ry - 68, 56, 5);

          // Passenger carriage
          ctx.fillStyle = "#1E293B";
          ctx.beginPath();
          ctx.roundRect(rx - 6, ry - 34, 54, 16, 4);
          ctx.fill();
          ctx.fillStyle = "#14B8A6";
          ctx.fillRect(rx, ry - 30, 42, 7);

          // Chrome frame
          ctx.strokeStyle = "#E2E8F0";
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(rx - 32, ry - 16);
          ctx.lineTo(rx - 20, ry - 52);
          ctx.moveTo(rx - 27, ry - 52);
          ctx.lineTo(rx - 12, ry - 52);
          ctx.moveTo(rx - 24, ry - 32);
          ctx.lineTo(rx, ry - 18);
          ctx.stroke();

          // Spinning spoked wheels
          const drawWheel = (wx: number, wy: number, r: number) => {
            ctx.strokeStyle = "#0F172A";
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(wx, wy, r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = "#CBD5E1";
            ctx.lineWidth = 1.5;
            for (let k = 0; k < 4; k += 1) {
              const a = -obs.phase + (k * Math.PI) / 4;
              ctx.beginPath();
              ctx.moveTo(wx - Math.cos(a) * (r - 3), wy - Math.sin(a) * (r - 3));
              ctx.lineTo(wx + Math.cos(a) * (r - 3), wy + Math.sin(a) * (r - 3));
              ctx.stroke();
            }
          };
          drawWheel(rx - 32, ry - 16, 15);
          drawWheel(rx + 32, ry - 16, 16);
        } else if (obs.kind === "barricade") {
          drawShadow(obs.x, 34, 0.48);
          const bx = obs.x;
          const by = obs.y;
          ctx.fillStyle = "#475569";
          ctx.fillRect(bx - 24, by - 44, 6, 44);
          ctx.fillRect(bx + 18, by - 44, 6, 44);
          ctx.fillStyle = "#E86A33";
          ctx.beginPath();
          ctx.roundRect(bx - 30, by - 42, 60, 15, 3);
          ctx.fill();
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(bx - 18, by - 42, 10, 15);
          ctx.fillRect(bx + 6, by - 42, 10, 15);
          ctx.fillStyle = "#FACC15";
          ctx.beginPath();
          ctx.arc(bx, by - 49, 5, 0, Math.PI * 2);
          ctx.fill();
        } else if (obs.kind === "wire") {
          drawShadow(obs.x, 38, 0.2);
          const wx = obs.x;
          const wy = obs.y;
          ctx.strokeStyle = "#0F172A";
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(wx - 58, wy - 32);
          ctx.quadraticCurveTo(wx, wy + 8, wx + 58, wy - 32);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(wx, wy - 12, 13, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = "#E86A33";
          ctx.beginPath();
          ctx.arc(wx - 28, wy - 15, 5, 0, Math.PI * 2);
          ctx.arc(wx + 28, wy - 15, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#FACC15";
          ctx.fillRect(wx - 6, wy - 18, 12, 12);
        } else if (obs.kind === "pigeon") {
          drawShadow(obs.x, 22, 0.24);
          const px = obs.x;
          const py = obs.y - 16 + Math.sin(obs.phase * 0.8) * 4;
          const flap = Math.sin(obs.phase * 1.4) * 16;

          ctx.fillStyle = "#94A3B8";
          ctx.beginPath();
          ctx.ellipse(px, py, 16, 8, -0.05, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#14B8A6";
          ctx.beginPath();
          ctx.arc(px - 12, py - 4, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#F59E0B";
          ctx.beginPath();
          ctx.moveTo(px - 23, py - 5);
          ctx.lineTo(px - 16, py - 8);
          ctx.lineTo(px - 16, py - 3);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#F1F5F9";
          ctx.strokeStyle = "#334155";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(px - 6, py - 2);
          ctx.quadraticCurveTo(px + 4, py - 4 - flap, px + 16, py - 2 - flap * 0.4);
          ctx.lineTo(px + 10, py + 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      });
    };

    const drawCoinsAndPowerUps = () => {
      const s = stateRef.current;

      // Rotating 3D-shimmer Mohar coins
      s.coinItems.forEach((coin) => {
        drawShadow(coin.x, 12, 0.18);
        const spin = Math.cos(s.timeSec * 6.5 + coin.phase);
        const rx = Math.max(2.5, Math.abs(spin) * 13);

        ctx.fillStyle = "#B45309";
        ctx.beginPath();
        ctx.ellipse(coin.x + 2, coin.y, rx, 13, 0, 0, Math.PI * 2);
        ctx.fill();

        const cGrad = ctx.createLinearGradient(coin.x - rx, coin.y - 13, coin.x + rx, coin.y + 13);
        cGrad.addColorStop(0, "#FEF9C3");
        cGrad.addColorStop(0.5, "#FBBF24");
        cGrad.addColorStop(1, "#D97706");
        ctx.fillStyle = cGrad;
        ctx.beginPath();
        ctx.ellipse(coin.x, coin.y, rx, 13, 0, 0, Math.PI * 2);
        ctx.fill();

        if (rx > 5) {
          ctx.fillStyle = "rgba(255,255,255,0.75)";
          ctx.beginPath();
          ctx.ellipse(coin.x - rx * 0.25, coin.y - 4, rx * 0.22, 4.5, 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Power-ups
      s.powerUps.forEach((pu) => {
        drawShadow(pu.x, 20, 0.22);
        const glowColor =
          pu.kind === "momo"
            ? "rgba(251, 191, 36, 0.5)"
            : pu.kind === "chiya"
              ? "rgba(56, 189, 248, 0.5)"
              : "rgba(232, 106, 51, 0.5)";
        const glow = ctx.createRadialGradient(pu.x, pu.y, 4, pu.x, pu.y, 26);
        glow.addColorStop(0, glowColor);
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(pu.x, pu.y, 26, 0, Math.PI * 2);
        ctx.fill();

        if (pu.kind === "momo") {
          ctx.fillStyle = "#F8FAFC";
          ctx.beginPath();
          ctx.ellipse(pu.x, pu.y + 6, 18, 8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#FEF3C7";
          [-7, 7, 0].forEach((dx, idx) => {
            ctx.beginPath();
            ctx.ellipse(pu.x + dx, pu.y + (idx === 2 ? -1 : 3), 6, 4.5, 0, 0, Math.PI * 2);
            ctx.fill();
          });
          ctx.fillStyle = "#DC2626";
          ctx.beginPath();
          ctx.arc(pu.x, pu.y + 7, 4, 0, Math.PI * 2);
          ctx.fill();
        } else if (pu.kind === "chiya") {
          ctx.fillStyle = "#F8FAFC";
          ctx.beginPath();
          ctx.roundRect(pu.x - 10, pu.y - 8, 20, 20, 4);
          ctx.fill();
          ctx.fillStyle = "#D97706";
          ctx.fillRect(pu.x - 8, pu.y - 5, 16, 13);
          ctx.strokeStyle = "#F8FAFC";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(pu.x + 11, pu.y + 2, 4.5, -Math.PI * 0.5, Math.PI * 0.5);
          ctx.stroke();
        } else {
          // Khukuri Magnet
          ctx.fillStyle = "#E2E8F0";
          ctx.beginPath();
          ctx.moveTo(pu.x - 11, pu.y + 7);
          ctx.quadraticCurveTo(pu.x, pu.y - 6, pu.x + 15, pu.y - 10);
          ctx.quadraticCurveTo(pu.x + 11, pu.y + 3, pu.x - 5, pu.y + 11);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#78350F";
          ctx.fillRect(pu.x - 16, pu.y + 5, 10, 6);
          ctx.fillStyle = "#EF4444";
          ctx.beginPath();
          ctx.arc(pu.x + 12, pu.y - 7, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    };

    const drawParticles = () => {
      stateRef.current.particles.forEach((pt) => {
        ctx.globalAlpha = pt.alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    };

    const renderFrame = () => {
      const s = stateRef.current;
      const scaleX = canvas.width / s.viewW;
      const scaleY = canvas.height / s.viewH;

      ctx.save();
      ctx.scale(scaleX, scaleY);

      if (s.shakeMs > 0) {
        const mag = s.shakeIntensity * (s.shakeMs / 280);
        ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
      }

      drawSkyAndSun(s.viewW, s.viewH, s.timeSec);
      drawHimalayasLayer(s.viewW);
      drawSwayambhunathLayer(s.viewW);
      drawPrayerFlags(s.viewW, s.timeSec);
      drawNewariLayer(s.viewW);
      drawRoadLayer(s.viewW, s.viewH);
      drawObstacles();
      drawCoinsAndPowerUps();
      drawRunner();
      drawParticles();

      ctx.restore();
    };

    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      updateSimulation(dt);
      renderFrame();
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [emitParticles, syncHudState]);

  // Pointer / Touch handlers on the canvas
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.status !== "playing") return;
    soundEngine.unlock();
    s.touchActive = true;
    s.swipeTriggered = false;
    s.touchStartY = e.clientY;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (!s.touchActive || s.swipeTriggered || s.status !== "playing") return;
    if (e.clientY - s.touchStartY >= 32) {
      s.swipeTriggered = true;
      triggerSlide();
    }
  };

  const handlePointerUp = () => {
    const s = stateRef.current;
    if (!s.touchActive || s.status !== "playing") {
      s.touchActive = false;
      return;
    }
    if (!s.swipeTriggered) {
      triggerJump();
    }
    s.touchActive = false;
    s.swipeTriggered = false;
  };

  const multPct = Math.min(100, (hud.multiplierMs / POWERUP_DURATION_MS) * 100);
  const magPct = Math.min(100, (hud.magnetMs / POWERUP_DURATION_MS) * 100);

  return (
    <div
      ref={arenaRef}
      className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-slate-950 shadow-2xl ring-2 ring-[#E86A33]/40 sm:aspect-[16/9]"
    >
      {/* 60-FPS HTML5 2D Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="block h-full w-full touch-none select-none"
        aria-label="Kathmandu Dash Game Canvas"
      />

      {/* Live Gameplay HUD */}
      {(status === "playing" || status === "paused") && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-2 p-3 sm:p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="rounded-xl border border-white/15 bg-slate-950/75 px-3 py-1.5 backdrop-blur-md">
                <p className="text-[10px] font-bold tracking-wider text-slate-300 uppercase">
                  Distance
                </p>
                <p className="font-mono text-base font-black text-white sm:text-xl">
                  {hud.distanceM}
                  <span className="ml-0.5 text-xs text-[#E86A33]">m</span>
                </p>
              </div>

              <div className="rounded-xl border border-white/15 bg-slate-950/75 px-3 py-1.5 backdrop-blur-md">
                <p className="text-[10px] font-bold tracking-wider text-slate-300 uppercase">
                  Mohar Coins
                </p>
                <p className="flex items-center gap-1.5 font-mono text-base font-black text-[#F59E0B] sm:text-xl">
                  <span className="inline-block h-3 w-3 rounded-full border border-amber-100 bg-[#F59E0B]" />
                  {hud.coins}
                </p>
              </div>

              <div className="hidden rounded-xl border border-white/15 bg-slate-950/75 px-3 py-1.5 backdrop-blur-md sm:block">
                <p className="text-[10px] font-bold tracking-wider text-slate-300 uppercase">
                  Score
                </p>
                <p className="font-mono text-base font-black text-white sm:text-xl">
                  {hud.score}
                  {hud.multiplierMs > 0 && (
                    <span className="ml-1.5 rounded bg-amber-400/25 px-1.5 py-0.5 text-[11px] text-amber-300">
                      2x
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? "Unmute sound" : "Mute sound"}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-slate-950/80 text-white backdrop-blur-md transition hover:border-[#E86A33]"
              >
                {muted ? (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5 text-slate-400">
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    <line x1="23" y1="9" x2="17" y2="15" />
                    <line x1="17" y1="9" x2="23" y2="15" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5 text-[#F59E0B]">
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                  </svg>
                )}
              </button>

              <button
                type="button"
                onClick={togglePause}
                className="flex h-10 items-center gap-1.5 rounded-xl border border-white/20 bg-slate-950/80 px-3 text-xs font-extrabold text-white backdrop-blur-md transition hover:border-[#E86A33] sm:text-sm"
              >
                <span>{status === "paused" ? "Resume" : "Pause"}</span>
                <kbd className="hidden rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-slate-300 sm:inline">
                  P
                </kbd>
              </button>
            </div>
          </div>

          {/* Active Power-Up Countdown Bars */}
          {(hud.hasShield || hud.multiplierMs > 0 || hud.magnetMs > 0) && (
            <div className="flex flex-wrap items-center gap-2">
              {hud.hasShield && (
                <div className="flex items-center gap-2 rounded-lg border border-sky-400/50 bg-sky-950/80 px-3 py-1 text-xs font-bold text-sky-200 backdrop-blur-md">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-sky-400" />
                  CHIYA SHIELD
                </div>
              )}

              {hud.multiplierMs > 0 && (
                <div className="min-w-[148px] rounded-lg border border-amber-400/50 bg-amber-950/80 px-3 py-1 backdrop-blur-md">
                  <div className="flex justify-between text-[10px] font-extrabold text-amber-200">
                    <span>2x MOMO</span>
                    <span>{(hud.multiplierMs / 1000).toFixed(1)}s</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-black/40">
                    <div className="h-full bg-[#F59E0B]" style={{ width: `${multPct}%` }} />
                  </div>
                </div>
              )}

              {hud.magnetMs > 0 && (
                <div className="min-w-[148px] rounded-lg border border-[#E86A33]/60 bg-orange-950/80 px-3 py-1 backdrop-blur-md">
                  <div className="flex justify-between text-[10px] font-extrabold text-orange-200">
                    <span>KHUKURI MAGNET</span>
                    <span>{(hud.magnetMs / 1000).toFixed(1)}s</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-black/40">
                    <div className="h-full bg-[#E86A33]" style={{ width: `${magPct}%` }} />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Start Screen Overlay with /hero-banner.png & Floating /logo.png */}
      {status === "menu" && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center p-4 text-center">
          {/* Full-bleed Hero Banner Artwork */}
          {!heroError && (
            <img
              src="/hero-banner.png"
              alt="Kathmandu Dash Key Art"
              onError={() => setHeroError(true)}
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
          )}

          {/* Warm dark vignette overlay */}
          <div className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-900/50 to-amber-950/75" />

          <div className="relative z-10 flex max-w-xl flex-col items-center">
            {/* Official Emblem Logo (/logo.png) with smooth float */}
            <div className="animate-float-slow mb-3">
              {!logoError ? (
                <img
                  src="/logo.png"
                  alt="Kathmandu Dash: The Endless Runner"
                  onError={() => setLogoError(true)}
                  className="max-h-36 w-auto max-w-[300px] object-contain drop-shadow-[0_12px_24px_rgba(0,0,0,0.75)] sm:max-h-48 sm:max-w-[440px]"
                />
              ) : (
                <div className="rounded-2xl border border-amber-400/45 bg-slate-950/75 px-6 py-3.5 shadow-2xl backdrop-blur-md">
                  <p className="text-[11px] font-extrabold tracking-[0.28em] text-[#F59E0B] uppercase">
                    The Endless Runner
                  </p>
                  <h2 className="mt-0.5 text-3xl font-black tracking-tight text-white sm:text-5xl">
                    KATHMANDU <span className="text-[#E86A33]">DASH</span>
                  </h2>
                </div>
              )}
            </div>

            {/* Compact Keycap Hints */}
            <div className="mb-5 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-slate-100">
              <span className="rounded-full border border-white/15 bg-slate-950/75 px-3 py-1 backdrop-blur-md">
                <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[11px] text-[#F59E0B]">
                  SPACE
                </kbd>{" "}
                / <span className="text-[#F59E0B]">TAP</span> Jump &amp; Double Jump
              </span>
              <span className="rounded-full border border-white/15 bg-slate-950/75 px-3 py-1 backdrop-blur-md">
                <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[11px] text-[#F59E0B]">
                  DOWN
                </kbd>{" "}
                / <span className="text-[#F59E0B]">SWIPE</span> Slide
              </span>
            </div>

            {/* Glowing Pulsing START RUNNING Button */}
            <button
              type="button"
              onClick={resetAndStart}
              className="animate-pulse-glow group inline-flex items-center gap-2.5 rounded-2xl border-2 border-amber-300/70 bg-gradient-to-r from-[#E86A33] via-orange-500 to-[#F59E0B] px-9 py-3.5 text-base font-black tracking-wider text-white uppercase transition hover:scale-105 active:scale-95 sm:px-11 sm:py-4 sm:text-lg"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5 transition-transform group-hover:translate-x-0.5">
                <path d="M8 5v14l11-7z" />
              </svg>
              START RUNNING
            </button>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {status === "paused" && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xs rounded-2xl border border-white/15 bg-slate-900/95 p-6 text-center shadow-2xl">
            <h3 className="text-2xl font-black text-white">PAUSED</h3>
            <p className="mt-1 text-xs text-slate-300">Grab a quick chiya, then resume your sprint.</p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={togglePause}
                className="w-full rounded-xl bg-[#E86A33] py-2.5 text-sm font-extrabold text-white transition hover:brightness-110"
              >
                Resume Run
              </button>
              <button
                type="button"
                onClick={resetAndStart}
                className="w-full rounded-xl border border-white/15 bg-slate-800 py-2.5 text-sm font-bold text-white transition hover:border-white/35"
              >
                Restart
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Modal */}
      {status === "gameover" && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-amber-400/30 bg-slate-900/95 p-5 text-center shadow-2xl sm:p-7">
            {hud.isNewBest && (
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[#F59E0B] px-3.5 py-1 text-xs font-black tracking-wider text-slate-950 uppercase">
                NEW PERSONAL BEST!
              </div>
            )}

            <h3 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
              RUN COMPLETE
            </h3>

            <div className="mt-4 grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-white/10 bg-slate-950/70 p-3">
                <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Distance
                </p>
                <p className="mt-1 font-mono text-lg font-black text-white sm:text-xl">
                  {hud.distanceM}m
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-950/70 p-3">
                <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Coins
                </p>
                <p className="mt-1 font-mono text-lg font-black text-[#F59E0B] sm:text-xl">
                  {hud.coins}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-950/70 p-3">
                <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Score
                </p>
                <p className="mt-1 font-mono text-lg font-black text-[#E86A33] sm:text-xl">
                  {hud.score}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={resetAndStart}
              className="mt-5 w-full rounded-xl bg-gradient-to-r from-[#E86A33] to-[#F59E0B] py-3 text-base font-black tracking-wide text-white uppercase shadow-lg shadow-[#E86A33]/35 transition hover:brightness-110 active:scale-[0.98]"
            >
              PLAY AGAIN
            </button>
            <p className="mt-2 text-xs text-slate-400">
              Press <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono">SPACE</kbd> to
              restart instantly
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
