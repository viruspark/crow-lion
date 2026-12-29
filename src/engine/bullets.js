import { BULLET_CONFIG, LOGICAL_WIDTH, LOGICAL_HEIGHT, PLAYER_CONFIG } from '../config.js';

export const BULLET_TYPE = {
  ABSORBABLE: 'absorbable',
  DODGE_ONLY: 'dodgeOnly',
};

/**
 * 1무대 테마형 2종 탄막 관리자
 * - 흡수 가능: 벚꽃 불꽃 구슬 (먹선 테두리 + 회전 꽃잎 문양 + 황금 불꽃 꼬리)
 * - 회피 전용: 흑자주 가시 파편 (먹선 외곽 + 남보라 마름모 화살촉 + 번쩍이는 진홍 코어)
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
    const margin = 64;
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

      // 플레이어 코어 히트박스(반경 8px) 피격 판정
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
    for (let i = 0; i < this.bullets.length; i += 1) {
      const b = this.bullets[i];
      if (b.type === BULLET_TYPE.ABSORBABLE) {
        drawAbsorbableBullet(ctx, b.x, b.y, b.radius, time + b.age, b.beingAbsorbed, b.angle);
      } else {
        drawDodgeBullet(ctx, b.x, b.y, b.angle, b.radius, time + b.age);
      }
    }
  }
}

/**
 * 흡수 가능 탄막: 벚꽃 불꽃 구슬
 * 밝은 봄 배경 위에서 즉시 읽히도록 먹선 테두리 + 타오르는 꼬리 + 회전 꽃잎 문양 + 황금 코어 적용
 */
export function drawAbsorbableBullet(
  ctx,
  x,
  y,
  radius,
  time,
  beingAbsorbed = false,
  angle = Math.PI / 2
) {
  const cfg = BULLET_CONFIG.absorbable;
  const pulse = 1 + Math.sin(time * 13) * 0.08;
  const r = radius * pulse;

  ctx.save();
  ctx.translate(x, y);

  // 1) 진행 방향 반대로 타오르는 황금 불꽃 꼬리
  ctx.save();
  ctx.rotate(angle + Math.PI);
  const tailLen = beingAbsorbed ? r * 2.6 : r * 1.9;
  const tailGrad = ctx.createLinearGradient(0, 0, tailLen, 0);
  tailGrad.addColorStop(0, 'rgba(255, 196, 61, 0.92)');
  tailGrad.addColorStop(0.55, 'rgba(232, 74, 27, 0.65)');
  tailGrad.addColorStop(1, 'rgba(232, 74, 27, 0)');
  ctx.fillStyle = tailGrad;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.72);
  ctx.quadraticCurveTo(tailLen * 0.6, -r * 0.32, tailLen, 0);
  ctx.quadraticCurveTo(tailLen * 0.6, r * 0.32, 0, r * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 2) 외곽 먹선 + 주홍 화염 링 (밝은 배경 대비 확보)
  ctx.beginPath();
  ctx.arc(0, 0, r + 1.8, 0, Math.PI * 2);
  ctx.fillStyle = cfg.inkColor;
  ctx.fill();

  const orbGrad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.12, 0, 0, r);
  orbGrad.addColorStop(0, cfg.coreColor);
  orbGrad.addColorStop(0.5, cfg.midColor);
  orbGrad.addColorStop(1, cfg.outerColor);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = orbGrad;
  ctx.fill();

  // 3) 회전하는 5장 벚꽃 불꽃 문양
  ctx.save();
  ctx.rotate(time * 4.2);
  ctx.fillStyle = cfg.petalColor;
  ctx.globalAlpha = 0.82;
  for (let i = 0; i < 5; i += 1) {
    ctx.rotate((Math.PI * 2) / 5);
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.48, r * 0.2, r * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 4) 백열 황금 중심 코어
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
  ctx.fill();

  // 흡수 흡입 중 강조 링
  if (beingAbsorbed) {
    ctx.strokeStyle = '#fff5b8';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, r + 4.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * 회피 전용 탄막: 흑자주 가시 파편
 * 어두운 남보라·먹선 외곽 + 선명하게 번쩍이는 진홍 코어의 날카로운 마름모/화살촉 파편
 */
export function drawDodgeBullet(ctx, x, y, angle, radius, time = 0) {
  const cfg = BULLET_CONFIG.dodgeOnly;
  const halfLen = cfg.length * 0.5;
  const halfW = cfg.width * 0.5;
  const glint = 0.78 + Math.sin(time * 18) * 0.22;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // 1) 날카로운 흑자주 마름모/가시 화살촉 실루엣 + 두꺼운 먹선 외곽
  ctx.beginPath();
  ctx.moveTo(halfLen + 4, 0); // 예리한 선단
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

  // 내부 진홍 위협 테두리 하이라이트
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = cfg.crimsonCore;
  ctx.stroke();

  // 2) 번쩍이는 진홍 마름모 코어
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

  // 코어 섬광 하이라이트
  ctx.globalAlpha = glint;
  ctx.fillStyle = cfg.crimsonHighlight;
  ctx.beginPath();
  ctx.arc(1.5, 0, Math.max(2.2, radius * 0.26), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
