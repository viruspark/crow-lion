import { BULLET_CONFIG, LOGICAL_WIDTH, LOGICAL_HEIGHT, PLAYER_CONFIG } from '../config.js';

export const BULLET_TYPE = {
  ABSORBABLE: 'absorbable',
  DODGE_ONLY: 'dodgeOnly',
};

/**
 * 차세대 2D HDR 탄막 & 모션블러 궤적 + 2/4무대 경고 예고선 관리자
 * - 모든 탄막에 최근 6프레임 궤적(ribbon trail)과 가산 혼합 발광(bloom) + 고대비 코어를 결합
 */
export class BulletManager {
  constructor() {
    this.bullets = [];
    this.telegraphs = [];
  }

  clear() {
    this.bullets.length = 0;
    this.telegraphs.length = 0;
  }

  spawn({ x, y, vx, vy, type = BULLET_TYPE.ABSORBABLE, style = 'spring', radius = null }) {
    const cfg = type === BULLET_TYPE.ABSORBABLE ? BULLET_CONFIG.absorbable : BULLET_CONFIG.dodgeOnly;
    this.bullets.push({
      x,
      y,
      vx,
      vy,
      type,
      style,
      radius: radius ?? cfg.radius,
      age: 0,
      beingAbsorbed: false,
      angle: Math.atan2(vy, vx),
      trail: [{ x, y }],
    });
  }

  spawnTelegraph({ x1, y1, x2, y2, duration = 0.55, onComplete }) {
    this.telegraphs.push({
      x1,
      y1,
      x2,
      y2,
      timer: duration,
      duration,
      onComplete,
    });
  }

  update(dt, player, { onAbsorb, onPlayerHit }) {
    for (let i = this.telegraphs.length - 1; i >= 0; i -= 1) {
      const tg = this.telegraphs[i];
      if (!tg) continue;
      tg.timer -= dt;
      if (tg.timer <= 0) {
        this.telegraphs.splice(i, 1);
        tg.onComplete?.();
      }
    }

    const margin = 76;
    for (let i = this.bullets.length - 1; i >= 0; i -= 1) {
      if (i >= this.bullets.length) continue;
      const b = this.bullets[i];
      if (!b) continue;
      b.age += dt;

      // 궤적 기록 (모션블러 꼬리)
      b.trail.push({ x: b.x, y: b.y });
      const maxTrail = b.beingAbsorbed ? 9 : 6;
      if (b.trail.length > maxTrail) {
        b.trail.shift();
      }

      const dx = player.x - b.x;
      const dy = player.y - b.y;
      const distSq = dx * dx + dy * dy;

      if (b.type === BULLET_TYPE.ABSORBABLE && player.absorbing) {
        const absorbR = PLAYER_CONFIG.absorbRadius + b.radius;
        if (b.beingAbsorbed || distSq <= absorbR * absorbR) {
          b.beingAbsorbed = true;
          const dist = Math.sqrt(distSq) || 0.0001;
          const pull = PLAYER_CONFIG.absorbPullSpeed;
          const targetVx = (dx / dist) * pull;
          const targetVy = (dy / dist) * pull;
          const blend = Math.min(1, dt * 15);
          b.vx += (targetVx - b.vx) * blend;
          b.vy += (targetVy - b.vy) * blend;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.angle = Math.atan2(b.vy, b.vx);

          const ndx = player.x - b.x;
          const ndy = player.y - b.y;
          if (ndx * ndx + ndy * ndy <= PLAYER_CONFIG.absorbCaptureRadius * PLAYER_CONFIG.absorbCaptureRadius) {
            this.bullets.splice(i, 1);
            onAbsorb?.(b);
            if (this.bullets.length === 0) break;
          }
          continue;
        }
      } else {
        b.beingAbsorbed = false;
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle = Math.atan2(b.vy, b.vx);

      if (
        b.x < -margin ||
        b.x > LOGICAL_WIDTH + margin ||
        b.y < -margin ||
        b.y > LOGICAL_HEIGHT + margin
      ) {
        this.bullets.splice(i, 1);
        continue;
      }

      if (player.invulnerableTimer <= 0) {
        const hitR = PLAYER_CONFIG.coreHitboxRadius + b.radius * 0.84;
        const hdx = player.x - b.x;
        const hdy = player.y - b.y;
        if (hdx * hdx + hdy * hdy <= hitR * hitR) {
          this.bullets.splice(i, 1);
          onPlayerHit?.(b);
          if (this.bullets.length === 0) break;
        }
      }
    }
  }

  render(ctx, time) {
    for (let i = 0; i < this.telegraphs.length; i += 1) {
      const tg = this.telegraphs[i];
      const progress = 1 - Math.max(0, tg.timer / tg.duration);
      drawTelegraphLine(ctx, tg.x1, tg.y1, tg.x2, tg.y2, progress, time);
    }

    for (let i = 0; i < this.bullets.length; i += 1) {
      const b = this.bullets[i];
      if (b.type === BULLET_TYPE.ABSORBABLE) {
        drawAbsorbableBullet(
          ctx,
          b.x,
          b.y,
          b.radius,
          time + b.age,
          b.beingAbsorbed,
          b.angle,
          b.style,
          b.trail
        );
      } else {
        drawDodgeBullet(ctx, b.x, b.y, b.angle, b.radius, time + b.age, b.style, b.trail);
      }
    }
  }
}

/**
 * 레이저 조준형 시네마틱 경고 예고선 (발사 직전 수렴)
 */
export function drawTelegraphLine(ctx, x1, y1, x2, y2, progress = 0.5, time = 0) {
  const pulse = 0.55 + 0.45 * Math.sin(time * 32);
  const spread = (1 - progress) * 10;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  ctx.save();
  // 수렴하는 위험 범위 띠
  ctx.globalAlpha = 0.16 + progress * 0.24;
  ctx.fillStyle = '#ff1f4c';
  ctx.beginPath();
  ctx.moveTo(x1 + nx * (spread + 2), y1 + ny * (spread + 2));
  ctx.lineTo(x2 + nx * (spread + 2), y2 + ny * (spread + 2));
  ctx.lineTo(x2 - nx * (spread + 2), y2 - ny * (spread + 2));
  ctx.lineTo(x1 - nx * (spread + 2), y1 - ny * (spread + 2));
  ctx.closePath();
  ctx.fill();

  // 중앙 고대비 먹선 + 백열 조준선
  ctx.globalAlpha = 0.55 + progress * 0.4;
  ctx.strokeStyle = 'rgba(20, 6, 12, 0.72)';
  ctx.lineWidth = 4.5;
  ctx.setLineDash([16, 8]);
  ctx.lineDashOffset = -time * 180;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.globalAlpha = 0.75 + pulse * 0.25;
  ctx.strokeStyle = progress > 0.78 ? '#ffffff' : '#ff2e58';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // 발사 원점 회전 마름모 조준경
  ctx.setLineDash([]);
  ctx.translate(x1, y1);
  ctx.rotate(time * 4 + progress * Math.PI);
  const r = 7 + (1 - progress) * 11;
  ctx.strokeStyle = '#ff2e58';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r, 0);
  ctx.closePath();
  ctx.stroke();

  ctx.restore();
}

const ABSORB_STYLE_PALETTE = {
  spring: {
    ink: '#2d0c09',
    outer: '#e84a1b',
    mid: '#ffc440',
    glow: 'rgba(255, 168, 48, 0.52)',
    trail: 'rgba(255, 190, 64, 0.65)',
    accent: '#ffd4e5',
  },
  summer: {
    ink: '#301004',
    outer: '#f05a1a',
    mid: '#ffdc52',
    glow: 'rgba(255, 196, 56, 0.58)',
    trail: 'rgba(255, 208, 72, 0.72)',
    accent: '#fff6c2',
  },
  autumn: {
    ink: '#2b090b',
    outer: '#c92a2a',
    mid: '#f5a629',
    glow: 'rgba(235, 118, 42, 0.54)',
    trail: 'rgba(242, 134, 48, 0.68)',
    accent: '#ffe082',
  },
  winter: {
    ink: '#091933',
    outer: '#1472b8',
    mid: '#7ce8ff',
    glow: 'rgba(92, 224, 255, 0.58)',
    trail: 'rgba(124, 232, 255, 0.7)',
    accent: '#e8fbff',
  },
};

/**
 * 흡수 가능 탄막 (부드러운 궤적 리본 + HDR Bloom + 먹선 대비 + 계절 회전 문양)
 */
export function drawAbsorbableBullet(
  ctx,
  x,
  y,
  radius,
  time,
  beingAbsorbed = false,
  angle = Math.PI / 2,
  style = 'spring',
  trail = null
) {
  const pal = ABSORB_STYLE_PALETTE[style] || ABSORB_STYLE_PALETTE.spring;
  const pulse = 1 + Math.sin(time * 13) * 0.08;
  const r = radius * pulse;

  ctx.save();

  // 1) 부드러운 모션블러 리본 궤적
  if (trail && trail.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < trail.length; i += 1) {
      const ratio = i / trail.length;
      ctx.strokeStyle = pal.trail;
      ctx.globalAlpha = ratio * (beingAbsorbed ? 0.75 : 0.45);
      ctx.lineWidth = r * 1.15 * ratio;
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.translate(x, y);

  // 2) HDR 가산 혼합 광륜 (밝은 배경에서도 빛나는 입체감)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const bloomR = r * (beingAbsorbed ? 2.5 : 2.05);
  const bloom = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, bloomR);
  bloom.addColorStop(0, pal.glow);
  bloom.addColorStop(0.55, 'rgba(255, 220, 120, 0.16)');
  bloom.addColorStop(1, 'rgba(255, 220, 120, 0)');
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(0, 0, bloomR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 3) 진행 방향 반대로 흐르는 짧은 불꽃 꼬리
  ctx.save();
  ctx.rotate(angle + Math.PI);
  const tailLen = beingAbsorbed ? r * 2.4 : r * 1.7;
  const tailGrad = ctx.createLinearGradient(0, 0, tailLen, 0);
  tailGrad.addColorStop(0, pal.mid);
  tailGrad.addColorStop(0.6, pal.outer);
  tailGrad.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.globalAlpha = 0.78;
  ctx.fillStyle = tailGrad;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.65);
  ctx.quadraticCurveTo(tailLen * 0.55, -r * 0.25, tailLen, 0);
  ctx.quadraticCurveTo(tailLen * 0.55, r * 0.25, 0, r * 0.65);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 4) 선명한 먹선 외곽 + 입체 에너지 구슬
  ctx.beginPath();
  ctx.arc(0, 0, r + 1.8, 0, Math.PI * 2);
  ctx.fillStyle = pal.ink;
  ctx.fill();

  const orbGrad = ctx.createRadialGradient(-r * 0.24, -r * 0.24, r * 0.1, 0, 0, r);
  orbGrad.addColorStop(0, '#ffffff');
  orbGrad.addColorStop(0.42, pal.mid);
  orbGrad.addColorStop(1, pal.outer);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = orbGrad;
  ctx.fill();

  // 5) 계절 회전 문양
  ctx.save();
  if (style === 'summer') {
    ctx.rotate(time * 5.2);
    ctx.fillStyle = pal.accent;
    ctx.globalAlpha = 0.9;
    for (let i = 0; i < 6; i += 1) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.9);
      ctx.lineTo(-r * 0.18, -r * 0.3);
      ctx.lineTo(r * 0.18, -r * 0.3);
      ctx.closePath();
      ctx.fill();
    }
  } else if (style === 'autumn') {
    ctx.rotate(time * 4.6);
    ctx.fillStyle = pal.accent;
    ctx.globalAlpha = 0.9;
    for (let i = 0; i < 3; i += 1) {
      ctx.rotate((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.88);
      ctx.lineTo(-r * 0.25, -r * 0.24);
      ctx.lineTo(0, -r * 0.1);
      ctx.lineTo(r * 0.25, -r * 0.24);
      ctx.closePath();
      ctx.fill();
    }
  } else if (style === 'winter') {
    ctx.rotate(time * 3.8);
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.95;
    for (let i = 0; i < 6; i += 1) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.24);
      ctx.lineTo(0, -r * 0.86);
      ctx.stroke();
    }
  } else {
    ctx.rotate(time * 4.2);
    ctx.fillStyle = pal.accent;
    ctx.globalAlpha = 0.86;
    for (let i = 0; i < 5; i += 1) {
      ctx.rotate((Math.PI * 2) / 5);
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.48, r * 0.19, r * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 6) 백열 코어 + 흡입 중 마력 링
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
  ctx.fill();

  if (beingAbsorbed) {
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 4.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * 회피 전용 탄막 (어두운 먹선 + 날선 궤적 + 위험 진홍/빙청 코어)
 */
export function drawDodgeBullet(
  ctx,
  x,
  y,
  angle,
  radius,
  time = 0,
  style = 'spring',
  trail = null
) {
  const cfg = BULLET_CONFIG.dodgeOnly;
  const glint = 0.78 + Math.sin(time * 18) * 0.22;

  ctx.save();

  // 날카로운 검기/빙기 모션 트레일
  if (trail && trail.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    const trailColor =
      style === 'winter'
        ? 'rgba(30, 108, 184, 0.55)'
        : style === 'summer'
          ? 'rgba(218, 36, 68, 0.58)'
          : 'rgba(130, 18, 52, 0.52)';
    for (let i = 1; i < trail.length; i += 1) {
      const ratio = i / trail.length;
      ctx.strokeStyle = trailColor;
      ctx.globalAlpha = ratio * 0.62;
      ctx.lineWidth = Math.max(2, radius * 0.85 * ratio);
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.translate(x, y);

  if (style === 'winter') {
    ctx.rotate(angle);
    const len = 24;
    const w = 7.2;

    ctx.beginPath();
    ctx.moveTo(len, 0);
    ctx.lineTo(1, -w);
    ctx.lineTo(-len * 0.65, -w * 0.42);
    ctx.lineTo(-len, 0);
    ctx.lineTo(-len * 0.65, w * 0.42);
    ctx.lineTo(1, w);
    ctx.closePath();

    const iceGrad = ctx.createLinearGradient(-len, 0, len, 0);
    iceGrad.addColorStop(0, '#0c1d3d');
    iceGrad.addColorStop(0.45, '#1d5da3');
    iceGrad.addColorStop(1, '#e0f9ff');
    ctx.fillStyle = iceGrad;
    ctx.fill();

    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#071226';
    ctx.stroke();

    ctx.globalAlpha = glint;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-len * 0.55, 0);
    ctx.lineTo(len * 0.85, 0);
    ctx.stroke();

    ctx.restore();
    return;
  }

  if (style === 'summer') {
    ctx.rotate(angle);
    const len = 26;
    const w = 6.6;

    ctx.beginPath();
    ctx.moveTo(len, 0);
    ctx.lineTo(2, -w);
    ctx.lineTo(-len * 0.85, -w * 0.42);
    ctx.lineTo(-len, 0);
    ctx.lineTo(-len * 0.85, w * 0.42);
    ctx.lineTo(2, w);
    ctx.closePath();

    const spearGrad = ctx.createLinearGradient(-len, 0, len, 0);
    spearGrad.addColorStop(0, '#3a0716');
    spearGrad.addColorStop(0.5, '#c41e3a');
    spearGrad.addColorStop(1, '#e0ffff');
    ctx.fillStyle = spearGrad;
    ctx.fill();

    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#18050c';
    ctx.stroke();

    ctx.globalAlpha = glint;
    ctx.strokeStyle = '#c8ffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-len * 0.55, 0);
    ctx.lineTo(len * 0.82, 0);
    ctx.stroke();

    ctx.restore();
    return;
  }

  if (style === 'autumn') {
    ctx.rotate(time * 12);
    const r = radius + 6.5;

    for (let i = 0; i < 3; i += 1) {
      ctx.rotate((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.24);
      ctx.quadraticCurveTo(r * 0.96, -r * 0.86, r * 1.06, 0);
      ctx.quadraticCurveTo(r * 0.42, -r * 0.08, 0, r * 0.24);
      ctx.closePath();

      ctx.fillStyle = '#200811';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#100308';
      ctx.stroke();

      ctx.strokeStyle = '#ff2a4f';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(r * 0.14, -r * 0.34);
      ctx.quadraticCurveTo(r * 0.86, -r * 0.72, r * 1.0, 0);
      ctx.stroke();
    }

    ctx.fillStyle = '#ff2a4f';
    ctx.strokeStyle = '#120308';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
    return;
  }

  // spring: 흑자주 가시 파편
  ctx.rotate(angle);
  const halfLen = cfg.length * 0.5;
  const halfW = cfg.width * 0.5;

  ctx.beginPath();
  ctx.moveTo(halfLen + 4, 0);
  ctx.lineTo(-halfLen * 0.12, -halfW - 1);
  ctx.lineTo(-halfLen * 0.62, -halfW * 0.42);
  ctx.lineTo(-halfLen - 2, 0);
  ctx.lineTo(-halfLen * 0.62, halfW * 0.42);
  ctx.lineTo(-halfLen * 0.12, halfW + 1);
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(-halfLen, 0, halfLen + 4, 0);
  bodyGrad.addColorStop(0, cfg.inkColor);
  bodyGrad.addColorStop(0.45, cfg.bodyDark);
  bodyGrad.addColorStop(1, cfg.bodyMid);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  ctx.lineWidth = 2.5;
  ctx.strokeStyle = cfg.inkColor;
  ctx.stroke();

  ctx.lineWidth = 1.3;
  ctx.strokeStyle = cfg.crimsonCore;
  ctx.stroke();

  const coreLen = Math.max(6, radius * 0.95);
  const coreW = Math.max(3.6, radius * 0.46);
  ctx.beginPath();
  ctx.moveTo(coreLen, 0);
  ctx.lineTo(0, -coreW);
  ctx.lineTo(-coreLen * 0.7, 0);
  ctx.lineTo(0, coreW);
  ctx.closePath();
  ctx.fillStyle = cfg.crimsonCore;
  ctx.fill();

  ctx.globalAlpha = glint;
  ctx.fillStyle = cfg.crimsonHighlight;
  ctx.beginPath();
  ctx.arc(1.5, 0, Math.max(2.2, radius * 0.26), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
