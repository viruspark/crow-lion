import { AUTUMN_PALETTE, LOGICAL_WIDTH, LOGICAL_HEIGHT, STAGE_BOSS_HP } from '../config.js';
import { drawBackgroundCover, drawSprite } from '../assets/imageLoader.js';
import { BULLET_TYPE } from '../engine/bullets.js';
import { StageBase } from './stageInterface.js';

const PATTERN_NAMES = ['단풍 나선', '검풍 부채꼴', '황혼 낙엽진'];

/**
 * 제3무대 · 가을 — 낙엽과 검풍의 무사
 * - 배경: bg_autumn.png / 보스: boss_autumn.png
 * - 붉은 단풍 불씨 구슬(흡수) + 회전하는 흑적색 낙엽 칼날(회피)
 * - 모든 패턴에서 플레이어 코어 직경(16px)의 2.5배(40px) 이상 안전 빈틈 보장
 */
export class AutumnStage extends StageBase {
  constructor() {
    super({
      id: 'stage3_autumn',
      number: 3,
      seasonName: '가을',
      bossName: '낙엽과 검풍의 무사',
      bannerTitle: '제3무대 · 가을 — 낙엽과 검풍의 무사',
      clearTitle: '가을 무대까지 격파!',
      palette: AUTUMN_PALETTE,
    });
    this.bannerSub = '가을의 검풍';
    this.reset();
  }

  reset() {
    this.boss = {
      x: LOGICAL_WIDTH * 0.5,
      y: 204,
      baseY: 204,
      hp: STAGE_BOSS_HP.autumn,
      maxHp: STAGE_BOSS_HP.autumn,
      hitRadius: 68,
      visualSize: 228,
      phase: 1,
      flashTimer: 0,
      spriteKey: 'bossAutumn',
      currentPatternName: PATTERN_NAMES[0],
    };
    this.moveTime = 0;
    this.patternIndex = 0;
    this.patternTimer = 0.72;
    this.subStep = 0;
    this.spiralPhase = 0;
    this.phase2Announced = false;
  }

  update(dt, { player, bullets, effects }) {
    const boss = this.boss;
    if (!boss || boss.hp <= 0) return;

    if (boss.flashTimer > 0) {
      boss.flashTimer = Math.max(0, boss.flashTimer - dt);
    }

    if (boss.phase === 1 && boss.hp <= boss.maxHp * 0.5) {
      boss.phase = 2;
      if (!this.phase2Announced) {
        this.phase2Announced = true;
        effects.addShake(11, 0.36);
        effects.spawnHitBurst(boss.x, boss.y, AUTUMN_PALETTE.mapleRed, '#240b0e');
        effects.spawnCallout(boss.x, boss.y + 106, '검풍이 낙엽을 가른다!', '#ffe6cc', '#4a0d12');
      }
    }

    // 예리한 무사 활공 궤적
    const speedMul = boss.phase === 2 ? 1.4 : 1.0;
    this.moveTime += dt * 0.98 * speedMul;
    boss.x = LOGICAL_WIDTH * 0.5 + Math.sin(this.moveTime) * 148;
    boss.y = boss.baseY + Math.cos(this.moveTime * 2) * 26;

    this.patternTimer -= dt;
    if (this.patternTimer <= 0) {
      this._executePatternStep(player, bullets);
    }
  }

  _setPattern(index) {
    this.patternIndex = index;
    this.subStep = 0;
    if (this.boss) {
      this.boss.currentPatternName = PATTERN_NAMES[index] ?? PATTERN_NAMES[0];
    }
  }

  _executePatternStep(player, bullets) {
    const boss = this.boss;
    const isP2 = boss.phase === 2;
    const cadence = isP2 ? 0.78 : 1.0;
    const aimAngle = Math.atan2(player.y - boss.y, player.x - boss.x);

    if (this.patternIndex === 0) {
      // 패턴 ①: 단풍 나선 — 쌍방향 회전하며 퍼지는 나선형 단풍 불씨 (흡수 리듬 유도)
      const arms = isP2 ? 4 : 3;
      const speed = isP2 ? 236 : 210;
      this.spiralPhase += 0.36;

      for (let i = 0; i < arms; i += 1) {
        const base = (i * Math.PI * 2) / arms;
        const a1 = base + this.spiralPhase;
        const a2 = base - this.spiralPhase + 0.52;

        if (Math.sin(a1) > -0.15) {
          bullets.spawn({
            x: boss.x,
            y: boss.y + 38,
            vx: Math.cos(a1) * speed,
            vy: Math.sin(a1) * speed,
            type: BULLET_TYPE.ABSORBABLE,
            style: 'autumn',
          });
        }
        if (Math.sin(a2) > -0.15) {
          bullets.spawn({
            x: boss.x,
            y: boss.y + 38,
            vx: Math.cos(a2) * (speed * 0.9),
            vy: Math.sin(a2) * (speed * 0.9),
            type: BULLET_TYPE.ABSORBABLE,
            style: 'autumn',
          });
        }
      }

      this.subStep += 1;
      const waves = isP2 ? 4 : 3;
      if (this.subStep < waves) {
        this.patternTimer = 0.44 * cadence;
      } else {
        this._setPattern(1);
        this.patternTimer = 0.88 * cadence;
      }
    } else if (this.patternIndex === 1) {
      // 패턴 ②: 검풍 부채꼴 — 부채꼴로 베고 지나가는 낙엽 칼날(회피) 사이로 단풍 불씨 교차 전개
      // 칼날 3발 간격 0.36 rad (순수 빈틈 약 105px >= 40px)
      const bladeCount = 3;
      const bladeStep = 0.36;
      const bladeSpeed = isP2 ? 328 : 292;
      const orbSpeed = isP2 ? 235 : 210;

      for (let i = 0; i < bladeCount; i += 1) {
        const offset = (i - (bladeCount - 1) / 2) * bladeStep;
        const a = aimAngle + offset;
        bullets.spawn({
          x: boss.x,
          y: boss.y + 44,
          vx: Math.cos(a) * bladeSpeed,
          vy: Math.sin(a) * bladeSpeed,
          type: BULLET_TYPE.DODGE_ONLY,
          style: 'autumn',
        });
      }

      // 칼날 사이 각도로 펼쳐지는 단풍 불씨 4발
      const orbOffsets = [-0.54, -0.18, 0.18, 0.54];
      for (const off of orbOffsets) {
        const a = Math.PI / 2 + off;
        bullets.spawn({
          x: boss.x,
          y: boss.y + 38,
          vx: Math.cos(a) * orbSpeed,
          vy: Math.sin(a) * orbSpeed,
          type: BULLET_TYPE.ABSORBABLE,
          style: 'autumn',
        });
      }

      this.subStep += 1;
      const waves = isP2 ? 3 : 2;
      if (this.subStep < waves) {
        this.patternTimer = 0.72 * cadence;
      } else {
        this._setPattern(2);
        this.patternTimer = 0.95 * cadence;
      }
    } else {
      // 패턴 ③: 황혼 낙엽진 — 좌우 교차 낙하하는 단풍 불씨 기둥 + 조준 검풍 칼날 2발
      // 레인 간격 92px -> 순수 빈틈 >= 69px (>= 40px 보장)
      const lanes = 5;
      const laneSpacing = 92;
      const startX = LOGICAL_WIDTH * 0.5 - ((lanes - 1) * laneSpacing) / 2;
      const driftX = this.subStep % 2 === 0 ? 34 : -34;
      const orbVy = isP2 ? 242 : 214;

      for (let i = 0; i < lanes; i += 1) {
        const lx = startX + i * laneSpacing;
        bullets.spawn({
          x: lx,
          y: boss.y + 24 + (i % 2) * 18,
          vx: driftX,
          vy: orbVy,
          type: BULLET_TYPE.ABSORBABLE,
          style: 'autumn',
        });
      }

      // 조준 검풍 칼날 2발 (각도 간격 0.48 rad -> 안전 빈틈 >= 145px)
      const bladeSpd = isP2 ? 335 : 298;
      for (const off of [-0.24, 0.24]) {
        const a = aimAngle + off;
        bullets.spawn({
          x: boss.x,
          y: boss.y + 46,
          vx: Math.cos(a) * bladeSpd,
          vy: Math.sin(a) * bladeSpd,
          type: BULLET_TYPE.DODGE_ONLY,
          style: 'autumn',
        });
      }

      this.subStep += 1;
      const waves = isP2 ? 3 : 2;
      if (this.subStep < waves) {
        this.patternTimer = 0.78 * cadence;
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
    const offsetY = Math.sin(time * 0.72) * 5;
    const zoom = 1.05 + Math.sin(time * 0.65) * 0.012;

    drawBackgroundCover(ctx, assets, 'bgAutumn', LOGICAL_WIDTH, LOGICAL_HEIGHT, {
      offsetX,
      offsetY,
      zoom,
    });

    const veil = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
    veil.addColorStop(0, 'rgba(255, 232, 206, 0.1)');
    veil.addColorStop(0.55, 'rgba(240, 180, 130, 0.04)');
    veil.addColorStop(1, 'rgba(46, 18, 20, 0.16)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  }

  renderBoss(ctx, assets, time) {
    const boss = this.boss;
    if (!boss || boss.hp <= 0) return;

    ctx.save();
    if (boss.phase === 2) {
      ctx.save();
      const pulse = 1 + Math.sin(time * 9.5) * 0.08;
      const auraR = boss.visualSize * 0.56 * pulse;
      const aura = ctx.createRadialGradient(boss.x, boss.y, 18, boss.x, boss.y, auraR);
      aura.addColorStop(0, 'rgba(235, 176, 56, 0.36)');
      aura.addColorStop(0.6, 'rgba(201, 49, 43, 0.26)');
      aura.addColorStop(1, 'rgba(201, 49, 43, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(boss.x, boss.y, auraR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const bobY = Math.sin(time * 3.4) * 6;
    drawSprite(ctx, assets, boss.spriteKey, boss.x, boss.y + bobY, boss.visualSize, time);

    if (boss.flashTimer > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(0.9, boss.flashTimer * 7.5);
      const flash = ctx.createRadialGradient(boss.x, boss.y + bobY, 8, boss.x, boss.y + bobY, 98);
      flash.addColorStop(0, '#ffffff');
      flash.addColorStop(0.55, 'rgba(255, 218, 145, 0.85)');
      flash.addColorStop(1, 'rgba(255, 218, 145, 0)');
      ctx.fillStyle = flash;
      ctx.beginPath();
      ctx.arc(boss.x, boss.y + bobY, 98, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }
}
