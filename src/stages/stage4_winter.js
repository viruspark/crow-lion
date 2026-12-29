import { LOGICAL_WIDTH, LOGICAL_HEIGHT, STAGE_BOSS_HP, WINTER_PALETTE } from '../config.js';
import { drawBackgroundCover, drawSprite } from '../assets/imageLoader.js';
import { BULLET_TYPE } from '../engine/bullets.js';
import { StageBase } from './stageInterface.js';

const PATTERN_NAMES = ['영혼 눈꽃', '빙결 고드름진', '한겨울 폭풍'];

/**
 * 제4무대 · 겨울 — 설원의 빙결왕 (최종 보스)
 * - 배경: bg_winter.png / 보스: boss_winter.png
 * - 청색 영혼 불꽃 구슬(흡수) + 빙결 고드름 창(회피, 예고선 연계)
 * - 고밀도 최종 결전 탄막에서도 플레이어 코어 직경(16px)의 2.5배(40px) 이상 안전 통로 보장
 */
export class WinterStage extends StageBase {
  constructor() {
    super({
      id: 'stage4_winter',
      number: 4,
      seasonName: '겨울',
      bossName: '설원의 빙결왕',
      bannerTitle: '제4무대 · 겨울 — 설원의 빙결왕',
      clearTitle: '사계절 평정!',
      palette: WINTER_PALETTE,
    });
    this.bannerSub = '겨울의 설원';
    this.reset();
  }

  reset() {
    this.boss = {
      x: LOGICAL_WIDTH * 0.5,
      y: 204,
      baseY: 204,
      hp: STAGE_BOSS_HP.winter,
      maxHp: STAGE_BOSS_HP.winter,
      hitRadius: 72,
      visualSize: 234,
      phase: 1,
      flashTimer: 0,
      spriteKey: 'bossWinter',
      currentPatternName: PATTERN_NAMES[0],
    };
    this.moveTime = 0;
    this.patternIndex = 0;
    this.patternTimer = 0.72;
    this.subStep = 0;
    this.snowflakeAngle = 0;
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
        effects.addShake(12, 0.38);
        effects.spawnHitBurst(boss.x, boss.y, WINTER_PALETTE.frostCyan, '#0d1e38');
        effects.spawnCallout(boss.x, boss.y + 108, '만년 설원이 깨어난다!', '#e8fbff', '#0f2544');
      }
    }

    // 장엄한 설원 빙결왕 부유 궤적
    const speedMul = boss.phase === 2 ? 1.38 : 1.0;
    this.moveTime += dt * 0.88 * speedMul;
    boss.x = LOGICAL_WIDTH * 0.5 + Math.sin(this.moveTime) * 144;
    boss.y = boss.baseY + Math.sin(this.moveTime * 2) * 26;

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

    if (this.patternIndex === 0) {
      // 패턴 ①: 영혼 눈꽃 — 회전하는 6각 눈꽃 고리 형태로 퍼지는 영혼 불꽃 구슬 (연속 흡수 유도)
      const arms = 6;
      const baseSpeed = isP2 ? 236 : 210;
      this.snowflakeAngle += 0.32;

      for (let i = 0; i < arms; i += 1) {
        const a = this.snowflakeAngle + (i * Math.PI * 2) / arms;
        if (Math.sin(a) > -0.25) {
          bullets.spawn({
            x: boss.x + Math.cos(a) * 26,
            y: boss.y + 30 + Math.sin(a) * 20,
            vx: Math.cos(a) * baseSpeed,
            vy: Math.sin(a) * baseSpeed,
            type: BULLET_TYPE.ABSORBABLE,
            style: 'winter',
          });
          // 눈꽃 가지 이중 탄막 (시차 형성)
          bullets.spawn({
            x: boss.x + Math.cos(a) * 12,
            y: boss.y + 30 + Math.sin(a) * 10,
            vx: Math.cos(a) * (baseSpeed * 0.78),
            vy: Math.sin(a) * (baseSpeed * 0.78),
            type: BULLET_TYPE.ABSORBABLE,
            style: 'winter',
          });
        }
      }

      this.subStep += 1;
      const waves = isP2 ? 4 : 3;
      if (this.subStep < waves) {
        this.patternTimer = 0.56 * cadence;
      } else {
        this._setPattern(1);
        this.patternTimer = 0.88 * cadence;
      }
    } else if (this.patternIndex === 1) {
      // 패턴 ②: 빙결 고드름진 — 예고선 후 낙하하는 3줄 고드름 창 + 사이 안전 통로로 영혼 불꽃 전개
      // 레인 간격 144px (안전 통로 폭 >= 120px >= 40px 보장)
      const offsetShift = this.subStep % 2 === 0 ? 0 : 48;
      const spearXs = [108 + offsetShift, 252 + offsetShift * 0.3, 396 - offsetShift * 0.6];
      const spearSpeed = isP2 ? 485 : 435;

      sound?.playTelegraphWarning();

      for (const sx of spearXs) {
        bullets.spawnTelegraph({
          x1: sx,
          y1: 118,
          x2: sx,
          y2: LOGICAL_HEIGHT,
          duration: 0.55,
          onComplete: () => {
            const count = isP2 ? 3 : 2;
            for (let k = 0; k < count; k += 1) {
              bullets.spawn({
                x: sx,
                y: 118 - k * 38,
                vx: 0,
                vy: spearSpeed,
                type: BULLET_TYPE.DODGE_ONLY,
                style: 'winter',
              });
            }
          },
        });
      }

      // 고드름 사이 안전 통로로 내려오는 영혼 불꽃 구슬 4발
      const orbXs = [64, 180, 324, 462];
      for (const ox of orbXs) {
        bullets.spawn({
          x: ox,
          y: boss.y + 34,
          vx: 0,
          vy: isP2 ? 230 : 204,
          type: BULLET_TYPE.ABSORBABLE,
          style: 'winter',
        });
      }

      this.subStep += 1;
      const waves = isP2 ? 3 : 2;
      if (this.subStep < waves) {
        this.patternTimer = 0.92 * cadence;
      } else {
        this._setPattern(2);
        this.patternTimer = 1.0 * cadence;
      }
    } else {
      // 패턴 ③: 한겨울 폭풍 — 사방 확산 영혼 불꽃 + 안전 틈새가 보장된 회전 빙결 벽
      const burstCount = isP2 ? 8 : 7;
      const burstSpeed = isP2 ? 235 : 210;
      this.snowflakeAngle += 0.42;

      for (let i = 0; i < burstCount; i += 1) {
        const a = this.snowflakeAngle + (i * Math.PI * 2) / burstCount;
        if (Math.sin(a) > -0.18) {
          bullets.spawn({
            x: boss.x,
            y: boss.y + 40,
            vx: Math.cos(a) * burstSpeed,
            vy: Math.sin(a) * burstSpeed,
            type: BULLET_TYPE.ABSORBABLE,
            style: 'winter',
          });
        }
      }

      // 안전 틈새(폭 116px >= 40px)를 남긴 빙결 고드름 벽
      const safeGapCenter =
        LOGICAL_WIDTH * 0.5 + Math.sin(this.subStep * 1.45) * 124;
      const safeHalfWidth = 58;
      const wallStep = 66;
      const wallSpeed = isP2 ? 305 : 272;

      for (let wx = 44; wx <= LOGICAL_WIDTH - 44; wx += wallStep) {
        if (Math.abs(wx - safeGapCenter) < safeHalfWidth) continue;
        bullets.spawn({
          x: wx,
          y: boss.y + 46,
          vx: (this.subStep % 2 === 0 ? 18 : -18),
          vy: wallSpeed,
          type: BULLET_TYPE.DODGE_ONLY,
          style: 'winter',
        });
      }

      this.subStep += 1;
      const waves = isP2 ? 3 : 2;
      if (this.subStep < waves) {
        this.patternTimer = 0.86 * cadence;
      } else {
        this._setPattern(0);
        this.patternTimer = 1.05 * cadence;
      }
    }
  }

  renderBackground(ctx, time, { assets, player } = {}) {
    const pxNorm = player ? (player.x - LOGICAL_WIDTH * 0.5) / (LOGICAL_WIDTH * 0.5) : 0;
    const bxNorm = this.boss ? (this.boss.x - LOGICAL_WIDTH * 0.5) / (LOGICAL_WIDTH * 0.5) : 0;
    const offsetX = -(pxNorm * 7 + bxNorm * 4);
    const offsetY = Math.sin(time * 0.68) * 5;
    const zoom = 1.05 + Math.sin(time * 0.6) * 0.012;

    drawBackgroundCover(ctx, assets, 'bgWinter', LOGICAL_WIDTH, LOGICAL_HEIGHT, {
      offsetX,
      offsetY,
      zoom,
    });

    const veil = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
    veil.addColorStop(0, 'rgba(230, 245, 255, 0.12)');
    veil.addColorStop(0.55, 'rgba(216, 238, 252, 0.04)');
    veil.addColorStop(1, 'rgba(15, 36, 68, 0.16)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  }

  renderBoss(ctx, assets, time) {
    const boss = this.boss;
    if (!boss || boss.hp <= 0) return;

    ctx.save();
    if (boss.phase === 2) {
      ctx.save();
      const pulse = 1 + Math.sin(time * 8.5) * 0.08;
      const auraR = boss.visualSize * 0.56 * pulse;
      const aura = ctx.createRadialGradient(boss.x, boss.y, 18, boss.x, boss.y, auraR);
      aura.addColorStop(0, 'rgba(184, 242, 255, 0.44)');
      aura.addColorStop(0.6, 'rgba(31, 95, 153, 0.24)');
      aura.addColorStop(1, 'rgba(31, 95, 153, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(boss.x, boss.y, auraR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const bobY = Math.sin(time * 3.0) * 6;
    drawSprite(ctx, assets, boss.spriteKey, boss.x, boss.y + bobY, boss.visualSize, time);

    if (boss.flashTimer > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(0.9, boss.flashTimer * 7.5);
      const flash = ctx.createRadialGradient(boss.x, boss.y + bobY, 8, boss.x, boss.y + bobY, 102);
      flash.addColorStop(0, '#ffffff');
      flash.addColorStop(0.55, 'rgba(170, 236, 255, 0.88)');
      flash.addColorStop(1, 'rgba(170, 236, 255, 0)');
      ctx.fillStyle = flash;
      ctx.beginPath();
      ctx.arc(boss.x, boss.y + bobY, 102, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }
}
