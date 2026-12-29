import { FIXED_DT, MAX_FRAME_DELTA } from '../config.js';

/**
 * 60fps 고정 타임스텝 + 히트스톱(Hitstop) 지원 게임 루프
 */
export class GameLoop {
  constructor({ update, render }) {
    this.update = update;
    this.render = render;
    this.rafId = null;
    this.running = false;
    this.lastTime = 0;
    this.accumulator = 0;
    this.hitstopRemaining = 0;
    this.elapsed = 0;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.accumulator = 0;
    this.rafId = requestAnimationFrame(this._tick);
  }

  stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  triggerHitstop(ms) {
    if (ms <= 0) return;
    this.hitstopRemaining = Math.max(this.hitstopRemaining, ms / 1000);
  }

  clearHitstop() {
    this.hitstopRemaining = 0;
  }

  _tick = (now) => {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this._tick);

    let delta = (now - this.lastTime) / 1000;
    this.lastTime = now;

    if (delta < 0) delta = 0;
    if (delta > MAX_FRAME_DELTA) delta = MAX_FRAME_DELTA;

    this.elapsed += delta;

    if (this.hitstopRemaining > 0) {
      this.hitstopRemaining = Math.max(0, this.hitstopRemaining - delta);
      // 히트스톱 중에도 시각 효과(흔들림/플래시)는 부드럽게 렌더링
      this.render(this.elapsed, true);
    } else {
      this.accumulator += delta;
      while (this.accumulator >= FIXED_DT) {
        this.update(FIXED_DT, this.elapsed);
        this.accumulator -= FIXED_DT;
      }
      this.render(this.elapsed, false);
    }
  };
}
