import { BULLET_CONFIG, LOGICAL_WIDTH, LOGICAL_HEIGHT, PLAYER_CONFIG } from '../config.js';

export const BULLET_TYPE = {
  ABSORBABLE: 'absorbable',
  DODGE_ONLY: 'dodgeOnly',
};

/**
 * 계절별 테마 탄막 + 2무대 예고선(warning telegraph) 통합 관리자
 * - spring: 벚꽃 불꽃 구슬 / 흑자주 가시 파편
 * - summer: 태양 화구 / 청백·암적 열선 창 (+ 0.55초 붉은 점선 예고선)
 * - autumn: 붉은 단풍 불씨 구슬 / 회전하는 흑적색 낙엽 칼날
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
    // 1) 예고선 타이머 갱신 및 완료 시 탄막 발사
    for (let i = this.telegraphs.length - 1; i >= 0; i -= 1) {
      const tg = this.telegraphs[i];
      if (!tg) continue;
      tg.timer -= dt;
      if (tg.timer <= 0) {
        this.telegraphs.splice(i, 1);
        tg.onComplete?.();
      }
    }

    // 2) 탄막 이동 및 흡수/피격 판정
    const margin = 72;
    for (let i = this.bullets.length - 1; i >= 0; i -= 1) {
      if (i >= this.bullets.length) continue;
      const b = this.bullets[i];
      if (!b) continue;
      b.age += dt;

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
    // 예고선은 탄막 아래 레이어에 먼저 렌더링
    for (let i = 0; i < this.telegraphs.length; i += 1) {
      const tg = this.telegraphs[i];
      const progress = 1 - Math.max(0, tg.timer / tg.duration);
      drawTelegraphLine(ctx, tg.x1, tg.y1, tg.x2, tg.y2, progress, time);
    }

    for (let i = 0; i < this.bullets.length; i += 1) {
      const b = this.bullets[i];
      if (b.type === BULLET_TYPE.ABSORBABLE) {
        drawAbsorbableBullet(ctx, b.x, b.y, b.radius, time + b.age, b.beingAbsorbed, b.angle, b.style);
      } else {
        drawDodgeBullet(ctx, b.x, b.y, b.angle, b.radius, time + b.age, b.style);
      }
    }
  }
}

/**
 * 2무대 '폭염 교차열선' 붉은 점선 경고 예고선
 */
export function drawTelegraphLine(ctx, x1, y1, x2, y2, progress = 0.5, time = 0) {
  const pulse = 0.55 + 0.45 * Math.sin(time * 28);
  const alpha = 0.45 + progress * 0.45;

  ctx.save();
  // 밝은 배경 대비용 얇은 먹선 배경 띠
  ctx.globalAlpha = alpha * 0.45;
  ctx.strokeStyle = '#2b0910';
  ctx.lineWidth = 6.5;
  ctx.setLineDash([14, 10]);
  ctx.lineDashOffset = -time * 140;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // 선명한 붉은 경고 점선
  ctx.globalAlpha = alpha * (0.75 + pulse * 0.25);
  ctx.strokeStyle = progress > 0.72 ? '#ffef9f' : '#ff244c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // 발사 원점 경고 링
  ctx.setLineDash([]);
  ctx.fillStyle = '#ff244c';
  ctx.strokeStyle = '#2b0910';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x1, y1, 6 + (1 - progress) * 7, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

/**
 * 흡수 가능 탄막 (spring: 벚꽃 불꽃 구슬 / summer: 태양 화구 / autumn: 붉은 단풍 불씨 구슬)
 */
export function drawAbsorbableBullet(
  ctx,
  x,
  y,
  radius,
  time,
  beingAbsorbed = false,
  angle = Math.PI / 2,
  style = 'spring'
) {
  const cfg = BULLET_CONFIG.absorbable;
  const pulse = 1 + Math.sin(time * 13) * 0.08;
  const r = radius * pulse;

  ctx.save();
  ctx.translate(x, y);

  // 1) 진행 방향 반대로 타오르는 불꽃 꼬리
  ctx.save();
  ctx.rotate(angle + Math.PI);
  const tailLen = beingAbsorbed ? r * 2.7 : r * 2.0;
  const tailGrad = ctx.createLinearGradient(0, 0, tailLen, 0);
  if (style === 'summer') {
    tailGrad.addColorStop(0, 'rgba(255, 224, 92, 0.96)');
    tailGrad.addColorStop(0.55, 'rgba(240, 108, 31, 0.72)');
    tailGrad.addColorStop(1, 'rgba(240, 108, 31, 0)');
  } else if (style === 'autumn') {
    tailGrad.addColorStop(0, 'rgba(255, 212, 92, 0.95)');
    tailGrad.addColorStop(0.5, 'rgba(209, 54, 43, 0.72)');
    tailGrad.addColorStop(1, 'rgba(209, 54, 43, 0)');
  } else if (style === 'winter') {
    tailGrad.addColorStop(0, 'rgba(166, 244, 255, 0.96)');
    tailGrad.addColorStop(0.55, 'rgba(36, 152, 214, 0.75)');
    tailGrad.addColorStop(1, 'rgba(18, 62, 118, 0)');
  } else {
    tailGrad.addColorStop(0, 'rgba(255, 196, 61, 0.92)');
    tailGrad.addColorStop(0.55, 'rgba(232, 74, 27, 0.65)');
    tailGrad.addColorStop(1, 'rgba(232, 74, 27, 0)');
  }
  ctx.fillStyle = tailGrad;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.72);
  ctx.quadraticCurveTo(tailLen * 0.6, -r * 0.32, tailLen, 0);
  ctx.quadraticCurveTo(tailLen * 0.6, r * 0.32, 0, r * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 2) 외곽 먹선 + 화염 구슬 바탕
  ctx.beginPath();
  ctx.arc(0, 0, r + 2.0, 0, Math.PI * 2);
  ctx.fillStyle = style === 'winter' ? '#0d1e38' : cfg.inkColor;
  ctx.fill();

  const orbGrad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.12, 0, 0, r);
  if (style === 'summer') {
    orbGrad.addColorStop(0, '#ffffff');
    orbGrad.addColorStop(0.45, '#ffd447');
    orbGrad.addColorStop(1, '#f05a1a');
  } else if (style === 'autumn') {
    orbGrad.addColorStop(0, '#fff7cc');
    orbGrad.addColorStop(0.48, '#f59f29');
    orbGrad.addColorStop(1, '#c92a2a');
  } else if (style === 'winter') {
    orbGrad.addColorStop(0, '#ffffff');
    orbGrad.addColorStop(0.46, '#7ce8ff');
    orbGrad.addColorStop(1, '#1472b8');
  } else {
    orbGrad.addColorStop(0, cfg.coreColor);
    orbGrad.addColorStop(0.5, cfg.midColor);
    orbGrad.addColorStop(1, cfg.outerColor);
  }
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = orbGrad;
  ctx.fill();

  // 3) 계절별 회전 문양
  ctx.save();
  if (style === 'summer') {
    ctx.rotate(time * 5.2);
    ctx.fillStyle = '#fff5b8';
    ctx.globalAlpha = 0.88;
    for (let i = 0; i < 6; i += 1) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.92);
      ctx.lineTo(-r * 0.2, -r * 0.32);
      ctx.lineTo(r * 0.2, -r * 0.32);
      ctx.closePath();
      ctx.fill();
    }
  } else if (style === 'autumn') {
    ctx.rotate(time * 4.6);
    ctx.fillStyle = '#ffe082';
    ctx.globalAlpha = 0.88;
    for (let i = 0; i < 3; i += 1) {
      ctx.rotate((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.88);
      ctx.lineTo(-r * 0.28, -r * 0.25);
      ctx.lineTo(0, -r * 0.12);
      ctx.lineTo(r * 0.28, -r * 0.25);
      ctx.closePath();
      ctx.fill();
    }
  } else if (style === 'winter') {
    // 6각 청색 영혼 눈꽃 문양
    ctx.rotate(time * 3.8);
    ctx.strokeStyle = '#e8fbff';
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.92;
    for (let i = 0; i < 6; i += 1) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.25);
      ctx.lineTo(0, -r * 0.86);
      ctx.stroke();
    }
  } else {
    ctx.rotate(time * 4.2);
    ctx.fillStyle = cfg.petalColor;
    ctx.globalAlpha = 0.82;
    for (let i = 0; i < 5; i += 1) {
      ctx.rotate((Math.PI * 2) / 5);
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.48, r * 0.2, r * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 4) 백열 중심 코어
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
  ctx.fill();

  if (beingAbsorbed) {
    ctx.strokeStyle = style === 'winter' ? '#b8f5ff' : '#fff5b8';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, r + 4.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * 회피 전용 탄막
 * (spring: 흑자주 가시 파편 / summer: 청백·암적 열선 창 / autumn: 회전 낙엽 칼날 / winter: 빙결 고드름 창)
 */
export function drawDodgeBullet(ctx, x, y, angle, radius, time = 0, style = 'spring') {
  const cfg = BULLET_CONFIG.dodgeOnly;
  const glint = 0.78 + Math.sin(time * 18) * 0.22;

  ctx.save();
  ctx.translate(x, y);

  if (style === 'winter') {
    // 진한 감청 외곽의 날카로운 빙결 고드름 창
    ctx.rotate(angle);
    const len = 23;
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
    iceGrad.addColorStop(0, '#0f2347');
    iceGrad.addColorStop(0.45, '#1d5696');
    iceGrad.addColorStop(1, '#d9f7ff');
    ctx.fillStyle = iceGrad;
    ctx.fill();

    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#09162e';
    ctx.stroke();

    // 예리한 빙결 능선 섬광
    ctx.globalAlpha = glint;
    ctx.strokeStyle = '#e8fbff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-len * 0.55, 0);
    ctx.lineTo(len * 0.82, 0);
    ctx.stroke();

    ctx.restore();
    return;
  }

  if (style === 'summer') {
    // 청백/암적 교차 열선 창 (길고 예리한 광선 창)
    ctx.rotate(angle);
    const len = 24;
    const w = 6.5;

    ctx.beginPath();
    ctx.moveTo(len, 0);
    ctx.lineTo(2, -w);
    ctx.lineTo(-len * 0.85, -w * 0.45);
    ctx.lineTo(-len, 0);
    ctx.lineTo(-len * 0.85, w * 0.45);
    ctx.lineTo(2, w);
    ctx.closePath();

    const spearGrad = ctx.createLinearGradient(-len, 0, len, 0);
    spearGrad.addColorStop(0, '#4a0b1e');
    spearGrad.addColorStop(0.5, '#b81d38');
    spearGrad.addColorStop(1, '#d9ffff');
    ctx.fillStyle = spearGrad;
    ctx.fill();

    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#1a060e';
    ctx.stroke();

    // 청백 고열 심지
    ctx.globalAlpha = glint;
    ctx.strokeStyle = '#b8ffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-len * 0.55, 0);
    ctx.lineTo(len * 0.78, 0);
    ctx.stroke();

    ctx.restore();
    return;
  }

  if (style === 'autumn') {
    // 회전하는 흑적색 낙엽 칼날 (초승달/수리검 실루엣)
    ctx.rotate(time * 11.5);
    const r = radius + 6;

    // 3날 회전 칼날
    for (let i = 0; i < 3; i += 1) {
      ctx.rotate((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.25);
      ctx.quadraticCurveTo(r * 0.95, -r * 0.85, r * 1.05, 0);
      ctx.quadraticCurveTo(r * 0.42, -r * 0.08, 0, r * 0.25);
      ctx.closePath();

      ctx.fillStyle = '#240b14';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#140409';
      ctx.stroke();

      // 붉은 검기 날선 테두리
      ctx.strokeStyle = '#ff2a4b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(r * 0.15, -r * 0.35);
      ctx.quadraticCurveTo(r * 0.86, -r * 0.72, r * 1.0, 0);
      ctx.stroke();
    }

    // 중심 진홍 코어
    ctx.fillStyle = '#ff2a4b';
    ctx.strokeStyle = '#140409';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
    return;
  }

  // 기본(spring): 흑자주 가시 파편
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

  ctx.lineWidth = 2.6;
  ctx.strokeStyle = cfg.inkColor;
  ctx.stroke();

  ctx.lineWidth = 1.25;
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
