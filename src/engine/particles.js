import {
  COMBO_CONFIG,
  CROW_CONFIG,
  LOGICAL_WIDTH,
  LOGICAL_HEIGHT,
  PLAYER_CONFIG,
  SEASON_PARTICLE_CONFIG,
} from '../config.js';

/**
 * 차세대 2D 대기광(God-rays), 다층 심도 파티클(원경·중경·전경 보케),
 * 플라즈마 나선 사자후 광선, 수묵·금박 콤보 숫자, 합동기 시네마틱 참격 통합 이펙트 엔진
 */
export class EffectsManager {
  constructor() {
    this.particles = [];
    this.beams = [];
    this.shockwaves = [];
    this.feathers = [];
    this.callouts = [];
    this.petals = [];
    this.bokehForeground = [];
    this.season = 'spring';
    this.shakeMagnitude = 0;
    this.shakeDuration = 0;
    this.shakeTimer = 0;

    this.flashAlpha = 0;
    this.flashTimer = 0;
    this.flashDuration = 0.14;

    this.comboCount = 0;
    this.comboPopTimer = 0;
    this.comboHoldTimer = 0;

    this.ultimateTimer = 0;
    this.ultimateDuration = 1.35;
    this.ultimateOrigin = { x: LOGICAL_WIDTH * 0.5, y: LOGICAL_HEIGHT * 0.55 };
    this.ultimateTarget = { x: LOGICAL_WIDTH * 0.5, y: 204 };

    this._initPetals('spring');
  }

  setSeason(season = 'spring') {
    if (this.season === season && this.petals.length > 0) return;
    this.season = season;
    this._initPetals(season);
  }

  _initPetals(season = 'spring') {
    const cfg = SEASON_PARTICLE_CONFIG[season] || SEASON_PARTICLE_CONFIG.spring;
    this.petals = [];
    this.bokehForeground = [];
    const isSummer = season === 'summer';
    const isAutumn = season === 'autumn';
    const isWinter = season === 'winter';

    // 중경·원경 계절 파티클
    for (let i = 0; i < cfg.count; i += 1) {
      const depth = 0.55 + Math.random() * 0.65;
      this.petals.push({
        x: Math.random() * LOGICAL_WIDTH,
        y: Math.random() * LOGICAL_HEIGHT,
        vx: (isSummer
          ? (Math.random() - 0.5) * 26
          : isWinter
            ? -36 - Math.random() * 44
            : isAutumn
              ? -32 - Math.random() * 30
              : -20 - Math.random() * 26) * depth,
        vy: (isSummer
          ? -(34 + Math.random() * 46)
          : isWinter
            ? 44 + Math.random() * 52
            : isAutumn
              ? 38 + Math.random() * 42
              : 30 + Math.random() * 38) * depth,
        size: (isSummer ? 3.5 + Math.random() * 3.8 : isWinter ? 4 + Math.random() * 4.5 : 5 + Math.random() * 6) * depth,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * (isAutumn ? 3.6 : 2.6),
        swayPhase: Math.random() * Math.PI * 2,
        alpha: 0.38 + Math.random() * 0.44,
        color: cfg.colors[i % cfg.colors.length],
        stroke: cfg.stroke,
      });
    }

    // 전경 심도(Depth-of-Field) 부드러운 보케 파티클 (카메라 앞을 빠르게 스침)
    for (let i = 0; i < 8; i += 1) {
      this.bokehForeground.push({
        x: Math.random() * LOGICAL_WIDTH,
        y: Math.random() * LOGICAL_HEIGHT,
        vx: isSummer ? (Math.random() - 0.5) * 35 : -55 - Math.random() * 45,
        vy: isSummer ? -(65 + Math.random() * 55) : 75 + Math.random() * 65,
        radius: 16 + Math.random() * 22,
        alpha: 0.08 + Math.random() * 0.1,
        color: cfg.colors[i % cfg.colors.length],
      });
    }
  }

  clearCombatEffects() {
    this.particles.length = 0;
    this.beams.length = 0;
    this.shockwaves.length = 0;
    this.feathers.length = 0;
    this.callouts.length = 0;
    this.shakeMagnitude = 0;
    this.shakeTimer = 0;
    this.flashAlpha = 0;
    this.flashTimer = 0;
    this.comboCount = 0;
    this.comboPopTimer = 0;
    this.comboHoldTimer = 0;
    this.ultimateTimer = 0;
  }

  triggerUltimateEffect({ playerX, playerY, bossX, bossY, durationSec = 1.35 }) {
    this.ultimateDuration = durationSec;
    this.ultimateTimer = durationSec;
    this.ultimateOrigin = { x: playerX, y: playerY };
    this.ultimateTarget = { x: bossX, y: bossY };
    this.triggerScreenFlash(0.68, 0.36);

    this.shockwaves.push({
      x: playerX,
      y: playerY,
      radius: 24,
      maxRadius: 360,
      life: 0.58,
      maxLife: 0.58,
      color: '#ffe066',
      ink: '#1a0e0a',
    });
    this.shockwaves.push({
      x: bossX,
      y: bossY,
      radius: 28,
      maxRadius: 270,
      life: 0.54,
      maxLife: 0.54,
      color: '#7ce8ff',
      ink: '#081830',
    });

    this.spawnHitBurst(bossX, bossY, '#ffe066', '#2b1e16');
    this.spawnHitBurst(bossX, bossY, '#7ce8ff', '#0e2544');
  }

  triggerCombo(count) {
    this.comboCount = count;
    this.comboPopTimer = COMBO_CONFIG.popDurationSec;
    this.comboHoldTimer = COMBO_CONFIG.holdDurationSec;
  }

  clearCombo() {
    this.comboCount = 0;
    this.comboPopTimer = 0;
    this.comboHoldTimer = 0;
  }

  triggerScreenFlash(alpha = 0.32, durationSec = 0.14) {
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
    this.flashDuration = durationSec;
    this.flashTimer = durationSec;
  }

  addShake(px, durationSec = 0.26) {
    this.shakeMagnitude = Math.max(this.shakeMagnitude, px);
    this.shakeDuration = Math.max(this.shakeDuration, durationSec);
    this.shakeTimer = Math.max(this.shakeTimer, durationSec);
  }

  getShakeOffset() {
    if (this.shakeTimer <= 0 || this.shakeMagnitude <= 0) {
      return { x: 0, y: 0 };
    }
    const ratio = this.shakeDuration > 0 ? this.shakeTimer / this.shakeDuration : 0;
    const amp = this.shakeMagnitude * ratio;
    return {
      x: (Math.random() * 2 - 1) * amp,
      y: (Math.random() * 2 - 1) * amp,
    };
  }

  spawnAbsorbBurst(x, y) {
    for (let i = 0; i < 10; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 170;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.8 + Math.random() * 3.4,
        life: 0.25 + Math.random() * 0.16,
        maxLife: 0.41,
        color: i % 2 === 0 ? '#fff9d6' : '#ffaa33',
        outline: '#3b120b',
        spark: i % 3 === 0,
      });
    }
  }

  spawnHitBurst(x, y, color = '#ff4772', darkOutline = '#2b101d') {
    for (let i = 0; i < 20; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 110 + Math.random() * 260;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3.2 + Math.random() * 4.5,
        life: 0.32 + Math.random() * 0.22,
        maxLife: 0.54,
        color,
        outline: darkOutline,
        spark: i % 2 === 0,
      });
    }
  }

  spawnFeatherImpact(x, y) {
    for (let i = 0; i < 11; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 95 + Math.random() * 185;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3.2 + Math.random() * 3.2,
        life: 0.26 + Math.random() * 0.16,
        maxLife: 0.42,
        color: i % 3 === 0 ? '#ffe07d' : '#1b1129',
        outline: '#ffd166',
        spark: true,
      });
    }
  }

  spawnCrowDashTrail(x, y) {
    for (let i = 0; i < 2; i += 1) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 34,
        vy: 30 + Math.random() * 45,
        size: 3.4 + Math.random() * 3.0,
        life: 0.26 + Math.random() * 0.14,
        maxLife: 0.4,
        color: i === 0 ? '#1b1129' : '#ffd166',
        outline: i === 0 ? '#ffd166' : '#2b1810',
        spark: i === 1,
      });
    }
  }

  spawnAbsorbSuctionParticle(playerX, playerY) {
    const a = Math.random() * Math.PI * 2;
    const r = PLAYER_CONFIG.absorbRadius * (0.85 + Math.random() * 0.25);
    const sx = playerX + Math.cos(a) * r;
    const sy = playerY + Math.sin(a) * r;
    const spd = 270 + Math.random() * 90;
    this.particles.push({
      x: sx,
      y: sy,
      vx: -Math.cos(a) * spd,
      vy: -Math.sin(a) * spd,
      size: 2.6 + Math.random() * 2.4,
      life: 0.22,
      maxLife: 0.22,
      color: '#ffe57f',
      outline: '#4a1c08',
      spark: true,
    });
  }

  spawnReflectBeam({ x, y, targetY, tier }) {
    this.beams.push({
      x,
      startY: y - 30,
      endY: Math.max(0, targetY),
      width: tier.beamWidth,
      life: tier.beamDurationMs / 1000,
      maxLife: tier.beamDurationMs / 1000,
      tier,
      seed: Math.random() * 10,
    });

    this.shockwaves.push({
      x,
      y: y - 18,
      radius: 26,
      maxRadius: 112 + tier.id * 50,
      life: 0.38,
      maxLife: 0.38,
      color: tier.colorMid,
      ink: tier.inkEdge,
    });

    this.shockwaves.push({
      x,
      y: Math.max(70, targetY),
      radius: 22,
      maxRadius: 96 + tier.id * 40,
      life: 0.36,
      maxLife: 0.36,
      color: tier.colorOuter,
      ink: tier.inkEdge,
    });

    // 사자후 발사구 상승 불꽃 스파크
    for (let i = 0; i < 12 + tier.id * 5; i += 1) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * tier.beamWidth * 0.8,
        y: y - 34,
        vx: (Math.random() - 0.5) * 140,
        vy: -(280 + Math.random() * 340),
        size: 3 + Math.random() * 3.5,
        life: 0.28 + Math.random() * 0.16,
        maxLife: 0.44,
        color: i % 2 === 0 ? '#ffffff' : tier.colorMid,
        outline: tier.inkEdge,
        spark: true,
      });
    }

    this.triggerScreenFlash(tier.flashAlpha ?? 0.3, 0.15);
    this.spawnCallout(x, y - 82, tier.label, '#fff7df', '#231008');
  }

  spawnCrowFeathers({ startX, startY, count, damage }) {
    for (let i = 0; i < count; i += 1) {
      const spread = (i - (count - 1) / 2) * 0.36;
      const launchAngle = -Math.PI / 2 + spread;
      this.feathers.push({
        x: startX,
        y: startY,
        vx: Math.cos(launchAngle) * CROW_CONFIG.featherSpeed * 0.72,
        vy: Math.sin(launchAngle) * CROW_CONFIG.featherSpeed * 0.72,
        damage,
        life: 2.5,
        trail: [],
      });
    }
  }

  spawnCallout(x, y, text, color = '#fff7df', stroke = '#1a0e0a') {
    this.callouts.push({
      x,
      y,
      text,
      color,
      stroke,
      life: 0.88,
      maxLife: 0.88,
    });
  }

  update(dt, boss, { onFeatherHit } = {}) {
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer === 0) {
        this.shakeMagnitude = 0;
        this.shakeDuration = 0;
      }
    }

    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
      if (this.flashTimer === 0) this.flashAlpha = 0;
    }

    if (this.comboPopTimer > 0) {
      this.comboPopTimer = Math.max(0, this.comboPopTimer - dt);
    }
    if (this.comboHoldTimer > 0) {
      this.comboHoldTimer = Math.max(0, this.comboHoldTimer - dt);
      if (this.comboHoldTimer === 0) {
        this.comboCount = 0;
      }
    }
    if (this.ultimateTimer > 0) {
      this.ultimateTimer = Math.max(0, this.ultimateTimer - dt);
    }

    const isSummer = this.season === 'summer';
    for (let i = 0; i < this.petals.length; i += 1) {
      const p = this.petals[i];
      p.swayPhase += dt * (isSummer ? 3.2 : 2.2);
      p.x += (p.vx + Math.sin(p.swayPhase) * (isSummer ? 14 : 22)) * dt;
      p.y += p.vy * dt;
      p.rot += p.rotSpeed * dt;

      if (isSummer) {
        if (p.y < -18) {
          p.y = LOGICAL_HEIGHT + 18;
          p.x = Math.random() * LOGICAL_WIDTH;
        }
        if (p.x < -18) p.x = LOGICAL_WIDTH + 18;
        if (p.x > LOGICAL_WIDTH + 18) p.x = -18;
      } else {
        if (p.y > LOGICAL_HEIGHT + 18) {
          p.y = -18;
          p.x = Math.random() * LOGICAL_WIDTH;
        }
        if (p.x < -18) p.x = LOGICAL_WIDTH + 18;
      }
    }

    // 전경 보케 파티클 이동
    for (let i = 0; i < this.bokehForeground.length; i += 1) {
      const b = this.bokehForeground[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (isSummer) {
        if (b.y < -50) {
          b.y = LOGICAL_HEIGHT + 50;
          b.x = Math.random() * LOGICAL_WIDTH;
        }
      } else {
        if (b.y > LOGICAL_HEIGHT + 50) {
          b.y = -50;
          b.x = Math.random() * LOGICAL_WIDTH;
        }
        if (b.x < -50) b.x = LOGICAL_WIDTH + 50;
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }

    for (let i = this.beams.length - 1; i >= 0; i -= 1) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) this.beams.splice(i, 1);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i -= 1) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const progress = 1 - s.life / s.maxLife;
      s.radius = 20 + (s.maxRadius - 20) * (1 - (1 - progress) * (1 - progress));
    }

    for (let i = this.feathers.length - 1; i >= 0; i -= 1) {
      const f = this.feathers[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.feathers.splice(i, 1);
        continue;
      }

      if (boss && boss.hp > 0) {
        const dx = boss.x - f.x;
        const dy = boss.y - f.y;
        const dist = Math.hypot(dx, dy) || 1;
        const desiredVx = (dx / dist) * CROW_CONFIG.featherSpeed;
        const desiredVy = (dy / dist) * CROW_CONFIG.featherSpeed;
        const blend = Math.min(1, dt * CROW_CONFIG.featherTurnRate);
        f.vx += (desiredVx - f.vx) * blend;
        f.vy += (desiredVy - f.vy) * blend;

        if (dist <= boss.hitRadius + CROW_CONFIG.featherRadius) {
          this.spawnFeatherImpact(f.x, f.y);
          onFeatherHit?.(f);
          this.feathers.splice(i, 1);
          continue;
        }
      }

      f.trail.push({ x: f.x, y: f.y });
      if (f.trail.length > 9) f.trail.shift();

      f.x += f.vx * dt;
      f.y += f.vy * dt;
    }

    for (let i = this.callouts.length - 1; i >= 0; i -= 1) {
      const c = this.callouts[i];
      c.life -= dt;
      c.y -= 36 * dt;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }
  }

  /**
   * 실시간 계절별 빛내림(God-rays) + 시네마틱 엣지 비네팅
   */
  renderAtmosphericLighting(ctx, time) {
    ctx.save();

    // 1) 사선 빛내림 광선(God-rays)
    ctx.globalCompositeOperation = 'lighter';
    const rayColor =
      this.season === 'summer'
        ? 'rgba(255, 224, 130, 0.11)'
        : this.season === 'autumn'
          ? 'rgba(255, 178, 108, 0.1)'
          : this.season === 'winter'
            ? 'rgba(176, 232, 255, 0.1)'
            : 'rgba(255, 238, 210, 0.09)';

    for (let i = 0; i < 3; i += 1) {
      const sway = Math.sin(time * 0.45 + i * 2.1) * 28;
      const topX = 95 + i * 165 + sway;
      const grad = ctx.createLinearGradient(topX, 0, topX - 120, LOGICAL_HEIGHT * 0.72);
      grad.addColorStop(0, rayColor);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(topX - 28, 0);
      ctx.lineTo(topX + 46, 0);
      ctx.lineTo(topX - 40, LOGICAL_HEIGHT * 0.72);
      ctx.lineTo(topX - 170, LOGICAL_HEIGHT * 0.72);
      ctx.closePath();
      ctx.fill();
    }

    // 2) 전경 심도 보케 (out-of-focus)
    for (let i = 0; i < this.bokehForeground.length; i += 1) {
      const b = this.bokehForeground[i];
      const grad = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, b.radius);
      grad.addColorStop(0, b.color);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.globalAlpha = b.alpha;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3) 은은한 상·하단 수묵 시네마틱 프레임 비네팅 (HUD·캐릭터 대비 향상)
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    const topV = ctx.createLinearGradient(0, 0, 0, 150);
    topV.addColorStop(0, 'rgba(12, 10, 14, 0.42)');
    topV.addColorStop(1, 'rgba(12, 10, 14, 0)');
    ctx.fillStyle = topV;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, 150);

    const botV = ctx.createLinearGradient(0, LOGICAL_HEIGHT - 165, 0, LOGICAL_HEIGHT);
    botV.addColorStop(0, 'rgba(12, 10, 14, 0)');
    botV.addColorStop(1, 'rgba(12, 10, 14, 0.44)');
    ctx.fillStyle = botV;
    ctx.fillRect(0, LOGICAL_HEIGHT - 165, LOGICAL_WIDTH, 165);

    ctx.restore();
  }

  renderPetals(ctx) {
    ctx.save();
    for (let i = 0; i < this.petals.length; i += 1) {
      const p = this.petals[i];
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.stroke;
      ctx.lineWidth = 0.85;

      if (this.season === 'summer') {
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.6, 0);
        ctx.lineTo(0, p.size);
        ctx.lineTo(-p.size * 0.6, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (this.season === 'autumn') {
        const s = p.size;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.35, -s * 0.3);
        ctx.lineTo(s * 0.95, -s * 0.15);
        ctx.lineTo(s * 0.35, s * 0.25);
        ctx.lineTo(0, s * 0.78);
        ctx.lineTo(-s * 0.35, s * 0.25);
        ctx.lineTo(-s * 0.95, -s * 0.15);
        ctx.lineTo(-s * 0.35, -s * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (this.season === 'winter') {
        const s = p.size;
        ctx.strokeStyle = p.stroke;
        ctx.lineWidth = 1.5;
        for (let k = 0; k < 3; k += 1) {
          ctx.rotate(Math.PI / 3);
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.lineTo(0, s);
          ctx.stroke();
        }
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.32, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.54, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  renderTitleAtmosphere(ctx, time) {
    ctx.save();
    // 상·하단 시네마틱 먹빛 비네팅 (중앙 키비주얼 사자·까마귀는 투명하게 보존)
    const topVig = ctx.createLinearGradient(0, 0, 0, 270);
    topVig.addColorStop(0, 'rgba(10, 9, 12, 0.84)');
    topVig.addColorStop(0.62, 'rgba(10, 9, 12, 0.34)');
    topVig.addColorStop(1, 'rgba(10, 9, 12, 0)');
    ctx.fillStyle = topVig;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, 270);

    const botVig = ctx.createLinearGradient(0, LOGICAL_HEIGHT - 230, 0, LOGICAL_HEIGHT);
    botVig.addColorStop(0, 'rgba(10, 9, 12, 0)');
    botVig.addColorStop(0.55, 'rgba(10, 9, 12, 0.44)');
    botVig.addColorStop(1, 'rgba(10, 9, 12, 0.86)');
    ctx.fillStyle = botVig;
    ctx.fillRect(0, LOGICAL_HEIGHT - 230, LOGICAL_WIDTH, 230);

    // 대각선 빛내림 광선
    ctx.globalCompositeOperation = 'lighter';
    const ray = ctx.createLinearGradient(LOGICAL_WIDTH * 0.72, 0, LOGICAL_WIDTH * 0.2, LOGICAL_HEIGHT * 0.75);
    ray.addColorStop(0, `rgba(255, 224, 146, ${0.12 + Math.sin(time * 0.8) * 0.04})`);
    ray.addColorStop(1, 'rgba(255, 224, 146, 0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(LOGICAL_WIDTH * 0.55, 0);
    ctx.lineTo(LOGICAL_WIDTH * 0.92, 0);
    ctx.lineTo(LOGICAL_WIDTH * 0.38, LOGICAL_HEIGHT * 0.75);
    ctx.lineTo(LOGICAL_WIDTH * 0.05, LOGICAL_HEIGHT * 0.75);
    ctx.closePath();
    ctx.fill();

    // 떠다니는 금빛 불티·꽃잎·눈송이
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 24; i += 1) {
      const seed = i * 37.3;
      const x =
        (((seed * 19 + time * (i % 2 === 0 ? 18 : -16)) % (LOGICAL_WIDTH + 40)) + LOGICAL_WIDTH + 40) %
          (LOGICAL_WIDTH + 40) -
        20;
      const y =
        (((seed * 29 + time * (i % 3 === 0 ? -32 : 22)) % (LOGICAL_HEIGHT + 40)) + LOGICAL_HEIGHT + 40) %
          (LOGICAL_HEIGHT + 40) -
        20;
      const alpha = 0.28 + 0.45 * Math.sin(time * 2.2 + seed);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 1.2 + seed);
      ctx.globalAlpha = Math.max(0.12, alpha);

      if (i % 4 === 0) {
        ctx.fillStyle = '#ffe082';
        ctx.beginPath();
        ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (i % 4 === 1) {
        ctx.fillStyle = '#ffb8d4';
        ctx.beginPath();
        ctx.ellipse(0, 0, 4.8, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (i % 4 === 2) {
        ctx.fillStyle = '#e86a24';
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.2, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#d8f4ff';
        ctx.beginPath();
        ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  renderEndingAtmosphere(ctx, time) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const sunGlow = ctx.createRadialGradient(130, 140, 10, 130, 140, 340);
    sunGlow.addColorStop(0, `rgba(255, 244, 198, ${0.22 + Math.sin(time * 1.1) * 0.05})`);
    sunGlow.addColorStop(1, 'rgba(255, 244, 198, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 20; i += 1) {
      const seed = i * 41.7;
      const x =
        (((seed * 23 - time * 15) % (LOGICAL_WIDTH + 30)) + LOGICAL_WIDTH + 30) % (LOGICAL_WIDTH + 30) -
        15;
      const y =
        (((seed * 17 + time * 18) % (LOGICAL_HEIGHT + 30)) + LOGICAL_HEIGHT + 30) %
          (LOGICAL_HEIGHT + 30) -
        15;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 1.0 + seed);
      ctx.globalAlpha = 0.36 + 0.32 * Math.sin(time * 1.8 + seed);
      if (i % 2 === 0) {
        ctx.fillStyle = '#ffd1e3';
        ctx.beginPath();
        ctx.ellipse(0, 0, 4.8, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#fff3b8';
        ctx.beginPath();
        ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  renderAbsorbVortex(ctx, x, y, stack, time) {
    const r = PLAYER_CONFIG.absorbRadius;
    ctx.save();
    ctx.translate(x, y);

    // 내부 HDR 황금 흡입장
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createRadialGradient(0, 0, 12, 0, 0, r);
    grad.addColorStop(0, 'rgba(255, 232, 138, 0.36)');
    grad.addColorStop(0.65, 'rgba(240, 148, 42, 0.16)');
    grad.addColorStop(1, 'rgba(240, 148, 42, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 얇고 정교한 금박 마법진 링
    ctx.strokeStyle = 'rgba(20, 14, 12, 0.55)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    const spin = time * (2.6 + Math.min(stack, 10) * 0.25);
    ctx.strokeStyle = '#f5dfa0';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([22, 10]);
    ctx.lineDashOffset = -time * 115;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // 4방위 회전 다이아몬드 각인
    ctx.setLineDash([]);
    ctx.save();
    ctx.rotate(spin);
    ctx.fillStyle = '#ffe58f';
    ctx.strokeStyle = '#24140a';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 4; i += 1) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -r - 4);
      ctx.lineTo(4, -r);
      ctx.lineTo(0, -r + 4);
      ctx.lineTo(-4, -r);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // 회전 에너지 아크 3줄
    for (let i = 0; i < 3; i += 1) {
      const baseAngle = spin * 1.4 + (i * Math.PI * 2) / 3;
      ctx.strokeStyle = 'rgba(255, 206, 98, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.74, baseAngle, baseAngle + 0.9);
      ctx.stroke();
    }

    ctx.restore();
  }

  renderComboBadge(ctx, playerX, playerY) {
    if (this.comboCount <= 0 || this.comboHoldTimer <= 0) return;

    const popRatio = COMBO_CONFIG.popDurationSec > 0 ? this.comboPopTimer / COMBO_CONFIG.popDurationSec : 0;
    const scale = 1 + (COMBO_CONFIG.popScale - 1) * popRatio * popRatio;
    const alpha = Math.min(1, this.comboHoldTimer / 0.35);

    const bx = Math.min(LOGICAL_WIDTH - 46, Math.max(46, playerX + COMBO_CONFIG.offsetX));
    const by = Math.max(120, playerY + COMBO_CONFIG.offsetY);
    drawComboBadgeShape(ctx, bx, by, this.comboCount, scale, alpha);
  }

  renderBeamsAndEffects(ctx, time = 0) {
    ctx.save();

    // 충격파 링
    for (let i = 0; i < this.shockwaves.length; i += 1) {
      const s = this.shockwaves[i];
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = s.ink || '#1a0e0a';
      ctx.lineWidth = 4.5 + alpha * 3.5;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2.4 + alpha * 2.6;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 플라즈마 나선 사자후 광선
    for (let i = 0; i < this.beams.length; i += 1) {
      const b = this.beams[i];
      const ratio = Math.max(0, b.life / b.maxLife);
      drawReflectBeamShape(ctx, b.x, b.startY, b.endY, b.width, b.tier, ratio, time + b.seed);
    }

    // 까마귀 검은 깃털 추적 투사체
    for (let i = 0; i < this.feathers.length; i += 1) {
      const f = this.feathers[i];
      if (f.trail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let t = 1; t < f.trail.length; t += 1) {
          const r = t / f.trail.length;
          ctx.strokeStyle = 'rgba(20, 14, 30, 0.58)';
          ctx.lineWidth = 6 * r;
          ctx.beginPath();
          ctx.moveTo(f.trail[t - 1].x, f.trail[t - 1].y);
          ctx.lineTo(f.trail[t].x, f.trail[t].y);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(255, 214, 112, 0.85)';
          ctx.lineWidth = 2 * r;
          ctx.stroke();
        }
        ctx.restore();
      }

      const angle = Math.atan2(f.vy, f.vx);
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(angle);
      ctx.fillStyle = '#150d21';
      ctx.strokeStyle = '#f2cc72';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.quadraticCurveTo(3, -6.5, -14, -2);
      ctx.lineTo(-9, 0);
      ctx.lineTo(-14, 2);
      ctx.quadraticCurveTo(3, 6.5, 16, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 방향성 불꽃 스파크 & 입자
    for (let i = 0; i < this.particles.length; i += 1) {
      const p = this.particles[i];
      const alpha = Math.max(0, p.life / p.maxLife);
      const rad = p.size * (0.45 + alpha * 0.55);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.spark) {
        const ang = Math.atan2(p.vy, p.vx);
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, rad * 2.1, rad * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        if (p.outline) {
          ctx.fillStyle = p.outline;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad + 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 명조체 전투 콜아웃 텍스트
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < this.callouts.length; i += 1) {
      const c = this.callouts[i];
      const alpha = Math.min(1, (c.life / c.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 18px "Noto Serif KR", "Batang", serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = c.stroke || '#180c08';
      ctx.strokeText(c.text, c.x, c.y);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }

    // 순간 화면 섬광
    if (this.flashTimer > 0 && this.flashAlpha > 0) {
      const ratio = this.flashDuration > 0 ? this.flashTimer / this.flashDuration : 0;
      ctx.save();
      ctx.globalAlpha = this.flashAlpha * ratio;
      const fg = ctx.createRadialGradient(
        LOGICAL_WIDTH * 0.5,
        LOGICAL_HEIGHT * 0.5,
        40,
        LOGICAL_WIDTH * 0.5,
        LOGICAL_HEIGHT * 0.5,
        LOGICAL_HEIGHT * 0.72
      );
      fg.addColorStop(0, '#ffffff');
      fg.addColorStop(0.55, this.ultimateTimer > 0 ? '#b8f3ff' : '#ffe599');
      fg.addColorStop(1, '#ffe066');
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      ctx.restore();
    }

    if (this.ultimateTimer > 0) {
      const progress = 1 - this.ultimateTimer / this.ultimateDuration;
      drawUltimateOverlay(ctx, LOGICAL_WIDTH, LOGICAL_HEIGHT, progress, this.ultimateTarget);
    }

    ctx.restore();
  }
}

/**
 * 시네마틱 애니메이션 컷인: '까마귀사자 합동기'
 */
export function drawUltimateOverlay(ctx, width, height, progress = 0.3, target = null) {
  const alpha = progress < 0.14 ? progress / 0.14 : progress > 0.76 ? (1 - progress) / 0.24 : 1;
  const cx = width * 0.5;
  const cy = height * 0.44;
  const tx = target ? target.x : cx;
  const ty = target ? target.y : height * 0.24;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  // 순간 수묵 화면 암전 (참격과 금박 글씨 극대화)
  ctx.fillStyle = `rgba(10, 9, 14, ${0.36 * (1 - progress * 0.55)})`;
  ctx.fillRect(0, 0, width, height);

  // 사자(황금) & 까마귀(빙청) 교차 초승달 참격
  const slashAlpha = Math.max(0, 1 - progress * 1.35);
  if (slashAlpha > 0) {
    ctx.save();
    ctx.globalAlpha = slashAlpha;

    // 1) 황금 사자 참격
    ctx.strokeStyle = '#240c04';
    ctx.lineWidth = 28;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(width * 0.08, height * 0.8);
    ctx.quadraticCurveTo(width * 0.34, height * 0.42, tx + 48, ty - 26);
    ctx.stroke();

    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#ff9f2e';
    ctx.lineWidth = 18;
    ctx.stroke();

    ctx.strokeStyle = '#fff5cc';
    ctx.lineWidth = 6;
    ctx.stroke();

    // 2) 청흑 까마귀 참격
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = '#071429';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.moveTo(width * 0.92, height * 0.8);
    ctx.quadraticCurveTo(width * 0.66, height * 0.42, tx - 48, ty - 26);
    ctx.stroke();

    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#4ad4ff';
    ctx.lineWidth = 16;
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();
  }

  // 중앙 먹빛·금선 붓글씨 띠 (사선 장식선 + 다이아몬드 시그니처)
  const bw = Math.min(width - 28, 380);
  const bh = 62;
  const scale = progress < 0.16 ? 1.12 - (progress / 0.16) * 0.12 : 1;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const barGrad = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
  barGrad.addColorStop(0, 'rgba(14, 12, 16, 0)');
  barGrad.addColorStop(0.14, 'rgba(14, 12, 16, 0.9)');
  barGrad.addColorStop(0.86, 'rgba(14, 12, 16, 0.9)');
  barGrad.addColorStop(1, 'rgba(14, 12, 16, 0)');
  ctx.fillStyle = barGrad;
  ctx.fillRect(-bw / 2, -bh / 2, bw, bh);

  // 상·하 1px 금박 헤어라인
  const lineGrad = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
  lineGrad.addColorStop(0, 'rgba(230, 195, 115, 0)');
  lineGrad.addColorStop(0.2, 'rgba(245, 223, 160, 0.95)');
  lineGrad.addColorStop(0.8, 'rgba(245, 223, 160, 0.95)');
  lineGrad.addColorStop(1, 'rgba(230, 195, 115, 0)');
  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-bw / 2, -bh / 2 + 2);
  ctx.lineTo(bw / 2, -bh / 2 + 2);
  ctx.moveTo(-bw / 2, bh / 2 - 2);
  ctx.lineTo(bw / 2, bh / 2 - 2);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 24px "Noto Serif KR", "Batang", serif';
  ctx.fillStyle = '#f8e6b5';
  ctx.fillText('까마귀사자 합동기', 0, 1);

  ctx.restore();
  ctx.restore();
}

/**
 * 둥근 박스 없이 공중에 또렷이 뜨는 수묵·금박 콤보 숫자 + 주홍 낙관 점
 */
export function drawComboBadgeShape(ctx, x, y, count, scale = 1, alpha = 1) {
  const isHigh = count >= 8;
  const isMid = count >= 4;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  // 은은한 먹빛 배면 후광 (박스 없이 글자만 선명히 띄움)
  const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
  halo.addColorStop(0, 'rgba(14, 12, 16, 0.62)');
  halo.addColorStop(1, 'rgba(14, 12, 16, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();

  // 작은 주홍 낙관 마름모
  ctx.fillStyle = isHigh ? '#e0314b' : '#c8963e';
  ctx.beginPath();
  ctx.moveTo(-22, -4);
  ctx.lineTo(-18, 0);
  ctx.lineTo(-22, 4);
  ctx.lineTo(-26, 0);
  ctx.closePath();
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 23px "Noto Serif KR", "Batang", serif';
  ctx.lineWidth = 4.2;
  ctx.strokeStyle = '#120d0c';
  ctx.strokeText(`×${count}`, 4, 0);
  ctx.fillStyle = isHigh ? '#ffdf85' : isMid ? '#f5cf78' : '#faf2df';
  ctx.fillText(`×${count}`, 4, 0);

  ctx.restore();
}

/**
 * 플라즈마 나선 리본 + HDR Bloom 사자후 반사 광선 (직사각형 fillRect 대체)
 */
export function drawReflectBeamShape(ctx, x, startY, endY, width, tier, ratio = 1, time = 0) {
  const curW = width * (0.42 + ratio * 0.58);
  const height = Math.max(16, startY - endY);
  const topW = curW * 0.72;

  ctx.save();

  // 1) 부드러운 HDR 외곽 광륜 (가산 혼합)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = ratio * 0.45;
  const glowGrad = ctx.createLinearGradient(x - curW * 1.15, 0, x + curW * 1.15, 0);
  glowGrad.addColorStop(0, 'rgba(255, 120, 30, 0)');
  glowGrad.addColorStop(0.5, tier.colorOuter);
  glowGrad.addColorStop(1, 'rgba(255, 120, 30, 0)');
  ctx.fillStyle = glowGrad;
  ctx.fillRect(x - curW * 1.15, endY, curW * 2.3, height);
  ctx.restore();

  // 2) 테이퍼드(발사구에서 넓고 위로 뻗는) 먹선 대비 + 3중 플라즈마 기둥
  const drawTapered = (botHalf, topHalf, fill, alpha) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x - botHalf, startY);
    ctx.lineTo(x - topHalf, endY);
    ctx.lineTo(x + topHalf, endY);
    ctx.lineTo(x + botHalf, startY);
    ctx.closePath();
    ctx.fill();
  };

  drawTapered(curW * 0.62 + 2.5, topW * 0.62 + 2.5, tier.inkEdge || '#260b04', ratio * 0.52);
  drawTapered(curW * 0.56, topW * 0.56, tier.colorOuter, ratio * 0.85);
  drawTapered(curW * 0.36, topW * 0.36, tier.colorMid, ratio * 0.96);
  drawTapered(curW * 0.17, topW * 0.17, tier.colorCore, ratio);

  // 3) 광선을 감싸고 치솟는 이중 나선 화염 리본
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = ratio * 0.85;
  const segments = 16;
  for (let helix = 0; helix < 2; helix += 1) {
    const phaseOff = helix * Math.PI;
    ctx.strokeStyle = helix === 0 ? '#fff6cc' : tier.colorMid;
    ctx.lineWidth = Math.max(2, curW * 0.08);
    ctx.beginPath();
    for (let s = 0; s <= segments; s += 1) {
      const f = s / segments;
      const py = startY - f * height;
      const amp = (curW * 0.48) * (1 - f * 0.25);
      const px = x + Math.sin(f * Math.PI * 4.5 - time * 24 + phaseOff) * amp;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // 4) 발사구 & 착탄구 백열 에너지 코어 플레어
  const flareGrad = ctx.createRadialGradient(x, startY, 2, x, startY, curW * 1.15);
  flareGrad.addColorStop(0, '#ffffff');
  flareGrad.addColorStop(0.42, tier.colorMid);
  flareGrad.addColorStop(1, 'rgba(242, 106, 27, 0)');
  ctx.fillStyle = flareGrad;
  ctx.beginPath();
  ctx.arc(x, startY, curW * 1.15, 0, Math.PI * 2);
  ctx.fill();

  const hitFlare = ctx.createRadialGradient(x, endY + 12, 2, x, endY + 12, curW * 0.85);
  hitFlare.addColorStop(0, '#ffffff');
  hitFlare.addColorStop(0.5, tier.colorMid);
  hitFlare.addColorStop(1, 'rgba(255, 160, 48, 0)');
  ctx.fillStyle = hitFlare;
  ctx.beginPath();
  ctx.arc(x, endY + 12, curW * 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}
