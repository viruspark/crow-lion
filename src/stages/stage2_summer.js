import { LOGICAL_WIDTH, LOGICAL_HEIGHT, STAGE_BOSS_HP, SUMMER_PALETTE } from '../config.js';
import { drawBackgroundCover, drawSprite } from '../assets/imageLoader.js';
import { BULLET_TYPE } from '../engine/bullets.js';
import { StageBase } from './stageInterface.js';

const PATTERN_NAMES = ['태양 연사', '폭염 교차열선', '화염 윤회'];

/**
 * 제2무대 · 여름 — 태양의 화염신
 * - 배경: bg_summer.png / 보스: boss_summer.png
 * - 예고선(0.55초 붉은 점선 경고) 후 고속 열선 창 발사 + 태양 화구 연사
 * - 모든 패턴에서 플레이어 코어 직경(16px)의 2.5배(40px) 이상 안전 빈틈 보장
 */
export class SummerStage extends StageBase {
  constructor() {
    super({
      id: 'stage2_summer',
      number: 2,
      seasonName: '여름',
      bossName: '태양의 화염신',
      bannerTitle: '제2무대 · 여름 — 태양의 화염신',
      clearTitle: '2무대 격파!',
      palette: SUMMER_PALETTE,
    });
    this.bannerSub = '여름의 화염';
    this.reset();
  }

  reset() {
    this.boss = {
      x: LOGICAL_WIDTH * 0.5,
      y: 202,
      baseY: 202,
      hp: STAGE_BOSS_HP.summer,
      maxHp: STAGE_BOSS_HP.summer,
      hitRadius: 70,
      visualSize: 228,
      phase: 1,
      flashTimer: 0,
      spriteKey: 'bossSummer',
      currentPatternName: PATTERN_NAMES[0],
    };
    this.moveTime = 0;
    this.patternIndex = 0;
    this.patternTimer = 0.72;
    this.subStep = 0;
    this.haloAngle = 0;
    this.phase2Announced = false;
  }

  update(dt, { player, bullets, effects, sound }) {
    const boss = this.boss;
    if (!boss || boss.hp <= 0) return;

    if (boss.flashTimer > 0) {
      boss.flashTimer = Math.max(0, boss.flashTimer - dt);
    }

    if (boss.phase === 1 && boss.hp <= boss.maxHp * 0.5) {
      boss.phase = 2;
      if (!this.phase2Announced) {
        this.phase2Announced = true;
        effects.addShake(10, 0.34);
        effects.spawnHitBurst(boss.x, boss.y, SUMMER_PALETTE.solarGold, '#4a1b08');
        effects.spawnCallout(boss.x, boss.y + 106, '태양의 불꽃이 타오른다!', '#fff6cc', '#5e1a08');
      }
    }

    // 힘찬 태양 궤적 8자 부유
    const speedMul = boss.phase === 2 ? 1.38 : 1.0;
    this.moveTime += dt * 0.94 * speedMul;
    boss.x = LOGICAL_WIDTH * 0.5 + Math.sin(this.moveTime) * 144;
    boss.y = boss.baseY + Math.sin(this.moveTime * 2) * 28;

    this.patternTimer -= dt;
    if (this.patternTimer <= 0) {
      this._executePatternStep(player, bullets, sound);
    }
  }

  _setPattern(index) {
    this.patternIndex = index;
    this.subStep = 0;
    if (this.boss) {
      this.boss.currentPatternName = PATTERN_NAMES[index] ?? PATTERN_NAMES[0];
    }
  }

  _executePatternStep(player, bullets, sound) {
    const boss = this.boss;
    const isP2 = boss.phase === 2;
    const cadence = isP2 ? 0.78 : 1.0;
    const aimAngle = Math.atan2(player.y - boss.y, player.x - boss.x);

    if (this.patternIndex === 0) {
      // 패턴 ①: 태양 연사 — 연속 흡수 콤보를 유도하는 리드미컬한 태양 화구 연사
      // 각도 간격 0.26 rad -> r=340px 기준 순수 빈틈 약 65px (>= 40px)
      const count = isP2 ? 6 : 5;
      const spreadStep = 0.26;
      const speed = isP2 ? 250 : 224;
      const sway = (this.subStep - 1) * 0.08;
      const startAngle = Math.PI / 2 + sway - ((count - 1) * spreadStep) / 2;

      for (let i = 0; i < count; i += 1) {
        const a = startAngle + i * spreadStep;
        bullets.spawn({
          x: boss.x,
          y: boss.y + 44,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          type: BULLET_TYPE.ABSORBABLE,
          style: 'summer',
        });
      }

      this.subStep += 1;
      if (this.subStep < 3) {
        this.patternTimer = 0.54 * cadence;
      } else {
        this._setPattern(1);
        this.patternTimer = 0.85 * cadence;
      }
    } else if (this.patternIndex === 1) {
      // 패턴 ②: 폭염 교차열선 — 0.55초 붉은 점선 예고선으로 안전 지대를 안내 후 고속 열선 창 발사 + 중앙 태양 화구
      const spearSpeed = isP2 ? 495 : 445;
      const leftOrigin = { x: 42, y: 170 };
      const rightOrigin = { x: LOGICAL_WIDTH - 42, y: 170 };
      const targetLeft = { x: LOGICAL_WIDTH - 76, y: LOGICAL_HEIGHT };
      const targetRight = { x: 76, y: LOGICAL_HEIGHT };

      const pairs = [
        [leftOrigin, targetLeft],
        [rightOrigin, targetRight],
      ];

      sound?.playTelegraphWarning();

      for (const [orig, dest] of pairs) {
        const ang = Math.atan2(dest.y - orig.y, dest.x - orig.x);
        bullets.spawnTelegraph({
          x1: orig.x,
          y1: orig.y,
          x2: dest.x,
          y2: dest.y,
          duration: 0.55,
          onComplete: () => {
            const volleyCount = isP2 ? 3 : 2;
            for (let k = 0; k < volleyCount; k += 1) {
              const lag = k * 34;
              bullets.spawn({
                x: orig.x - Math.cos(ang) * lag,
                y: orig.y - Math.sin(ang) * lag,
                vx: Math.cos(ang) * spearSpeed,
                vy: Math.sin(ang) * spearSpeed,
                type: BULLET_TYPE.DODGE_ONLY,
                style: 'summer',
              });
            }
          },
        });
      }

      // 중앙 안전 지대로 내려오는 태양 화구 3발 (흡수 기회 제공)
      for (let i = -1; i <= 1; i += 1) {
        const a = Math.PI / 2 + i * 0.24;
        bullets.spawn({
          x: boss.x,
          y: boss.y + 42,
          vx: Math.cos(a) * 212,
          vy: Math.sin(a) * 212,
          type: BULLET_TYPE.ABSORBABLE,
          style: 'summer',
        });
      }

      this.subStep += 1;
      const waves = isP2 ? 2 : 1;
      if (this.subStep < waves) {
        this.patternTimer = 1.05 * cadence;
      } else {
        this._setPattern(2);
        this.patternTimer = 1.12 * cadence;
      }
    } else {
      // 패턴 ③: 화염 윤회 — 태양 광륜처럼 회전·확산하는 화구 고리 + 조준 열선 창 2발
      const ringCount = isP2 ? 9 : 8;
      const ringSpeed = isP2 ? 228 : 204;
      this.haloAngle += 0.36;

      for (let i = 0; i < ringCount; i += 1) {
        const a = this.haloAngle + (i * Math.PI * 2) / ringCount;
        if (Math.sin(a) > -0.25) {
          bullets.spawn({
            x: boss.x + Math.cos(a) * 28,
            y: boss.y + 28 + Math.sin(a) * 22,
            vx: Math.cos(a) * ringSpeed,
            vy: Math.sin(a) * ringSpeed,
            type: BULLET_TYPE.ABSORBABLE,
            style: 'summer',
          });
        }
      }

      // 조준 열선 창 2발 (각도 간격 0.46 rad -> r=340px 기준 빈틈 약 140px)
      const spearSpd = isP2 ? 345 : 310;
      for (const offset of [-0.23, 0.23]) {
        const a = aimAngle + offset;
        bullets.spawn({
          x: boss.x,
          y: boss.y + 46,
          vx: Math.cos(a) * spearSpd,
          vy: Math.sin(a) * spearSpd,
          type: BULLET_TYPE.DODGE_ONLY,
          style: 'summer',
        });
      }

      this.subStep += 1;
      const waves = isP2 ? 3 : 2;
      if (this.subStep < waves) {
        this.patternTimer = 0.66 * cadence;
      } else {
        this._setPattern(0);
        this.patternTimer = 1.0 * cadence;
      }
    }
  }

  renderBackground(ctx, time, { assets, player } = {}) {
    const pxNorm = player ? (player.x - LOGICAL_WIDTH * 0.5) / (LOGICAL_WIDTH * 0.5) : 0;
    const bxNorm = this.boss ? (this.boss.x - LOGICAL_WIDTH * 0.5) / (LOGICAL_WIDTH * 0.5) : 0;
    const offsetX = -(pxNorm * 7 + bxNorm * 4);
    const offsetY = Math.sin(time * 0.78) * 5;
    const zoom = 1.05 + Math.sin(time * 0.7) * 0.012;

    drawBackgroundCover(ctx, assets, 'bgSummer', LOGICAL_WIDTH, LOGICAL_HEIGHT, {
      offsetX,
      offsetY,
      zoom,
    });

    const veil = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
    veil.addColorStop(0, 'rgba(255, 246, 224, 0.12)');
    veil.addColorStop(0.55, 'rgba(255, 244, 214, 0.04)');
    veil.addColorStop(1, 'rgba(14, 62, 64, 0.14)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  }

  renderBoss(ctx, assets, time) {
    const boss = this.boss;
    if (!boss || boss.hp <= 0) return;

    ctx.save();
    if (boss.phase === 2) {
      ctx.save();
      const pulse = 1 + Math.sin(time * 9) * 0.08;
      const auraR = boss.visualSize * 0.56 * pulse;
      const aura = ctx.createRadialGradient(boss.x, boss.y, 18, boss.x, boss.y, auraR);
      aura.addColorStop(0, 'rgba(255, 220, 110, 0.42)');
      aura.addColorStop(0.6, 'rgba(240, 108, 31, 0.24)');
      aura.addColorStop(1, 'rgba(240, 108, 31, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(boss.x, boss.y, auraR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const bobY = Math.sin(time * 3.6) * 6;
    drawSprite(ctx, assets, boss.spriteKey, boss.x, boss.y + bobY, boss.visualSize, time);

    if (boss.flashTimer > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(0.9, boss.flashTimer * 7.5);
      const flash = ctx.createRadialGradient(boss.x, boss.y + bobY, 8, boss.x, boss.y + bobY, 98);
      flash.addColorStop(0, '#ffffff');
      flash.addColorStop(0.55, 'rgba(255, 232, 150, 0.85)');
      flash.addColorStop(1, 'rgba(255, 232, 150, 0)');
      ctx.fillStyle = flash;
      ctx.beginPath();
      ctx.arc(boss.x, boss.y + bobY, 98, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }
}
