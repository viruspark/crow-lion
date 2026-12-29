import { LOGICAL_WIDTH, LOGICAL_HEIGHT, PLAYER_CONFIG } from '../config.js';

/**
 * PC(방향키/WASD + Space 홀드/릴리즈) 및
 * 모바일(캔버스 상대 드래그 + 우측 하단 '흡수 / 반사' 원형 가상 버튼) 통합 입력 관리자
 */
export class InputManager {
  constructor(canvas, absorbButton, { ultimateButton = null, onAbsorbStart, onAbsorbRelease, onUltimate } = {}) {
    this.canvas = canvas;
    this.absorbButton = absorbButton;
    this.ultimateButton = ultimateButton;
    this.onAbsorbStart = onAbsorbStart || (() => {});
    this.onAbsorbRelease = onAbsorbRelease || (() => {});
    this.onUltimate = onUltimate || (() => {});

    this.keys = new Set();
    this.absorbing = false;
    this._spaceDown = false;
    this._buttonPointerId = null;

    // 모바일 상대 드래그 상태
    this._dragPointerId = null;
    this._lastClientX = 0;
    this._lastClientY = 0;
    this.dragDeltaX = 0;
    this.dragDeltaY = 0;

    this._bindEvents();
  }

  _bindEvents() {
    window.addEventListener('keydown', this._onKeyDown, { passive: false });
    window.addEventListener('keyup', this._onKeyUp, { passive: false });
    window.addEventListener('blur', this._onBlur);

    // 캔버스 포인터 드래그 (터치 및 마우스 드래그 지원)
    this.canvas.addEventListener('pointerdown', this._onCanvasPointerDown);
    window.addEventListener('pointermove', this._onCanvasPointerMove);
    window.addEventListener('pointerup', this._onCanvasPointerUp);
    window.addEventListener('pointercancel', this._onCanvasPointerUp);

    // 모바일 '흡수 / 반사' 가상 버튼
    if (this.absorbButton) {
      this.absorbButton.addEventListener('pointerdown', this._onButtonPointerDown);
      this.absorbButton.addEventListener('pointerup', this._onButtonPointerUp);
      this.absorbButton.addEventListener('pointercancel', this._onButtonPointerUp);
      this.absorbButton.addEventListener('lostpointercapture', this._onButtonPointerUp);
      this.absorbButton.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    // 모바일 '합동기' 필살기 버튼
    if (this.ultimateButton) {
      this.ultimateButton.addEventListener('pointerdown', this._onUltimatePointerDown);
      this.ultimateButton.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  reset() {
    this.keys.clear();
    this._spaceDown = false;
    this._buttonPointerId = null;
    this._dragPointerId = null;
    this.dragDeltaX = 0;
    this.dragDeltaY = 0;
    this._setAbsorbing(false, false);
  }

  _setAbsorbing(next, fireCallback = true) {
    if (this.absorbing === next) return;
    this.absorbing = next;
    if (this.absorbButton) {
      this.absorbButton.classList.toggle('is-active', next);
      this.absorbButton.setAttribute('aria-pressed', String(next));
    }
    if (!fireCallback) return;
    if (next) {
      this.onAbsorbStart();
    } else {
      this.onAbsorbRelease();
    }
  }

  _syncAbsorbState() {
    const shouldAbsorb = this._spaceDown || this._buttonPointerId !== null;
    this._setAbsorbing(shouldAbsorb, true);
  }

  _onKeyDown = (e) => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }
    this.keys.add(code);
    if (code === 'Space' && !this._spaceDown) {
      this._spaceDown = true;
      this._syncAbsorbState();
    }
    if (!e.repeat && (code === 'KeyX' || code === 'ShiftLeft' || code === 'ShiftRight')) {
      e.preventDefault();
      this.onUltimate();
    }
  };

  _onUltimatePointerDown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (this.ultimateButton?.disabled) return;
    this.onUltimate();
  };

  _onKeyUp = (e) => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }
    this.keys.delete(code);
    if (code === 'Space' && this._spaceDown) {
      this._spaceDown = false;
      this._syncAbsorbState();
    }
  };

  _onBlur = () => {
    this.reset();
  };

  _onCanvasPointerDown = (e) => {
    // 가상 버튼 포인터는 무시
    if (this._dragPointerId !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this._dragPointerId = e.pointerId;
    this._lastClientX = e.clientX;
    this._lastClientY = e.clientY;
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // 일부 브라우저에서 캡처 미지원 시 무시
    }
  };

  _onCanvasPointerMove = (e) => {
    if (e.pointerId !== this._dragPointerId) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const scaleX = LOGICAL_WIDTH / rect.width;
    const scaleY = LOGICAL_HEIGHT / rect.height;

    const dx = (e.clientX - this._lastClientX) * scaleX * PLAYER_CONFIG.mobileDragSensitivity;
    const dy = (e.clientY - this._lastClientY) * scaleY * PLAYER_CONFIG.mobileDragSensitivity;

    this._lastClientX = e.clientX;
    this._lastClientY = e.clientY;

    this.dragDeltaX += dx;
    this.dragDeltaY += dy;
  };

  _onCanvasPointerUp = (e) => {
    if (e.pointerId !== this._dragPointerId) return;
    this._dragPointerId = null;
  };

  _onButtonPointerDown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (this._buttonPointerId !== null) return;
    this._buttonPointerId = e.pointerId;
    try {
      this.absorbButton.setPointerCapture(e.pointerId);
    } catch {
      // 무시
    }
    this._syncAbsorbState();
  };

  _onButtonPointerUp = (e) => {
    if (e.pointerId !== this._buttonPointerId) return;
    e.preventDefault();
    e.stopPropagation();
    this._buttonPointerId = null;
    this._syncAbsorbState();
  };

  getMoveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) x -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) x += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) y -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) y += 1;

    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.SQRT2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  consumeDragDelta() {
    const dx = this.dragDeltaX;
    const dy = this.dragDeltaY;
    this.dragDeltaX = 0;
    this.dragDeltaY = 0;
    return { dx, dy };
  }
}
