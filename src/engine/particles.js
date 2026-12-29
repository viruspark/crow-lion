import {
  COMBO_CONFIG,
  CROW_CONFIG,
  LOGICAL_WIDTH,
  LOGICAL_HEIGHT,
  PLAYER_CONFIG,
  SEASON_PARTICLE_CONFIG,
} from '../config.js';

/**
 * 파티클, 흡수 소용돌이, 연속 흡수 콤보 배지(×N), 사자후 광선 & 섬광,
 * 까마귀 검은 깃털 추적 타격, 계절별 전경 파티클(벚꽃/불티/단풍), 화면 흔들림 통합 이펙트 관리자
 */
export class EffectsManager {
  constructor() {
    this.particles = [];
    this.beams = [];
    this.shockwaves = [];
    this.feathers = [];
    this.callouts = [];
    this.petals = [];
    this.season = 'spring';
    this.shakeMagnitude = 0;
    this.shakeDuration = 0;
    this.shakeTimer = 0;

    // 사자후 발사 순간 화면 섬광
    this.flashAlpha = 0;
    this.flashTimer = 0;
    this.flashDuration = 0.14;

    // 연속 흡수 콤보 배지 상태
    this.comboCount = 0;
    this.comboPopTimer = 0;
    this.comboHoldTimer = 0;

    // '까마귀사자 합동기' 필살기 연출 상태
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
    for (let i = 0; i < cfg.count; i += 1) {
      const isSummer = season === 'summer';
      const isAutumn = season === 'autumn';
      const isWinter = season === 'winter';
      this.petals.push({
        x: Math.random() * LOGICAL_WIDTH,
        y: Math.random() * LOGICAL_HEIGHT,
        vx: isSummer
          ? (Math.random() - 0.5) * 26
          : isWinter
            ? -36 - Math.random() * 44
            : isAutumn
              ? -32 - Math.random() * 30
              : -20 - Math.random() * 26,
        vy: isSummer
          ? -(34 + Math.random() * 46)
          : isWinter
            ? 44 + Math.random() * 52
            : isAutumn
              ? 38 + Math.random() * 42
              : 30 + Math.random() * 38,
        size: isSummer
          ? 3.5 + Math.random() * 4
          : isWinter
            ? 4.2 + Math.random() * 5
            : isAutumn
              ? 6 + Math.random() * 6
              : 5 + Math.random() * 6.5,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * (isAutumn ? 3.6 : 2.6),
        swayPhase: Math.random() * Math.PI * 2,
        alpha: 0.48 + Math.random() * 0.44,
        color: cfg.colors[i % cfg.colors.length],
        stroke: cfg.stroke,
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
    this.triggerScreenFlash(0.62, 0.34);

    // 금빛·청빛 이중 충격파
    this.shockwaves.push({
      x: playerX,
      y: playerY,
      radius: 24,
      maxRadius: 340,
      life: 0.55,
      maxLife: 0.55,
      color: '#ffe066',
      ink: '#2b1e16',
    });
    this.shockwaves.push({
      x: bossX,
      y: bossY,
      radius: 28,
      maxRadius: 240,
      life: 0.52,
      maxLife: 0.52,
      color: '#7ce8ff',
      ink: '#0e2544',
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
    for (let i = 0; i < 9; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 145;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3.2 + Math.random() * 3.6,
        life: 0.26 + Math.random() * 0.16,
        maxLife: 0.42,
        color: i % 2 === 0 ? '#fff6bd' : '#ff8c2b',
        outline: '#3b120b',
        additive: false,
      });
    }
  }

  spawnHitBurst(x, y, color = '#ff4772', darkOutline = '#2b101d') {
    for (let i = 0; i < 18; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 100 + Math.random() * 240;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3.5 + Math.random() * 4.8,
        life: 0.34 + Math.random() * 0.22,
        maxLife: 0.56,
        color,
        outline: darkOutline,
        additive: false,
      });
    }
  }

  spawnFeatherImpact(x, y) {
    for (let i = 0; i < 10; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 85 + Math.random() * 170;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3.4 + Math.random() * 3.4,
        life: 0.28 + Math.random() * 0.16,
        maxLife: 0.44,
        color: i % 3 === 0 ? '#ffd166' : '#241836',
        outline: '#ffd166',
        additive: false,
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
        size: 3.5 + Math.random() * 3.2,
        life: 0.26 + Math.random() * 0.14,
        maxLife: 0.4,
        color: i === 0 ? '#1b1129' : '#ffd166',
        outline: i === 0 ? '#ffd166' : '#2b1810',
        additive: false,
      });
    }
  }

  spawnAbsorbSuctionParticle(playerX, playerY) {
    const a = Math.random() * Math.PI * 2;
    const r = PLAYER_CONFIG.absorbRadius * (0.85 + Math.random() * 0.25);
    const sx = playerX + Math.cos(a) * r;
    const sy = playerY + Math.sin(a) * r;
    const spd = 250 + Math.random() * 90;
    this.particles.push({
      x: sx,
      y: sy,
      vx: -Math.cos(a) * spd,
      vy: -Math.sin(a) * spd,
      size: 2.8 + Math.random() * 2.5,
      life: 0.22,
      maxLife: 0.22,
      color: '#ffdf6b',
      outline: '#5c240a',
      additive: false,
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
    });

    this.shockwaves.push({
      x,
      y: y - 18,
      radius: 26,
      maxRadius: 105 + tier.id * 48,
      life: 0.36,
      maxLife: 0.36,
      color: tier.colorMid,
      ink: tier.inkEdge,
    });

    this.shockwaves.push({
      x,
      y: Math.max(70, targetY),
      radius: 22,
      maxRadius: 88 + tier.id * 38,
      life: 0.34,
      maxLife: 0.34,
      color: tier.colorOuter,
      ink: tier.inkEdge,
    });

    this.triggerScreenFlash(tier.flashAlpha ?? 0.3, 0.15);
    this.spawnCallout(x, y - 78, tier.label, '#fff6d6', '#3d1608');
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

  spawnCallout(x, y, text, color = '#fff7df', stroke = '#2b1810') {
    this.callouts.push({
      x,
      y,
      text,
      color,
      stroke,
      life: 0.9,
      maxLife: 0.9,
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

    // 계절별 전경 파티클 (봄: 벚꽃잎 / 여름: 상승 불티·햇살 / 가을: 흩날리는 단풍잎)
    const isSummer = this.season === 'summer';
    for (let i = 0; i < this.petals.length; i += 1) {
      const p = this.petals[i];
      p.swayPhase += dt * (isSummer ? 3.2 : 2.2);
      p.x += (p.vx + Math.sin(p.swayPhase) * (isSummer ? 14 : 22)) * dt;
      p.y += p.vy * dt;
      p.rot += p.rotSpeed * dt;

      if (isSummer) {
        if (p.y < -16) {
          p.y = LOGICAL_HEIGHT + 16;
          p.x = Math.random() * LOGICAL_WIDTH;
        }
        if (p.x < -16) p.x = LOGICAL_WIDTH + 16;
        if (p.x > LOGICAL_WIDTH + 16) p.x = -16;
      } else {
        if (p.y > LOGICAL_HEIGHT + 16) {
          p.y = -16;
          p.x = Math.random() * LOGICAL_WIDTH;
        }
        if (p.x < -16) {
          p.x = LOGICAL_WIDTH + 16;
        }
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
      p.vx *= 0.95;
      p.vy *= 0.95;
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
      if (f.trail.length > 8) f.trail.shift();

      f.x += f.vx * dt;
      f.y += f.vy * dt;
    }

    for (let i = this.callouts.length - 1; i >= 0; i -= 1) {
      const c = this.callouts[i];
      c.life -= dt;
      c.y -= 38 * dt;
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
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.stroke;
      ctx.lineWidth = 0.9;

      if (this.season === 'summer') {
        // 떠오르는 불티·햇살 마름모 입자
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.65, 0);
        ctx.lineTo(0, p.size);
        ctx.lineTo(-p.size * 0.65, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (this.season === 'autumn') {
        // 3갈래 단풍잎 실루엣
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
        // 6각 눈꽃 결정
        const s = p.size;
        ctx.strokeStyle = p.stroke;
        ctx.lineWidth = 1.6;
        for (let k = 0; k < 3; k += 1) {
          ctx.rotate(Math.PI / 3);
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.lineTo(0, s);
          ctx.stroke();
        }
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.34, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 봄 벚꽃잎
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.54, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  /**
   * 오락실 타이틀 키비주얼 위 사계절 불티·꽃잎·눈송이 + 시네마틱 비네팅
   */
  renderTitleAtmosphere(ctx, time) {
    ctx.save();
    // 상·하단 시네마틱 비네팅 (로고와 '출전하기' 버튼 가독성 확보, 중앙 사자·까마귀는 투명 유지)
    const topVig = ctx.createLinearGradient(0, 0, 0, 260);
    topVig.addColorStop(0, 'rgba(22, 14, 18, 0.72)');
    topVig.addColorStop(0.65, 'rgba(22, 14, 18, 0.24)');
    topVig.addColorStop(1, 'rgba(22, 14, 18, 0)');
    ctx.fillStyle = topVig;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, 260);

    const botVig = ctx.createLinearGradient(0, LOGICAL_HEIGHT - 220, 0, LOGICAL_HEIGHT);
    botVig.addColorStop(0, 'rgba(20, 12, 14, 0)');
    botVig.addColorStop(0.55, 'rgba(20, 12, 14, 0.36)');
    botVig.addColorStop(1, 'rgba(20, 12, 14, 0.78)');
    ctx.fillStyle = botVig;
    ctx.fillRect(0, LOGICAL_HEIGHT - 220, LOGICAL_WIDTH, 220);

    // 떠다니는 금빛 불티 + 사계절 꽃잎/눈송이
    for (let i = 0; i < 26; i += 1) {
      const seed = i * 37.3;
      const x = ((seed * 19 + time * (i % 2 === 0 ? 22 : -18)) % (LOGICAL_WIDTH + 40) + LOGICAL_WIDTH + 40) % (LOGICAL_WIDTH + 40) - 20;
      const y = ((seed * 29 + time * (i % 3 === 0 ? -36 : 26)) % (LOGICAL_HEIGHT + 40) + LOGICAL_HEIGHT + 40) % (LOGICAL_HEIGHT + 40) - 20;
      const alpha = 0.35 + 0.45 * Math.sin(time * 2.5 + seed);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 1.4 + seed);
      ctx.globalAlpha = Math.max(0.15, alpha);

      if (i % 4 === 0) {
        ctx.fillStyle = '#ffe07d';
        ctx.beginPath();
        ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (i % 4 === 1) {
        ctx.fillStyle = '#ffb8d4';
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.2, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (i % 4 === 2) {
        ctx.fillStyle = '#e86a24';
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.6, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#d8f4ff';
        ctx.beginPath();
        ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  /**
   * 엔딩 일러스트 위 아침 햇살 먼지 & 흩날리는 벚꽃잎
   */
  renderEndingAtmosphere(ctx, time) {
    ctx.save();
    // 은은한 아침 햇살 광선 글로우
    const sunGlow = ctx.createRadialGradient(130, 140, 10, 130, 140, 320);
    sunGlow.addColorStop(0, `rgba(255, 245, 200, ${0.18 + Math.sin(time * 1.2) * 0.05})`);
    sunGlow.addColorStop(1, 'rgba(255, 245, 200, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    for (let i = 0; i < 22; i += 1) {
      const seed = i * 41.7;
      const x = ((seed * 23 - time * 16) % (LOGICAL_WIDTH + 30) + LOGICAL_WIDTH + 30) % (LOGICAL_WIDTH + 30) - 15;
      const y = ((seed * 17 + time * 20) % (LOGICAL_HEIGHT + 30) + LOGICAL_HEIGHT + 30) % (LOGICAL_HEIGHT + 30) - 15;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 1.1 + seed);
      ctx.globalAlpha = 0.42 + 0.3 * Math.sin(time * 2 + seed);
      if (i % 2 === 0) {
        ctx.fillStyle = '#ffd1e3';
        ctx.beginPath();
        ctx.ellipse(0, 0, 5, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#fff3b8';
        ctx.beginPath();
        ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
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

    // 밝은 봄 배경에서도 흡수 반경이 선명하도록 은은한 먹금 바탕 링
    const grad = ctx.createRadialGradient(0, 0, 14, 0, 0, r);
    grad.addColorStop(0, 'rgba(255, 224, 120, 0.34)');
    grad.addColorStop(0.65, 'rgba(232, 134, 34, 0.18)');
    grad.addColorStop(1, 'rgba(160, 70, 18, 0.02)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // 외곽 대비 먹선 링 + 황금 점선 회전 링
    ctx.strokeStyle = 'rgba(72, 34, 14, 0.52)';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    const spinSpeed = 3.4 + Math.min(stack, 10) * 0.35;
    ctx.strokeStyle = '#ffdf70';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([18, 12]);
    ctx.lineDashOffset = -time * 105;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 248, 210, 0.88)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 14]);
    ctx.lineDashOffset = time * 130;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([]);
    for (let i = 0; i < 3; i += 1) {
      const baseAngle = time * spinSpeed + (i * Math.PI * 2) / 3;
      ctx.strokeStyle = 'rgba(242, 124, 32, 0.72)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.84, baseAngle, baseAngle + 0.85);
      ctx.stroke();
    }

    ctx.restore();
  }

  renderComboBadge(ctx, playerX, playerY) {
    if (this.comboCount <= 0 || this.comboHoldTimer <= 0) return;

    const popRatio = COMBO_CONFIG.popDurationSec > 0 ? this.comboPopTimer / COMBO_CONFIG.popDurationSec : 0;
    // 탄성 팝업 스케일 (1.42 -> 1.0)
    const scale = 1 + (COMBO_CONFIG.popScale - 1) * popRatio * popRatio;
    const alpha = Math.min(1, this.comboHoldTimer / 0.35);

    const bx = Math.min(LOGICAL_WIDTH - 46, Math.max(46, playerX + COMBO_CONFIG.offsetX));
    const by = Math.max(120, playerY + COMBO_CONFIG.offsetY);
    drawComboBadgeShape(ctx, bx, by, this.comboCount, scale, alpha);
  }

  renderBeamsAndEffects(ctx) {
    // 충격파 링
    ctx.save();
    for (let i = 0; i < this.shockwaves.length; i += 1) {
      const s = this.shockwaves[i];
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = s.ink || '#3b1408';
      ctx.lineWidth = 5 + alpha * 4;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2.6 + alpha * 3;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 사자후 반사 광선
    for (let i = 0; i < this.beams.length; i += 1) {
      const b = this.beams[i];
      const ratio = Math.max(0, b.life / b.maxLife);
      drawReflectBeamShape(ctx, b.x, b.startY, b.endY, b.width, b.tier, ratio);
    }

    // 까마귀 검은 깃털 추적 투사체
    for (let i = 0; i < this.feathers.length; i += 1) {
      const f = this.feathers[i];
      if (f.trail.length > 1) {
        ctx.save();
        ctx.strokeStyle = 'rgba(34, 20, 48, 0.55)';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let t = 0; t < f.trail.length; t += 1) {
          const pt = f.trail[t];
          if (t === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 209, 102, 0.8)';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();
      }

      const angle = Math.atan2(f.vy, f.vx);
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(angle);
      ctx.fillStyle = '#1b1129';
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.quadraticCurveTo(3, -7, -14, -2.5);
      ctx.lineTo(-9, 0);
      ctx.lineTo(-14, 2.5);
      ctx.quadraticCurveTo(3, 7, 15, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 일반 파티클 (먹선 테두리 + 선명한 코어)
    for (let i = 0; i < this.particles.length; i += 1) {
      const p = this.particles[i];
      const alpha = Math.max(0, p.life / p.maxLife);
      const rad = p.size * (0.45 + alpha * 0.55);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.outline) {
        ctx.fillStyle = p.outline;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad + 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 전투 콜아웃 텍스트
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < this.callouts.length; i += 1) {
      const c = this.callouts[i];
      const alpha = Math.min(1, (c.life / c.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '900 19px "Pretendard", "Noto Sans KR", sans-serif';
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = c.stroke || '#2b1810';
      ctx.strokeText(c.text, c.x, c.y);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }

    // 사자후 / 합동기 순간 화면 섬광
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

    // '까마귀사자 합동기!' 교차 참격 및 한지 붓글씨 배너
    if (this.ultimateTimer > 0) {
      const progress = 1 - this.ultimateTimer / this.ultimateDuration;
      drawUltimateOverlay(ctx, LOGICAL_WIDTH, LOGICAL_HEIGHT, progress, this.ultimateTarget);
    }

    ctx.restore();
  }
}

export function drawUltimateOverlay(ctx, width, height, progress = 0.3, target = null) {
  const alpha = progress < 0.15 ? progress / 0.15 : progress > 0.75 ? (1 - progress) / 0.25 : 1;
  const cx = width * 0.5;
  const cy = height * 0.44;
  const tx = target ? target.x : cx;
  const ty = target ? target.y : height * 0.24;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  // 사자(황금) & 까마귀(청흑) 교차 참격 아크
  const slashAlpha = Math.max(0, 1 - progress * 1.4);
  if (slashAlpha > 0) {
    ctx.save();
    ctx.globalAlpha = slashAlpha;

    // 황금 사자 참격선
    ctx.strokeStyle = '#3b1506';
    ctx.lineWidth = 24;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(width * 0.1, height * 0.78);
    ctx.quadraticCurveTo(width * 0.32, height * 0.45, tx + 42, ty - 24);
    ctx.stroke();

    ctx.strokeStyle = '#ffd452';
    ctx.lineWidth = 14;
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.stroke();

    // 청흑 까마귀 참격선
    ctx.strokeStyle = '#0e1d36';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(width * 0.9, height * 0.78);
    ctx.quadraticCurveTo(width * 0.68, height * 0.45, tx - 42, ty - 24);
    ctx.stroke();

    ctx.strokeStyle = '#7ce8ff';
    ctx.lineWidth = 12;
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }

  // 중앙 한지 붓글씨 배너: '까마귀사자 합동기!'
  const bw = Math.min(width - 36, 360);
  const bh = 64;
  const scale = progress < 0.16 ? 1.18 - (progress / 0.16) * 0.18 : 1;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // 한지 두루마리 띠
  ctx.fillStyle = 'rgba(250, 243, 228, 0.95)';
  roundRectPath(ctx, -bw / 2, -bh / 2, bw, bh, 14);
  ctx.fill();

  ctx.lineWidth = 3.2;
  ctx.strokeStyle = '#2b1e16';
  ctx.stroke();

  ctx.lineWidth = 1.8;
  ctx.strokeStyle = '#d49a34';
  roundRectPath(ctx, -bw / 2 + 4, -bh / 2 + 4, bw - 8, bh - 8, 10);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 25px "Pretendard", "Noto Sans KR", serif';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#faf3e4';
  ctx.strokeText('까마귀사자 합동기!', 0, 1);
  ctx.fillStyle = '#23130c';
  ctx.fillText('까마귀사자 합동기!', 0, 1);
  ctx.restore();

  ctx.restore();
}

export function drawComboBadgeShape(ctx, x, y, count, scale = 1, alpha = 1) {
  const label = `×${count}`;
  const isHigh = count >= 8;
  const isMid = count >= 4;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  const w = count >= 10 ? 74 : 62;
  const h = 34;
  const r = 17;

  // 그림자
  ctx.fillStyle = 'rgba(43, 30, 22, 0.28)';
  roundRectPath(ctx, -w / 2 + 2, -h / 2 + 3, w, h, r);
  ctx.fill();

  // 한지 크림 바탕
  ctx.fillStyle = isHigh ? '#fff2cc' : '#faf3e4';
  roundRectPath(ctx, -w / 2, -h / 2, w, h, r);
  ctx.fill();

  // 외곽 먹선 + 안쪽 금테
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#2b1e16';
  ctx.stroke();

  ctx.lineWidth = 1.4;
  ctx.strokeStyle = isHigh ? '#d9480f' : '#c8963e';
  roundRectPath(ctx, -w / 2 + 3, -h / 2 + 3, w - 6, h - 6, r - 3);
  ctx.stroke();

  // ×N 텍스트
  ctx.font = '900 19px "Pretendard", "Noto Sans KR", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isHigh ? '#c92a2a' : isMid ? '#b8500a' : '#2b1e16';
  ctx.fillText(label, 0, 1);

  ctx.restore();
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function drawReflectBeamShape(ctx, x, startY, endY, width, tier, ratio = 1) {
  const curW = width * (0.4 + ratio * 0.6);
  const height = Math.max(12, startY - endY);

  ctx.save();

  // 밝은 봄 배경에서도 강렬하게 꽂히도록 먹선 외곽 광선 테두리
  ctx.globalAlpha = ratio * 0.72;
  ctx.fillStyle = tier.inkEdge || '#3d1206';
  ctx.fillRect(x - curW * 0.74 - 3, endY, curW * 1.48 + 6, height);

  // 외곽 주홍 화염 빔
  ctx.globalAlpha = ratio * 0.88;
  ctx.fillStyle = tier.colorOuter;
  ctx.fillRect(x - curW * 0.68, endY, curW * 1.36, height);

  // 중간 황금 빔
  ctx.globalAlpha = ratio * 0.96;
  ctx.fillStyle = tier.colorMid;
  ctx.fillRect(x - curW * 0.42, endY, curW * 0.84, height);

  // 백열 중심 코어 빔
  ctx.globalAlpha = ratio;
  ctx.fillStyle = tier.colorCore;
  ctx.fillRect(x - curW * 0.2, endY, curW * 0.4, height);

  // 발사구 황금 섬광
  const flareGrad = ctx.createRadialGradient(x, startY, 3, x, startY, curW * 0.95);
  flareGrad.addColorStop(0, '#ffffff');
  flareGrad.addColorStop(0.55, tier.colorMid);
  flareGrad.addColorStop(1, 'rgba(242, 106, 27, 0)');
  ctx.fillStyle = flareGrad;
  ctx.beginPath();
  ctx.arc(x, startY, curW * 0.95, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
