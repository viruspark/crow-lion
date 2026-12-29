import {
  CROW_CONFIG,
  LOGICAL_WIDTH,
  LOGICAL_HEIGHT,
  PLAYER_CONFIG,
  SPRING_PALETTE,
} from '../config.js';

/**
 * 파티클, 흡수 소용돌이, 사자후 반사 광선, 까마귀 유도 깃털, 벚꽃잎, 화면 흔들림 통합 이펙트 관리자
 */
export class EffectsManager {
  constructor() {
    this.particles = [];
    this.beams = [];
    this.shockwaves = [];
    this.feathers = [];
    this.callouts = [];
    this.petals = [];
    this.shakeMagnitude = 0;
    this.shakeDuration = 0;
    this.shakeTimer = 0;
    this._initPetals();
  }

  _initPetals() {
    this.petals = [];
    for (let i = 0; i < 28; i += 1) {
      this.petals.push({
        x: Math.random() * LOGICAL_WIDTH,
        y: Math.random() * LOGICAL_HEIGHT,
        vx: -18 - Math.random() * 24,
        vy: 28 + Math.random() * 34,
        size: 5 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 2.4,
        swayPhase: Math.random() * Math.PI * 2,
        alpha: 0.25 + Math.random() * 0.45,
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
  }

  addShake(px, durationSec = 0.24) {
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
    for (let i = 0; i < 8; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 140;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + Math.random() * 3.5,
        life: 0.28 + Math.random() * 0.16,
        maxLife: 0.44,
        color: i % 2 === 0 ? '#fff6bd' : '#ff9f2e',
        additive: true,
      });
    }
  }

  spawnHitBurst(x, y, color = '#ff4f79') {
    for (let i = 0; i < 16; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 220;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3.5 + Math.random() * 4.5,
        life: 0.35 + Math.random() * 0.2,
        maxLife: 0.55,
        color,
        additive: true,
      });
    }
  }

  spawnAbsorbSuctionParticle(playerX, playerY) {
    const a = Math.random() * Math.PI * 2;
    const r = PLAYER_CONFIG.absorbRadius * (0.85 + Math.random() * 0.25);
    const sx = playerX + Math.cos(a) * r;
    const sy = playerY + Math.sin(a) * r;
    const spd = 230 + Math.random() * 90;
    this.particles.push({
      x: sx,
      y: sy,
      vx: -Math.cos(a) * spd,
      vy: -Math.sin(a) * spd,
      size: 2.5 + Math.random() * 2.5,
      life: 0.24,
      maxLife: 0.24,
      color: '#ffe082',
      additive: true,
    });
  }

  spawnReflectBeam({ x, y, targetY, tier }) {
    this.beams.push({
      x,
      startY: y - 24,
      endY: Math.max(0, targetY),
      width: tier.beamWidth,
      life: tier.beamDurationMs / 1000,
      maxLife: tier.beamDurationMs / 1000,
      tier,
    });

    this.shockwaves.push({
      x,
      y: y - 16,
      radius: 22,
      maxRadius: 90 + tier.id * 42,
      life: 0.34,
      maxLife: 0.34,
      color: tier.colorMid,
    });

    this.shockwaves.push({
      x,
      y: Math.max(60, targetY),
      radius: 18,
      maxRadius: 72 + tier.id * 34,
      life: 0.32,
      maxLife: 0.32,
      color: tier.colorOuter,
    });

    this.spawnCallout(x, y - 62, tier.label, tier.colorMid);
  }

  spawnCrowFeathers({ startX, startY, count, damage }) {
    for (let i = 0; i < count; i += 1) {
      const spread = (i - (count - 1) / 2) * 0.34;
      const launchAngle = -Math.PI / 2 + spread;
      this.feathers.push({
        x: startX,
        y: startY,
        vx: Math.cos(launchAngle) * CROW_CONFIG.featherSpeed * 0.72,
        vy: Math.sin(launchAngle) * CROW_CONFIG.featherSpeed * 0.72,
        damage,
        life: 2.4,
        trail: [],
      });
    }
  }

  spawnCallout(x, y, text, color = '#ffe58f') {
    this.callouts.push({
      x,
      y,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  update(dt, boss, { onFeatherHit } = {}) {
    // 화면 흔들림 감쇠
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer === 0) {
        this.shakeMagnitude = 0;
        this.shakeDuration = 0;
      }
    }

    // 배경 벚꽃잎
    for (let i = 0; i < this.petals.length; i += 1) {
      const p = this.petals[i];
      p.swayPhase += dt * 2.1;
      p.x += (p.vx + Math.sin(p.swayPhase) * 18) * dt;
      p.y += p.vy * dt;
      p.rot += p.rotSpeed * dt;
      if (p.y > LOGICAL_HEIGHT + 16) {
        p.y = -16;
        p.x = Math.random() * LOGICAL_WIDTH;
      }
      if (p.x < -16) {
        p.x = LOGICAL_WIDTH + 16;
      }
    }

    // 일반 파티클
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
    }

    // 사자후 광선
    for (let i = this.beams.length - 1; i >= 0; i -= 1) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) this.beams.splice(i, 1);
    }

    // 충격파 링
    for (let i = this.shockwaves.length - 1; i >= 0; i -= 1) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const progress = 1 - s.life / s.maxLife;
      s.radius = 18 + (s.maxRadius - 18) * (1 - (1 - progress) * (1 - progress));
    }

    // 까마귀 유도 깃털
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
          this.spawnHitBurst(f.x, f.y, '#ffd166');
          onFeatherHit?.(f);
          this.feathers.splice(i, 1);
          continue;
        }
      }

      f.trail.push({ x: f.x, y: f.y });
      if (f.trail.length > 7) f.trail.shift();

      f.x += f.vx * dt;
      f.y += f.vy * dt;
    }

    // 전투 콜아웃 텍스트
    for (let i = this.callouts.length - 1; i >= 0; i -= 1) {
      const c = this.callouts[i];
      c.life -= dt;
      c.y -= 36 * dt;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }
  }

  renderPetals(ctx) {
    ctx.save();
    for (let i = 0; i < this.petals.length; i += 1) {
      const p = this.petals[i];
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = i % 3 === 0 ? SPRING_PALETTE.sakuraLight : SPRING_PALETTE.sakuraPink;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  renderAbsorbVortex(ctx, x, y, stack, time) {
    const r = PLAYER_CONFIG.absorbRadius;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalCompositeOperation = 'lighter';

    // 외곽 흡수 영역 글로우
    const grad = ctx.createRadialGradient(0, 0, 12, 0, 0, r);
    grad.addColorStop(0, 'rgba(255, 240, 160, 0.35)');
    grad.addColorStop(0.6, 'rgba(255, 179, 56, 0.16)');
    grad.addColorStop(1, 'rgba(255, 120, 30, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // 회전하는 황금 소용돌이 링 2겹
    const spinSpeed = 3.2 + Math.min(stack, 10) * 0.35;
    ctx.strokeStyle = 'rgba(255, 214, 102, 0.82)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([18, 12]);
    ctx.lineDashOffset = -time * 95;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 245, 196, 0.72)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 16]);
    ctx.lineDashOffset = time * 120;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
    ctx.stroke();

    // 소용돌이 호 3줄
    ctx.setLineDash([]);
    for (let i = 0; i < 3; i += 1) {
      const baseAngle = time * spinSpeed + (i * Math.PI * 2) / 3;
      ctx.strokeStyle = 'rgba(255, 200, 92, 0.55)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, baseAngle, baseAngle + 0.85);
      ctx.stroke();
    }

    ctx.restore();
  }

  renderBeamsAndEffects(ctx) {
    // 충격파 링
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < this.shockwaves.length; i += 1) {
      const s = this.shockwaves[i];
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = 3 + alpha * 4;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 사자후 반사 광선 (가산 혼합 3중 코어 빔)
    for (let i = 0; i < this.beams.length; i += 1) {
      const b = this.beams[i];
      const ratio = Math.max(0, b.life / b.maxLife);
      drawReflectBeamShape(ctx, b.x, b.startY, b.endY, b.width, b.tier, ratio);
    }

    // 까마귀 유도 깃털
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < this.feathers.length; i += 1) {
      const f = this.feathers[i];
      // 황금빛 궤적
      if (f.trail.length > 1) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 214, 102, 0.55)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let t = 0; t < f.trail.length; t += 1) {
          const pt = f.trail[t];
          if (t === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
        ctx.restore();
      }

      const angle = Math.atan2(f.vy, f.vx);
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(angle);
      ctx.fillStyle = '#1b1129';
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.quadraticCurveTo(2, -6, -12, -2);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-12, 2);
      ctx.quadraticCurveTo(2, 6, 13, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 일반 파티클
    for (let i = 0; i < this.particles.length; i += 1) {
      const p = this.particles[i];
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      if (p.additive) ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + alpha * 0.6), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 콜아웃 텍스트
    ctx.globalCompositeOperation = 'source-over';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < this.callouts.length; i += 1) {
      const c = this.callouts[i];
      const alpha = Math.min(1, (c.life / c.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 18px "Pretendard", "Noto Sans KR", sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(26, 14, 38, 0.9)';
      ctx.strokeText(c.text, c.x, c.y);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }
    ctx.restore();
  }
}

export function drawReflectBeamShape(ctx, x, startY, endY, width, tier, ratio = 1) {
  const curW = width * (0.35 + ratio * 0.65);
  const height = Math.max(10, startY - endY);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 외곽 글로우 빔
  ctx.globalAlpha = ratio * 0.55;
  ctx.fillStyle = tier.colorOuter;
  ctx.fillRect(x - curW * 0.72, endY, curW * 1.44, height);

  // 중간 황금 빔
  ctx.globalAlpha = ratio * 0.85;
  ctx.fillStyle = tier.colorMid;
  ctx.fillRect(x - curW * 0.42, endY, curW * 0.84, height);

  // 백열 코어 빔
  ctx.globalAlpha = ratio;
  ctx.fillStyle = tier.colorCore;
  ctx.fillRect(x - curW * 0.18, endY, curW * 0.36, height);

  // 발사구 & 착탄구 플레어
  const flareGrad = ctx.createRadialGradient(x, startY, 2, x, startY, curW * 0.95);
  flareGrad.addColorStop(0, '#ffffff');
  flareGrad.addColorStop(0.5, tier.colorMid);
  flareGrad.addColorStop(1, 'rgba(255, 120, 30, 0)');
  ctx.fillStyle = flareGrad;
  ctx.beginPath();
  ctx.arc(x, startY, curW * 0.95, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
