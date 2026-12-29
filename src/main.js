import {
  BULLET_CONFIG,
  CROW_CONFIG,
  LOGICAL_WIDTH,
  LOGICAL_HEIGHT,
  MAX_ABSORB_DISPLAY_STACK,
  MAX_DPR,
  PLAYER_CONFIG,
  getReflectTier,
} from './config.js';
import { drawSprite, preloadAssets } from './assets/imageLoader.js';
import { GameLoop } from './engine/gameLoop.js';
import { InputManager } from './engine/input.js';
import { BulletManager } from './engine/bullets.js';
import { EffectsManager } from './engine/particles.js';
import { loadHighScore, saveHighScore } from './engine/storage.js';
import { validateStage } from './stages/stageInterface.js';
import { SpringStage } from './stages/stage1_spring.js';

const SCENE = {
  TITLE: 'title',
  BANNER: 'banner',
  BATTLE: 'battle',
  CLEAR: 'clear',
  GAMEOVER: 'gameover',
};

// DOM 참조
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const hudTop = document.getElementById('hudTop');
const hudBottom = document.getElementById('hudBottom');
const bossNameLabel = document.getElementById('bossNameLabel');
const bossPhaseLabel = document.getElementById('bossPhaseLabel');
const bossHpFill = document.getElementById('bossHpFill');
const heartsWrap = document.getElementById('heartsWrap');
const scoreValue = document.getElementById('scoreValue');
const highScoreValue = document.getElementById('highScoreValue');
const chargeCountLabel = document.getElementById('chargeCountLabel');
const chargeFill = document.getElementById('chargeFill');
const chargeTierHint = document.getElementById('chargeTierHint');
const absorbButton = document.getElementById('absorbButton');

const stageBanner = document.getElementById('stageBanner');
const stageBannerTitle = document.getElementById('stageBannerTitle');

const modalBackdrop = document.getElementById('modalBackdrop');
const titleModal = document.getElementById('titleModal');
const clearModal = document.getElementById('clearModal');
const clearModalTitle = document.getElementById('clearModalTitle');
const gameOverModal = document.getElementById('gameOverModal');

const titleHighScore = document.getElementById('titleHighScore');
const clearScoreValue = document.getElementById('clearScoreValue');
const clearHighScoreValue = document.getElementById('clearHighScoreValue');
const overScoreValue = document.getElementById('overScoreValue');
const overHighScoreValue = document.getElementById('overHighScoreValue');

const startBtn = document.getElementById('startBtn');
const clearRetryBtn = document.getElementById('clearRetryBtn');
const overRetryBtn = document.getElementById('overRetryBtn');

// 게임 핵심 객체
let assets = {};
const stage = validateStage(new SpringStage());
const bullets = new BulletManager();
const effects = new EffectsManager();

const state = {
  scene: SCENE.TITLE,
  score: 0,
  highScore: loadHighScore(),
  bannerTimer: 0,
  suctionParticleAccum: 0,
  player: createInitialPlayer(),
  crow: createInitialCrow(),
};

function createInitialPlayer() {
  return {
    x: PLAYER_CONFIG.spawnX,
    y: PLAYER_CONFIG.spawnY,
    hp: PLAYER_CONFIG.maxHp,
    maxHp: PLAYER_CONFIG.maxHp,
    absorbing: false,
    absorbStack: 0,
    invulnerableTimer: 0,
  };
}

function createInitialCrow() {
  return {
    x: PLAYER_CONFIG.spawnX + CROW_CONFIG.offsetX,
    y: PLAYER_CONFIG.spawnY + CROW_CONFIG.offsetY,
  };
}

const input = new InputManager(canvas, absorbButton, {
  onAbsorbStart: () => {
    if (state.scene !== SCENE.BATTLE) return;
    state.player.absorbing = true;
  },
  onAbsorbRelease: () => {
    state.player.absorbing = false;
    if (state.scene !== SCENE.BATTLE) return;
    fireLionRoarReflect();
  },
});

const gameLoop = new GameLoop({
  update: updateGame,
  render: renderGame,
});

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  const targetW = Math.max(1, Math.round(rect.width * dpr));
  const targetH = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
}

function updateHighScore(nextScore) {
  if (nextScore > state.highScore) {
    state.highScore = saveHighScore(nextScore);
  }
}

function syncHud() {
  const boss = stage.boss;
  const hpRatio = boss && boss.maxHp > 0 ? Math.max(0, boss.hp / boss.maxHp) : 0;
  bossNameLabel.textContent = stage.bossName;
  bossHpFill.style.width = `${(hpRatio * 100).toFixed(1)}%`;

  const isPhase2 = boss && boss.phase === 2;
  bossPhaseLabel.textContent = isPhase2 ? '2단계 · 격화' : '1단계';
  bossPhaseLabel.classList.toggle('is-phase2', Boolean(isPhase2));

  // 플레이어 하트
  heartsWrap.innerHTML = '';
  for (let i = 0; i < state.player.maxHp; i += 1) {
    const heart = document.createElement('span');
    heart.className = `heart-icon${i < state.player.hp ? '' : ' is-empty'}`;
    heart.textContent = '♥';
    heart.setAttribute('aria-hidden', 'true');
    heartsWrap.appendChild(heart);
  }

  scoreValue.textContent = state.score.toLocaleString('ko-KR');
  highScoreValue.textContent = state.highScore.toLocaleString('ko-KR');
  titleHighScore.textContent = state.highScore.toLocaleString('ko-KR');

  // 흡수 충전 게이지
  const stack = state.player.absorbStack;
  const clamped = Math.min(stack, MAX_ABSORB_DISPLAY_STACK);
  chargeCountLabel.textContent = `${stack} / ${MAX_ABSORB_DISPLAY_STACK}`;
  chargeFill.style.width = `${Math.min(100, (clamped / MAX_ABSORB_DISPLAY_STACK) * 100)}%`;

  const tier = getReflectTier(stack);
  if (!tier) {
    chargeTierHint.textContent = state.player.absorbing
      ? '흡수장 전개 중 — 황금 구슬을 모으세요'
      : '황금 구슬을 흡수해 반사하세요';
  } else {
    chargeTierHint.textContent = `${tier.label} 준비 완료! 손을 떼면 발사`;
  }
}

function setScene(nextScene) {
  state.scene = nextScene;

  const inBattleView = nextScene === SCENE.BANNER || nextScene === SCENE.BATTLE;
  hudTop.classList.toggle('is-hidden', !inBattleView);
  hudBottom.classList.toggle('is-hidden', nextScene !== SCENE.BATTLE);
  stageBanner.classList.toggle('is-hidden', nextScene !== SCENE.BANNER);

  const showModal =
    nextScene === SCENE.TITLE || nextScene === SCENE.CLEAR || nextScene === SCENE.GAMEOVER;
  modalBackdrop.classList.toggle('is-hidden', !showModal);
  titleModal.classList.toggle('is-hidden', nextScene !== SCENE.TITLE);
  clearModal.classList.toggle('is-hidden', nextScene !== SCENE.CLEAR);
  gameOverModal.classList.toggle('is-hidden', nextScene !== SCENE.GAMEOVER);

  if (nextScene === SCENE.CLEAR) {
    updateHighScore(state.score);
    clearModalTitle.textContent = stage.clearTitle;
    clearScoreValue.textContent = state.score.toLocaleString('ko-KR');
    clearHighScoreValue.textContent = state.highScore.toLocaleString('ko-KR');
  } else if (nextScene === SCENE.GAMEOVER) {
    updateHighScore(state.score);
    overScoreValue.textContent = state.score.toLocaleString('ko-KR');
    overHighScoreValue.textContent = state.highScore.toLocaleString('ko-KR');
  }

  syncHud();
}

function startNewRun() {
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
  gameLoop.clearHitstop();
  input.reset();
  bullets.clear();
  effects.clearCombatEffects();
  stage.reset();

  state.score = 0;
  state.player = createInitialPlayer();
  state.crow = createInitialCrow();
  state.bannerTimer = 1.4;

  stageBannerTitle.textContent = stage.bannerTitle;
  setScene(SCENE.BANNER);
}

function fireLionRoarReflect() {
  const stack = state.player.absorbStack;
  if (stack <= 0) return;

  const tier = getReflectTier(stack);
  state.player.absorbStack = 0;

  const boss = stage.boss;
  const beamDamage = tier.baseDamage + stack * tier.perStackDamage;
  const beamHalfHit = tier.beamWidth * 0.65;
  const alignedWithBoss =
    boss &&
    boss.hp > 0 &&
    Math.abs(state.player.x - boss.x) <= boss.hitRadius + beamHalfHit + 16;

  const targetY = alignedWithBoss ? boss.y : 0;

  effects.spawnReflectBeam({
    x: state.player.x,
    y: state.player.y,
    targetY,
    tier,
  });

  // 광선 경로 내 탄막 소거 보너스
  for (let i = bullets.bullets.length - 1; i >= 0; i -= 1) {
    const b = bullets.bullets[i];
    if (b.y <= state.player.y && b.y >= targetY && Math.abs(b.x - state.player.x) <= beamHalfHit + b.radius) {
      effects.spawnAbsorbBurst(b.x, b.y);
      bullets.bullets.splice(i, 1);
      state.score += 20;
    }
  }

  if (alignedWithBoss) {
    stage.applyDamage(beamDamage);
    effects.spawnHitBurst(boss.x, boss.y, tier.colorMid);
    state.score += tier.scoreBonus + stack * 30;
  } else {
    state.score += Math.round(tier.scoreBonus * 0.4);
  }

  // 까마귀 유도 깃털 연사 (보스를 자동 추적해 타격)
  effects.spawnCrowFeathers({
    startX: state.crow.x,
    startY: state.crow.y,
    count: tier.featherCount,
    damage: tier.featherDamage,
  });

  // 히트스톱 & 화면 흔들림
  gameLoop.triggerHitstop(tier.hitstopMs);
  effects.addShake(tier.shakePx, 0.24 + tier.id * 0.05);

  updateHighScore(state.score);
  checkBossDefeated();
  syncHud();
}

function checkBossDefeated() {
  if (state.scene !== SCENE.BATTLE) return;
  if (stage.isDefeated()) {
    const boss = stage.boss;
    effects.spawnHitBurst(boss.x, boss.y, '#ffd166');
    effects.spawnHitBurst(boss.x, boss.y, '#ffb8d4');
    effects.addShake(14, 0.4);
    bullets.clear();
    state.score += 1500 + state.player.hp * 250;
    updateHighScore(state.score);
    input.reset();
    setScene(SCENE.CLEAR);
  }
}

function handlePlayerHit() {
  const p = state.player;
  if (p.invulnerableTimer > 0 || state.scene !== SCENE.BATTLE) return;

  p.hp = Math.max(0, p.hp - 1);
  p.invulnerableTimer = PLAYER_CONFIG.invulnerableMs / 1000;
  p.absorbStack = Math.max(0, Math.floor(p.absorbStack * 0.5));

  effects.spawnHitBurst(p.x, p.y, '#ff2e55');
  effects.spawnCallout(p.x, p.y - 44, '피격!', '#ff4f79');
  effects.addShake(PLAYER_CONFIG.hitShakePx, 0.28);
  gameLoop.triggerHitstop(PLAYER_CONFIG.hitHitstopMs);

  if (p.hp <= 0) {
    bullets.clear();
    input.reset();
    setScene(SCENE.GAMEOVER);
  } else {
    syncHud();
  }
}

function updatePlayerAndCrow(dt) {
  const p = state.player;
  if (p.invulnerableTimer > 0) {
    p.invulnerableTimer = Math.max(0, p.invulnerableTimer - dt);
  }

  const moveVec = input.getMoveVector();
  const speed =
    PLAYER_CONFIG.moveSpeed * (p.absorbing ? PLAYER_CONFIG.absorbMoveMultiplier : 1);
  p.x += moveVec.x * speed * dt;
  p.y += moveVec.y * speed * dt;

  const { dx, dy } = input.consumeDragDelta();
  p.x += dx;
  p.y += dy;

  p.x = Math.max(
    PLAYER_CONFIG.boundsPaddingX,
    Math.min(LOGICAL_WIDTH - PLAYER_CONFIG.boundsPaddingX, p.x)
  );
  p.y = Math.max(PLAYER_CONFIG.boundsTopY, Math.min(PLAYER_CONFIG.boundsBottomY, p.y));

  // 까마귀 파트너 부드러운 추종
  const targetCrowX = p.x + CROW_CONFIG.offsetX;
  const targetCrowY = p.y + CROW_CONFIG.offsetY;
  const lerp = Math.min(1, dt * CROW_CONFIG.followLerp);
  state.crow.x += (targetCrowX - state.crow.x) * lerp;
  state.crow.y += (targetCrowY - state.crow.y) * lerp;

  // 흡수장 전개 중 흡입 입자 생성
  if (p.absorbing) {
    state.suctionParticleAccum += dt;
    while (state.suctionParticleAccum >= 0.045) {
      state.suctionParticleAccum -= 0.045;
      effects.spawnAbsorbSuctionParticle(p.x, p.y);
    }
  }
}

function updateGame(dt, elapsed) {
  effects.update(dt, stage.boss, {
    onFeatherHit: (feather) => {
      if (state.scene !== SCENE.BATTLE) return;
      stage.applyDamage(feather.damage);
      state.score += 35;
      updateHighScore(state.score);
      checkBossDefeated();
      syncHud();
    },
  });

  if (state.scene === SCENE.BANNER) {
    updatePlayerAndCrow(dt);
    state.bannerTimer -= dt;
    if (state.bannerTimer <= 0) {
      setScene(SCENE.BATTLE);
    }
    return;
  }

  if (state.scene !== SCENE.BATTLE) {
    return;
  }

  updatePlayerAndCrow(dt);

  stage.update(dt, {
    player: state.player,
    bullets,
    effects,
    time: elapsed,
  });

  bullets.update(dt, state.player, {
    onAbsorb: (bullet) => {
      state.player.absorbStack += 1;
      state.score += BULLET_CONFIG.absorbable.scoreOnAbsorb;
      effects.spawnAbsorbBurst(bullet.x, bullet.y);
      updateHighScore(state.score);
      syncHud();
    },
    onPlayerHit: () => {
      handlePlayerHit();
    },
  });
}

function renderPlayerAndCrow(time) {
  const p = state.player;

  // 흡수장 전개 시 소용돌이 먼저 렌더링
  if (p.absorbing && state.scene === SCENE.BATTLE) {
    effects.renderAbsorbVortex(ctx, p.x, p.y, p.absorbStack, time);
  }

  // 까마귀 동료
  const crowBob = Math.sin(time * 5.2) * 4;
  drawSprite(ctx, assets, 'crowPartner', state.crow.x, state.crow.y + crowBob, CROW_CONFIG.visualSize, time);

  // 피격 무적 점멸 처리 (80ms 간격)
  let playerAlpha = 1;
  if (p.invulnerableTimer > 0) {
    const blinkStep = Math.floor((p.invulnerableTimer * 1000) / PLAYER_CONFIG.blinkIntervalMs);
    playerAlpha = blinkStep % 2 === 0 ? 0.28 : 1.0;
  }

  ctx.save();
  ctx.globalAlpha = playerAlpha;
  const spriteKey = p.absorbing ? 'lionAbsorb' : 'lionIdle';
  drawSprite(ctx, assets, spriteKey, p.x, p.y, PLAYER_CONFIG.visualSize, time);
  ctx.restore();

  // 사자 주변 직관적인 원형 충전 게이지 + 코어 히트박스 표시
  if (state.scene === SCENE.BATTLE) {
    if (p.absorbStack > 0) {
      const ratio = Math.min(1, p.absorbStack / MAX_ABSORB_DISPLAY_STACK);
      const tier = getReflectTier(p.absorbStack);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 46, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = tier ? tier.colorMid : '#ffd166';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.stroke();
      ctx.restore();
    }

    // 코어 피격 판정 중심점 (시각 크기 약 22% / 반경 9px)
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.strokeStyle = p.absorbing ? '#ffd166' : '#ff4f79';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_CONFIG.coreHitboxRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function renderGame(time) {
  resizeCanvas();

  const scaleX = canvas.width / LOGICAL_WIDTH;
  const scaleY = canvas.height / LOGICAL_HEIGHT;
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

  const shake = effects.getShakeOffset();
  ctx.save();
  ctx.translate(shake.x, shake.y);

  // 배경 + 벚꽃잎
  stage.renderBackground(ctx, time);
  effects.renderPetals(ctx);

  // 보스 + 탄막 + 사자/까마귀 + 광선/이펙트
  if (state.scene !== SCENE.TITLE) {
    stage.renderBoss(ctx, assets, time);
    bullets.render(ctx, time);
    renderPlayerAndCrow(time);
    effects.renderBeamsAndEffects(ctx);
  } else {
    // 타이틀 배경에서도 봄 보스와 사자 실루엣이 은은하게 살아 숨쉬도록 표시
    stage.renderBoss(ctx, assets, time);
    renderPlayerAndCrow(time);
  }

  ctx.restore();
}

// 버튼 이벤트 연결
startBtn.addEventListener('click', startNewRun);
clearRetryBtn.addEventListener('click', startNewRun);
overRetryBtn.addEventListener('click', startNewRun);

// 테스트 및 검수용 상태 조회 훅
window.__CROW_LION__ = {
  getState: () => ({
    scene: state.scene,
    score: state.score,
    highScore: state.highScore,
    player: { ...state.player },
    boss: stage.boss ? { ...stage.boss } : null,
    bulletCount: bullets.bullets.length,
    beamCount: effects.beams.length,
    featherCount: effects.feathers.length,
  }),
  startNewRun,
  setSceneForPreview: (sceneName) => setScene(sceneName),
};

async function init() {
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  setScene(SCENE.TITLE);
  assets = await preloadAssets();
  gameLoop.start();
}

init();
