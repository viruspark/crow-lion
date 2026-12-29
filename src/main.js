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
import { drawBackgroundCover, drawSprite, preloadAssets } from './assets/imageLoader.js';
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
import { ENDING_EPILOGUE, STAGE_DIALOGUES } from './story/dialogues.js';

const SCENE = {
  TITLE: 'title',
  DIALOGUE: 'dialogue',
  BANNER: 'banner',
  BATTLE: 'battle',
  STAGE_TRANSITION: 'stage_transition',
  CLEAR: 'clear',
  GAMEOVER: 'gameover',
};

// DOM 참조
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const titleOverlay = document.getElementById('titleOverlay');
const titleHighScore = document.getElementById('titleHighScore');
const titleSoundBtn = document.getElementById('titleSoundBtn');
const titleSoundText = document.getElementById('titleSoundText');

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
const soundText = document.getElementById('soundText');
const chargeCountLabel = document.getElementById('chargeCountLabel');
const chargeFill = document.getElementById('chargeFill');
const absorbButton = document.getElementById('absorbButton');
const ultimateButton = document.getElementById('ultimateButton');
const ultimateCountLabel = document.getElementById('ultimateCountLabel');

const dialogueOverlay = document.getElementById('dialogueOverlay');
const dialogueStageTag = document.getElementById('dialogueStageTag');
const allyPortrait = document.getElementById('allyPortrait');
const bossPortrait = document.getElementById('bossPortrait');
const dialogueBox = document.getElementById('dialogueBox');
const dialogueSpeaker = document.getElementById('dialogueSpeaker');
const dialogueText = document.getElementById('dialogueText');
const dialogueSkipBtn = document.getElementById('dialogueSkipBtn');

const stageBanner = document.getElementById('stageBanner');
const stageBannerSub = document.getElementById('stageBannerSub');
const stageBannerTitle = document.getElementById('stageBannerTitle');

const endingOverlay = document.getElementById('endingOverlay');
const endingEpilogue = document.getElementById('endingEpilogue');
const clearScoreValue = document.getElementById('clearScoreValue');
const clearHighScoreValue = document.getElementById('clearHighScoreValue');
const clearUltimateValue = document.getElementById('clearUltimateValue');
const endingTitleBtn = document.getElementById('endingTitleBtn');

const modalBackdrop = document.getElementById('modalBackdrop');
const overScoreValue = document.getElementById('overScoreValue');
const overHighScoreValue = document.getElementById('overHighScoreValue');

const startBtn = document.getElementById('startBtn');
const clearRetryBtn = document.getElementById('clearRetryBtn');
const overRetryBtn = document.getElementById('overRetryBtn');
const overTitleBtn = document.getElementById('overTitleBtn');

// 게임 핵심 객체 (stageInterface.js 기반 1·2·3·4무대 순차 캠페인)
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

function getUrlStartStageIndex() {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = Number.parseInt(params.get('stage') || '', 10);
    if (Number.isFinite(raw) && raw >= 1 && raw <= stages.length) {
      return raw - 1;
    }
  } catch {
    // 무시
  }
  return 0;
}

const state = {
  scene: SCENE.TITLE,
  stageIndex: 0,
  score: 0,
  highScore: loadHighScore(),
  ultimateLeft: ULTIMATE_CONFIG.maxUses,
  bannerTimer: 0,
  transitionTimer: 0,
  endingElapsed: 0,
  suctionParticleAccum: 0,
  lastPatternName: '',
  player: createInitialPlayer(),
  crow: createInitialCrow(),
  dialogue: {
    lines: [],
    lineIndex: 0,
    charCount: 0,
    charAccum: 0,
    blipCounter: 0,
  },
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
    vx: 0,
    vy: 0,
    orbitTime: 0,
    flapPhase: 0,
    facing: 1,
    tilt: 0,
    swoopTimer: 0,
    swoopOriginX: PLAYER_CONFIG.spawnX,
    swoopOriginY: PLAYER_CONFIG.spawnY,
    swoopTargetX: LOGICAL_WIDTH * 0.5,
    swoopTargetY: 220,
    trailAccum: 0,
  };
}

function unlockAudioOnGesture() {
  sound.unlock();
  syncSoundButtons();
}

const input = new InputManager(canvas, absorbButton, {
  ultimateButton,
  onAbsorbStart: () => {
    unlockAudioOnGesture();
    if (state.scene === SCENE.DIALOGUE) {
      advanceDialogue();
      return;
    }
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

function syncSoundButtons() {
  const isOn = !sound.isMuted();
  const label = isOn ? '음향 켬' : '음향 끔';
  for (const [btn, tx] of [
    [soundToggleBtn, soundText],
    [titleSoundBtn, titleSoundText],
  ]) {
    if (!btn) continue;
    btn.setAttribute('aria-pressed', String(isOn));
    if (tx) tx.textContent = label;
  }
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

  heartsWrap.innerHTML = '';
  for (let i = 0; i < state.player.maxHp; i += 1) {
    const heart = document.createElement('span');
    heart.className = `heart-icon${i < state.player.hp ? '' : ' is-empty'}`;
    heart.textContent = '♥';
    heart.setAttribute('aria-hidden', 'true');
    heartsWrap.appendChild(heart);
  }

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

  syncSoundButtons();
  syncUltimateButton();
}

function setScene(nextScene) {
  state.scene = nextScene;

  titleOverlay.classList.toggle('is-hidden', nextScene !== SCENE.TITLE);
  dialogueOverlay.classList.toggle('is-hidden', nextScene !== SCENE.DIALOGUE);
  endingOverlay.classList.toggle('is-hidden', nextScene !== SCENE.CLEAR);

  const inBattleHud =
    nextScene === SCENE.BANNER ||
    nextScene === SCENE.BATTLE ||
    nextScene === SCENE.STAGE_TRANSITION;
  hudTop.classList.toggle('is-hidden', !inBattleHud);
  hudBottom.classList.toggle('is-hidden', nextScene !== SCENE.BATTLE);
  stageBanner.classList.toggle(
    'is-hidden',
    nextScene !== SCENE.BANNER && nextScene !== SCENE.STAGE_TRANSITION
  );

  modalBackdrop.classList.toggle('is-hidden', nextScene !== SCENE.GAMEOVER);

  if (nextScene === SCENE.TITLE) {
    sound.stopBgm();
  } else if (nextScene === SCENE.CLEAR) {
    state.endingElapsed = 0;
    sound.stopBgm();
    sound.playVictoryFanfare();
    updateHighScore(state.score);
    endingEpilogue.textContent = ENDING_EPILOGUE;
    clearScoreValue.textContent = state.score.toLocaleString('ko-KR');
    clearHighScoreValue.textContent = state.highScore.toLocaleString('ko-KR');
    clearUltimateValue.textContent = `${state.ultimateLeft}회`;
  } else if (nextScene === SCENE.GAMEOVER) {
    sound.stopBgm();
    updateHighScore(state.score);
    overScoreValue.textContent = state.score.toLocaleString('ko-KR');
    overHighScoreValue.textContent = state.highScore.toLocaleString('ko-KR');
  }

  syncHud();
}

/* ==========================================
   보스전 인트로 초상화 스토리 대화 컷신 제어
   ========================================== */
function startStageDialogue(stage) {
  const script = STAGE_DIALOGUES[stage.id];
  if (!script || !script.lines?.length) {
    enterBattleBanner(stage);
    return;
  }

  state.dialogue.lines = script.lines;
  state.dialogue.lineIndex = 0;
  state.dialogue.charCount = 0;
  state.dialogue.charAccum = 0;
  state.dialogue.blipCounter = 0;

  dialogueStageTag.textContent = `제${stage.number}무대 · ${stage.seasonName} — ${stage.bossName}`;
  bossPortrait.src = script.bossPortrait;
  allyPortrait.src = './assets/images/lion_idle.png';

  renderCurrentDialogueLine();
  setScene(SCENE.DIALOGUE);
}

function renderCurrentDialogueLine() {
  const line = state.dialogue.lines[state.dialogue.lineIndex];
  if (!line) return;

  dialogueSpeaker.textContent = line.speaker;
  if (line.side === 'ally') {
    allyPortrait.src = line.portrait;
    allyPortrait.classList.add('is-speaking');
    allyPortrait.classList.remove('is-dimmed');
    bossPortrait.classList.remove('is-speaking');
    bossPortrait.classList.add('is-dimmed');
  } else {
    bossPortrait.src = line.portrait;
    bossPortrait.classList.add('is-speaking');
    bossPortrait.classList.remove('is-dimmed');
    allyPortrait.classList.remove('is-speaking');
    allyPortrait.classList.add('is-dimmed');
  }

  dialogueText.textContent = line.text.slice(0, state.dialogue.charCount);
}

function advanceDialogue() {
  if (state.scene !== SCENE.DIALOGUE) return;
  const line = state.dialogue.lines[state.dialogue.lineIndex];
  if (!line) {
    enterBattleBanner(currentStage());
    return;
  }

  // 타자기 출력 중이면 즉시 문장 완성
  if (state.dialogue.charCount < line.text.length) {
    state.dialogue.charCount = line.text.length;
    dialogueText.textContent = line.text;
    return;
  }

  // 다음 대사로 진행
  state.dialogue.lineIndex += 1;
  if (state.dialogue.lineIndex >= state.dialogue.lines.length) {
    enterBattleBanner(currentStage());
    return;
  }

  state.dialogue.charCount = 0;
  state.dialogue.charAccum = 0;
  state.dialogue.blipCounter = 0;
  renderCurrentDialogueLine();
}

function enterBattleBanner(stage) {
  const seasonKey = stage.palette?.seasonKey || 'spring';
  state.bannerTimer = 1.05;
  stageBannerSub.textContent = '전투 개시';
  stageBannerTitle.textContent = stage.bannerTitle;
  setScene(SCENE.BANNER);
  sound.startBgm(seasonKey);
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

  startStageDialogue(stage);
}

function startNewRun(startIdx = getUrlStartStageIndex()) {
  unlockAudioOnGesture();
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
  beginStage(startIdx, { resetRun: true });
}

function triggerCrowSwoop(targetX, targetY) {
  const c = state.crow;
  c.swoopTimer = CROW_CONFIG.swoopDurationSec;
  c.swoopOriginX = c.x;
  c.swoopOriginY = c.y;
  c.swoopTargetX = targetX;
  c.swoopTargetY = Math.min(c.y - 90, targetY + 64);
}

/**
 * 전체 런 3회 한정 궁극기: '까마귀사자 합동기'
 */
function triggerUltimate() {
  if (state.scene !== SCENE.BATTLE || state.ultimateLeft <= 0) return;

  state.ultimateLeft -= 1;
  state.player.invulnerableTimer = Math.max(
    state.player.invulnerableTimer,
    ULTIMATE_CONFIG.invulnerableMs / 1000
  );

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

  triggerCrowSwoop(targetX, targetY);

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

  // 까마귀 급강하 돌진(swoop dash) + 잔상 트레일
  triggerCrowSwoop(boss ? boss.x : state.player.x, boss ? boss.y : 180);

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
  effects.triggerScreenFlash(0.55, 0.3);
  effects.addShake(16, 0.44);
  gameLoop.triggerHitstop(95);
  bullets.clear();

  state.score += 1500 + state.player.hp * 250;
  updateHighScore(state.score);
  input.reset();

  // 다음 계절 무대가 있으면 격파 배너 + 하트 1칸 회복 후 다음 무대 대화 컷신으로 전환
  if (state.stageIndex < stages.length - 1) {
    sound.playVictoryFanfare();
    const healed = state.player.hp < state.player.maxHp;
    if (healed) {
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 1);
      effects.spawnCallout(state.player.x, state.player.y - 68, '체력 1칸 회복!', '#98ebd0', '#16382c');
    }

    const nextStage = stages[state.stageIndex + 1];
    stageBannerSub.textContent = healed ? `제${stage.number}무대 격파! · 체력 1칸 회복` : `제${stage.number}무대 격파!`;
    stageBannerTitle.textContent = `다음 무대: ${nextStage.seasonName} — ${nextStage.bossName}`;
    state.transitionTimer = 1.75;
    setScene(SCENE.STAGE_TRANSITION);
    return;
  }

  // 4무대(겨울) 격파 시 한 장짜리 시네마틱 엔딩 화면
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

/**
 * 까마귀 유기적 8자 유영 + 스프링 관성 추적 + 좌우 반전/기울기 + 2프레임 날갯짓 + 급강하 돌진
 */
function updatePlayerAndCrow(dt) {
  const p = state.player;
  if (p.invulnerableTimer > 0) {
    p.invulnerableTimer = Math.max(0, p.invulnerableTimer - dt);
  }

  if (state.scene === SCENE.BATTLE || state.scene === SCENE.BANNER || state.scene === SCENE.STAGE_TRANSITION) {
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
  }

  const c = state.crow;
  c.orbitTime += dt;

  // 급강하 돌진(swoop dash) 진행 중
  if (c.swoopTimer > 0) {
    c.swoopTimer = Math.max(0, c.swoopTimer - dt);
    const progress = 1 - c.swoopTimer / CROW_CONFIG.swoopDurationSec;
    // 전반 45%: 보스로 급강하 / 후반 55%: 우아하게 사자 곁으로 복귀
    const arc = Math.sin(progress * Math.PI);
    const sideArc = Math.sin(progress * Math.PI * 2) * 34;
    const homeX = p.x + CROW_CONFIG.offsetX;
    const homeY = p.y + CROW_CONFIG.offsetY;
    const nextX = homeX + (c.swoopTargetX - homeX) * arc + sideArc;
    const nextY = homeY + (c.swoopTargetY - homeY) * arc;
    c.vx = (nextX - c.x) / Math.max(dt, 0.001);
    c.vy = (nextY - c.y) / Math.max(dt, 0.001);
    c.x = nextX;
    c.y = nextY;

    c.trailAccum += dt;
    while (c.trailAccum >= 0.025) {
      c.trailAccum -= 0.025;
      effects.spawnCrowDashTrail(c.x, c.y);
    }
  } else {
    // 평소: 유기적 8자 유영 / 흡수 중: 사자 바로 위에서 호버링하며 기운 응집
    let targetX;
    let targetY;
    if (p.absorbing && state.scene === SCENE.BATTLE) {
      targetX = p.x + Math.sin(c.orbitTime * 7.5) * 14;
      targetY = p.y - 76 + Math.cos(c.orbitTime * 9.5) * 6;
    } else {
      targetX =
        p.x +
        CROW_CONFIG.offsetX +
        Math.sin(c.orbitTime * 1.5) * CROW_CONFIG.orbitRadiusX;
      targetY =
        p.y +
        CROW_CONFIG.offsetY +
        Math.sin(c.orbitTime * 3.0) * CROW_CONFIG.orbitRadiusY;
    }

    // 스프링-댐퍼 관성 추적
    const ax = (targetX - c.x) * CROW_CONFIG.springStiffness - c.vx * CROW_CONFIG.springDamping;
    const ay = (targetY - c.y) * CROW_CONFIG.springStiffness - c.vy * CROW_CONFIG.springDamping;
    c.vx += ax * dt;
    c.vy += ay * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
  }

  // 이동 방향에 따른 좌우 반전 및 기체 기울기(banking tilt)
  if (Math.abs(c.vx) > 22) {
    c.facing = c.vx > 0 ? 1 : -1;
  }
  const desiredTilt = Math.max(
    -CROW_CONFIG.maxTiltRad,
    Math.min(CROW_CONFIG.maxTiltRad, c.vx * 0.0014)
  );
  c.tilt += (desiredTilt - c.tilt) * Math.min(1, dt * 12);

  // 속도와 상태에 따른 동적 날갯짓 주파수 (평소 6.5Hz / 흡수·돌진 11.5Hz)
  const speedNorm = Math.min(1, Math.hypot(c.vx, c.vy) / 360);
  const flapHz =
    p.absorbing || c.swoopTimer > 0
      ? CROW_CONFIG.boostFlapHz
      : CROW_CONFIG.idleFlapHz + speedNorm * 4.0;
  c.flapPhase += dt * flapHz;

  if (p.absorbing && state.scene === SCENE.BATTLE) {
    state.suctionParticleAccum += dt;
    while (state.suctionParticleAccum >= 0.042) {
      state.suctionParticleAccum -= 0.042;
      effects.spawnAbsorbSuctionParticle(p.x, p.y);
    }
  }
}

function updateDialogueTypewriter(dt) {
  const line = state.dialogue.lines[state.dialogue.lineIndex];
  if (!line || state.dialogue.charCount >= line.text.length) return;

  state.dialogue.charAccum += dt * 42;
  const add = Math.floor(state.dialogue.charAccum);
  if (add > 0) {
    state.dialogue.charAccum -= add;
    state.dialogue.charCount = Math.min(line.text.length, state.dialogue.charCount + add);
    dialogueText.textContent = line.text.slice(0, state.dialogue.charCount);
    state.dialogue.blipCounter += add;
    if (state.dialogue.blipCounter >= 3) {
      state.dialogue.blipCounter = 0;
      sound.playDialogueBlip(line.role);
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

  if (state.scene === SCENE.CLEAR) {
    state.endingElapsed += dt;
    return;
  }

  if (state.scene === SCENE.DIALOGUE) {
    updatePlayerAndCrow(dt);
    updateDialogueTypewriter(dt);
    return;
  }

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
  const c = state.crow;

  if (p.absorbing && state.scene === SCENE.BATTLE) {
    effects.renderAbsorbVortex(ctx, p.x, p.y, p.absorbStack, time);
  }

  // 캐릭터 바닥 접지 그림자 & 은은한 화염 기운 (배경과 자연스럽게 융화)
  ctx.save();
  const groundShadow = ctx.createRadialGradient(p.x, p.y + 42, 4, p.x, p.y + 42, 46);
  groundShadow.addColorStop(0, 'rgba(12, 8, 10, 0.34)');
  groundShadow.addColorStop(1, 'rgba(12, 8, 10, 0)');
  ctx.fillStyle = groundShadow;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 42, 44, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalCompositeOperation = 'lighter';
  const rim = ctx.createRadialGradient(p.x, p.y, 8, p.x, p.y, p.absorbing ? 76 : 58);
  rim.addColorStop(0, p.absorbing ? 'rgba(255, 224, 128, 0.32)' : 'rgba(255, 186, 78, 0.14)');
  rim.addColorStop(1, 'rgba(255, 186, 78, 0)');
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.absorbing ? 76 : 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 까마귀 2프레임 날갯짓 + 양력 바운스 + 스쿼시·스트레치 + 좌우 반전 + 기울기
  const flapSin = Math.sin(c.flapPhase * Math.PI * 2);
  const crowKey = flapSin >= 0 ? 'crowPartner' : 'crowPartnerFlap';
  const liftY = -flapSin * 5.2;
  const scaleX = c.facing * (1 - flapSin * 0.045);
  const scaleY = 1 + flapSin * 0.065;

  ctx.save();
  ctx.translate(c.x, c.y + liftY);
  ctx.rotate(c.tilt);
  ctx.scale(scaleX, scaleY);
  drawSprite(ctx, assets, crowKey, 0, 0, CROW_CONFIG.visualSize, time);
  ctx.restore();

  // 사자 렌더링 (피격 무적 점멸)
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
    const dotAlpha = p.absorbing ? 0.8 : 0.48;

    ctx.save();
    ctx.globalAlpha = dotAlpha;
    ctx.fillStyle = '#ffe58f';
    ctx.strokeStyle = 'rgba(20, 12, 8, 0.8)';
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

  // 1) 오락실 풀블리드 타이틀 화면 (Ken Burns 호흡 줌 + 사계절 파티클)
  if (state.scene === SCENE.TITLE) {
    const zoom = 1.045 + Math.sin(time * 0.42) * 0.025;
    const panX = Math.sin(time * 0.28) * 7;
    const panY = Math.cos(time * 0.34) * 6;
    drawBackgroundCover(ctx, assets, 'titleKeyart', LOGICAL_WIDTH, LOGICAL_HEIGHT, {
      offsetX: panX,
      offsetY: panY,
      zoom,
    });
    effects.renderTitleAtmosphere(ctx, time);
    return;
  }

  // 2) 한 장짜리 시네마틱 최종 엔딩 화면 (ending_scene.png + 아침 햇살 파티클)
  if (state.scene === SCENE.CLEAR) {
    const fade = Math.min(1, state.endingElapsed / 0.85);
    const zoom = 1.03 + Math.sin(time * 0.32) * 0.016;
    ctx.fillStyle = '#0b0a0e';
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    ctx.save();
    ctx.globalAlpha = fade;
    drawBackgroundCover(ctx, assets, 'endingScene', LOGICAL_WIDTH, LOGICAL_HEIGHT, {
      offsetX: Math.sin(time * 0.22) * 5,
      offsetY: 0,
      zoom,
    });
    effects.renderEndingAtmosphere(ctx, time);
    ctx.restore();
    return;
  }

  // 3) 대화 컷신 / 배너 / 전투 / 전환 / 게임오버
  const stage = currentStage();
  const shake = effects.getShakeOffset();
  ctx.save();
  ctx.translate(shake.x, shake.y);

  stage.renderBackground(ctx, time, { assets, player: state.player });

  // 보스 배면 대기 광륜 (배경과 분리되어 입체감 강화)
  if (stage.boss && stage.boss.hp > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const bGlow = ctx.createRadialGradient(
      stage.boss.x,
      stage.boss.y,
      16,
      stage.boss.x,
      stage.boss.y,
      138
    );
    bGlow.addColorStop(0, 'rgba(255, 245, 220, 0.22)');
    bGlow.addColorStop(1, 'rgba(255, 245, 220, 0)');
    ctx.fillStyle = bGlow;
    ctx.beginPath();
    ctx.arc(stage.boss.x, stage.boss.y, 138, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  stage.renderBoss(ctx, assets, time);
  bullets.render(ctx, time);
  renderPlayerAndCrow(time);
  effects.renderBeamsAndEffects(ctx, time);
  effects.renderPetals(ctx);
  effects.renderAtmosphericLighting(ctx, time);
  ctx.restore();
}

// 버튼 이벤트 연결
startBtn.addEventListener('click', () => startNewRun(getUrlStartStageIndex()));
clearRetryBtn.addEventListener('click', () => startNewRun(0));
overRetryBtn.addEventListener('click', () => startNewRun(state.stageIndex));
endingTitleBtn.addEventListener('click', () => setScene(SCENE.TITLE));
overTitleBtn.addEventListener('click', () => setScene(SCENE.TITLE));

dialogueBox.addEventListener('click', () => {
  unlockAudioOnGesture();
  advanceDialogue();
});
dialogueSkipBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  unlockAudioOnGesture();
  enterBattleBanner(currentStage());
});

window.addEventListener('keydown', (e) => {
  if (state.scene !== SCENE.DIALOGUE) return;
  if (e.code === 'Enter') {
    e.preventDefault();
    unlockAudioOnGesture();
    advanceDialogue();
  } else if (e.code === 'Escape') {
    e.preventDefault();
    unlockAudioOnGesture();
    enterBattleBanner(currentStage());
  }
});

for (const btn of [soundToggleBtn, titleSoundBtn]) {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    sound.toggleMute();
    syncSoundButtons();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  });
}

window.addEventListener('pointerdown', unlockAudioOnGesture, { once: true });
window.addEventListener('keydown', unlockAudioOnGesture, { once: true });

// 검수용 상태 조회 훅
window.__CROW_LION__ = {
  getState: () => {
    const stage = currentStage();
    return {
      scene: state.scene,
      stageIndex: state.stageIndex,
      seasonName: stage.seasonName,
      score: state.score,
      highScore: state.highScore,
      ultimateLeft: state.ultimateLeft,
      crow: { ...state.crow },
      player: { ...state.player },
      boss: stage.boss ? { ...stage.boss } : null,
    };
  },
  startNewRun,
};

async function init() {
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  syncSoundButtons();
  setScene(SCENE.TITLE);
  assets = await preloadAssets();
  gameLoop.start();
}

init();
