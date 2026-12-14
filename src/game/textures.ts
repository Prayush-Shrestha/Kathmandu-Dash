import type * as Phaser from "phaser";

export const TEXTURE_KEYS = {
  runnerRun0: "runner_run_0",
  runnerRun1: "runner_run_1",
  runnerRun2: "runner_run_2",
  runnerRun3: "runner_run_3",
  runnerRun4: "runner_run_4",
  runnerRun5: "runner_run_5",
  runnerRun6: "runner_run_6",
  runnerRun7: "runner_run_7",
  runnerJump: "runner_jump",
  runnerSlide: "runner_slide",
  runnerHit: "runner_hit",
  bgSkySunset: "bg_sky_sunset",
  bgSunGlow: "bg_sun_glow",
  bgClouds: "bg_clouds",
  bgHimalayas: "bg_himalayas",
  bgHaze: "bg_haze",
  bgStupa: "bg_stupa_layer",
  bgNewari: "bg_newari_buildings",
  bgRoad: "bg_road_tile",
  obsDoko: "obs_doko",
  obsRickshaw0: "obs_rickshaw_0",
  obsRickshaw1: "obs_rickshaw_1",
  obsBarricade: "obs_barricade",
  obsDog: "obs_dog",
  obsWire: "obs_wire",
  obsPigeon0: "obs_pigeon_0",
  obsPigeon1: "obs_pigeon_1",
  obsPigeon2: "obs_pigeon_2",
  obsPigeon3: "obs_pigeon_3",
  coinMohar0: "coin_mohar_0",
  coinMohar1: "coin_mohar_1",
  coinMohar2: "coin_mohar_2",
  coinMohar3: "coin_mohar_3",
  coinMohar4: "coin_mohar_4",
  coinMohar5: "coin_mohar_5",
  puMomo: "pu_momo",
  puChiya: "pu_chiya",
  puKhukuri: "pu_khukuri",
  shadowBlob: "shadow_blob",
  particleDust: "particle_dust",
  particleSpark: "particle_spark",
  particleShard: "particle_shard",
  particleMote: "particle_mote",
} as const;

function createCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, width, height);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  draw(ctx, width, height);
  ctx.restore();
  tex.refresh();
}

function drawDhakaTopiCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  tiltRad = 0
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tiltRad);

  // Slanted traditional Nepali Dhaka Topi silhouette
  const grad = ctx.createLinearGradient(-15, -12, 16, 8);
  grad.addColorStop(0, "#dc2626");
  grad.addColorStop(0.5, "#991b1b");
  grad.addColorStop(1, "#7f1d1d");

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-15, 7);
  ctx.quadraticCurveTo(-15, -6, -11, -10);
  ctx.lineTo(10, -12);
  ctx.quadraticCurveTo(15, -6, 16, 6);
  ctx.closePath();
  ctx.fill();

  // Clip inside topi for authentic geometric Dhaka weave
  ctx.save();
  ctx.clip();

  // Woven horizontal bands
  ctx.fillStyle = "#fef08a";
  ctx.fillRect(-16, -3, 34, 3);
  ctx.fillStyle = "#14b8a6";
  ctx.fillRect(-16, 1, 34, 2.8);
  ctx.fillStyle = "#f97316";
  ctx.fillRect(-16, -7, 34, 2.2);

  // Diamond geometric motifs
  ctx.fillStyle = "#ffffff";
  for (let dx = -10; dx <= 10; dx += 6.5) {
    ctx.beginPath();
    ctx.moveTo(dx, -9.5);
    ctx.lineTo(dx + 2.5, -6.5);
    ctx.lineTo(dx, -3.5);
    ctx.lineTo(dx - 2.5, -6.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Crisp subtle rim highlight
  ctx.strokeStyle = "rgba(15, 23, 42, 0.7)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-15, 7);
  ctx.quadraticCurveTo(-15, -6, -11, -10);
  ctx.lineTo(10, -12);
  ctx.quadraticCurveTo(15, -6, 16, 6);
  ctx.closePath();
  ctx.stroke();

  ctx.restore();
}

function drawLimb(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  width: number,
  color: string
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.stroke();
}

function drawSneaker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  primary: string,
  accent: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.roundRect(-5, -4, 17, 7.5, 3.5);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.fillRect(-4, 1.5, 15, 2.5);
  ctx.restore();
}

function drawArticulatedRunnerFrame(
  scene: Phaser.Scene,
  key: string,
  phase: number,
  pose: "run" | "jump" | "hit"
): void {
  createCanvas(scene, key, 84, 102, (ctx) => {
    const cx = 42;
    const isJump = pose === "jump";
    const isHit = pose === "hit";

    const bobY = isJump ? -4 : isHit ? 2 : Math.abs(Math.sin(phase)) * -5.5;
    const hipX = cx - (isHit ? 4 : 0);
    const hipY = 64 + bobY;
    const shoulderX = cx + (isHit ? -7 : 4);
    const shoulderY = 40 + bobY;

    // Sinusoidal limb kinematics for fluid 8-frame running stride
    const strideA = Math.sin(phase);
    const strideB = Math.sin(phase + Math.PI);

    const computeLeg = (
      s: number,
      jumpBack: boolean
    ): { kx: number; ky: number; fx: number; fy: number; footAng: number } => {
      if (isJump) {
        return jumpBack
          ? { kx: hipX - 10, ky: hipY + 12, fx: hipX - 18, fy: hipY + 23, footAng: 0.4 }
          : { kx: hipX + 14, ky: hipY + 6, fx: hipX + 10, fy: hipY + 22, footAng: -0.25 };
      }
      if (isHit) {
        return jumpBack
          ? { kx: hipX - 12, ky: hipY + 14, fx: hipX - 20, fy: hipY + 28, footAng: 0.3 }
          : { kx: hipX + 12, ky: hipY + 12, fx: hipX + 20, fy: hipY + 26, footAng: -0.2 };
      }
      const thighAngle = s * 0.68;
      const kneeBend = Math.max(0, -s * 0.75) + 0.22;
      const kx = hipX + Math.sin(thighAngle) * 16;
      const ky = hipY + Math.cos(thighAngle) * 16;
      const shinAngle = thighAngle - kneeBend;
      const fx = kx + Math.sin(shinAngle) * 17;
      const fy = Math.min(95, ky + Math.cos(shinAngle) * 17);
      return { kx, ky, fx, fy, footAng: -shinAngle * 0.35 };
    };

    const backLeg = computeLeg(strideB, true);
    const frontLeg = computeLeg(strideA, false);

    // 1. Flowing Golden Scarf (Bezier wave trailing behind neck)
    const scarfWave = Math.sin(phase * 2) * 4;
    const scarfGrad = ctx.createLinearGradient(shoulderX - 36, shoulderY, shoulderX, shoulderY);
    scarfGrad.addColorStop(0, "#f59e0b");
    scarfGrad.addColorStop(0.6, "#fbbf24");
    scarfGrad.addColorStop(1, "#fef08a");
    ctx.strokeStyle = scarfGrad;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(shoulderX - 3, shoulderY - 1);
    ctx.bezierCurveTo(
      shoulderX - 16,
      shoulderY - 5 + scarfWave,
      shoulderX - 25,
      shoulderY + 7 - scarfWave,
      shoulderX - 36,
      shoulderY + 2 + scarfWave * 0.8
    );
    ctx.stroke();

    // 2. Back Arm
    const backArmX = isJump
      ? shoulderX - 16
      : isHit
        ? shoulderX - 20
        : shoulderX - 8 + strideA * 14;
    const backArmY = isJump
      ? shoulderY - 8
      : isHit
        ? shoulderY - 12
        : shoulderY + 14 - Math.abs(strideA) * 5;
    drawLimb(
      ctx,
      shoulderX - 2,
      shoulderY + 2,
      (shoulderX + backArmX) * 0.5 - 3,
      (shoulderY + backArmY) * 0.5 + 4,
      backArmX,
      backArmY,
      7,
      "#1d4ed8"
    );

    // 3. Back Leg + Sneaker
    drawLimb(ctx, hipX - 2, hipY, backLeg.kx, backLeg.ky, backLeg.fx, backLeg.fy, 8.5, "#0f172a");
    drawSneaker(ctx, backLeg.fx, backLeg.fy, backLeg.footAng, "#cbd5e1", "#e86a33");

    // 4. Athletic Streetwear Jacket Torso (smooth tapered shape with sunset rim highlight)
    ctx.save();
    ctx.translate(cx, hipY - 11);
    ctx.rotate(isHit ? -0.22 : 0.14);
    const jacketGrad = ctx.createLinearGradient(-12, -16, 14, 16);
    jacketGrad.addColorStop(0, "#ef4444");
    jacketGrad.addColorStop(0.55, "#dc2626");
    jacketGrad.addColorStop(1, "#991b1b");
    ctx.fillStyle = jacketGrad;
    ctx.beginPath();
    ctx.roundRect(-12, -16, 24, 30, 8);
    ctx.fill();

    // Royal blue shoulder yoke & windbreaker panel
    ctx.fillStyle = "#2563eb";
    ctx.beginPath();
    ctx.roundRect(-12, -16, 24, 10, 6);
    ctx.fill();
    ctx.fillRect(-12, -8, 8, 19);

    // Crisp white zipper & warm golden hem
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.fillRect(0, -14, 3, 25);
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(-12, 10, 24, 3.5);
    ctx.restore();

    // 5. Front Leg + Sneaker
    drawLimb(
      ctx,
      hipX + 2,
      hipY,
      frontLeg.kx,
      frontLeg.ky,
      frontLeg.fx,
      frontLeg.fy,
      9,
      "#1e293b"
    );
    drawSneaker(ctx, frontLeg.fx, frontLeg.fy, frontLeg.footAng, "#ffffff", "#e86a33");

    // 6. Front Arm + Hand
    const frontArmX = isJump
      ? shoulderX + 18
      : isHit
        ? shoulderX + 18
        : shoulderX + 8 + strideB * 15;
    const frontArmY = isJump
      ? shoulderY - 12
      : isHit
        ? shoulderY - 14
        : shoulderY + 13 - Math.abs(strideB) * 6;
    drawLimb(
      ctx,
      shoulderX + 3,
      shoulderY + 2,
      (shoulderX + frontArmX) * 0.5 + 3,
      (shoulderY + frontArmY) * 0.5 + 5,
      frontArmX,
      frontArmY,
      7.5,
      "#ef4444"
    );
    ctx.fillStyle = "#e8ad82";
    ctx.beginPath();
    ctx.arc(frontArmX, frontArmY, 3.8, 0, Math.PI * 2);
    ctx.fill();

    // 7. Head with soft warm shading & expressive face
    const headX = shoulderX + (isHit ? -2 : 2);
    const headY = shoulderY - 14;
    const skinGrad = ctx.createRadialGradient(headX + 3, headY - 3, 2, headX, headY, 13);
    skinGrad.addColorStop(0, "#f3c09a");
    skinGrad.addColorStop(1, "#c98556");
    ctx.fillStyle = skinGrad;
    ctx.beginPath();
    ctx.arc(headX, headY, 11.5, 0, Math.PI * 2);
    ctx.fill();

    // Hair tuft & ear
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(headX - 8, headY - 1, 5, 0, Math.PI * 2);
    ctx.fill();

    if (isHit) {
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(headX + 2, headY - 3);
      ctx.lineTo(headX + 7, headY + 2);
      ctx.moveTo(headX + 7, headY - 3);
      ctx.lineTo(headX + 2, headY + 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(headX + 5.5, headY - 1, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(headX + 6.2, headY - 1.8, 0.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // 8. Patterned Dhaka Topi (subtle bounce & tilt)
    const topiBounce = isJump ? -2 : Math.sin(phase * 2) * -1.8;
    const topiTilt = isHit ? -0.35 : 0.06;
    drawDhakaTopiCanvas(ctx, headX - 1, headY - 10 + topiBounce, topiTilt);
  });
}

function drawRunnerSlideCanvas(scene: Phaser.Scene): void {
  createCanvas(scene, TEXTURE_KEYS.runnerSlide, 86, 52, (ctx) => {
    // Trailing golden scarf
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(22, 24);
    ctx.quadraticCurveTo(10, 18, 3, 26);
    ctx.stroke();

    // Extended sliding legs
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.roundRect(36, 30, 34, 13, 6);
    ctx.fill();
    drawSneaker(ctx, 72, 36, -0.15, "#ffffff", "#e86a33");

    // Torso reclined low
    const grad = ctx.createLinearGradient(16, 18, 46, 38);
    grad.addColorStop(0, "#ef4444");
    grad.addColorStop(1, "#991b1b");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(16, 20, 30, 19, 7);
    ctx.fill();
    ctx.fillStyle = "#2563eb";
    ctx.beginPath();
    ctx.roundRect(16, 20, 13, 19, 6);
    ctx.fill();

    // Head
    ctx.fillStyle = "#eab086";
    ctx.beginPath();
    ctx.arc(22, 17, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(27, 16, 2, 0, Math.PI * 2);
    ctx.fill();

    drawDhakaTopiCanvas(ctx, 19, 8, -0.18);
  });
}

function drawSunsetSkyAndSun(scene: Phaser.Scene): void {
  // Multi-stop golden-hour Kathmandu sunset sky (#1a103c -> #6b2d5c -> #e86a33 -> #ffb347)
  createCanvas(scene, TEXTURE_KEYS.bgSkySunset, 64, 1024, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, "#1a103c");
    grad.addColorStop(0.32, "#6b2d5c");
    grad.addColorStop(0.68, "#e86a33");
    grad.addColorStop(1.0, "#ffb347");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });

  // Soft radial glowing sun disc
  createCanvas(scene, TEXTURE_KEYS.bgSunGlow, 380, 380, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const halo = ctx.createRadialGradient(cx, cy, 18, cx, cy, 185);
    halo.addColorStop(0.0, "rgba(255, 251, 235, 0.98)");
    halo.addColorStop(0.24, "rgba(255, 224, 130, 0.85)");
    halo.addColorStop(0.45, "rgba(255, 179, 71, 0.38)");
    halo.addColorStop(0.75, "rgba(232, 106, 51, 0.12)");
    halo.addColorStop(1.0, "rgba(232, 106, 51, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);
  });

  // Atmospheric mist haze band between mountain layers
  createCanvas(scene, TEXTURE_KEYS.bgHaze, 64, 240, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "rgba(255, 179, 71, 0)");
    grad.addColorStop(0.5, "rgba(255, 179, 71, 0.24)");
    grad.addColorStop(1, "rgba(107, 45, 92, 0.34)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });

  // Soft layered sunset clouds
  createCanvas(scene, TEXTURE_KEYS.bgClouds, 1024, 240, (ctx) => {
    const clouds: ReadonlyArray<{ x: number; y: number; s: number }> = [
      { x: 130, y: 105, s: 1.05 },
      { x: 400, y: 66, s: 0.85 },
      { x: 690, y: 120, s: 1.2 },
      { x: 930, y: 78, s: 0.9 },
    ];

    clouds.forEach(({ x, y, s }) => {
      const grad = ctx.createLinearGradient(x, y - 40 * s, x, y + 32 * s);
      grad.addColorStop(0, "rgba(255, 237, 213, 0.52)");
      grad.addColorStop(0.55, "rgba(255, 179, 71, 0.38)");
      grad.addColorStop(1, "rgba(107, 45, 92, 0.25)");
      ctx.fillStyle = grad;

      ctx.beginPath();
      ctx.arc(x - 42 * s, y + 8 * s, 26 * s, 0, Math.PI * 2);
      ctx.arc(x - 8 * s, y - 8 * s, 36 * s, 0, Math.PI * 2);
      ctx.arc(x + 30 * s, y - 2 * s, 30 * s, 0, Math.PI * 2);
      ctx.arc(x + 60 * s, y + 10 * s, 22 * s, 0, Math.PI * 2);
      ctx.fill();
    });
  });
}

function drawHimalayasCanvas(scene: Phaser.Scene): void {
  createCanvas(scene, TEXTURE_KEYS.bgHimalayas, 1024, 390, (ctx, w, h) => {
    const peaks: ReadonlyArray<{ x: number; y: number; span: number }> = [
      { x: 60, y: 155, span: 310 },
      { x: 245, y: 82, span: 360 },
      { x: 440, y: 130, span: 290 },
      { x: 615, y: 38, span: 410 }, // Towering central Machhapuchhre/Langtang peak
      { x: 830, y: 108, span: 330 },
      { x: 990, y: 76, span: 280 },
    ];

    peaks.forEach(({ x, y, span }) => {
      const leftX = x - span * 0.58;
      const rightX = x + span * 0.58;

      // Cool blue-indigo shadow slope (left)
      const shadowGrad = ctx.createLinearGradient(leftX, y, x, h);
      shadowGrad.addColorStop(0, "#2b3a67");
      shadowGrad.addColorStop(0.65, "#23254c");
      shadowGrad.addColorStop(1, "#3b2354");
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.moveTo(leftX, h);
      ctx.lineTo(x - span * 0.22, y + 85);
      ctx.lineTo(x, y);
      ctx.lineTo(x + span * 0.08, h);
      ctx.closePath();
      ctx.fill();

      // Sunlit golden-orange highlight slope (right)
      const sunGrad = ctx.createLinearGradient(x, y, rightX, h);
      sunGrad.addColorStop(0, "#ffb347");
      sunGrad.addColorStop(0.32, "#e86a33");
      sunGrad.addColorStop(0.75, "#7c2d5c");
      sunGrad.addColorStop(1, "#451e49");
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + span * 0.24, y + 72);
      ctx.lineTo(rightX, h);
      ctx.lineTo(x + span * 0.05, h);
      ctx.closePath();
      ctx.fill();

      // Snow-capped sunlit ridge (right snow)
      ctx.fillStyle = "rgba(255, 243, 214, 0.94)";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + span * 0.19, y + 74);
      ctx.lineTo(x + span * 0.08, y + 60);
      ctx.lineTo(x + span * 0.02, y + 86);
      ctx.closePath();
      ctx.fill();

      // Snow-capped cool blue shadow ridge (left snow)
      ctx.fillStyle = "rgba(186, 210, 245, 0.8)";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + span * 0.02, y + 86);
      ctx.lineTo(x - span * 0.07, y + 62);
      ctx.lineTo(x - span * 0.16, y + 82);
      ctx.closePath();
      ctx.fill();
    });

    // Soft atmospheric valley mist at base of peaks
    const mist = ctx.createLinearGradient(0, h - 90, 0, h);
    mist.addColorStop(0, "rgba(255, 179, 71, 0)");
    mist.addColorStop(1, "rgba(255, 179, 71, 0.38)");
    ctx.fillStyle = mist;
    ctx.fillRect(0, h - 90, w, 90);
  });
}

function drawSwayambhunathCanvas(scene: Phaser.Scene): void {
  createCanvas(scene, TEXTURE_KEYS.bgStupa, 1024, 350, (ctx, w, h) => {
    // Rich dark-plum silhouetted valley hilltop
    const hillGrad = ctx.createLinearGradient(0, 120, 0, h);
    hillGrad.addColorStop(0, "#4a1d42");
    hillGrad.addColorStop(0.55, "#2d1535");
    hillGrad.addColorStop(1, "#1e102b");
    ctx.fillStyle = hillGrad;

    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, 240);
    ctx.quadraticCurveTo(130, 170, 245, 205);
    ctx.quadraticCurveTo(370, 220, 520, 140); // Swayambhunath hill crest
    ctx.quadraticCurveTo(680, 210, 840, 185);
    ctx.quadraticCurveTo(940, 172, w, 240);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Warm golden rim light along hilltop crest
    ctx.strokeStyle = "rgba(255, 179, 71, 0.48)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 240);
    ctx.quadraticCurveTo(130, 170, 245, 205);
    ctx.quadraticCurveTo(370, 220, 520, 140);
    ctx.quadraticCurveTo(680, 210, 840, 185);
    ctx.quadraticCurveTo(940, 172, w, 240);
    ctx.stroke();

    // Helper: Miniature surrounding chaitya shrines
    const drawChaitya = (cx: number, cy: number, scale: number): void => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(-14, -4, 28, 8);
      ctx.beginPath();
      ctx.arc(0, -4, 12, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(-5, -21, 10, 6);
      ctx.beginPath();
      ctx.moveTo(-4, -21);
      ctx.lineTo(0, -34);
      ctx.lineTo(4, -21);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    // Surrounding chaityas flanking the hilltop
    drawChaitya(415, 174, 0.9);
    drawChaitya(448, 165, 0.72);
    drawChaitya(612, 168, 0.85);
    drawChaitya(646, 178, 0.68);

    // Main Swayambhunath Stupa (x = 520, y = 162)
    const sx = 520;
    const sy = 162;

    // Stepped plinth
    ctx.fillStyle = "#3b1530";
    ctx.fillRect(sx - 68, sy - 4, 136, 16);
    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(sx - 58, sy - 10, 116, 7);

    // Shaded whitewashed dome
    const domeGrad = ctx.createRadialGradient(sx + 16, sy - 34, 6, sx, sy - 12, 54);
    domeGrad.addColorStop(0, "#fffbeb");
    domeGrad.addColorStop(0.55, "#e2e8f0");
    domeGrad.addColorStop(1, "#94a3b8");
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.arc(sx, sy - 9, 50, Math.PI, 0);
    ctx.closePath();
    ctx.fill();

    // Saffron lotus petal garlands around dome crown
    ctx.fillStyle = "rgba(245, 158, 11, 0.85)";
    for (let i = -32; i <= 32; i += 16) {
      ctx.beginPath();
      ctx.moveTo(sx + i - 7, sy - 50);
      ctx.quadraticCurveTo(sx + i, sy - 32, sx + i + 7, sy - 50);
      ctx.fill();
    }

    // Golden Harmika with painted Buddha Eyes
    const goldGrad = ctx.createLinearGradient(sx - 20, sy - 76, sx + 20, sy - 50);
    goldGrad.addColorStop(0, "#fde68a");
    goldGrad.addColorStop(0.5, "#f59e0b");
    goldGrad.addColorStop(1, "#b45309");
    ctx.fillStyle = goldGrad;
    ctx.fillRect(sx - 20, sy - 76, 40, 24);
    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = 1.4;
    ctx.strokeRect(sx - 20, sy - 76, 40, 24);

    // Painted Buddha Eyes + Third Eye + Ek symbol
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(sx - 8.5, sy - 64, 5.5, 2.5, 0, 0, Math.PI * 2);
    ctx.ellipse(sx + 8.5, sy - 64, 5.5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(sx - 8.5, sy - 64, 2, 0, Math.PI * 2);
    ctx.arc(sx + 8.5, sy - 64, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.arc(sx, sy - 70, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 62);
    ctx.quadraticCurveTo(sx - 2.5, sy - 57, sx + 1.5, sy - 55);
    ctx.stroke();

    // 13-stepped golden spire
    for (let step = 0; step < 10; step += 1) {
      const wStep = 32 - step * 2.8;
      const yStep = sy - 78 - step * 5.6;
      ctx.fillStyle = step % 2 === 0 ? "#fcd34d" : "#d97706";
      ctx.fillRect(sx - wStep * 0.5, yStep - 4.5, wStep, 4.5);
    }

    // Golden parasol canopy & finial
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.ellipse(sx, sy - 137, 10, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx, sy - 143, 3.8, 0, Math.PI * 2);
    ctx.fill();

    // Distant hilltop pagoda on left ridge
    const px = 165;
    const py = 192;
    ctx.fillStyle = "#3b1530";
    ctx.fillRect(px - 18, py - 24, 36, 26);
    ctx.fillStyle = "#1e102b";
    ctx.beginPath();
    ctx.moveTo(px - 30, py - 22);
    ctx.lineTo(px, py - 42);
    ctx.lineTo(px + 30, py - 22);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(px - 22, py - 40);
    ctx.lineTo(px, py - 58);
    ctx.lineTo(px + 22, py - 40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(px, py - 62, 3, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawNewariStreetCanvas(scene: Phaser.Scene): void {
  createCanvas(scene, TEXTURE_KEYS.bgNewari, 1024, 310, (ctx, w, h) => {
    const buildings: ReadonlyArray<{
      x: number;
      w: number;
      h: number;
      brickTop: string;
      brickBot: string;
      isPagoda?: boolean;
    }> = [
      { x: 0, w: 146, h: 215, brickTop: "#b4472c", brickBot: "#6e2319" },
      { x: 146, w: 128, h: 185, brickTop: "#9f3622", brickBot: "#5c1d15" },
      { x: 274, w: 164, h: 245, brickTop: "#a83d27", brickBot: "#641f16", isPagoda: true },
      { x: 438, w: 132, h: 192, brickTop: "#b8502c", brickBot: "#702819" },
      { x: 570, w: 156, h: 224, brickTop: "#9e3522", brickBot: "#5b1c15" },
      { x: 726, w: 142, h: 202, brickTop: "#a63a24", brickBot: "#631e15", isPagoda: true },
      { x: 868, w: 156, h: 218, brickTop: "#b4472c", brickBot: "#6b2218" },
    ];

    buildings.forEach((b) => {
      const topY = h - b.h;
      const bGrad = ctx.createLinearGradient(b.x, topY, b.x, h);
      bGrad.addColorStop(0, b.brickTop);
      bGrad.addColorStop(1, b.brickBot);
      ctx.fillStyle = bGrad;
      ctx.fillRect(b.x + 2, topY, b.w - 4, b.h);

      // Brick texture courses
      ctx.strokeStyle = "rgba(40, 12, 8, 0.25)";
      ctx.lineWidth = 1;
      for (let y = topY + 12; y < h; y += 12) {
        ctx.beginPath();
        ctx.moveTo(b.x + 2, y);
        ctx.lineTo(b.x + b.w - 2, y);
        ctx.stroke();
      }

      // Sloped curved Newari tiled roof
      const roofGrad = ctx.createLinearGradient(b.x, topY - 22, b.x, topY + 12);
      roofGrad.addColorStop(0, "#334155");
      roofGrad.addColorStop(1, "#0f172a");
      ctx.fillStyle = roofGrad;
      ctx.beginPath();
      ctx.moveTo(b.x - 10, topY + 11);
      ctx.quadraticCurveTo(b.x + 8, topY - 2, b.x + 16, topY - 19);
      ctx.lineTo(b.x + b.w - 16, topY - 19);
      ctx.quadraticCurveTo(b.x + b.w - 8, topY - 2, b.x + b.w + 10, topY + 11);
      ctx.closePath();
      ctx.fill();

      // Golden sunset highlight along roof ridge
      ctx.strokeStyle = "rgba(255, 179, 71, 0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x + 16, topY - 19);
      ctx.lineTo(b.x + b.w - 16, topY - 19);
      ctx.stroke();

      // Optional Pagoda upper tier & golden Gajur pinnacle
      if (b.isPagoda) {
        const cx = b.x + b.w * 0.5;
        ctx.fillStyle = "#7c2d12";
        ctx.fillRect(cx - 32, topY - 38, 64, 20);
        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.moveTo(cx - 48, topY - 34);
        ctx.quadraticCurveTo(cx - 12, topY - 46, cx, topY - 58);
        ctx.quadraticCurveTo(cx + 12, topY - 46, cx + 48, topY - 34);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath();
        ctx.moveTo(cx - 5, topY - 58);
        ctx.lineTo(cx, topY - 75);
        ctx.lineTo(cx + 5, topY - 58);
        ctx.closePath();
        ctx.fill();
      }

      // Carved dark-wood Tundal struts
      ctx.fillStyle = "#3b1d12";
      for (let sx = b.x + 14; sx < b.x + b.w - 12; sx += 22) {
        ctx.fillRect(sx, topY + 10, 4, 13);
      }

      // Carved wooden Aankhijhyal lattice windows with warm glowing interiors
      const floors = b.h > 205 ? 3 : 2;
      for (let f = 0; f < floors; f += 1) {
        const wy = topY + 34 + f * 54;
        if (wy + 34 > h - 42) continue;
        const winCount = b.w > 145 ? 3 : 2;
        const spacing = (b.w - 28) / winCount;
        for (let i = 0; i < winCount; i += 1) {
          const wx = b.x + 18 + i * spacing;
          ctx.fillStyle = "#2c140c";
          ctx.fillRect(wx - 5, wy - 5, 30, 36);

          // Warm amber glowing window interior
          const winGrad = ctx.createLinearGradient(wx, wy, wx, wy + 26);
          winGrad.addColorStop(0, f === 0 ? "#fde68a" : "#fbbf24");
          winGrad.addColorStop(1, f === 0 ? "#f59e0b" : "#9a3412");
          ctx.fillStyle = winGrad;
          ctx.fillRect(wx, wy, 20, 26);

          // Lattice grid
          ctx.strokeStyle = "#2c140c";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(wx + 10, wy);
          ctx.lineTo(wx + 10, wy + 26);
          ctx.moveTo(wx, wy + 9);
          ctx.lineTo(wx + 20, wy + 9);
          ctx.moveTo(wx, wy + 18);
          ctx.lineTo(wx + 20, wy + 18);
          ctx.stroke();

          ctx.fillStyle = "#4a2416";
          ctx.fillRect(wx - 7, wy - 7, 34, 4);
          ctx.fillRect(wx - 7, wy + 28, 34, 4);
        }
      }

      // Ground-floor wooden shopfront & awning
      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.fillRect(b.x + 16, h - 42, b.w - 32, 42);
      ctx.fillStyle = "#e86a33";
      ctx.fillRect(b.x + 12, h - 48, b.w - 24, 8);
    });

    // Utility poles, drooping overhead wires, and warm glowing lanterns!
    const poles = [142, 434, 722, 990];
    poles.forEach((px) => {
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(px, 52, 7, h - 52);
      ctx.fillStyle = "#475569";
      ctx.fillRect(px - 14, 68, 35, 5);
    });

    // Sagging street wires
    ctx.strokeStyle = "rgba(15, 23, 42, 0.65)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < poles.length; i += 1) {
      const x1 = i === 0 ? 0 : poles[i - 1];
      const x2 = poles[i];
      ctx.beginPath();
      ctx.moveTo(x1, 72);
      ctx.quadraticCurveTo((x1 + x2) * 0.5, 96, x2, 72);
      ctx.stroke();
    }

    // Warm glowing Newari hanging lanterns along awnings
    const lanternXs = [72, 210, 355, 504, 648, 796, 945];
    lanternXs.forEach((lx) => {
      const ly = h - 40;
      const glow = ctx.createRadialGradient(lx, ly + 8, 2, lx, ly + 8, 26);
      glow.addColorStop(0, "rgba(255, 237, 160, 0.95)");
      glow.addColorStop(0.4, "rgba(255, 179, 71, 0.45)");
      glow.addColorStop(1, "rgba(232, 106, 51, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly + 8, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.ellipse(lx, ly + 8, 5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#7c2d12";
      ctx.fillRect(lx - 4, ly + 1, 8, 2.5);
      ctx.fillRect(lx - 3, ly + 14, 6, 2.5);
    });
  });
}

function drawRoadCanvas(scene: Phaser.Scene): void {
  createCanvas(scene, TEXTURE_KEYS.bgRoad, 512, 180, (ctx, w, h) => {
    // Warm sunset-lit brick sidewalk & painted curb
    ctx.fillStyle = "#5c2419";
    ctx.fillRect(0, 0, w, 8);
    const walkGrad = ctx.createLinearGradient(0, 8, 0, 26);
    walkGrad.addColorStop(0, "#cbd5e1");
    walkGrad.addColorStop(1, "#64748b");
    ctx.fillStyle = walkGrad;
    ctx.fillRect(0, 8, w, 16);

    for (let x = 0; x < w; x += 64) {
      ctx.fillStyle = "#e86a33";
      ctx.fillRect(x, 20, 32, 6);
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(x + 32, 20, 32, 6);
    }

    // Curb shadow
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(0, 26, w, 6);

    // Shaded asphalt / cobblestone road
    const roadGrad = ctx.createLinearGradient(0, 32, 0, h);
    roadGrad.addColorStop(0, "#334155");
    roadGrad.addColorStop(0.28, "#263042");
    roadGrad.addColorStop(1, "#18202e");
    ctx.fillStyle = roadGrad;
    ctx.fillRect(0, 32, w, h - 32);

    // Subtle cobblestone border strip
    ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 24) {
      ctx.strokeRect(x, 34, 24, 13);
    }

    // Warm sunset specular dashes & asphalt grain
    ctx.fillStyle = "rgba(255, 179, 71, 0.08)";
    ctx.fillRect(0, 32, w, 18);

    ctx.fillStyle = "rgba(148, 163, 184, 0.24)";
    for (let i = 0; i < 60; i += 1) {
      const rx = (i * 53) % w;
      const ry = 54 + ((i * 29) % 116);
      ctx.fillRect(rx, ry, 5, 2);
    }

    // Dashed warm-white road lane lines
    ctx.fillStyle = "rgba(248, 250, 252, 0.8)";
    for (let x = 16; x < w; x += 96) {
      ctx.beginPath();
      ctx.roundRect(x, 92, 54, 6, 3);
      ctx.fill();
    }
  });
}

function drawObstaclesCanvas(scene: Phaser.Scene): void {
  // 1. Woven Wicker Doko Basket
  createCanvas(scene, TEXTURE_KEYS.obsDoko, 62, 68, (ctx) => {
    const grad = ctx.createLinearGradient(8, 10, 54, 62);
    grad.addColorStop(0, "#e3b26f");
    grad.addColorStop(0.55, "#b97e3b");
    grad.addColorStop(1, "#7c4a1d");
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(8, 14);
    ctx.lineTo(54, 14);
    ctx.quadraticCurveTo(48, 42, 41, 63);
    ctx.lineTo(21, 63);
    ctx.quadraticCurveTo(14, 42, 8, 14);
    ctx.closePath();
    ctx.fill();

    // Crosshatch bamboo weave
    ctx.strokeStyle = "rgba(78, 42, 16, 0.72)";
    ctx.lineWidth = 2;
    for (let y = 22; y <= 56; y += 8.5) {
      const inset = (y - 14) * 0.22;
      ctx.beginPath();
      ctx.moveTo(10 + inset, y);
      ctx.lineTo(52 - inset, y);
      ctx.stroke();
    }
    for (let x = 14; x <= 48; x += 7) {
      ctx.beginPath();
      ctx.moveTo(x, 16);
      ctx.lineTo(31 + (x - 31) * 0.48, 62);
      ctx.stroke();
    }

    // Thick woven rim
    ctx.fillStyle = "#8c5423";
    ctx.beginPath();
    ctx.roundRect(5, 9, 52, 9, 4.5);
    ctx.fill();

    // Vibrant orange Namlo carrying strap
    ctx.strokeStyle = "#e86a33";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(12, 15);
    ctx.quadraticCurveTo(2, 34, 15, 48);
    ctx.stroke();
  });

  // 2. Colorful Decorated Cycle Rickshaw (2-frame spinning spoked wheels)
  const drawRickshaw = (key: string, spokePhase: number): void => {
    createCanvas(scene, key, 122, 84, (ctx) => {
      // Decorative red & saffron curved canopy
      const canopyGrad = ctx.createLinearGradient(46, 8, 108, 48);
      canopyGrad.addColorStop(0, "#ef4444");
      canopyGrad.addColorStop(0.6, "#b91c1c");
      canopyGrad.addColorStop(1, "#7f1d1d");
      ctx.fillStyle = canopyGrad;
      ctx.beginPath();
      ctx.moveTo(46, 12);
      ctx.quadraticCurveTo(80, 6, 104, 14);
      ctx.lineTo(112, 48);
      ctx.lineTo(50, 48);
      ctx.closePath();
      ctx.fill();

      // Golden tassel trim & floral side accent
      ctx.fillStyle = "#facc15";
      ctx.beginPath();
      ctx.roundRect(45, 10, 60, 6, 3);
      ctx.fill();
      ctx.fillStyle = "#14b8a6";
      ctx.beginPath();
      ctx.arc(80, 29, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(80, 29, 3, 0, Math.PI * 2);
      ctx.fill();

      // Cushioned passenger carriage
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.roundRect(50, 46, 58, 18, 5);
      ctx.fill();
      ctx.fillStyle = "#0d9488";
      ctx.beginPath();
      ctx.roundRect(56, 49, 46, 8, 3);
      ctx.fill();

      // Chrome cycle frame, handlebars, & brass bell
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(24, 64);
      ctx.lineTo(36, 26);
      ctx.moveTo(29, 25);
      ctx.lineTo(44, 25);
      ctx.moveTo(32, 46);
      ctx.lineTo(56, 60);
      ctx.stroke();

      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(33, 21, 3.8, 0, Math.PI * 2);
      ctx.fill();

      // Spoked wheels
      const drawWheel = (wx: number, wy: number, r: number): void => {
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(wx, wy, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(wx, wy, r - 3.5, 0, Math.PI * 2);
        ctx.stroke();

        for (let i = 0; i < 4; i += 1) {
          const ang = spokePhase + (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(wx - Math.cos(ang) * (r - 4), wy - Math.sin(ang) * (r - 4));
          ctx.lineTo(wx + Math.cos(ang) * (r - 4), wy + Math.sin(ang) * (r - 4));
          ctx.stroke();
        }
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath();
        ctx.arc(wx, wy, 2.8, 0, Math.PI * 2);
        ctx.fill();
      };

      drawWheel(24, 65, 16);
      drawWheel(92, 65, 17);
    });
  };
  drawRickshaw(TEXTURE_KEYS.obsRickshaw0, 0);
  drawRickshaw(TEXTURE_KEYS.obsRickshaw1, Math.PI / 8);

  // 3. Striped Kathmandu Road Barricade with glowing beacon
  createCanvas(scene, TEXTURE_KEYS.obsBarricade, 76, 64, (ctx) => {
    // Beacon glow
    const glow = ctx.createRadialGradient(38, 10, 2, 38, 10, 14);
    glow.addColorStop(0, "rgba(254, 240, 138, 0.95)");
    glow.addColorStop(1, "rgba(250, 204, 21, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(38, 10, 14, 0, Math.PI * 2);
    ctx.fill();

    // Steel legs
    ctx.fillStyle = "#475569";
    ctx.fillRect(12, 16, 7, 46);
    ctx.fillRect(57, 16, 7, 46);
    ctx.fillRect(6, 56, 19, 6);
    ctx.fillRect(51, 56, 19, 6);

    // Reflective striped boards
    const drawBoard = (by: number, bh: number): void => {
      ctx.fillStyle = "#e86a33";
      ctx.beginPath();
      ctx.roundRect(6, by, 64, bh, 3.5);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(17, by, 10, bh);
      ctx.fillRect(39, by, 10, bh);
      ctx.fillRect(60, by, 7, bh);
    };
    drawBoard(18, 16);
    drawBoard(38, 12);

    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.arc(38, 10, 5.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // 4. Sleeping Street Dog
  createCanvas(scene, TEXTURE_KEYS.obsDog, 72, 40, (ctx) => {
    const bodyGrad = ctx.createLinearGradient(10, 12, 60, 36);
    bodyGrad.addColorStop(0, "#f59e0b");
    bodyGrad.addColorStop(1, "#b45309");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(38, 27, 27, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.ellipse(36, 30, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head & floppy ear
    ctx.fillStyle = "#d97706";
    ctx.beginPath();
    ctx.arc(17, 25, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#78350f";
    ctx.beginPath();
    ctx.ellipse(21, 25, 4, 6.5, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(8, 27, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(12, 23);
    ctx.quadraticCurveTo(15, 25, 18, 23);
    ctx.stroke();

    // Curled tail
    ctx.strokeStyle = "#b45309";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(57, 25, 8.5, -0.6, 1.8);
    ctx.stroke();
  });

  // 5. Overhead Tangled Kathmandu Utility Wires
  createCanvas(scene, TEXTURE_KEYS.obsWire, 128, 72, (ctx) => {
    ctx.fillStyle = "#475569";
    ctx.fillRect(58, 0, 12, 22);
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(40, 15, 48, 6);

    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, 24);
    ctx.quadraticCurveTo(64, 68, 128, 24);
    ctx.stroke();

    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 34);
    ctx.quadraticCurveTo(64, 72, 128, 30);
    ctx.stroke();

    // Tangled cable coils
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(64, 48, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(56, 45, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(72, 45, 10, 0, Math.PI * 2);
    ctx.stroke();

    // High-visibility warning spheres
    ctx.fillStyle = "#e86a33";
    ctx.beginPath();
    ctx.arc(30, 44, 5.5, 0, Math.PI * 2);
    ctx.arc(98, 44, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#facc15";
    ctx.fillRect(58, 40, 12, 12);
  });

  // 6. Low-Flying Kathmandu Temple Pigeon (4-frame smooth wingbeat)
  const wingOffsets = [-16, -4, 14, -4];
  const pigeonKeys = [
    TEXTURE_KEYS.obsPigeon0,
    TEXTURE_KEYS.obsPigeon1,
    TEXTURE_KEYS.obsPigeon2,
    TEXTURE_KEYS.obsPigeon3,
  ];
  pigeonKeys.forEach((key, idx) => {
    const wy = wingOffsets[idx];
    createCanvas(scene, key, 62, 46, (ctx) => {
      // Smooth shaded body
      const bodyGrad = ctx.createLinearGradient(16, 16, 46, 32);
      bodyGrad.addColorStop(0, "#cbd5e1");
      bodyGrad.addColorStop(1, "#475569");
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(31, 24, 17, 8.5, -0.06, 0, Math.PI * 2);
      ctx.fill();

      // Iridescent teal neck sheen
      ctx.fillStyle = "#14b8a6";
      ctx.beginPath();
      ctx.arc(18, 20, 6.8, 0, Math.PI * 2);
      ctx.fill();

      // Head, beak & eye
      ctx.fillStyle = "#64748b";
      ctx.beginPath();
      ctx.arc(13, 17, 5.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.moveTo(3, 18);
      ctx.lineTo(9, 15);
      ctx.lineTo(9, 20);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(12, 16, 1.4, 0, Math.PI * 2);
      ctx.fill();

      // Tail feathers
      ctx.fillStyle = "#334155";
      ctx.beginPath();
      ctx.moveTo(44, 22);
      ctx.lineTo(60, 17);
      ctx.lineTo(57, 28);
      ctx.closePath();
      ctx.fill();

      // Sweeping illustrated wing
      ctx.fillStyle = "#f1f5f9";
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(22, 23);
      ctx.quadraticCurveTo(32, 20 + wy, 46, 20 + wy * 0.45);
      ctx.lineTo(39, 25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
  });
}

function drawCollectiblesCanvas(scene: Phaser.Scene): void {
  // 1. 3D-Effect Rotating Golden Mohar Coins (6 frames with metallic thickness & shine glint)
  const coinFrames: ReadonlyArray<{ key: string; scaleX: number; glintOffset: number }> = [
    { key: TEXTURE_KEYS.coinMohar0, scaleX: 1.0, glintOffset: -6 },
    { key: TEXTURE_KEYS.coinMohar1, scaleX: 0.78, glintOffset: -2 },
    { key: TEXTURE_KEYS.coinMohar2, scaleX: 0.42, glintOffset: 3 },
    { key: TEXTURE_KEYS.coinMohar3, scaleX: 0.16, glintOffset: 0 },
    { key: TEXTURE_KEYS.coinMohar4, scaleX: 0.42, glintOffset: -3 },
    { key: TEXTURE_KEYS.coinMohar5, scaleX: 0.78, glintOffset: 4 },
  ];

  coinFrames.forEach(({ key, scaleX, glintOffset }) => {
    createCanvas(scene, key, 36, 36, (ctx) => {
      const cx = 18;
      const cy = 18;
      const rx = Math.max(2.5, 13 * scaleX);
      const ry = 13;

      // Subtle warm glow behind coin
      const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 17);
      glow.addColorStop(0, "rgba(253, 224, 71, 0.36)");
      glow.addColorStop(1, "rgba(253, 224, 71, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, 17, 0, Math.PI * 2);
      ctx.fill();

      // 3D metallic coin thickness edge
      ctx.fillStyle = "#b45309";
      ctx.beginPath();
      ctx.ellipse(cx + 2.2 * (1 - scaleX * 0.6), cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Main gleaming gold coin face
      const faceGrad = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
      faceGrad.addColorStop(0, "#fef9c3");
      faceGrad.addColorStop(0.45, "#fbbf24");
      faceGrad.addColorStop(1, "#d97706");
      ctx.fillStyle = faceGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Embossed Mohar inner mandala & shine glint
      if (scaleX > 0.35) {
        ctx.strokeStyle = "rgba(254, 243, 199, 0.9)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = "#b45309";
        ctx.beginPath();
        ctx.moveTo(cx, cy - 5.5);
        ctx.lineTo(cx + 4.5 * scaleX, cy);
        ctx.lineTo(cx, cy + 5.5);
        ctx.lineTo(cx - 4.5 * scaleX, cy);
        ctx.closePath();
        ctx.fill();

        // Diagonal specular shine glint
        ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
        ctx.beginPath();
        ctx.ellipse(cx + glintOffset * scaleX, cy - 4, 2.2 * scaleX, 5, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  });

  // 2. Steaming Momo Plate (2x Multiplier)
  createCanvas(scene, TEXTURE_KEYS.puMomo, 56, 56, (ctx) => {
    const aura = ctx.createRadialGradient(28, 28, 8, 28, 28, 27);
    aura.addColorStop(0, "rgba(251, 191, 36, 0.55)");
    aura.addColorStop(1, "rgba(251, 191, 36, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(28, 28, 27, 0, Math.PI * 2);
    ctx.fill();

    // Ceramic plate
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.ellipse(28, 35, 20, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#cbd5e1";
    ctx.beginPath();
    ctx.ellipse(28, 35, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Shaded pleated Momos
    const drawMomo = (mx: number, my: number): void => {
      const mGrad = ctx.createRadialGradient(mx - 2, my - 2, 1, mx, my, 8);
      mGrad.addColorStop(0, "#fffbeb");
      mGrad.addColorStop(1, "#e2c799");
      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.ellipse(mx, my, 7, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#b45309";
      ctx.lineWidth = 1;
      ctx.stroke();
    };
    drawMomo(19, 31);
    drawMomo(37, 31);
    drawMomo(28, 26);

    // Glossy red tomato achar bowl
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.arc(28, 35.5, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fca5a5";
    ctx.beginPath();
    ctx.arc(26.5, 34, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Curling steam wisps
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 1.8;
    [21, 28, 35].forEach((sx, idx) => {
      ctx.beginPath();
      ctx.moveTo(sx, 19);
      ctx.quadraticCurveTo(sx + (idx % 2 === 0 ? 3 : -3), 14, sx, 9);
      ctx.stroke();
    });
  });

  // 3. Glowing Masala Chiya Cup (Shield)
  createCanvas(scene, TEXTURE_KEYS.puChiya, 56, 56, (ctx) => {
    const aura = ctx.createRadialGradient(28, 28, 8, 28, 28, 27);
    aura.addColorStop(0, "rgba(56, 189, 248, 0.58)");
    aura.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(28, 28, 27, 0, Math.PI * 2);
    ctx.fill();

    // Cup handle
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(38, 31, 5.5, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();

    // Cup body
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.roundRect(16, 21, 22, 21, 5);
    ctx.fill();

    // Spiced milk tea gradient
    const teaGrad = ctx.createLinearGradient(18, 24, 36, 40);
    teaGrad.addColorStop(0, "#f59e0b");
    teaGrad.addColorStop(1, "#92400e");
    ctx.fillStyle = teaGrad;
    ctx.fillRect(18, 24, 18, 15);

    ctx.fillStyle = "#fef3c7";
    ctx.beginPath();
    ctx.ellipse(27, 24, 9, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Saucer
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.ellipse(27, 43, 15, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Steam
    ctx.strokeStyle = "rgba(224, 242, 254, 0.9)";
    ctx.lineWidth = 1.8;
    [23, 31].forEach((sx) => {
      ctx.beginPath();
      ctx.moveTo(sx, 17);
      ctx.quadraticCurveTo(sx + 3, 13, sx - 1, 9);
      ctx.stroke();
    });
  });

  // 4. Khukuri Magnet
  createCanvas(scene, TEXTURE_KEYS.puKhukuri, 56, 56, (ctx) => {
    const aura = ctx.createRadialGradient(28, 28, 8, 28, 28, 27);
    aura.addColorStop(0, "rgba(232, 106, 51, 0.58)");
    aura.addColorStop(1, "rgba(232, 106, 51, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(28, 28, 27, 0, Math.PI * 2);
    ctx.fill();

    // Metallic curved Khukuri blade
    const bladeGrad = ctx.createLinearGradient(14, 36, 44, 14);
    bladeGrad.addColorStop(0, "#94a3b8");
    bladeGrad.addColorStop(0.5, "#f8fafc");
    bladeGrad.addColorStop(1, "#cbd5e1");
    ctx.fillStyle = bladeGrad;
    ctx.beginPath();
    ctx.moveTo(16, 35);
    ctx.quadraticCurveTo(28, 22, 43, 16);
    ctx.quadraticCurveTo(40, 29, 23, 39);
    ctx.closePath();
    ctx.fill();

    // Carved handle & gold bolster
    ctx.fillStyle = "#451a03";
    ctx.beginPath();
    ctx.roundRect(10, 33, 12, 8, 3);
    ctx.fill();
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(19, 32, 4.5, 9);

    // Magnetic pole tip & energy waves
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.moveTo(37, 19);
    ctx.lineTo(43, 16);
    ctx.lineTo(40, 25);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(40, 19, 8, -1.2, 0.6);
    ctx.stroke();
  });
}

function drawShadowsAndParticles(scene: Phaser.Scene): void {
  // Soft elliptical ground drop-shadow for all entities
  createCanvas(scene, TEXTURE_KEYS.shadowBlob, 96, 28, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 4, w * 0.5, h * 0.5, w * 0.48);
    grad.addColorStop(0, "rgba(15, 23, 42, 0.58)");
    grad.addColorStop(0.65, "rgba(15, 23, 42, 0.25)");
    grad.addColorStop(1, "rgba(15, 23, 42, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.5, w * 0.48, h * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  createCanvas(scene, TEXTURE_KEYS.particleDust, 20, 20, (ctx) => {
    const grad = ctx.createRadialGradient(10, 10, 1, 10, 10, 9);
    grad.addColorStop(0, "rgba(255, 243, 214, 0.95)");
    grad.addColorStop(1, "rgba(255, 179, 71, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(10, 10, 9, 0, Math.PI * 2);
    ctx.fill();
  });

  createCanvas(scene, TEXTURE_KEYS.particleSpark, 18, 18, (ctx) => {
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.moveTo(9, 1);
    ctx.lineTo(11.5, 6.5);
    ctx.lineTo(17, 9);
    ctx.lineTo(11.5, 11.5);
    ctx.lineTo(9, 17);
    ctx.lineTo(6.5, 11.5);
    ctx.lineTo(1, 9);
    ctx.lineTo(6.5, 6.5);
    ctx.closePath();
    ctx.fill();
  });

  createCanvas(scene, TEXTURE_KEYS.particleShard, 18, 18, (ctx) => {
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.moveTo(3, 14);
    ctx.lineTo(9, 2);
    ctx.lineTo(15, 13);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.beginPath();
    ctx.moveTo(7, 11);
    ctx.lineTo(9, 5);
    ctx.lineTo(12, 11);
    ctx.closePath();
    ctx.fill();
  });

  createCanvas(scene, TEXTURE_KEYS.particleMote, 12, 12, (ctx) => {
    const grad = ctx.createRadialGradient(6, 6, 1, 6, 6, 5.5);
    grad.addColorStop(0, "rgba(255, 237, 160, 0.95)");
    grad.addColorStop(1, "rgba(255, 179, 71, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(6, 6, 5.5, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function generateAllTextures(scene: Phaser.Scene): void {
  const runKeys = [
    TEXTURE_KEYS.runnerRun0,
    TEXTURE_KEYS.runnerRun1,
    TEXTURE_KEYS.runnerRun2,
    TEXTURE_KEYS.runnerRun3,
    TEXTURE_KEYS.runnerRun4,
    TEXTURE_KEYS.runnerRun5,
    TEXTURE_KEYS.runnerRun6,
    TEXTURE_KEYS.runnerRun7,
  ];
  runKeys.forEach((key, idx) => {
    const phase = (idx / runKeys.length) * Math.PI * 2;
    drawArticulatedRunnerFrame(scene, key, phase, "run");
  });

  drawArticulatedRunnerFrame(scene, TEXTURE_KEYS.runnerJump, 0.6, "jump");
  drawRunnerSlideCanvas(scene);
  drawArticulatedRunnerFrame(scene, TEXTURE_KEYS.runnerHit, 0, "hit");

  drawSunsetSkyAndSun(scene);
  drawHimalayasCanvas(scene);
  drawSwayambhunathCanvas(scene);
  drawNewariStreetCanvas(scene);
  drawRoadCanvas(scene);
  drawObstaclesCanvas(scene);
  drawCollectiblesCanvas(scene);
  drawShadowsAndParticles(scene);
}
