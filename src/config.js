/**
 * 까마귀사자 코어 상수 설정
 * 모든 판정·연출 수치는 knowledge/animation_rules.md(SSOT)와 일치합니다.
 */

export const LOGICAL_WIDTH = 540;
export const LOGICAL_HEIGHT = 960;
export const FIXED_FPS = 60;
export const FIXED_DT = 1 / FIXED_FPS;
export const MAX_FRAME_DELTA = 0.1;
export const MAX_DPR = 2;

export const PLAYER_CONFIG = {
  visualSize: 84,
  coreHitboxRadius: 9, // 시각 반경(42px)의 약 21.4% (8~10px)
  absorbRadius: 84, // 76~90px 범위의 넉넉한 흡수장
  absorbCaptureRadius: 26, // 중심 도달 시 스택 적립 반경
  absorbPullSpeed: 640,
  moveSpeed: 340,
  absorbMoveMultiplier: 0.62,
  maxHp: 4,
  invulnerableMs: 1400,
  blinkIntervalMs: 80,
  hitHitstopMs: 45,
  hitShakePx: 10,
  spawnX: LOGICAL_WIDTH * 0.5,
  spawnY: LOGICAL_HEIGHT - 165,
  boundsPaddingX: 38,
  boundsTopY: 220,
  boundsBottomY: LOGICAL_HEIGHT - 64,
  mobileDragSensitivity: 1.08,
};

export const CROW_CONFIG = {
  visualSize: 54,
  offsetX: -52,
  offsetY: -36,
  followLerp: 10,
  featherSpeed: 660,
  featherTurnRate: 9.5,
  featherRadius: 8,
};

export const BULLET_CONFIG = {
  absorbable: {
    radius: 11,
    glowRadius: 20,
    scoreOnAbsorb: 50,
    coreColor: '#fff7d1',
    midColor: '#ffb338',
    outerColor: '#ff6a1a',
  },
  dodgeOnly: {
    radius: 8,
    length: 26,
    width: 14,
    coreColor: '#24091e',
    midColor: '#66153f',
    outlineColor: '#ff2e55',
  },
};

export const REFLECT_TIERS = [
  {
    id: 1,
    label: '사자후 · 소',
    minStack: 1,
    maxStack: 3,
    beamWidth: 30,
    beamDurationMs: 280,
    baseDamage: 32,
    perStackDamage: 12,
    featherCount: 2,
    featherDamage: 8,
    hitstopMs: 35,
    shakePx: 4,
    scoreBonus: 120,
    colorCore: '#fffce8',
    colorMid: '#ffcf56',
    colorOuter: '#ff7b29',
  },
  {
    id: 2,
    label: '사자후 · 중',
    minStack: 4,
    maxStack: 7,
    beamWidth: 54,
    beamDurationMs: 350,
    baseDamage: 60,
    perStackDamage: 14,
    featherCount: 4,
    featherDamage: 10,
    hitstopMs: 58,
    shakePx: 9,
    scoreBonus: 320,
    colorCore: '#ffffff',
    colorMid: '#ffe066',
    colorOuter: '#ff5e1a',
  },
  {
    id: 3,
    label: '사자후 · 극',
    minStack: 8,
    maxStack: Infinity,
    beamWidth: 84,
    beamDurationMs: 420,
    baseDamage: 96,
    perStackDamage: 16,
    featherCount: 6,
    featherDamage: 12,
    hitstopMs: 85,
    shakePx: 14,
    scoreBonus: 650,
    colorCore: '#ffffff',
    colorMid: '#fff08a',
    colorOuter: '#ff3b1f',
  },
];

export const MAX_ABSORB_DISPLAY_STACK = 12;

export function getReflectTier(stack) {
  if (stack <= 0) return null;
  for (let i = REFLECT_TIERS.length - 1; i >= 0; i -= 1) {
    if (stack >= REFLECT_TIERS[i].minStack) {
      return REFLECT_TIERS[i];
    }
  }
  return REFLECT_TIERS[0];
}

export const SAFE_GAP_MIN_PX = PLAYER_CONFIG.coreHitboxRadius * 2 * 2.5; // 45px

export const SPRING_PALETTE = {
  skyTop: '#261c34',
  skyMid: '#3c294a',
  skyBottom: '#5a3b5c',
  blossomMist: 'rgba(255, 198, 224, 0.22)',
  mintMist: 'rgba(168, 235, 210, 0.16)',
  sakuraPink: '#ffb8d4',
  sakuraLight: '#ffe3ef',
  mintAccent: '#98ebd0',
  goldAccent: '#ffd166',
  crimsonAccent: '#ff4f79',
  panelBg: 'rgba(34, 22, 46, 0.86)',
  panelBorder: 'rgba(255, 200, 225, 0.45)',
};

export const ASSET_PATHS = {
  lionIdle: './assets/images/lion_idle.png',
  lionAbsorb: './assets/images/lion_absorb.png',
  crowPartner: './assets/images/crow_partner.png',
  bossSpring: './assets/images/boss_spring.png',
};

export const STORAGE_KEYS = {
  highScore: 'crow_lion_high_score_v1',
};
