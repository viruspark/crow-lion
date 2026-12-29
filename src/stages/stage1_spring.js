import { LOGICAL_WIDTH, LOGICAL_HEIGHT, SPRING_PALETTE } from '../config.js';
import { drawSprite } from '../assets/imageLoader.js';
import { BULLET_TYPE } from '../engine/bullets.js';
import { StageBase } from './stageInterface.js';

/**
 * 제1무대 · 봄 — 꽃바람의 수호령
 * - 우아한 8자 부유 이동 + 체력 50% 이하 2페이즈 가속
 * - 패턴 3종 순환 (모든 패턴에서 플레이어 코어 직경 2.5배 = 45px 이상의 안전 빈틈 보장)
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
      y: 188,
      baseY: 188,
      hp: 900,
      maxHp: 900,
      hitRadius: 56,
      visualSize: 162,
      phase: 1,
      flashTimer: 0,
      spriteKey: 'bossSpring',
    };
    this.moveTime = 0;
    this.patternIndex = 0;
    this.patternTimer = 0.85; // 전투 시작 직후 잠시 숨 고르기
    this.subStep = 0;
    this.phase2Announced = false;
  }

  update(dt, { player, bullets, effects }) {
    const boss = this.boss;
    if (!boss || boss.hp <= 0) return;

    if (boss.flashTimer > 0) {
      boss.flashTimer = Math.max(0, boss.flashTimer - dt);
    }

    // 체력 50% 이하 2페이즈 전환
    if (boss.phase === 1 && boss.hp <= boss.maxHp * 0.5) {
      boss.phase = 2;
      if (!this.phase2Announced) {
        this.phase2Announced = true;
        effects.addShake(8, 0.32);
        effects.spawnHitBurst(boss.x, boss.y, SPRING_PALETTE.sakuraPink);
        effects.spawnCallout(boss.x, boss.y + 84, '꽃바람이 거세진다!', '#ffb8d4');
      }
    }

    // 우아한 8자(Lissajous) 부유 이동
    const speedMul = boss.phase === 2 ? 1.38 : 1.0;
    this.moveTime += dt * 0.88 * speedMul;
    boss.x = LOGICAL_WIDTH * 0.5 + Math.sin(this.moveTime) * 142;
    boss.y = boss.baseY + Math.sin(this.moveTime * 2) * 32;

    // 패턴 3종 순환 실행
    this.patternTimer -= dt;
    if (this.patternTimer <= 0) {
      this._executePatternStep(player, bullets);
    }
  }

  _executePatternStep(player, bullets) {
    const boss = this.boss;
    const isP2 = boss.phase === 2;
    const cadence = isP2 ? 0.78 : 1.0;
    const aimAngle = Math.atan2(player.y - boss.y, player.x - boss.x);

    if (this.patternIndex === 0) {
      // 패턴 ①: 부채꼴 황금 불꽃 구슬 (흡수 유도용)
      // 각도 간격 0.26 rad -> r=360px 기준 순수 빈틈 약 71.6px (45px 이상 보장)
      const count = isP2 ? 6 : 5;
      const spreadStep = 0.26;
      const speed = isP2 ? 235 : 210;
      const startAngle = Math.PI / 2 - ((count - 1) * spreadStep) / 2;

      for (let i = 0; i < count; i += 1) {
        const a = startAngle + i * spreadStep;
        bullets.spawn({
          x: boss.x,
          y: boss.y + 34,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          type: BULLET_TYPE.ABSORBABLE,
        });
      }

      this.subStep += 1;
      if (this.subStep < 2) {
        this.patternTimer = 0.72 * cadence;
      } else {
        this.subStep = 0;
        this.patternIndex = 1;
        this.patternTimer = 1.05 * cadence;
      }
    } else if (this.patternIndex === 1) {
      // 패턴 ②: 직선 가시 화살촉 조준 사격 (회피용)
      // 각도 간격 0.30 rad -> r=360px 기준 순수 빈틈 약 92px (45px 이상 보장)
      const count = 3;
      const spreadStep = 0.3;
      const speed = isP2 ? 320 : 285;

      for (let i = 0; i < count; i += 1) {
        const offset = (i - (count - 1) / 2) * spreadStep;
        const a = aimAngle + offset;
        bullets.spawn({
          x: boss.x,
          y: boss.y + 38,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          type: BULLET_TYPE.DODGE_ONLY,
        });
      }

      this.subStep += 1;
      const repeatCount = isP2 ? 2 : 1;
      if (this.subStep < repeatCount) {
        this.patternTimer = 0.52 * cadence;
      } else {
        this.subStep = 0;
        this.patternIndex = 2;
        this.patternTimer = 1.0 * cadence;
      }
    } else {
      // 패턴 ③: 꽃바람 교차 탄막 (황금 구슬 사이로 화살촉이 지나가며 흡수-회피 리듬 유도)
      if (this.subStep === 0) {
        // 1파: 넓은 부채꼴 황금 구슬 (간격 0.28 rad -> 빈틈 약 78px)
        const orbCount = 5;
        const step = 0.28;
        const speed = isP2 ? 225 : 200;
        const base = Math.PI / 2 - ((orbCount - 1) * step) / 2;
        for (let i = 0; i < orbCount; i += 1) {
          const a = base + i * step;
          bullets.spawn({
            x: boss.x,
            y: boss.y + 32,
            vx: Math.cos(a) * speed,
            vy: Math.sin(a) * speed,
            type: BULLET_TYPE.ABSORBABLE,
          });
        }
        this.subStep = 1;
        this.patternTimer = 0.48 * cadence;
      } else {
        // 2파: 황금 구슬 사이 빈틈으로 날아드는 가시 화살촉 2발 (간격 0.44 rad -> 빈틈 약 142px)
        const spikeCount = 2;
        const step = 0.44;
        const speed = isP2 ? 295 : 265;
        for (let i = 0; i < spikeCount; i += 1) {
          const offset = (i - (spikeCount - 1) / 2) * step;
          const a = aimAngle + offset;
          bullets.spawn({
            x: boss.x,
            y: boss.y + 38,
            vx: Math.cos(a) * speed,
            vy: Math.sin(a) * speed,
            type: BULLET_TYPE.DODGE_ONLY,
          });
        }
        this.subStep = 0;
        this.patternIndex = 0;
        this.patternTimer = 1.15 * cadence;
      }
    }
  }

  renderBackground(ctx, time) {
    // 봄 황혼 벚꽃 하늘 그라데이션 (탄막 시인성과 파스텔 핑크·민트 무드 조화)
    const sky = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
    sky.addColorStop(0, SPRING_PALETTE.skyTop);
    sky.addColorStop(0.55, SPRING_PALETTE.skyMid);
    sky.addColorStop(1, SPRING_PALETTE.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // 부드러운 봄 안개 광륜 (핑크 & 민트)
    ctx.save();
    const mist1 = ctx.createRadialGradient(
      LOGICAL_WIDTH * 0.25,
      LOGICAL_HEIGHT * 0.22,
      10,
      LOGICAL_WIDTH * 0.25,
      LOGICAL_HEIGHT * 0.22,
      250
    );
    mist1.addColorStop(0, SPRING_PALETTE.blossomMist);
    mist1.addColorStop(1, 'rgba(255, 198, 224, 0)');
    ctx.fillStyle = mist1;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    const mist2 = ctx.createRadialGradient(
      LOGICAL_WIDTH * 0.78,
      LOGICAL_HEIGHT * 0.72,
      10,
      LOGICAL_WIDTH * 0.78,
      LOGICAL_HEIGHT * 0.72,
      260
    );
    mist2.addColorStop(0, SPRING_PALETTE.mintMist);
    mist2.addColorStop(1, 'rgba(168, 235, 210, 0)');
    ctx.fillStyle = mist2;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // 원경 은은한 수호령 문양 링
    ctx.translate(LOGICAL_WIDTH * 0.5, 210);
    ctx.rotate(time * 0.12);
    ctx.strokeStyle = 'rgba(255, 214, 232, 0.12)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 16]);
    ctx.beginPath();
    ctx.arc(0, 0, 178, 0, Math.PI * 2);
    ctx.stroke();

    ctx.rotate(-time * 0.2);
    ctx.strokeStyle = 'rgba(152, 235, 208, 0.12)';
    ctx.beginPath();
    ctx.arc(0, 0, 134, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  renderBoss(ctx, assets, time) {
    const boss = this.boss;
    if (!boss || boss.hp <= 0) return;

    ctx.save();
    // 2페이즈 꽃바람 오라
    if (boss.phase === 2) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const pulse = 1 + Math.sin(time * 8) * 0.08;
      const aura = ctx.createRadialGradient(
        boss.x,
        boss.y,
        16,
        boss.x,
        boss.y,
        boss.visualSize * 0.62 * pulse
      );
      aura.addColorStop(0, 'rgba(255, 184, 212, 0.34)');
      aura.addColorStop(0.6, 'rgba(152, 235, 208, 0.18)');
      aura.addColorStop(1, 'rgba(255, 184, 212, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(boss.x, boss.y, boss.visualSize * 0.62 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const bobY = Math.sin(time * 3.2) * 5;
    drawSprite(ctx, assets, boss.spriteKey, boss.x, boss.y + bobY, boss.visualSize, time);

    // 피격 백색 플래시 오버레이
    if (boss.flashTimer > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(0.85, boss.flashTimer * 7);
      const flash = ctx.createRadialGradient(boss.x, boss.y + bobY, 6, boss.x, boss.y + bobY, 74);
      flash.addColorStop(0, '#ffffff');
      flash.addColorStop(0.55, 'rgba(255, 238, 175, 0.8)');
      flash.addColorStop(1, 'rgba(255, 238, 175, 0)');
      ctx.fillStyle = flash;
      ctx.beginPath();
      ctx.arc(boss.x, boss.y + bobY, 74, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }
}
