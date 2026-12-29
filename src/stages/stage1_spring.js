import { LOGICAL_WIDTH, LOGICAL_HEIGHT, SPRING_PALETTE } from '../config.js';
import { drawBackgroundCover, drawSprite } from '../assets/imageLoader.js';
import { BULLET_TYPE } from '../engine/bullets.js';
import { StageBase } from './stageInterface.js';

const PATTERN_NAMES = ['꽃비 부채꼴', '봄바람 회오리', '벚꽃 울타리'];

/**
 * 제1무대 · 봄 — 꽃바람의 수호령 (Phase 2 업그레이드)
 * - 풀블리드 봄 배경(bg_spring.png) + 패럴랙스/숨쉬기
 * - 1.38배 확대된 보스 스프라이트(224px) & 50~75초 격파 페이스(체력 1250)
 * - 이름 있는 패턴 3종 순환 (모든 패턴에서 안전 빈틈 ≥ 40px 수학적 보장)
 */
export class SpringStage extends StageBase {
  constructor() {
    super({
      id: 'stage1_spring',
      number: 1,
      seasonName: '봄',
      bossName: '꽃바람의 수호령',
      bannerTitle: '제1무대 · 봄 — 꽃바람의 수호령',
      clearTitle: '1무대 격파!',
      palette: SPRING_PALETTE,
    });
    this.reset();
  }

  reset() {
    this.boss = {
      x: LOGICAL_WIDTH * 0.5,
      y: 204,
      baseY: 204,
      hp: 1250,
      maxHp: 1250,
      hitRadius: 68,
      visualSize: 224, // Phase 1(162px) 대비 1.38배 확대
      phase: 1,
      flashTimer: 0,
      spriteKey: 'bossSpring',
      currentPatternName: PATTERN_NAMES[0],
    };
    this.moveTime = 0;
    this.patternIndex = 0;
    this.patternTimer = 0.75;
    this.subStep = 0;
    this.swirlAngle = 0;
    this.phase2Announced = false;
  }

  update(dt, { player, bullets, effects }) {
    const boss = this.boss;
    if (!boss || boss.hp <= 0) return;

    if (boss.flashTimer > 0) {
      boss.flashTimer = Math.max(0, boss.flashTimer - dt);
    }

    // 체력 50% 이하 2단계 가속
    if (boss.phase === 1 && boss.hp <= boss.maxHp * 0.5) {
      boss.phase = 2;
      if (!this.phase2Announced) {
        this.phase2Announced = true;
        effects.addShake(9, 0.32);
        effects.spawnHitBurst(boss.x, boss.y, SPRING_PALETTE.sakuraPink, '#5c1f38');
        effects.spawnCallout(boss.x, boss.y + 104, '꽃바람이 거세진다!', '#fff4f8', '#6b1839');
      }
    }

    // 우아한 8자 부유 이동
    const speedMul = boss.phase === 2 ? 1.36 : 1.0;
    this.moveTime += dt * 0.86 * speedMul;
    boss.x = LOGICAL_WIDTH * 0.5 + Math.sin(this.moveTime) * 136;
    boss.y = boss.baseY + Math.sin(this.moveTime * 2) * 30;

    // 패턴 3종 순환 실행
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
      // 패턴 ①: 꽃비 부채꼴 — 황금 벚꽃 불꽃 구슬이 부채꼴 리듬으로 펼쳐져 연속 흡수 유도
      // 각도 간격 0.25 rad -> r=340px 기준 중심 간격 85px, 순수 빈틈 약 62px (>= 40px)
      const count = isP2 ? 7 : 6;
      const spreadStep = 0.25;
      const speed = isP2 ? 236 : 210;
      const sway = (this.subStep % 2 === 0 ? -0.05 : 0.05);
      const startAngle = Math.PI / 2 + sway - ((count - 1) * spreadStep) / 2;

      for (let i = 0; i < count; i += 1) {
        const a = startAngle + i * spreadStep;
        bullets.spawn({
          x: boss.x,
          y: boss.y + 44,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          type: BULLET_TYPE.ABSORBABLE,
        });
      }

      this.subStep += 1;
      if (this.subStep < 2) {
        this.patternTimer = 0.68 * cadence;
      } else {
        this._setPattern(1);
        this.patternTimer = 0.95 * cadence;
      }
    } else if (this.patternIndex === 1) {
      // 패턴 ②: 봄바람 회오리 — 벚꽃 불꽃 고리/나선 전개 + 중간 가시 파편 교차
      // 7방위 고리(간격 0.897 rad -> r=200px에서도 순수 빈틈 >= 150px) + 2발 가시 파편(간격 0.44 rad)
      const ringCount = isP2 ? 8 : 7;
      const ringSpeed = isP2 ? 220 : 196;
      this.swirlAngle += 0.34;

      for (let i = 0; i < ringCount; i += 1) {
        const a = this.swirlAngle + (i * Math.PI * 2) / ringCount;
        // 아래쪽 반구 위주로 펼쳐져 플레이어에게 도달
        if (Math.sin(a) > -0.22) {
          bullets.spawn({
            x: boss.x + Math.cos(a) * 26,
            y: boss.y + 30 + Math.sin(a) * 20,
            vx: Math.cos(a) * ringSpeed,
            vy: Math.sin(a) * ringSpeed,
            type: BULLET_TYPE.ABSORBABLE,
          });
        }
      }

      // 가시 파편 2발 조준 전개 (간격 0.44 rad -> 순수 빈틈 >= 130px)
      const shardSpeed = isP2 ? 315 : 282;
      for (let s = 0; s < 2; s += 1) {
        const offset = (s === 0 ? -0.22 : 0.22);
        const a = aimAngle + offset;
        bullets.spawn({
          x: boss.x,
          y: boss.y + 46,
          vx: Math.cos(a) * shardSpeed,
          vy: Math.sin(a) * shardSpeed,
          type: BULLET_TYPE.DODGE_ONLY,
        });
      }

      this.subStep += 1;
      const waves = isP2 ? 3 : 2;
      if (this.subStep < waves) {
        this.patternTimer = 0.62 * cadence;
      } else {
        this._setPattern(2);
        this.patternTimer = 1.0 * cadence;
      }
    } else {
      // 패턴 ③: 벚꽃 울타리 — 기둥·종 모양 대형으로 불꽃 구슬과 가시 파편 교차 전개
      // 레인 간격 88px (최대 탄막 반경 합 23px -> 순수 빈틈 65px >= 40px 수학적 보장)
      const lanes = 5;
      const laneSpacing = 88;
      const startX = LOGICAL_WIDTH * 0.5 - ((lanes - 1) * laneSpacing) / 2;
      const baseSpeed = isP2 ? 255 : 225;

      for (let i = 0; i < lanes; i += 1) {
        const lx = startX + i * laneSpacing;
        // 종 모양 곡선 오프셋(가운데가 먼저 내려오는 실루엣)
        const bellOffset = Math.abs(i - 2) * 26;
        const isSpikeLane = (i + this.subStep) % 2 === 1;

        bullets.spawn({
          x: lx,
          y: boss.y + 38 - bellOffset * 0.45,
          vx: 0,
          vy: isSpikeLane ? baseSpeed * 1.12 : baseSpeed * 0.94,
          type: isSpikeLane ? BULLET_TYPE.DODGE_ONLY : BULLET_TYPE.ABSORBABLE,
        });
      }

      this.subStep += 1;
      const waves = isP2 ? 3 : 2;
      if (this.subStep < waves) {
        this.patternTimer = 0.72 * cadence;
      } else {
        this._setPattern(0);
        this.patternTimer = 1.05 * cadence;
      }
    }
  }

  renderBackground(ctx, time, { assets, player } = {}) {
    // 보스·플레이어 위치에 반응하는 미세 패럴랙스 + 호흡 줌
    const pxNorm = player ? (player.x - LOGICAL_WIDTH * 0.5) / (LOGICAL_WIDTH * 0.5) : 0;
    const bxNorm = this.boss ? (this.boss.x - LOGICAL_WIDTH * 0.5) / (LOGICAL_WIDTH * 0.5) : 0;
    const offsetX = -(pxNorm * 7 + bxNorm * 4);
    const offsetY = Math.sin(time * 0.7) * 5;
    const zoom = 1.05 + Math.sin(time * 0.62) * 0.012;

    drawBackgroundCover(ctx, assets, 'bgSpring', LOGICAL_WIDTH, LOGICAL_HEIGHT, {
      offsetX,
      offsetY,
      zoom,
    });

    // 상단 HUD 가독성과 전경 탄막 대비를 돕는 은은한 봄빛 대기 막
    const veil = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
    veil.addColorStop(0, 'rgba(252, 244, 232, 0.14)');
    veil.addColorStop(0.5, 'rgba(255, 250, 244, 0.04)');
    veil.addColorStop(1, 'rgba(28, 42, 46, 0.12)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  }

  renderBoss(ctx, assets, time) {
    const boss = this.boss;
    if (!boss || boss.hp <= 0) return;

    ctx.save();
    // 2단계 격화 시 은은한 벚꽃·금빛 오라
    if (boss.phase === 2) {
      ctx.save();
      const pulse = 1 + Math.sin(time * 8) * 0.07;
      const auraR = boss.visualSize * 0.54 * pulse;
      const aura = ctx.createRadialGradient(boss.x, boss.y, 18, boss.x, boss.y, auraR);
      aura.addColorStop(0, 'rgba(255, 226, 170, 0.36)');
      aura.addColorStop(0.6, 'rgba(247, 146, 184, 0.24)');
      aura.addColorStop(1, 'rgba(247, 146, 184, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(boss.x, boss.y, auraR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const bobY = Math.sin(time * 3.1) * 6;
    drawSprite(ctx, assets, boss.spriteKey, boss.x, boss.y + bobY, boss.visualSize, time);

    // 피격 화이트/골드 플래시
    if (boss.flashTimer > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(0.9, boss.flashTimer * 7.5);
      const flash = ctx.createRadialGradient(boss.x, boss.y + bobY, 8, boss.x, boss.y + bobY, 96);
      flash.addColorStop(0, '#ffffff');
      flash.addColorStop(0.55, 'rgba(255, 232, 150, 0.85)');
      flash.addColorStop(1, 'rgba(255, 232, 150, 0)');
      ctx.fillStyle = flash;
      ctx.beginPath();
      ctx.arc(boss.x, boss.y + bobY, 96, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }
}
