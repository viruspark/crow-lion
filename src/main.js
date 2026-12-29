import {
  BULLET_CONFIG,
  CROW_CONFIG,
  LOGICAL_WIDTH,
  LOGICAL_HEIGHT,
  MAX_ABSORB_DISPLAY_STACK,
  MAX_DPR,
  PLAYER_CONFIG,
  ULTIMATE_CONFIG,
  getReflectTier,
} from './config.js';
import { drawSprite, preloadAssets } from './assets/imageLoader.js';
import { GameLoop } from './engine/gameLoop.js';
import { InputManager } from './engine/input.js';
import { BulletManager } from './engine/bullets.js';
import { EffectsManager } from './engine/particles.js';
import { SoundEngine } from './engine/audio.js';
import { loadHighScore, saveHighScore } from './engine/storage.js';
import { validateStage } from './stages/stageInterface.js';
import { SpringStage } from './stages/stage1_spring.js';
import { SummerStage } from './stages/stage2_summer.js';
import { AutumnStage } from './stages/stage3_autumn.js';
import { WinterStage } from './stages/stage4_winter.js';

const SCENE = {
  TITLE: 'title',
  BANNER: 'banner',
  BATTLE: 'battle',
  STAGE_TRANSITION: 'stage_transition',
  CLEAR: 'clear',
  GAMEOVER: 'gameover',
};

// DOM 참조
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const hudTop = document.getElementById('hudTop');
const hudBottom = document.getElementById('hudBottom');
const seasonTag = document.getElementById('seasonTag');
const bossNameLabel = document.getElementById('bossNameLabel');
const patternNameLabel = document.getElementById('patternNameLabel');
const bossHpFill = document.getElementById('bossHpFill');
const heartsWrap = document.getElementById('heartsWrap');
const crowStatusLabel = document.getElementById('crowStatusLabel');
const scoreValue = document.getElementById('scoreValue');
const highScoreValue = document.getElementById('highScoreValue');
const soundToggleBtn = document.getElementById('soundToggleBtn');
const soundIcon = document.getElementById('soundIcon');
const soundText = document.getElementById('soundText');
const chargeCountLabel = document.getElementById('chargeCountLabel');
const chargeFill = document.getElementById('chargeFill');
const absorbButton = document.getElementById('absorbButton');
const ultimateButton = document.getElementById('ultimateButton');
const ultimateCountLabel = document.getElementById('ultimateCountLabel');

const stageBanner = document.getElementById('stageBanner');
const stageBannerSub = document.getElementById('stageBannerSub');
const stageBannerTitle = document.getElementById('stageBannerTitle');

const modalBackdrop = document.getElementById('modalBackdrop');
const titleModal = document.getElementById('titleModal');
const clearModal = document.getElementById('clearModal');
const clearModalTitle = document.getElementById('clearModalTitle');
const gameOverModal = document.getElementById('gameOverModal');

const titleHighScore = document.getElementById('titleHighScore');
const clearScoreValue = document.getElementById('clearScoreValue');
const clearHighScoreValue = document.getElementById('clearHighScoreValue');
const clearUltimateValue = document.getElementById('clearUltimateValue');
const overScoreValue = document.getElementById('overScoreValue');
const overHighScoreValue = document.getElementById('overHighScoreValue');

const startBtn = document.getElementById('startBtn');
const clearRetryBtn = document.getElementById('clearRetryBtn');
const overRetryBtn = document.getElementById('overRetryBtn');
const stageSelectChips = Array.from(document.querySelectorAll('[data-stage-index]'));

// 게임 핵심 객체 (stageInterface.js 기반 1·2·3·4무대 등록)
let assets = {};
const stages = [
  validateStage(new SpringStage()),
  validateStage(new SummerStage()),
  validateStage(new AutumnStage()),
  validateStage(new WinterStage()),
];
const bullets = new BulletManager();
const effects = new EffectsManager();
const sound = new SoundEngine();

const state = {
  scene: SCENE.TITLE,
  stageIndex: 0,
  selectedStartStage: 0,
  score: 0,
  highScore: loadHighScore(),
  ultimateLeft: ULTIMATE_CONFIG.maxUses,
  bannerTimer: 0,
  transitionTimer: 0,
  suctionParticleAccum: 0,
  lastPatternName: '',
  player: createInitialPlayer(),
  crow: createInitialCrow(),
};

function currentStage() {
  return stages[state.stageIndex] || stages[0];
}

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

function unlockAudioOnGesture() {
  sound.unlock();
  syncSoundButton();
}

const input = new InputManager(canvas, absorbButton, {
  ultimateButton,
  onAbsorbStart: () => {
    unlockAudioOnGesture();
    if (state.scene !== SCENE.BATTLE) return;
    state.player.absorbing = true;
  },
  onAbsorbRelease: () => {
    state.player.absorbing = false;
    if (state.scene !== SCENE.BATTLE) return;
    fireLionRoarReflect();
  },
  onUltimate: () => {
    unlockAudioOnGesture();
    triggerUltimate();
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

function syncSoundButton() {
  const isOn = !sound.isMuted();
  soundToggleBtn.setAttribute('aria-pressed', String(isOn));
  soundIcon.textContent = isOn ? '♪' : '✕';
  soundText.textContent = isOn ? '음향 켬' : '음향 끔';
}

function syncStageSelectChips() {
  stageSelectChips.forEach((chip) => {
    const idx = Number.parseInt(chip.dataset.stageIndex || '0', 10);
    const active = idx === state.selectedStartStage;
    chip.classList.toggle('is-selected', active);
    chip.setAttribute('aria-pressed', String(active));
  });
}

function syncUltimateButton() {
  if (!ultimateButton) return;
  const left = Math.max(0, state.ultimateLeft);
  if (ultimateCountLabel) {
    ultimateCountLabel.textContent = `(${left})`;
  }
  ultimateButton.disabled = left <= 0;
  ultimateButton.classList.toggle('is-depleted', left <= 0);
  ultimateButton.setAttribute('aria-label', `까마귀사자 합동기 잔여 ${left}회`);
}

function syncHud() {
  const stage = currentStage();
  const boss = stage.boss;
  const hpRatio = boss && boss.maxHp > 0 ? Math.max(0, boss.hp / boss.maxHp) : 0;

  seasonTag.textContent = `[${stage.seasonName}]`;
  seasonTag.style.color = stage.palette?.tagColor || '#2f8f7a';
  bossNameLabel.textContent = stage.bossName;
  bossHpFill.style.width = `${(hpRatio * 100).toFixed(1)}%`;
  if (stage.palette?.hpGradient) {
    bossHpFill.style.background = stage.palette.hpGradient;
  }

  const patternName = boss?.currentPatternName || '';
  patternNameLabel.textContent = patternName;
  state.lastPatternName = patternName;

  // 플레이어 하트
  heartsWrap.innerHTML = '';
  for (let i = 0; i < state.player.maxHp; i += 1) {
    const heart = document.createElement('span');
    heart.className = `heart-icon${i < state.player.hp ? '' : ' is-empty'}`;
    heart.textContent = '♥';
    heart.setAttribute('aria-hidden', 'true');
    heartsWrap.appendChild(heart);
  }

  // 까마귀 동료 상태 표시
  const stack = state.player.absorbStack;
  const tier = getReflectTier(stack);
  if (tier) {
    crowStatusLabel.textContent = `깃털 ×${tier.featherCount}`;
    crowStatusLabel.classList.add('is-charged');
  } else {
    crowStatusLabel.textContent = '까마귀 대기';
    crowStatusLabel.classList.remove('is-charged');
  }

  scoreValue.textContent = state.score.toLocaleString('ko-KR');
  highScoreValue.textContent = state.highScore.toLocaleString('ko-KR');
  titleHighScore.textContent = state.highScore.toLocaleString('ko-KR');

  const clamped = Math.min(stack, MAX_ABSORB_DISPLAY_STACK);
  chargeCountLabel.textContent = `${stack} / ${MAX_ABSORB_DISPLAY_STACK}`;
  chargeFill.style.width = `${Math.min(100, (clamped / MAX_ABSORB_DISPLAY_STACK) * 100)}%`;

  syncSoundButton();
  syncUltimateButton();
}

function setScene(nextScene) {
  state.scene = nextScene;

  const inBattleView =
    nextScene === SCENE.BANNER ||
    nextScene === SCENE.BATTLE ||
    nextScene === SCENE.STAGE_TRANSITION;
  hudTop.classList.toggle('is-hidden', !inBattleView);
  hudBottom.classList.toggle('is-hidden', nextScene !== SCENE.BATTLE);
  stageBanner.classList.toggle(
    'is-hidden',
    nextScene !== SCENE.BANNER && nextScene !== SCENE.STAGE_TRANSITION
  );

  const showModal =
    nextScene === SCENE.TITLE || nextScene === SCENE.CLEAR || nextScene === SCENE.GAMEOVER;
  modalBackdrop.classList.toggle('is-hidden', !showModal);
  titleModal.classList.toggle('is-hidden', nextScene !== SCENE.TITLE);
  clearModal.classList.toggle('is-hidden', nextScene !== SCENE.CLEAR);
  gameOverModal.classList.toggle('is-hidden', nextScene !== SCENE.GAMEOVER);

  if (nextScene === SCENE.CLEAR) {
    sound.stopBgm();
    sound.playVictoryFanfare();
    updateHighScore(state.score);
    clearModalTitle.textContent = '사계절 평정!';
    clearScoreValue.textContent = state.score.toLocaleString('ko-KR');
    clearHighScoreValue.textContent = state.highScore.toLocaleString('ko-KR');
    if (clearUltimateValue) {
      clearUltimateValue.textContent = `${state.ultimateLeft}회`;
    }
  } else if (nextScene === SCENE.GAMEOVER) {
    sound.stopBgm();
    updateHighScore(state.score);
    overScoreValue.textContent = state.score.toLocaleString('ko-KR');
    overHighScoreValue.textContent = state.highScore.toLocaleString('ko-KR');
  }

  syncHud();
}

function beginStage(stageIdx, { resetRun = false } = {}) {
  const safeIdx = Math.max(0, Math.min(stages.length - 1, stageIdx));
  state.stageIndex = safeIdx;
  const stage = currentStage();
  const seasonKey = stage.palette?.seasonKey || 'spring';

  gameLoop.clearHitstop();
  input.reset();
  bullets.clear();
  effects.clearCombatEffects();
  effects.setSeason(seasonKey);
  stage.reset();

  if (resetRun) {
    state.score = 0;
    state.ultimateLeft = ULTIMATE_CONFIG.maxUses;
    state.player = createInitialPlayer();
    state.crow = createInitialCrow();
  } else {
    state.player.absorbing = false;
    state.player.absorbStack = 0;
    state.player.invulnerableTimer = 0;
  }

  state.bannerTimer = 1.4;
  stageBannerSub.textContent = stage.bannerSub || `${stage.seasonName}의 결계`;
  stageBannerTitle.textContent = stage.bannerTitle;

  setScene(SCENE.BANNER);
  sound.startBgm(seasonKey);
}

function startNewRun(startIdx = state.selectedStartStage) {
  unlockAudioOnGesture();
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
  beginStage(startIdx, { resetRun: true });
}

/**
 * 전체 런 3회 한정 궁극기: '까마귀사자 합동기'
 * - 화면 모든 적 탄막/예고선 소거 후 점수 보너스 전환
 * - 보스 집중 타격 + 무적 시간 + 히트스톱 + 금·청빛 섬광 및 한지 붓글씨 배너
 */
function triggerUltimate() {
  if (state.scene !== SCENE.BATTLE || state.ultimateLeft <= 0) return;

  state.ultimateLeft -= 1;
  state.player.invulnerableTimer = Math.max(
    state.player.invulnerableTimer,
    ULTIMATE_CONFIG.invulnerableMs / 1000
  );

  // 화면 내 모든 탄막을 소거해 점수 보너스로 전환
  const clearedCount = bullets.bullets.length;
  for (let i = 0; i < bullets.bullets.length; i += 1) {
    const b = bullets.bullets[i];
    effects.spawnAbsorbBurst(b.x, b.y);
  }
  bullets.clear();

  const clearBonus = clearedCount * ULTIMATE_CONFIG.scorePerBullet + 400;
  state.score += clearBonus;

  const stage = currentStage();
  const boss = stage.boss;
  const targetX = boss ? boss.x : LOGICAL_WIDTH * 0.5;
  const targetY = boss ? boss.y : 204;

  if (boss && boss.hp > 0) {
    stage.applyDamage(ULTIMATE_CONFIG.bossDamage);
  }

  // 합동기 연출 + 까마귀 추적 깃털 추가 지원
  effects.triggerUltimateEffect({
    playerX: state.player.x,
    playerY: state.player.y,
    bossX: targetX,
    bossY: targetY,
    durationSec: ULTIMATE_CONFIG.bannerDurationSec,
  });
  effects.spawnCrowFeathers({
    startX: state.crow.x,
    startY: state.crow.y,
    count: 6,
    damage: 14,
  });

  sound.playUltimate();
  gameLoop.triggerHitstop(ULTIMATE_CONFIG.hitstopMs);
  effects.addShake(ULTIMATE_CONFIG.shakePx, 0.36);

  updateHighScore(state.score);
  checkBossDefeated();
  syncHud();
}

function fireLionRoarReflect() {
  const stack = state.player.absorbStack;
  if (stack <= 0) return;

  const stage = currentStage();
  const tier = getReflectTier(stack);
  state.player.absorbStack = 0;
  effects.clearCombo();

  const boss = stage.boss;
  const beamDamage = tier.baseDamage + stack * tier.perStackDamage;
  const beamHalfHit = tier.beamWidth * 0.68;
  const alignedWithBoss =
    boss &&
    boss.hp > 0 &&
    Math.abs(state.player.x - boss.x) <= boss.hitRadius + beamHalfHit + 18;

  const targetY = alignedWithBoss ? boss.y : 0;

  effects.spawnReflectBeam({
    x: state.player.x,
    y: state.player.y,
    targetY,
    tier,
  });
  sound.playReflect(tier.id);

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
    effects.spawnHitBurst(boss.x, boss.y, tier.colorMid, tier.inkEdge);
    state.score += tier.scoreBonus + stack * 30;
  } else {
    state.score += Math.round(tier.scoreBonus * 0.4);
  }

  effects.spawnCrowFeathers({
    startX: state.crow.x,
    startY: state.crow.y,
    count: tier.featherCount,
    damage: tier.featherDamage,
  });

  gameLoop.triggerHitstop(tier.hitstopMs);
  effects.addShake(tier.shakePx, 0.26 + tier.id * 0.05);

  updateHighScore(state.score);
  checkBossDefeated();
  syncHud();
}

function checkBossDefeated() {
  if (state.scene !== SCENE.BATTLE) return;
  const stage = currentStage();
  if (!stage.isDefeated()) return;

  const boss = stage.boss;
  effects.spawnHitBurst(boss.x, boss.y, '#ffe066', '#4a1b08');
  effects.spawnHitBurst(boss.x, boss.y, '#f7a9c4', '#5c1f38');
  effects.triggerScreenFlash(0.55, 0.28);
  effects.addShake(16, 0.42);
  bullets.clear();

  state.score += 1500 + state.player.hp * 250;
  updateHighScore(state.score);
  input.reset();

  // 다음 무대가 있으면 승리 연출 + 하트 1칸 회복 후 자동 전환
  if (state.stageIndex < stages.length - 1) {
    sound.playVictoryFanfare();
    const healed = state.player.hp < state.player.maxHp;
    if (healed) {
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 1);
      effects.spawnCallout(state.player.x, state.player.y - 68, '체력 1칸 회복!', '#98ebd0', '#16382c');
    }

    const nextStage = stages[state.stageIndex + 1];
    stageBannerSub.textContent = healed ? '무대 격파 · 체력 1칸 회복!' : '무대 격파!';
    stageBannerTitle.textContent = `${stage.clearTitle} 다음: ${nextStage.seasonName} 무대`;
    state.transitionTimer = 1.65;
    setScene(SCENE.STAGE_TRANSITION);
    return;
  }

  // 3무대(가을)까지 모두 격파 시 최종 클리어 모달
  setScene(SCENE.CLEAR);
}

function handlePlayerHit() {
  const p = state.player;
  if (p.invulnerableTimer > 0 || state.scene !== SCENE.BATTLE) return;

  p.hp = Math.max(0, p.hp - 1);
  p.invulnerableTimer = PLAYER_CONFIG.invulnerableMs / 1000;
  p.absorbStack = Math.max(0, Math.floor(p.absorbStack * 0.5));
  if (p.absorbStack === 0) effects.clearCombo();

  sound.playPlayerHit();
  effects.spawnHitBurst(p.x, p.y, '#ff2859', '#16071c');
  effects.spawnCallout(p.x, p.y - 58, '피격!', '#ff4772', '#260812');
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

  const targetCrowX = p.x + CROW_CONFIG.offsetX;
  const targetCrowY = p.y + CROW_CONFIG.offsetY;
  const lerp = Math.min(1, dt * CROW_CONFIG.followLerp);
  state.crow.x += (targetCrowX - state.crow.x) * lerp;
  state.crow.y += (targetCrowY - state.crow.y) * lerp;

  if (p.absorbing) {
    state.suctionParticleAccum += dt;
    while (state.suctionParticleAccum >= 0.042) {
      state.suctionParticleAccum -= 0.042;
      effects.spawnAbsorbSuctionParticle(p.x, p.y);
    }
  }
}

function updateGame(dt, elapsed) {
  const stage = currentStage();

  effects.update(dt, stage.boss, {
    onFeatherHit: (feather) => {
      if (state.scene !== SCENE.BATTLE) return;
      stage.applyDamage(feather.damage);
      sound.playFeatherHit();
      state.score += 35;
      updateHighScore(state.score);
      checkBossDefeated();
      syncHud();
    },
  });

  if (state.scene === SCENE.STAGE_TRANSITION) {
    updatePlayerAndCrow(dt);
    state.transitionTimer -= dt;
    if (state.transitionTimer <= 0) {
      beginStage(state.stageIndex + 1, { resetRun: false });
    }
    return;
  }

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
    sound,
    time: elapsed,
  });

  if (stage.boss && stage.boss.currentPatternName !== state.lastPatternName) {
    patternNameLabel.textContent = stage.boss.currentPatternName;
    state.lastPatternName = stage.boss.currentPatternName;
  }

  bullets.update(dt, state.player, {
    onAbsorb: (bullet) => {
      state.player.absorbStack += 1;
      state.score += BULLET_CONFIG.absorbable.scoreOnAbsorb;
      effects.triggerCombo(state.player.absorbStack);
      effects.spawnAbsorbBurst(bullet.x, bullet.y);
      sound.playAbsorb(state.player.absorbStack);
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

  if (p.absorbing && state.scene === SCENE.BATTLE) {
    effects.renderAbsorbVortex(ctx, p.x, p.y, p.absorbStack, time);
  }

  const crowBob = Math.sin(time * 5.2) * 4.5;
  drawSprite(ctx, assets, 'crowPartner', state.crow.x, state.crow.y + crowBob, CROW_CONFIG.visualSize, time);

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

  if (state.scene === SCENE.BATTLE) {
    const pulseT = p.absorbing ? 0.5 + 0.5 * Math.sin(time * 12) : 0;
    const dotRadius =
      PLAYER_CONFIG.coreDotRadiusMin +
      (PLAYER_CONFIG.coreDotRadiusMax - PLAYER_CONFIG.coreDotRadiusMin) * pulseT;
    const dotAlpha = p.absorbing ? 0.78 : 0.46;

    ctx.save();
    ctx.globalAlpha = dotAlpha;
    ctx.fillStyle = '#ffe58f';
    ctx.strokeStyle = 'rgba(72, 34, 14, 0.75)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, dotRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    effects.renderComboBadge(ctx, p.x, p.y);
  }
}

function renderGame(time) {
  resizeCanvas();

  const scaleX = canvas.width / LOGICAL_WIDTH;
  const scaleY = canvas.height / LOGICAL_HEIGHT;
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

  const stage = currentStage();
  const shake = effects.getShakeOffset();
  ctx.save();
  ctx.translate(shake.x, shake.y);

  stage.renderBackground(ctx, time, { assets, player: state.player });

  if (state.scene !== SCENE.TITLE) {
    stage.renderBoss(ctx, assets, time);
    bullets.render(ctx, time);
    renderPlayerAndCrow(time);
    effects.renderBeamsAndEffects(ctx);
  } else {
    stage.renderBoss(ctx, assets, time);
    renderPlayerAndCrow(time);
  }

  effects.renderPetals(ctx);
  ctx.restore();
}

// 타이틀 무대 선택 칩 (봄 / 여름 / 가을)
stageSelectChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    const idx = Number.parseInt(chip.dataset.stageIndex || '0', 10);
    if (!Number.isFinite(idx) || idx < 0 || idx >= stages.length) return;
    state.selectedStartStage = idx;
    state.stageIndex = idx;
    const stage = currentStage();
    stage.reset();
    effects.setSeason(stage.palette?.seasonKey || 'spring');
    syncStageSelectChips();
    syncHud();
  });
});

// 버튼 및 사운드 토글 이벤트
startBtn.addEventListener('click', () => startNewRun(state.selectedStartStage));
clearRetryBtn.addEventListener('click', () => startNewRun(0));
overRetryBtn.addEventListener('click', () => startNewRun(state.stageIndex));
soundToggleBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  sound.toggleMute();
  syncSoundButton();
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
});

window.addEventListener('pointerdown', unlockAudioOnGesture, { once: true });
window.addEventListener('keydown', unlockAudioOnGesture, { once: true });

// 테스트 및 검수용 상태 조회 훅
window.__CROW_LION__ = {
  getState: () => {
    const stage = currentStage();
    return {
      scene: state.scene,
      stageIndex: state.stageIndex,
      seasonName: stage.seasonName,
      score: state.score,
      highScore: state.highScore,
      muted: sound.isMuted(),
      audioTheme: sound.theme,
      comboCount: effects.comboCount,
      player: { ...state.player },
      boss: stage.boss ? { ...stage.boss } : null,
      bulletCount: bullets.bullets.length,
      telegraphCount: bullets.telegraphs.length,
    };
  },
  startNewRun,
  setSceneForPreview: (sceneName) => setScene(sceneName),
};

async function init() {
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  syncStageSelectChips();
  syncSoundButton();
  setScene(SCENE.TITLE);
  assets = await preloadAssets();
  gameLoop.start();
}

init();
