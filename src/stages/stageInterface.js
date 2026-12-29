/**
 * 2~4무대(여름/가을/겨울)를 독립 파일로 쉽게 확장하기 위한 무대 표준 인터페이스
 */
export class StageBase {
  constructor(meta) {
    this.id = meta.id;
    this.number = meta.number;
    this.seasonName = meta.seasonName;
    this.bossName = meta.bossName;
    this.bannerTitle = meta.bannerTitle;
    this.clearTitle = meta.clearTitle;
    this.palette = meta.palette;
    this.boss = null;
  }

  reset() {
    throw new Error('StageBase.reset() must be implemented by a stage module.');
  }

  /**
   * @param {number} dt 고정 타임스텝(초)
   * @param {{ player: object, bullets: object, effects: object, time: number }} context
   */
  update(dt, context) {
    throw new Error('StageBase.update() must be implemented by a stage module.');
  }

  renderBackground(ctx, time) {
    throw new Error('StageBase.renderBackground() must be implemented by a stage module.');
  }

  renderBoss(ctx, assets, time) {
    throw new Error('StageBase.renderBoss() must be implemented by a stage module.');
  }

  applyDamage(amount) {
    if (!this.boss || this.boss.hp <= 0) return 0;
    const dealt = Math.max(0, Math.round(amount));
    this.boss.hp = Math.max(0, this.boss.hp - dealt);
    this.boss.flashTimer = 0.11;
    return dealt;
  }

  isDefeated() {
    return Boolean(this.boss && this.boss.hp <= 0);
  }
}

export function validateStage(stage) {
  const required = ['reset', 'update', 'renderBackground', 'renderBoss', 'applyDamage', 'isDefeated'];
  for (const method of required) {
    if (typeof stage?.[method] !== 'function') {
      throw new Error(`유효하지 않은 무대 모듈입니다: ${method} 메서드가 없습니다.`);
    }
  }
  return stage;
}
