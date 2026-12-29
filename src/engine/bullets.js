import { BULLET_CONFIG, LOGICAL_WIDTH, LOGICAL_HEIGHT, PLAYER_CONFIG } from '../config.js';

export const BULLET_TYPE = {
  ABSORBABLE: 'absorbable',
  DODGE_ONLY: 'dodgeOnly',
};

/**
 * 2종 탄막(흡수 가능 황금 불꽃 구슬 / 회피 전용 가시 화살촉) 관리자
 */
export class BulletManager {
  constructor() {
    this.bullets = [];
  }

  clear() {
    this.bullets.length = 0;
  }

  spawn({ x, y, vx, vy, type = BULLET_TYPE.ABSORBABLE, radius = null }) {
    const cfg = type === BULLET_TYPE.ABSORBABLE ? BULLET_CONFIG.absorbable : BULLET_CONFIG.dodgeOnly;
    this.bullets.push({
      x,
      y,
      vx,
      vy,
      type,
      radius: radius ?? cfg.radius,
      age: 0,
      beingAbsorbed: false,
      angle: Math.atan2(vy, vx),
    });
  }

  update(dt, player, { onAbsorb, onPlayerHit }) {
    const margin = 60;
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
          // 사자 중심으로 휘어지며 빨려 들어가는 흡입 벡터
          const pull = PLAYER_CONFIG.absorbPullSpeed;
          const targetVx = (dx / dist) * pull;
          const targetVy = (dy / dist) * pull;
          const blend = Math.min(1, dt * 14);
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

      // 일반 이동
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle = Math.atan2(b.vy, b.vx);

      // 화면 밖 제거
      if (
        b.x < -margin ||
        b.x > LOGICAL_WIDTH + margin ||
        b.y < -margin ||
        b.y > LOGICAL_HEIGHT + margin
      ) {
        this.bullets.splice(i, 1);
        continue;
      }

      // 플레이어 코어 히트박스 피격 판정
      if (player.invulnerableTimer <= 0) {
        const hitR = PLAYER_CONFIG.coreHitboxRadius + b.radius * 0.88;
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
    for (let i = 0; i < this.bullets.length; i += 1) {
      const b = this.bullets[i];
      if (b.type === BULLET_TYPE.ABSORBABLE) {
        drawAbsorbableBullet(ctx, b.x, b.y, b.radius, time + b.age, b.beingAbsorbed);
      } else {
        drawDodgeBullet(ctx, b.x, b.y, b.angle, b.radius);
      }
    }
  }
}

export function drawAbsorbableBullet(ctx, x, y, radius, time, beingAbsorbed = false) {
  const cfg = BULLET_CONFIG.absorbable;
  const pulse = 1 + Math.sin(time * 12) * 0.1;
  const glowR = (beingAbsorbed ? cfg.glowRadius * 1.25 : cfg.glowRadius) * pulse;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const grad = ctx.createRadialGradient(x, y, radius * 0.15, x, y, glowR);
  grad.addColorStop(0, cfg.coreColor);
  grad.addColorStop(0.45, cfg.midColor);
  grad.addColorStop(0.8, 'rgba(255, 106, 26, 0.55)');
  grad.addColorStop(1, 'rgba(255, 106, 26, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, glowR, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = cfg.coreColor;
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.68, 0, Math.PI * 2);
  ctx.fill();

  // 흡수 중일 때 황금 궤적 링 강조
  if (beingAbsorbed) {
    ctx.strokeStyle = 'rgba(255, 240, 160, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, radius * 1.15, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawDodgeBullet(ctx, x, y, angle, radius) {
  const cfg = BULLET_CONFIG.dodgeOnly;
  const halfLen = cfg.length * 0.5;
  const halfW = cfg.width * 0.5;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // 외곽 붉은 위험 글로우
  ctx.shadowColor = cfg.outlineColor;
  ctx.shadowBlur = 10;

  // 날카로운 가시 화살촉 실루엣
  ctx.beginPath();
  ctx.moveTo(halfLen + 3, 0); // 예리한 선단
  ctx.lineTo(-halfLen * 0.2, -halfW);
  ctx.lineTo(-halfLen * 0.72, -halfW * 0.42);
  ctx.lineTo(-halfLen, 0);
  ctx.lineTo(-halfLen * 0.72, halfW * 0.42);
  ctx.lineTo(-halfLen * 0.2, halfW);
  ctx.closePath();

  const fillGrad = ctx.createLinearGradient(-halfLen, 0, halfLen, 0);
  fillGrad.addColorStop(0, cfg.coreColor);
  fillGrad.addColorStop(0.65, cfg.midColor);
  fillGrad.addColorStop(1, '#ff5c8a');
  ctx.fillStyle = fillGrad;
  ctx.fill();

  ctx.lineWidth = 2.2;
  ctx.strokeStyle = cfg.outlineColor;
  ctx.stroke();

  // 중앙 암흑 심지
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#14030f';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(3, radius * 0.4), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
