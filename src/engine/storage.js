import { STORAGE_KEYS } from '../config.js';

export function loadHighScore() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.highScore);
    const parsed = Number.parseInt(raw ?? '0', 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveHighScore(score) {
  const safeScore = Math.max(0, Math.floor(score));
  const prev = loadHighScore();
  const best = Math.max(prev, safeScore);
  try {
    window.localStorage.setItem(STORAGE_KEYS.highScore, String(best));
  } catch {
    // 스토리지 제한 환경에서는 메모리상 최고점만 유지
  }
  return best;
}

export function loadSoundMuted() {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.soundMuted) === '1';
  } catch {
    return false;
  }
}

export function saveSoundMuted(muted) {
  try {
    window.localStorage.setItem(STORAGE_KEYS.soundMuted, muted ? '1' : '0');
  } catch {
    // 무시
  }
  return Boolean(muted);
}
