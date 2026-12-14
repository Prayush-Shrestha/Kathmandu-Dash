import * as Phaser from "phaser";
import { soundEngine } from "./audio";
import {
  COLLECTIBLES,
  computeScrollSpeed,
  computeSpawnIntervalMs,
  DIFFICULTY,
  type GameEventBridge,
  type GameStatus,
  HEX_COLORS,
  type ObstacleKind,
  PHYSICS,
  type PowerUpKind,
  STORAGE_KEYS,
  WORLD,
} from "./config";
import { generateAllTextures, TEXTURE_KEYS } from "./textures";

interface ObstacleSprite extends Phaser.Physics.Arcade.Sprite {
  obstacleKind: ObstacleKind;
  speedMultiplier: number;
  shadowSprite?: Phaser.GameObjects.Image;
}

interface PowerUpSprite extends Phaser.Physics.Arcade.Sprite {
  powerUpKind: PowerUpKind;
  baseY: number;
  bobPhase: number;
  shadowSprite?: Phaser.GameObjects.Image;
}

interface CoinSprite extends Phaser.Physics.Arcade.Sprite {
  baseY: number;
  bobPhase: number;
  shadowSprite?: Phaser.GameObjects.Image;
}

const ANIM_KEYS = {
  runnerRun: "anim_runner_run",
  pigeonFly: "anim_pigeon_fly",
  rickshawRoll: "anim_rickshaw_roll",
  coinSpin: "anim_coin_spin",
} as const;

const LUNGTA_COLORS: readonly number[] = [
  0x2563eb, // Blue (Sky)
  0xf8fafc, // White (Wind)
  0xdc2626, // Red (Fire)
  0x16a34a, // Green (Water)
  0xfacc15, // Yellow (Earth)
];

export class MainScene extends Phaser.Scene {
  private bridge: GameEventBridge | null = null;
  private status: GameStatus = "menu";

  // Atmospheric sunset sky, haze & parallax layers
  private skyGradient!: Phaser.GameObjects.Image;
  private sunGlow!: Phaser.GameObjects.Image;
  private layerClouds!: Phaser.GameObjects.TileSprite;
  private layerHimalayas!: Phaser.GameObjects.TileSprite;
  private hazeMountain!: Phaser.GameObjects.Image;
  private layerStupa!: Phaser.GameObjects.TileSprite;
  private hazeValley!: Phaser.GameObjects.Image;
  private prayerFlagsGraphics!: Phaser.GameObjects.Graphics;
  private layerNewari!: Phaser.GameObjects.TileSprite;
  private layerRoad!: Phaser.GameObjects.TileSprite;
  private roadBottomFill!: Phaser.GameObjects.Rectangle;
  private groundCollider!: Phaser.GameObjects.Rectangle;

  // Player, Ground Drop-Shadow & Visual Auras
  private player!: Phaser.Physics.Arcade.Sprite;
  private playerShadow!: Phaser.GameObjects.Image;
  private shieldAura!: Phaser.GameObjects.Arc;
  private multiplierAura!: Phaser.GameObjects.Arc;
  private magnetRing!: Phaser.GameObjects.Arc;

  // Object pools
  private obstaclesGroup!: Phaser.Physics.Arcade.Group;
  private coinsGroup!: Phaser.Physics.Arcade.Group;
  private powerUpsGroup!: Phaser.Physics.Arcade.Group;

  // Particles
  private dustEmitter!: Phaser.GameObjects.Particles.ParticleEmitter;
  private sparkEmitter!: Phaser.GameObjects.Particles.ParticleEmitter;
  private shardEmitter!: Phaser.GameObjects.Particles.ParticleEmitter;
  private ambientMotes!: Phaser.GameObjects.Particles.ParticleEmitter;

  // Gameplay state
  private scrollSpeed: number = DIFFICULTY.baseSpeed;
  private distancePx = 0;
  private distanceM = 0;
  private distanceScore = 0;
  private bonusScore = 0;
  private coinsCollected = 0;
  private highScore = 0;
  private isNewHighScore = false;

  // Player movement state
  private jumpsUsed = 0;
  private isSliding = false;
  private slideRemainingMs = 0;
  private slideDustTimerMs = 0;
  private footstepDustTimerMs = 0;
  private slideKeyHeld = false;
  private pendingAirSlide = false;
  private invulnerableMs = 0;

  // Power-ups state
  private multiplierRemainingMs = 0;
  private magnetRemainingMs = 0;
  private hasShield = false;

  // Spawner & camera state
  private spawnTimerMs = 900;
  private hudEmitTimerMs = 0;
  private elapsedTimeSec = 0;
  private flagScrollOffset = 0;
  private visibleWorldWidth: number = WORLD.minVisibleWidth;
  private visibleTopY = 0;

  // Input state
  private pointerDownY = 0;
  private pointerActive = false;
  private swipeConsumed = false;
  private keyDownHandler: ((event: KeyboardEvent) => void) | null = null;
  private keyUpHandler: ((event: KeyboardEvent) => void) | null = null;

  constructor() {
    super({ key: "MainScene" });
  }

  public setBridge(bridge: GameEventBridge): void {
    this.bridge = bridge;
    this.emitHud(true);
  }

  public create(): void {
    generateAllTextures(this);
    this.loadHighScore();
    this.createAnimations();
    this.createBackgroundLayers();
    this.createPlayerAndAuras();
    this.createGroupsAndColliders();
    this.createParticles();
    this.setupInputs();
    this.handleResize(this.scale.gameSize);

    this.scale.on("resize", this.handleResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanupScene, this);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.cleanupScene, this);

    this.setStatus("menu");
    this.emitHud(true);
  }

  private loadHighScore(): void {
    if (typeof window === "undefined") return;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEYS.highScore);
      const parsed = saved ? Number.parseInt(saved, 10) : 0;
      this.highScore = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      this.highScore = 0;
    }
  }

  private saveHighScore(score: number): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.highScore, String(score));
    } catch {
      // Ignore storage errors
    }
  }

  private createAnimations(): void {
    if (!this.anims.exists(ANIM_KEYS.runnerRun)) {
      this.anims.create({
        key: ANIM_KEYS.runnerRun,
        frames: [
          { key: TEXTURE_KEYS.runnerRun0 },
          { key: TEXTURE_KEYS.runnerRun1 },
          { key: TEXTURE_KEYS.runnerRun2 },
          { key: TEXTURE_KEYS.runnerRun3 },
          { key: TEXTURE_KEYS.runnerRun4 },
          { key: TEXTURE_KEYS.runnerRun5 },
          { key: TEXTURE_KEYS.runnerRun6 },
          { key: TEXTURE_KEYS.runnerRun7 },
        ],
        frameRate: 18,
        repeat: -1,
      });
    }

    if (!this.anims.exists(ANIM_KEYS.pigeonFly)) {
      this.anims.create({
        key: ANIM_KEYS.pigeonFly,
        frames: [
          { key: TEXTURE_KEYS.obsPigeon0 },
          { key: TEXTURE_KEYS.obsPigeon1 },
          { key: TEXTURE_KEYS.obsPigeon2 },
          { key: TEXTURE_KEYS.obsPigeon3 },
        ],
        frameRate: 14,
        repeat: -1,
      });
    }

    if (!this.anims.exists(ANIM_KEYS.rickshawRoll)) {
      this.anims.create({
        key: ANIM_KEYS.rickshawRoll,
        frames: [
          { key: TEXTURE_KEYS.obsRickshaw0 },
          { key: TEXTURE_KEYS.obsRickshaw1 },
        ],
        frameRate: 12,
        repeat: -1,
      });
    }

    if (!this.anims.exists(ANIM_KEYS.coinSpin)) {
      this.anims.create({
        key: ANIM_KEYS.coinSpin,
        frames: [
          { key: TEXTURE_KEYS.coinMohar0 },
          { key: TEXTURE_KEYS.coinMohar1 },
          { key: TEXTURE_KEYS.coinMohar2 },
          { key: TEXTURE_KEYS.coinMohar3 },
          { key: TEXTURE_KEYS.coinMohar4 },
          { key: TEXTURE_KEYS.coinMohar5 },
        ],
        frameRate: 11,
        repeat: -1,
      });
    }
  }

  private createBackgroundLayers(): void {
    // Rich golden-hour Kathmandu sunset sky (#1a103c -> #6b2d5c -> #e86a33 -> #ffb347)
    this.skyGradient = this.add
      .image(0, -400, TEXTURE_KEYS.bgSkySunset)
      .setOrigin(0, 0)
      .setDepth(0);

    // Glowing radial sunset sun disc
    this.sunGlow = this.add
      .image(560, WORLD.groundY - 340, TEXTURE_KEYS.bgSunGlow)
      .setOrigin(0.5, 0.5)
      .setDepth(0.5);

    // Soft layered sunset clouds
    this.layerClouds = this.add
      .tileSprite(0, WORLD.groundY - 540, 2600, 240, TEXTURE_KEYS.bgClouds)
      .setOrigin(0, 0)
      .setDepth(1);

    // Layer 1: Jagged snow-capped Himalayan peaks (sunlit orange + cool blue shadow)
    this.layerHimalayas = this.add
      .tileSprite(0, WORLD.groundY - 445, 2600, 390, TEXTURE_KEYS.bgHimalayas)
      .setOrigin(0, 0)
      .setDepth(2);

    // Atmospheric mist haze between Himalayas and Swayambhunath
    this.hazeMountain = this.add
      .image(0, WORLD.groundY - 360, TEXTURE_KEYS.bgHaze)
      .setOrigin(0, 0)
      .setDepth(2.5);

    // Layer 2: Swayambhunath Stupa hilltop silhouette & surrounding chaityas (15% speed)
    this.layerStupa = this.add
      .tileSprite(0, WORLD.groundY - 342, 2600, 350, TEXTURE_KEYS.bgStupa)
      .setOrigin(0, 0)
      .setDepth(3);

    // Secondary soft warm valley haze before Newari street
    this.hazeValley = this.add
      .image(0, WORLD.groundY - 270, TEXTURE_KEYS.bgHaze)
      .setOrigin(0, 0)
      .setAlpha(0.55)
      .setDepth(3.3);

    // Real-time sine-wave fluttering Lungta prayer flags strung across upper screen
    this.prayerFlagsGraphics = this.add.graphics().setDepth(3.6);

    // Layer 3: Detailed Newari red-brick houses, Aankhijhyal windows, wires & warm lanterns (35% speed)
    this.layerNewari = this.add
      .tileSprite(0, WORLD.groundY - 294, 2600, 310, TEXTURE_KEYS.bgNewari)
      .setOrigin(0, 0)
      .setDepth(4);

    // Layer 4: Foreground Kathmandu road (100% speed)
    this.layerRoad = this.add
      .tileSprite(0, WORLD.groundY - 20, 2600, 180, TEXTURE_KEYS.bgRoad)
      .setOrigin(0, 0)
      .setDepth(5);

    this.roadBottomFill = this.add
      .rectangle(0, WORLD.groundY + 150, 2600, 600, 0x18202e)
      .setOrigin(0, 0)
      .setDepth(5);

    // Static invisible physics floor aligned to WORLD.groundY
    this.groundCollider = this.add
      .rectangle(1300, WORLD.groundY + 32, 3200, 64, 0x000000, 0)
      .setDepth(5);
    this.physics.add.existing(this.groundCollider, true);
  }

  private createPlayerAndAuras(): void {
    // Soft ground drop-shadow beneath runner
    this.playerShadow = this.add
      .image(WORLD.playerX, WORLD.groundY + 2, TEXTURE_KEYS.shadowBlob)
      .setOrigin(0.5, 0.5)
      .setScale(0.75, 0.65)
      .setDepth(6.5);

    this.magnetRing = this.add
      .circle(WORLD.playerX, WORLD.groundY - 46, 62, HEX_COLORS.accent, 0.09)
      .setStrokeStyle(2, HEX_COLORS.accent, 0.65)
      .setDepth(9)
      .setVisible(false);

    this.multiplierAura = this.add
      .circle(WORLD.playerX, WORLD.groundY - 46, 50, HEX_COLORS.gold, 0.22)
      .setStrokeStyle(3, HEX_COLORS.goldLight, 0.95)
      .setDepth(9)
      .setVisible(false);

    this.shieldAura = this.add
      .circle(WORLD.playerX, WORLD.groundY - 46, 56, HEX_COLORS.cyan, 0.16)
      .setStrokeStyle(3, HEX_COLORS.cyan, 0.95)
      .setDepth(11)
      .setVisible(false);

    this.player = this.physics.add
      .sprite(WORLD.playerX, WORLD.groundY, TEXTURE_KEYS.runnerRun0)
      .setOrigin(0.5, 1)
      .setDepth(10);

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setCollideWorldBounds(false);
    body.setGravityY(PHYSICS.gravityY);
    this.applyStandingHitbox();

    this.player.play(ANIM_KEYS.runnerRun);
  }

  private applyStandingHitbox(): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const texW = this.player.width;
    const texH = this.player.height;
    body.setSize(WORLD.playerStandWidth, WORLD.playerStandHeight, false);
    body.setOffset(
      (texW - WORLD.playerStandWidth) * 0.5,
      texH - WORLD.playerStandHeight
    );
  }

  private applySlidingHitbox(): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const texW = this.player.width;
    const texH = this.player.height;
    body.setSize(WORLD.playerSlideWidth, WORLD.playerSlideHeight, false);
    body.setOffset(
      (texW - WORLD.playerSlideWidth) * 0.5,
      texH - WORLD.playerSlideHeight
    );
  }

  private createGroupsAndColliders(): void {
    this.obstaclesGroup = this.physics.add.group({
      allowGravity: false,
      immovable: true,
    });

    this.coinsGroup = this.physics.add.group({
      allowGravity: false,
      immovable: true,
    });

    this.powerUpsGroup = this.physics.add.group({
      allowGravity: false,
      immovable: true,
    });

    this.physics.add.collider(this.player, this.groundCollider, () => {
      if (this.jumpsUsed > 0) {
        this.jumpsUsed = 0;
        // Landing dust puff!
        this.dustEmitter.emitParticleAt(this.player.x, WORLD.groundY - 2, 10);
        if (this.pendingAirSlide) {
          this.pendingAirSlide = false;
          this.beginSlide();
        } else if (!this.isSliding && this.status === "playing") {
          this.player.play(ANIM_KEYS.runnerRun, true);
        }
      }
    });

    this.physics.add.overlap(
      this.player,
      this.obstaclesGroup,
      (_playerObj, obstacleObj) => {
        this.handleObstacleHit(obstacleObj as ObstacleSprite);
      }
    );

    this.physics.add.overlap(
      this.player,
      this.coinsGroup,
      (_playerObj, coinObj) => {
        this.handleCoinCollect(coinObj as CoinSprite);
      }
    );

    this.physics.add.overlap(
      this.player,
      this.powerUpsGroup,
      (_playerObj, powerUpObj) => {
        this.handlePowerUpCollect(powerUpObj as PowerUpSprite);
      }
    );
  }

  private createParticles(): void {
    this.dustEmitter = this.add
      .particles(0, 0, TEXTURE_KEYS.particleDust, {
        speed: { min: 45, max: 145 },
        angle: { min: 145, max: 235 },
        scale: { start: 0.95, end: 0 },
        alpha: { start: 0.85, end: 0 },
        lifespan: 380,
        emitting: false,
      })
      .setDepth(12);

    this.sparkEmitter = this.add
      .particles(0, 0, TEXTURE_KEYS.particleSpark, {
        speed: { min: 75, max: 220 },
        angle: { min: 0, max: 360 },
        scale: { start: 1.05, end: 0 },
        alpha: { start: 1, end: 0 },
        lifespan: 420,
        emitting: false,
      })
      .setDepth(13);

    this.shardEmitter = this.add
      .particles(0, 0, TEXTURE_KEYS.particleShard, {
        speed: { min: 140, max: 340 },
        angle: { min: 0, max: 360 },
        rotate: { min: 0, max: 360 },
        scale: { start: 1.2, end: 0.1 },
        alpha: { start: 1, end: 0 },
        lifespan: 520,
        gravityY: 600,
        emitting: false,
      })
      .setDepth(14);

    // Floating warm golden sunset dust motes
    this.ambientMotes = this.add
      .particles(0, 0, TEXTURE_KEYS.particleMote, {
        x: { min: 0, max: 1400 },
        y: { min: 60, max: WORLD.groundY - 30 },
        speedX: { min: -40, max: -14 },
        speedY: { min: -12, max: 12 },
        scale: { start: 0.8, end: 0.1 },
        alpha: { start: 0.55, end: 0 },
        lifespan: 4200,
        frequency: 240,
        quantity: 1,
      })
      .setDepth(6);
  }

  private setupInputs(): void {
    this.keyDownHandler = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const code = event.code;

      if (code === "KeyP" || code === "Escape") {
        if (this.status === "playing" || this.status === "paused") {
          event.preventDefault();
          this.togglePause();
        }
        return;
      }

      if (code === "Space" || code === "ArrowUp" || code === "KeyW") {
        event.preventDefault();
        if (this.status === "playing") {
          this.triggerJump();
        }
        return;
      }

      if (code === "ArrowDown" || code === "KeyS") {
        event.preventDefault();
        this.slideKeyHeld = true;
        if (this.status === "playing") {
          this.triggerSlide();
        }
      }
    };

    this.keyUpHandler = (event: KeyboardEvent) => {
      if (event.code === "ArrowDown" || event.code === "KeyS") {
        this.slideKeyHeld = false;
      }
    };

    window.addEventListener("keydown", this.keyDownHandler);
    window.addEventListener("keyup", this.keyUpHandler);

    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (this.status !== "playing") return;
      soundEngine.unlock();
      this.pointerActive = true;
      this.swipeConsumed = false;
      this.pointerDownY = pointer.y;
    });

    this.input.on("pointermove", (pointer: Phaser.Input.Pointer) => {
      if (!this.pointerActive || this.swipeConsumed || this.status !== "playing") {
        return;
      }
      if (pointer.y - this.pointerDownY >= PHYSICS.swipeThresholdPx) {
        this.swipeConsumed = true;
        this.triggerSlide();
      }
    });

    this.input.on("pointerup", () => {
      if (!this.pointerActive || this.status !== "playing") {
        this.pointerActive = false;
        return;
      }
      if (!this.swipeConsumed) {
        this.triggerJump();
      }
      this.pointerActive = false;
      this.swipeConsumed = false;
    });
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    const width = Math.max(1, gameSize.width);
    const height = Math.max(1, gameSize.height);
    const camera = this.cameras.main;
    if (!camera) return;

    const zoom = Math.min(height / WORLD.baseHeight, width / WORLD.minVisibleWidth);
    camera.setZoom(zoom);

    const visibleW = width / zoom;
    const visibleH = height / zoom;
    this.visibleWorldWidth = visibleW;

    const bottomWorldY = WORLD.groundY + 130;
    const topWorldY = bottomWorldY - visibleH;
    this.visibleTopY = topWorldY;
    camera.centerOn(visibleW * 0.5, bottomWorldY - visibleH * 0.5);

    const layerW = Math.max(2600, visibleW + 480);

    const skyHeight = Math.max(900, WORLD.groundY - topWorldY + 120);
    this.skyGradient
      .setPosition(-80, topWorldY - 40)
      .setDisplaySize(layerW + 160, skyHeight);

    const sunX = Math.min(visibleW * 0.68, 860);
    const sunY = Math.max(topWorldY + 145, WORLD.groundY - 355);
    this.sunGlow.setPosition(sunX, sunY);

    this.layerClouds.setSize(layerW, 240);
    this.layerHimalayas.setSize(layerW, 390);
    this.hazeMountain.setDisplaySize(layerW, 240);
    this.layerStupa.setSize(layerW, 350);
    this.hazeValley.setDisplaySize(layerW, 220);
    this.layerNewari.setSize(layerW, 310);
    this.layerRoad.setSize(layerW, 180);
    this.roadBottomFill.setSize(layerW, Math.max(600, visibleH));
  }

  private drawAnimatedPrayerFlags(): void {
    const g = this.prayerFlagsGraphics;
    g.clear();

    const spanW = Math.max(this.visibleWorldWidth + 160, 1280);
    const baseTopY = Math.max(this.visibleTopY + 18, WORLD.groundY - 460);

    const drawRope = (
      yStart: number,
      yEnd: number,
      sag: number,
      flagW: number,
      flagH: number,
      phaseShift: number
    ): void => {
      const steps = 28;
      // Draw taut catenary rope
      g.lineStyle(1.6, 0x1e293b, 0.58);
      g.beginPath();
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        const rx = -40 + t * spanW;
        const ry = yStart + (yEnd - yStart) * t + Math.sin(t * Math.PI) * sag;
        if (i === 0) g.moveTo(rx, ry);
        else g.lineTo(rx, ry);
      }
      g.strokePath();

      // Draw individual Lungta flags fluttering in sine-wave wind
      for (let i = 1; i < steps; i += 1) {
        const t = i / steps;
        const rx = -40 + t * spanW;
        const ry = yStart + (yEnd - yStart) * t + Math.sin(t * Math.PI) * sag;

        const wind =
          Math.sin(this.elapsedTimeSec * 5.2 + i * 0.65 + phaseShift) * 6 +
          Math.cos(this.elapsedTimeSec * 2.7 + i * 0.3) * 2.5;
        const lift = Math.abs(wind) * 0.35;

        const color = LUNGTA_COLORS[(i + Math.floor(this.flagScrollOffset)) % LUNGTA_COLORS.length];
        g.fillStyle(color, 0.9);
        g.beginPath();
        g.moveTo(rx - flagW * 0.5, ry + 1);
        g.lineTo(rx + flagW * 0.5, ry + 1);
        g.lineTo(rx + flagW * 0.5 + wind, ry + flagH - lift);
        g.lineTo(rx - flagW * 0.5 + wind * 0.85, ry + flagH - lift * 0.6);
        g.closePath();
        g.fillPath();
      }
    };

    drawRope(baseTopY + 14, baseTopY + 46, 56, 16, 20, 0);
    drawRope(baseTopY + 62, baseTopY + 26, 44, 13, 16, 2.2);
  }

  public startGame(): void {
    soundEngine.unlock();
    this.resetRunState();
    this.setStatus("playing");
    this.emitHud(true);
  }

  public restartGame(): void {
    this.startGame();
  }

  public togglePause(): void {
    if (this.status === "playing") {
      this.setPaused(true);
    } else if (this.status === "paused") {
      this.setPaused(false);
    }
  }

  public setPaused(paused: boolean): void {
    if (paused && this.status === "playing") {
      this.physics.world.pause();
      this.anims.pauseAll();
      this.setStatus("paused");
      this.emitHud(true);
    } else if (!paused && this.status === "paused") {
      this.physics.world.resume();
      this.anims.resumeAll();
      this.setStatus("playing");
      this.emitHud(true);
    }
  }

  private setStatus(nextStatus: GameStatus): void {
    this.status = nextStatus;
    this.bridge?.onStatusChange(nextStatus);
  }

  private resetRunState(): void {
    this.physics.world.resume();
    this.anims.resumeAll();

    this.deactivateGroup(this.obstaclesGroup);
    this.deactivateGroup(this.coinsGroup);
    this.deactivateGroup(this.powerUpsGroup);

    this.scrollSpeed = DIFFICULTY.baseSpeed;
    this.distancePx = 0;
    this.distanceM = 0;
    this.distanceScore = 0;
    this.bonusScore = 0;
    this.coinsCollected = 0;
    this.isNewHighScore = false;

    this.jumpsUsed = 0;
    this.isSliding = false;
    this.slideRemainingMs = 0;
    this.slideDustTimerMs = 0;
    this.footstepDustTimerMs = 0;
    this.slideKeyHeld = false;
    this.pendingAirSlide = false;
    this.invulnerableMs = 0;

    this.multiplierRemainingMs = 0;
    this.magnetRemainingMs = 0;
    this.hasShield = false;
    this.spawnTimerMs = 850;
    this.hudEmitTimerMs = 0;

    this.player.setPosition(WORLD.playerX, WORLD.groundY);
    this.player.setVelocity(0, 0);
    this.player.setAlpha(1);
    this.player.setAngle(0);
    this.player.setTexture(TEXTURE_KEYS.runnerRun0);
    this.applyStandingHitbox();
    this.player.play(ANIM_KEYS.runnerRun, true);

    this.shieldAura.setVisible(false);
    this.multiplierAura.setVisible(false);
    this.magnetRing.setVisible(false);
  }

  private deactivateGroup(group: Phaser.Physics.Arcade.Group): void {
    group.children.each((child) => {
      const sprite = child as ObstacleSprite | CoinSprite | PowerUpSprite;
      sprite.disableBody(true, true);
      sprite.shadowSprite?.setVisible(false);
      return true;
    });
  }

  private triggerJump(): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const onGround = body.blocked.down || body.touching.down;

    if (onGround) {
      this.endSlide();
      this.pendingAirSlide = false;
      this.jumpsUsed = 1;
      body.setVelocityY(PHYSICS.jumpVelocity);
      this.player.stop();
      this.player.setTexture(TEXTURE_KEYS.runnerJump);
      soundEngine.playJump();
      this.dustEmitter.emitParticleAt(this.player.x, WORLD.groundY - 4, 9);
    } else if (this.jumpsUsed < 2) {
      this.endSlide();
      this.pendingAirSlide = false;
      this.jumpsUsed = 2;
      body.setVelocityY(PHYSICS.doubleJumpVelocity);
      this.player.stop();
      this.player.setTexture(TEXTURE_KEYS.runnerJump);
      soundEngine.playDoubleJump();
      this.dustEmitter.emitParticleAt(this.player.x, this.player.y - 6, 16);
    }
  }

  private triggerSlide(): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const onGround = body.blocked.down || body.touching.down;

    if (!onGround) {
      body.setVelocityY(Math.max(body.velocity.y, PHYSICS.fastFallVelocity));
      this.pendingAirSlide = true;
      return;
    }

    this.beginSlide();
  }

  private beginSlide(): void {
    if (!this.isSliding) {
      soundEngine.playSlide();
      this.dustEmitter.emitParticleAt(this.player.x - 10, WORLD.groundY - 4, 8);
    }
    this.isSliding = true;
    this.slideRemainingMs = PHYSICS.slideDurationMs;
    this.slideDustTimerMs = 0;
    this.player.stop();
    this.player.setTexture(TEXTURE_KEYS.runnerSlide);
    this.applySlidingHitbox();
  }

  private endSlide(): void {
    if (!this.isSliding) return;
    this.isSliding = false;
    this.slideRemainingMs = 0;
    this.player.setTexture(TEXTURE_KEYS.runnerRun0);
    this.applyStandingHitbox();

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    if (body.blocked.down || body.touching.down) {
      this.player.play(ANIM_KEYS.runnerRun, true);
    } else {
      this.player.setTexture(TEXTURE_KEYS.runnerJump);
    }
  }

  public update(_time: number, delta: number): void {
    const dtMs = Math.min(delta, 50);
    const dtSec = dtMs / 1000;
    this.elapsedTimeSec += dtSec;

    // Always wave prayer flags smoothly on menu & gameplay
    if (this.status !== "paused") {
      this.drawAnimatedPrayerFlags();
    }

    if (this.status === "menu") {
      this.scrollParallax(140, dtSec);
      this.updatePlayerShadow();
      return;
    }

    if (this.status !== "playing") {
      return;
    }

    // 1. Update distance & smooth difficulty progression
    const stepPx = this.scrollSpeed * dtSec;
    this.distancePx += stepPx;
    this.distanceM = Math.floor(this.distancePx / DIFFICULTY.pxPerMeter);
    const scoreMult =
      this.multiplierRemainingMs > 0 ? COLLECTIBLES.multiplierFactor : 1;
    this.distanceScore += (stepPx / DIFFICULTY.pxPerMeter) * scoreMult;
    this.scrollSpeed = computeScrollSpeed(this.distanceM);

    // 2. Scroll multi-layer Kathmandu parallax
    this.scrollParallax(this.scrollSpeed, dtSec);

    // 3. Footstep dust puffs & slide dust trail
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const onGround = body.blocked.down || body.touching.down;

    if (this.isSliding) {
      this.slideRemainingMs -= dtMs;
      this.slideDustTimerMs += dtMs;
      if (this.slideDustTimerMs >= 55) {
        this.slideDustTimerMs = 0;
        this.dustEmitter.emitParticleAt(this.player.x - 16, WORLD.groundY - 3, 2);
      }
      if (this.slideRemainingMs <= 0 && !this.slideKeyHeld) {
        this.endSlide();
      }
    } else if (onGround) {
      this.footstepDustTimerMs += dtMs;
      const stepInterval = Math.max(130, 260 - (this.scrollSpeed - 360) * 0.25);
      if (this.footstepDustTimerMs >= stepInterval) {
        this.footstepDustTimerMs = 0;
        this.dustEmitter.emitParticleAt(this.player.x - 8, WORLD.groundY - 2, 2);
      }
    }

    if (this.invulnerableMs > 0) {
      this.invulnerableMs = Math.max(0, this.invulnerableMs - dtMs);
      this.player.setAlpha(Math.sin(this.elapsedTimeSec * 38) > 0 ? 1 : 0.4);
      if (this.invulnerableMs === 0) {
        this.player.setAlpha(1);
      }
    }

    // 4. Power-up timers, drop-shadow & visual auras
    if (this.multiplierRemainingMs > 0) {
      this.multiplierRemainingMs = Math.max(0, this.multiplierRemainingMs - dtMs);
    }
    if (this.magnetRemainingMs > 0) {
      this.magnetRemainingMs = Math.max(0, this.magnetRemainingMs - dtMs);
    }
    this.updatePlayerShadow();
    this.updatePlayerAuras();

    // 5. Spawn obstacles, coin arcs, and power-ups
    this.spawnTimerMs -= dtMs;
    if (this.spawnTimerMs <= 0) {
      this.spawnWave();
      const baseInterval = computeSpawnIntervalMs(this.scrollSpeed);
      const jitter = Phaser.Math.FloatBetween(0.92, 1.15);
      this.spawnTimerMs = baseInterval * jitter;
    }

    // 6. Move & recycle pooled entities + their ground shadows
    this.updateObstacles(dtSec);
    this.updateCoins(dtSec);
    this.updatePowerUps(dtSec);

    // 7. Throttled HUD sync
    this.hudEmitTimerMs += dtMs;
    if (this.hudEmitTimerMs >= 50) {
      this.hudEmitTimerMs = 0;
      this.emitHud(false);
    }
  }

  private scrollParallax(speed: number, dtSec: number): void {
    this.layerClouds.tilePositionX += speed * 0.03 * dtSec;
    this.layerHimalayas.tilePositionX += speed * 0.06 * dtSec;
    this.layerStupa.tilePositionX += speed * 0.15 * dtSec;
    this.layerNewari.tilePositionX += speed * 0.35 * dtSec;
    this.layerRoad.tilePositionX += speed * 1.0 * dtSec;
  }

  private updatePlayerShadow(): void {
    const heightAboveGround = Math.max(0, WORLD.groundY - this.player.y);
    const t = Math.min(1, heightAboveGround / 240);
    const scaleX = (this.isSliding ? 0.92 : 0.72) * (1 - t * 0.5);
    const scaleY = 0.65 * (1 - t * 0.45);
    this.playerShadow
      .setPosition(this.player.x, WORLD.groundY + 3)
      .setScale(scaleX, scaleY)
      .setAlpha(0.9 - t * 0.65);
  }

  private updatePlayerAuras(): void {
    const centerY = this.player.y - (this.isSliding ? 24 : 48);
    const pulse = 1 + Math.sin(this.elapsedTimeSec * 8) * 0.07;

    this.shieldAura.setVisible(this.hasShield);
    if (this.hasShield) {
      this.shieldAura.setPosition(this.player.x, centerY).setScale(pulse);
    }

    const hasMultiplier = this.multiplierRemainingMs > 0;
    this.multiplierAura.setVisible(hasMultiplier);
    if (hasMultiplier) {
      this.multiplierAura.setPosition(this.player.x, centerY).setScale(pulse * 1.05);
    }

    const hasMagnet = this.magnetRemainingMs > 0;
    this.magnetRing.setVisible(hasMagnet);
    if (hasMagnet) {
      const magnetPulse = 1 + Math.sin(this.elapsedTimeSec * 6) * 0.14;
      this.magnetRing.setPosition(this.player.x, centerY).setScale(magnetPulse);
    }
  }

  private ensureShadow(
    entity: ObstacleSprite | CoinSprite | PowerUpSprite,
    scaleX: number,
    alpha: number
  ): Phaser.GameObjects.Image {
    if (!entity.shadowSprite) {
      entity.shadowSprite = this.add
        .image(entity.x, WORLD.groundY + 3, TEXTURE_KEYS.shadowBlob)
        .setOrigin(0.5, 0.5)
        .setDepth(6.2);
    }
    entity.shadowSprite
      .setPosition(entity.x, WORLD.groundY + 3)
      .setScale(scaleX, 0.58)
      .setAlpha(alpha)
      .setVisible(true);
    return entity.shadowSprite;
  }

  private spawnWave(): void {
    const spawnX = Math.max(this.visibleWorldWidth + 140, 1280);
    const roll = Math.random();

    if (roll < 0.34) {
      const kind: ObstacleKind = Math.random() < 0.55 ? "wire" : "pigeon";
      this.spawnObstacle(kind, spawnX);
      this.spawnCoinLine(spawnX - 70, WORLD.groundY - 26, 4, 48);
    } else {
      const groundKinds: readonly ObstacleKind[] = [
        "doko",
        "rickshaw",
        "barricade",
        "dog",
      ];
      const kind = groundKinds[Phaser.Math.Between(0, groundKinds.length - 1)];
      this.spawnObstacle(kind, spawnX);

      const arcPeak = kind === "rickshaw" ? 155 : 125;
      this.spawnCoinArc(spawnX, WORLD.groundY - 40, arcPeak, 5, 42);
    }

    if (Math.random() < COLLECTIBLES.powerUpSpawnChance) {
      const puKinds: readonly PowerUpKind[] = ["momo", "chiya", "khukuri"];
      const available = this.hasShield
        ? puKinds.filter((k) => k !== "chiya")
        : puKinds;
      const chosen = available[Phaser.Math.Between(0, available.length - 1)];
      const puX = spawnX + Phaser.Math.Between(180, 250);
      const puY = WORLD.groundY - Phaser.Math.Between(75, 145);
      this.spawnPowerUp(chosen, puX, puY);
    }
  }

  private spawnObstacle(kind: ObstacleKind, x: number): void {
    let textureKey: string = TEXTURE_KEYS.obsDoko;
    let y: number = WORLD.groundY;
    let bodyW = 40;
    let bodyH = 52;
    let offsetX = 11;
    let offsetY = 14;
    let speedMultiplier = 1;
    let shadowScale = 0.65;
    let shadowAlpha = 0.85;

    switch (kind) {
      case "doko":
        textureKey = TEXTURE_KEYS.obsDoko;
        y = WORLD.groundY;
        bodyW = 38;
        bodyH = 52;
        offsetX = 12;
        offsetY = 14;
        shadowScale = 0.62;
        break;
      case "rickshaw":
        textureKey = TEXTURE_KEYS.obsRickshaw0;
        y = WORLD.groundY;
        bodyW = 92;
        bodyH = 60;
        offsetX = 15;
        offsetY = 20;
        shadowScale = 1.25;
        break;
      case "barricade":
        textureKey = TEXTURE_KEYS.obsBarricade;
        y = WORLD.groundY;
        bodyW = 56;
        bodyH = 46;
        offsetX = 10;
        offsetY = 16;
        shadowScale = 0.82;
        break;
      case "dog":
        textureKey = TEXTURE_KEYS.obsDog;
        y = WORLD.groundY;
        bodyW = 50;
        bodyH = 28;
        offsetX = 11;
        offsetY = 11;
        shadowScale = 0.72;
        break;
      case "wire":
        textureKey = TEXTURE_KEYS.obsWire;
        y = WORLD.groundY - 54;
        bodyW = 98;
        bodyH = 38;
        offsetX = 15;
        offsetY = 24;
        shadowScale = 0.9;
        shadowAlpha = 0.28;
        break;
      case "pigeon":
        textureKey = TEXTURE_KEYS.obsPigeon0;
        y = WORLD.groundY - 58;
        bodyW = 40;
        bodyH = 28;
        offsetX = 10;
        offsetY = 10;
        speedMultiplier = 1.18;
        shadowScale = 0.52;
        shadowAlpha = 0.35;
        break;
    }

    const existing = this.obstaclesGroup.getFirstDead(false) as ObstacleSprite | null;
    const sprite: ObstacleSprite =
      existing ??
      (this.obstaclesGroup.create(x, y, textureKey) as ObstacleSprite);

    sprite.enableBody(true, x, y, true, true);
    sprite.setTexture(textureKey);
    sprite.setOrigin(0.5, 1);
    sprite.setDepth(8);
    sprite.obstacleKind = kind;
    sprite.speedMultiplier = speedMultiplier;

    const body = sprite.body as Phaser.Physics.Arcade.Body;
    body.setSize(bodyW, bodyH, false);
    body.setOffset(offsetX, offsetY);

    if (kind === "pigeon") {
      sprite.play(ANIM_KEYS.pigeonFly, true);
    } else if (kind === "rickshaw") {
      sprite.play(ANIM_KEYS.rickshawRoll, true);
    } else {
      sprite.stop();
    }

    this.ensureShadow(sprite, shadowScale, shadowAlpha);
  }

  private spawnCoinArc(
    centerX: number,
    baseY: number,
    peakHeight: number,
    count: number,
    spacingX: number
  ): void {
    const half = (count - 1) * 0.5;
    for (let i = 0; i < count; i += 1) {
      const normalized = half === 0 ? 0 : (i - half) / half;
      const cx = centerX + (i - half) * spacingX;
      const cy = baseY - peakHeight * (1 - normalized * normalized);
      this.spawnCoin(cx, cy, i * 0.5);
    }
  }

  private spawnCoinLine(
    startX: number,
    y: number,
    count: number,
    spacingX: number
  ): void {
    for (let i = 0; i < count; i += 1) {
      this.spawnCoin(startX + i * spacingX, y, i * 0.4);
    }
  }

  private spawnCoin(x: number, y: number, phase: number): void {
    const existing = this.coinsGroup.getFirstDead(false) as CoinSprite | null;
    const coin: CoinSprite =
      existing ?? (this.coinsGroup.create(x, y, TEXTURE_KEYS.coinMohar0) as CoinSprite);

    coin.enableBody(true, x, y, true, true);
    coin.setTexture(TEXTURE_KEYS.coinMohar0);
    coin.setOrigin(0.5, 0.5);
    coin.setDepth(8);
    coin.baseY = y;
    coin.bobPhase = phase;
    coin.play(ANIM_KEYS.coinSpin, true);

    const body = coin.body as Phaser.Physics.Arcade.Body;
    body.setCircle(14, 4, 4);

    this.ensureShadow(coin, 0.34, 0.25);
  }

  private spawnPowerUp(kind: PowerUpKind, x: number, y: number): void {
    const textureKey =
      kind === "momo"
        ? TEXTURE_KEYS.puMomo
        : kind === "chiya"
          ? TEXTURE_KEYS.puChiya
          : TEXTURE_KEYS.puKhukuri;

    const existing = this.powerUpsGroup.getFirstDead(false) as PowerUpSprite | null;
    const sprite: PowerUpSprite =
      existing ?? (this.powerUpsGroup.create(x, y, textureKey) as PowerUpSprite);

    sprite.enableBody(true, x, y, true, true);
    sprite.setTexture(textureKey);
    sprite.setOrigin(0.5, 0.5);
    sprite.setDepth(9);
    sprite.powerUpKind = kind;
    sprite.baseY = y;
    sprite.bobPhase = Math.random() * Math.PI * 2;

    const body = sprite.body as Phaser.Physics.Arcade.Body;
    body.setCircle(22, 6, 6);

    this.ensureShadow(sprite, 0.5, 0.3);
  }

  private updateObstacles(dtSec: number): void {
    this.obstaclesGroup.children.each((child) => {
      const sprite = child as ObstacleSprite;
      if (!sprite.active) return true;

      sprite.x -= this.scrollSpeed * sprite.speedMultiplier * dtSec;
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      body.updateFromGameObject();
      sprite.shadowSprite?.setPosition(sprite.x, WORLD.groundY + 3);

      if (sprite.x < -180) {
        sprite.disableBody(true, true);
        sprite.shadowSprite?.setVisible(false);
      }
      return true;
    });
  }

  private updateCoins(dtSec: number): void {
    const magnetActive = this.magnetRemainingMs > 0;
    const targetX = this.player.x;
    const targetY = this.player.y - (this.isSliding ? 24 : 46);

    this.coinsGroup.children.each((child) => {
      const coin = child as CoinSprite;
      if (!coin.active) return true;

      if (magnetActive) {
        const dx = targetX - coin.x;
        const dy = targetY - coin.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= COLLECTIBLES.magnetRadiusPx && dist > 1) {
          const pull = COLLECTIBLES.magnetPullSpeed * dtSec;
          coin.x += (dx / dist) * pull;
          coin.y += (dy / dist) * pull;
          coin.baseY = coin.y;
        } else {
          coin.x -= this.scrollSpeed * dtSec;
          coin.y = coin.baseY + Math.sin(this.elapsedTimeSec * 5 + coin.bobPhase) * 5;
        }
      } else {
        coin.x -= this.scrollSpeed * dtSec;
        coin.y = coin.baseY + Math.sin(this.elapsedTimeSec * 5 + coin.bobPhase) * 5;
      }

      const body = coin.body as Phaser.Physics.Arcade.Body;
      body.updateFromGameObject();
      coin.shadowSprite?.setPosition(coin.x, WORLD.groundY + 3);

      if (coin.x < -80) {
        coin.disableBody(true, true);
        coin.shadowSprite?.setVisible(false);
      }
      return true;
    });
  }

  private updatePowerUps(dtSec: number): void {
    this.powerUpsGroup.children.each((child) => {
      const pu = child as PowerUpSprite;
      if (!pu.active) return true;

      pu.x -= this.scrollSpeed * dtSec;
      pu.y = pu.baseY + Math.sin(this.elapsedTimeSec * 4.5 + pu.bobPhase) * 8;

      const body = pu.body as Phaser.Physics.Arcade.Body;
      body.updateFromGameObject();
      pu.shadowSprite?.setPosition(pu.x, WORLD.groundY + 3);

      if (pu.x < -100) {
        pu.disableBody(true, true);
        pu.shadowSprite?.setVisible(false);
      }
      return true;
    });
  }

  private handleCoinCollect(coin: CoinSprite): void {
    if (!coin.active || this.status !== "playing") return;
    const cx = coin.x;
    const cy = coin.y;
    coin.disableBody(true, true);
    coin.shadowSprite?.setVisible(false);

    this.coinsCollected += 1;
    const mult =
      this.multiplierRemainingMs > 0 ? COLLECTIBLES.multiplierFactor : 1;
    this.bonusScore += COLLECTIBLES.coinPoints * mult;

    soundEngine.playCoin();
    this.sparkEmitter.emitParticleAt(cx, cy, 9);
  }

  private handlePowerUpCollect(pu: PowerUpSprite): void {
    if (!pu.active || this.status !== "playing") return;
    const px = pu.x;
    const py = pu.y;
    const kind = pu.powerUpKind;
    pu.disableBody(true, true);
    pu.shadowSprite?.setVisible(false);

    if (kind === "momo") {
      this.multiplierRemainingMs = COLLECTIBLES.multiplierDurationMs;
    } else if (kind === "chiya") {
      this.hasShield = true;
    } else if (kind === "khukuri") {
      this.magnetRemainingMs = COLLECTIBLES.magnetDurationMs;
    }

    soundEngine.playPowerUp();
    this.sparkEmitter.emitParticleAt(px, py, 18);
    this.emitHud(true);
  }

  private handleObstacleHit(obstacle: ObstacleSprite): void {
    if (!obstacle.active || this.status !== "playing") return;
    if (this.invulnerableMs > 0) return;

    if (this.hasShield) {
      this.hasShield = false;
      this.invulnerableMs = 750;
      obstacle.disableBody(true, true);
      obstacle.shadowSprite?.setVisible(false);
      soundEngine.playShieldBreak();
      this.shardEmitter.emitParticleAt(this.player.x + 12, this.player.y - 44, 24);
      this.cameras.main.shake(180, 0.008);
      this.emitHud(true);
      return;
    }

    soundEngine.playGameOver();
    this.cameras.main.shake(260, 0.013);
    this.dustEmitter.emitParticleAt(this.player.x, this.player.y - 36, 20);
    this.player.stop();
    this.player.setTexture(TEXTURE_KEYS.runnerHit);
    this.player.setAngle(-12);

    const finalScore = this.computeTotalScore();
    if (finalScore > this.highScore) {
      this.highScore = finalScore;
      this.isNewHighScore = true;
      this.saveHighScore(finalScore);
    }

    this.physics.world.pause();
    this.anims.pauseAll();
    this.setStatus("gameover");
    this.emitHud(true);
  }

  private computeTotalScore(): number {
    return Math.floor(this.distanceScore) + this.bonusScore;
  }

  private emitHud(force: boolean): void {
    if (!this.bridge && !force) return;
    this.bridge?.onHudUpdate({
      status: this.status,
      distanceM: this.distanceM,
      score: this.computeTotalScore(),
      coins: this.coinsCollected,
      highScore: Math.max(this.highScore, this.computeTotalScore()),
      isNewHighScore: this.isNewHighScore,
      speedPxPerSec: Math.round(this.scrollSpeed),
      powerUps: {
        multiplierRemainingMs: this.multiplierRemainingMs,
        multiplierTotalMs: COLLECTIBLES.multiplierDurationMs,
        magnetRemainingMs: this.magnetRemainingMs,
        magnetTotalMs: COLLECTIBLES.magnetDurationMs,
        hasShield: this.hasShield,
      },
    });
  }

  private cleanupScene(): void {
    this.scale.off("resize", this.handleResize, this);
    if (this.ambientMotes) {
      this.ambientMotes.destroy();
    }
    if (this.keyDownHandler) {
      window.removeEventListener("keydown", this.keyDownHandler);
      this.keyDownHandler = null;
    }
    if (this.keyUpHandler) {
      window.removeEventListener("keyup", this.keyUpHandler);
      this.keyUpHandler = null;
    }
  }
}
