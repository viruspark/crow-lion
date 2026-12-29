/**
 * 까마귀사자 코어 상수 설정 (Phase 5 최종 밸런스)
 * 모든 판정·연출 수치는 knowledge/animation_rules.md(SSOT)와 일치합니다.
 */

export const LOGICAL_WIDTH = 540;
export const LOGICAL_HEIGHT = 960;
export const FIXED_FPS = 60;
export const FIXED_DT = 1 / FIXED_FPS;
export const MAX_FRAME_DELTA = 0.1;
export const MAX_DPR = 2;

export const PLAYER_CONFIG = {
  visualSize: 118, // Phase 1(84px) 대비 1.40배 확대
  coreHitboxRadius: 8, // 실제 피격 판정 반경 8px (직경 16px)
  coreDotRadiusMin: 4.5, // 일러스트를 가리지 않는 은은한 황금 점
  coreDotRadiusMax: 5.5,
  absorbRadius: 90, // 넉넉한 76~90px 흡수장 최상단 튜닝
  absorbCaptureRadius: 28,
  absorbPullSpeed: 680,
  moveSpeed: 345,
  absorbMoveMultiplier: 0.64,
  maxHp: 4,
  invulnerableMs: 1400,
  blinkIntervalMs: 80,
  hitHitstopMs: 45,
  hitShakePx: 11,
  spawnX: LOGICAL_WIDTH * 0.5,
  spawnY: LOGICAL_HEIGHT - 172,
  boundsPaddingX: 46,
  boundsTopY: 235,
  boundsBottomY: LOGICAL_HEIGHT - 74,
  mobileDragSensitivity: 1.08,
};

export const CROW_CONFIG = {
  visualSize: 78,
  offsetX: -66,
  offsetY: -48,
  orbitRadiusX: 34,
  orbitRadiusY: 20,
  followLerp: 10,
  springStiffness: 44,
  springDamping: 8.6,
  idleFlapHz: 6.5,
  boostFlapHz: 11.5,
  swoopDurationSec: 0.44,
  maxTiltRad: 0.34,
  featherSpeed: 690,
  featherTurnRate: 10.5,
  featherRadius: 9,
};

export const COMBO_CONFIG = {
  offsetX: 56,
  offsetY: -54,
  popScale: 1.42,
  popDurationSec: 0.18,
  holdDurationSec: 1.9,
};

export const BULLET_CONFIG = {
  absorbable: {
    radius: 11.5,
    glowRadius: 21,
    scoreOnAbsorb: 50,
    inkColor: '#3b120b',
    coreColor: '#fffbe0',
    midColor: '#ffbe3b',
    outerColor: '#e84a1b',
    petalColor: '#ffd4e5',
  },
  dodgeOnly: {
    radius: 8,
    length: 28,
    width: 15,
    inkColor: '#16071c',
    bodyDark: '#2c103b',
    bodyMid: '#58195c',
    crimsonCore: '#ff2859',
    crimsonHighlight: '#ff9cb4',
  },
};

export const REFLECT_TIERS = [
  {
    id: 1,
    label: '사자후 · 소',
    minStack: 1,
    maxStack: 3,
    beamWidth: 36,
    beamDurationMs: 290,
    baseDamage: 48,
    perStackDamage: 18,
    featherCount: 3,
    featherDamage: 10,
    hitstopMs: 45,
    shakePx: 6,
    flashAlpha: 0.24,
    scoreBonus: 140,
    colorCore: '#fffef2',
    colorMid: '#ffd452',
    colorOuter: '#f26a1b',
    inkEdge: '#4a1b08',
  },
  {
    id: 2,
    label: '사자후 · 중',
    minStack: 4,
    maxStack: 7,
    beamWidth: 64,
    beamDurationMs: 360,
    baseDamage: 88,
    perStackDamage: 22,
    featherCount: 5,
    featherDamage: 13,
    hitstopMs: 68,
    shakePx: 11,
    flashAlpha: 0.36,
    scoreBonus: 360,
    colorCore: '#ffffff',
    colorMid: '#ffe169',
    colorOuter: '#ea4e1b',
    inkEdge: '#3d1206',
  },
  {
    id: 3,
    label: '사자후 · 극',
    minStack: 8,
    maxStack: Infinity,
    beamWidth: 96,
    beamDurationMs: 430,
    baseDamage: 138,
    perStackDamage: 26,
    featherCount: 7,
    featherDamage: 16,
    hitstopMs: 90,
    shakePx: 16,
    flashAlpha: 0.5,
    scoreBonus: 720,
    colorCore: '#ffffff',
    colorMid: '#fff28c',
    colorOuter: '#e6321e',
    inkEdge: '#2e0b05',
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

export const SAFE_GAP_MIN_PX = PLAYER_CONFIG.coreHitboxRadius * 2 * 2.5; // 40px

export const SPRING_PALETTE = {
  seasonKey: 'spring',
  hanjiBg: '#faf3e4',
  hanjiInk: '#2b1e16',
  goldLine: '#c8963e',
  tagColor: '#2f8f7a',
  sakuraPink: '#f7a9c4',
  sakuraLight: '#ffe8f0',
  jadeMint: '#7cc7b2',
  crimsonAccent: '#d9264e',
  hpGradient: 'linear-gradient(90deg, #d94862 0%, #f288a8 55%, #67c2aa 100%)',
};

export const SUMMER_PALETTE = {
  seasonKey: 'summer',
  hanjiBg: '#faf3e4',
  hanjiInk: '#2b1e16',
  goldLine: '#d68f24',
  tagColor: '#0e857d',
  tealAccent: '#1ea39a',
  solarOrange: '#f06c1f',
  solarGold: '#ffca3a',
  crimsonAccent: '#d9264e',
  hpGradient: 'linear-gradient(90deg, #e85d1a 0%, #ffb732 55%, #2bb3a8 100%)',
};

export const AUTUMN_PALETTE = {
  seasonKey: 'autumn',
  hanjiBg: '#faf3e4',
  hanjiInk: '#2b1e16',
  goldLine: '#b87624',
  tagColor: '#b52b27',
  mapleRed: '#c9312b',
  sunsetAmber: '#df6f26',
  autumnGold: '#eab038',
  crimsonAccent: '#a81c2b',
  hpGradient: 'linear-gradient(90deg, #9c1d24 0%, #d95326 55%, #ebb13d 100%)',
};

export const WINTER_PALETTE = {
  seasonKey: 'winter',
  hanjiBg: '#faf3e4',
  hanjiInk: '#1b2638',
  goldLine: '#8aa9c9',
  tagColor: '#1f5f99',
  frostCyan: '#7ad7f0',
  frostSilver: '#e3f2fd',
  deepNavy: '#132a4a',
  crimsonAccent: '#d9264e',
  hpGradient: 'linear-gradient(90deg, #1b4d89 0%, #4da6e0 55%, #b8ecff 100%)',
};

export const STAGE_BOSS_HP = {
  spring: 1150,
  summer: 1500,
  autumn: 1850,
  winter: 2150,
};

export const STAGE_BALANCE = {
  spring: { patternSpeedMul: 1.0, minSafeGapPx: 62 },
  summer: { patternSpeedMul: 1.04, minSafeGapPx: 65 },
  autumn: { patternSpeedMul: 1.06, minSafeGapPx: 69 },
  winter: { patternSpeedMul: 1.08, minSafeGapPx: 58 },
};

export const ULTIMATE_CONFIG = {
  maxUses: 3, // 전체 1~4무대 런당 3회 한정
  invulnerableMs: 1650,
  clearRadius: 1200, // 화면 전체 적 탄막 소거
  scorePerBullet: 45,
  bossDamage: 420,
  hitstopMs: 110,
  shakePx: 18,
  bannerDurationSec: 1.35,
  flashDurationSec: 0.34,
};

export const SEASON_PARTICLE_CONFIG = {
  spring: {
    count: 34,
    colors: ['#f7a9c4', '#ffe8f0', '#f5b8ce'],
    stroke: 'rgba(138, 72, 92, 0.35)',
  },
  summer: {
    count: 36,
    colors: ['#ffcf56', '#ff822e', '#98f5eb'],
    stroke: 'rgba(92, 34, 10, 0.45)',
  },
  autumn: {
    count: 36,
    colors: ['#c9312b', '#e36424', '#ebb038'],
    stroke: 'rgba(64, 20, 12, 0.48)',
  },
  winter: {
    count: 42,
    colors: ['#ffffff', '#d8f3ff', '#9cd8f5'],
    stroke: 'rgba(22, 54, 92, 0.42)',
  },
};

export const ASSET_PATHS = {
  lionIdle: './assets/images/lion_idle.png',
  lionAbsorb: './assets/images/lion_absorb.png',
  crowPartner: './assets/images/crow_partner.png',
  crowPartnerFlap: './assets/images/crow_partner_flap.png',
  bossSpring: './assets/images/boss_spring.png',
  bgSpring: './assets/images/bg_spring.png',
  bossSummer: './assets/images/boss_summer.png',
  bgSummer: './assets/images/bg_summer.png',
  bossAutumn: './assets/images/boss_autumn.png',
  bgAutumn: './assets/images/bg_autumn.png',
  bossWinter: './assets/images/boss_winter.png',
  bgWinter: './assets/images/bg_winter.png',
  titleKeyart: './assets/images/title_keyart.png',
  endingScene: './assets/images/ending_scene.png',
};

export const STORAGE_KEYS = {
  highScore: 'crow_lion_high_score_v1',
  soundMuted: 'crow_lion_sound_muted_v1',
};
