import { loadSoundMuted, saveSoundMuted } from './storage.js';

/**
 * Web Audio API 기반 프로시저럴 동양풍 사운드 엔진
 * - 외부 음원 파일 없이 5음계(궁·상·각·치·우) 봄 BGM 및 모든 효과음 합성
 * - 브라우저 자동재생 정책 준수: 첫 클릭/터치 시 AudioContext unlock
 */
const PENTATONIC_HZ = [
  261.63, // C4 궁
  293.66, // D4 상
  329.63, // E4 각
  392.0, // G4 치
  440.0, // A4 우
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0, // A5
  1046.5, // C6
  1174.66, // D6
  1318.51, // E6
];

// 계절별 5음계(궁·상·각·치·우) 테마 BGM 패턴
const SEASON_BGM = {
  spring: {
    stepMs: 240,
    melody: [5, 7, 8, 9, 8, 7, 5, 6, 7, 8, 10, 9, 8, 7, 6, 5],
    bass: [0, -1, 3, -1, 4, -1, 3, -1, 0, -1, 2, -1, 3, -1, 4, -1],
    wave: 'triangle',
  },
  summer: {
    // 경쾌하고 박진감 있는 빠른 템포
    stepMs: 185,
    melody: [5, 8, 10, 8, 9, 10, 11, 10, 8, 7, 8, 10, 12, 10, 9, 8],
    bass: [0, 0, 3, -1, 4, 4, 3, -1, 0, 0, 2, -1, 3, 3, 4, -1],
    wave: 'sawtooth',
  },
  autumn: {
    // 서정적이면서도 긴장감 있는 검풍 리듬
    stepMs: 220,
    melody: [9, 8, 7, 5, 4, 7, 8, 9, 10, 9, 8, 6, 5, 7, 6, 4],
    bass: [4, -1, 2, -1, 0, -1, 2, -1, 4, -1, 3, -1, 1, -1, 2, -1],
    wave: 'triangle',
  },
  winter: {
    // 차갑고 장엄한 최종 보스 5음계 테마
    stepMs: 235,
    melody: [10, -1, 9, 8, 5, -1, 7, 8, 12, -1, 10, 9, 8, 7, 5, 4],
    bass: [0, -1, -1, 0, 3, -1, -1, 3, 4, -1, 2, -1, 0, -1, 4, -1],
    wave: 'sine',
  },
};

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.noiseBuffer = null;

    this.muted = loadSoundMuted();
    this.unlocked = false;
    this.bgmPlaying = false;
    this.theme = 'spring';
    this._bgmTimer = null;
    this._stepIndex = 0;
  }

  isMuted() {
    return this.muted;
  }

  setTheme(season = 'spring') {
    const next = SEASON_BGM[season] ? season : 'spring';
    if (this.theme === next) return;
    this.theme = next;
    this._stepIndex = 0;
    if (this.bgmPlaying && this.unlocked && !this.muted) {
      this._stopBgmLoop();
      this._startBgmLoop();
    }
  }

  unlock() {
    if (typeof window === 'undefined') return false;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.bgmGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.bgmGain.gain.value = 0.24;
      this.sfxGain.gain.value = 0.65;
      this.masterGain.gain.value = this.muted ? 0 : 0.85;

      this.bgmGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.noiseBuffer = this._createNoiseBuffer(0.6);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    this.unlocked = true;
    if (this.bgmPlaying && !this.muted && !this._bgmTimer) {
      this._startBgmLoop();
    }
    return true;
  }

  setMuted(nextMuted) {
    this.muted = saveSoundMuted(Boolean(nextMuted));
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.85, now, 0.02);
    }
    if (this.muted) {
      this._stopBgmLoop();
    } else if (this.bgmPlaying && this.unlocked) {
      this._startBgmLoop();
    }
    return this.muted;
  }

  toggleMute() {
    this.unlock();
    return this.setMuted(!this.muted);
  }

  startBgm(season = null) {
    if (season) this.theme = SEASON_BGM[season] ? season : 'spring';
    this.bgmPlaying = true;
    if (!this.unlocked || this.muted) return;
    this._stopBgmLoop();
    this._startBgmLoop();
  }

  stopBgm() {
    this.bgmPlaying = false;
    this._stopBgmLoop();
  }

  _startBgmLoop() {
    if (this._bgmTimer || !this.ctx) return;
    const cfg = SEASON_BGM[this.theme] || SEASON_BGM.spring;
    this._playBgmStep();
    this._bgmTimer = window.setInterval(() => {
      if (!this.bgmPlaying || this.muted || !this.ctx || this.ctx.state !== 'running') {
        return;
      }
      this._playBgmStep();
    }, cfg.stepMs);
  }

  _stopBgmLoop() {
    if (this._bgmTimer) {
      window.clearInterval(this._bgmTimer);
      this._bgmTimer = null;
    }
  }

  _playBgmStep() {
    if (!this.ctx || !this.bgmGain) return;
    const cfg = SEASON_BGM[this.theme] || SEASON_BGM.spring;
    const now = this.ctx.currentTime;
    const idx = this._stepIndex % cfg.melody.length;
    this._stepIndex += 1;

    const melNote = cfg.melody[idx];
    if (melNote >= 0) {
      const freq = PENTATONIC_HZ[melNote];
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = cfg.wave;
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'lowpass';
      filter.frequency.value = this.theme === 'summer' ? 1850 : 2400;

      const peak = this.theme === 'summer' ? 0.11 : 0.16;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmGain);
      osc.start(now);
      osc.stop(now + 0.26);
    }

    const bassNote = cfg.bass[idx];
    if (bassNote >= 0) {
      const freq = PENTATONIC_HZ[bassNote] * 0.5;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(this.theme === 'summer' ? 0.22 : 0.18, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

      osc.connect(gain);
      gain.connect(this.bgmGain);
      osc.start(now);
      osc.stop(now + 0.38);
    }
  }

  /**
   * 2무대 열선 예고선 경고음
   */
  playTelegraphWarning() {
    if (!this._canPlaySfx()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.08);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  _canPlaySfx() {
    return Boolean(this.unlocked && !this.muted && this.ctx && this.sfxGain && this.ctx.state === 'running');
  }

  _createNoiseBuffer(durationSec) {
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /**
   * 탄막 흡수 시 연속 콤보에 따라 음정이 올라가는 맑은 차징음
   */
  playAbsorb(combo = 1) {
    if (!this._canPlaySfx()) return;
    const now = this.ctx.currentTime;
    const noteIdx = Math.min(PENTATONIC_HZ.length - 1, 3 + Math.max(0, combo - 1));
    const freq = PENTATONIC_HZ[noteIdx];

    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.92, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.12, now + 0.09);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    osc.connect(gain);
    overtone.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.17);
    overtone.stop(now + 0.17);
  }

  /**
   * 사자후 반사 발사 시 묵직한 저음 굉음 + 고음 파동음
   */
  playReflect(tierId = 1) {
    if (!this._canPlaySfx()) return;
    const now = this.ctx.currentTime;
    const power = Math.min(3, Math.max(1, tierId));
    const dur = 0.28 + power * 0.09;

    // 1) 묵직한 저음 굉음 (사자후)
    const bass = this.ctx.createOscillator();
    const bassFilter = this.ctx.createBiquadFilter();
    const bassGain = this.ctx.createGain();

    bass.type = 'sawtooth';
    bass.frequency.setValueAtTime(145 + power * 18, now);
    bass.frequency.exponentialRampToValueAtTime(48, now + dur);

    bassFilter.type = 'lowpass';
    bassFilter.frequency.setValueAtTime(480 + power * 160, now);
    bassFilter.frequency.exponentialRampToValueAtTime(120, now + dur);

    bassGain.gain.setValueAtTime(0.0001, now);
    bassGain.gain.linearRampToValueAtTime(0.32 + power * 0.06, now + 0.02);
    bassGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    bass.connect(bassFilter);
    bassFilter.connect(bassGain);
    bassGain.connect(this.sfxGain);
    bass.start(now);
    bass.stop(now + dur + 0.02);

    // 2) 고음 황금 파동음
    const wave = this.ctx.createOscillator();
    const waveGain = this.ctx.createGain();
    wave.type = 'triangle';
    wave.frequency.setValueAtTime(440 + power * 110, now);
    wave.frequency.exponentialRampToValueAtTime(880 + power * 180, now + 0.14);
    wave.frequency.exponentialRampToValueAtTime(523.25, now + dur);

    waveGain.gain.setValueAtTime(0.0001, now);
    waveGain.gain.linearRampToValueAtTime(0.2 + power * 0.04, now + 0.015);
    waveGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    wave.connect(waveGain);
    waveGain.connect(this.sfxGain);
    wave.start(now);
    wave.stop(now + dur + 0.02);

    // 3) 충격파 노이즈 버스트
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(620 + power * 220, now);
      filter.Q.value = 1.4;

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.22 + power * 0.05, now);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.sfxGain);
      noise.start(now);
      noise.stop(now + 0.24);
    }
  }

  /**
   * 까마귀 깃털 적중음
   */
  playFeatherHit() {
    if (!this._canPlaySfx()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.07);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /**
   * 플레이어 피격음
   */
  playPlayerHit() {
    if (!this._canPlaySfx()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(64, now + 0.24);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  /**
   * 보스 격파 팡파레 (5음계 상승 화음)
   */
  playVictoryFanfare() {
    if (!this._canPlaySfx()) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];

    notes.forEach((freq, i) => {
      const start = now + i * 0.09;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = i === notes.length - 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.22, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.52);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.55);
    });
  }

  /**
   * '까마귀사자 합동기' 발동 전용 웅장한 화음 + 굉음
   */
  playUltimate() {
    if (!this._canPlaySfx()) return;
    const now = this.ctx.currentTime;

    // 1) 깊은 저음 굉음
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(160, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.65);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(720, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + 0.65);

    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.linearRampToValueAtTime(0.38, now + 0.025);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.68);

    sub.connect(filter);
    filter.connect(subGain);
    subGain.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.7);

    // 2) 웅장한 5음계 금·청빛 화음
    const chord = [261.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, i) => {
      const start = now + i * 0.032;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.15, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.75);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.78);
    });
  }

  /**
   * 보스전 인트로 대화 타자기 효과음
   */
  playDialogueBlip(role = 'lion') {
    if (!this._canPlaySfx()) return;
    const now = this.ctx.currentTime;
    const baseFreq = role === 'crow' ? 680 : role === 'boss' ? 440 : 320;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = role === 'crow' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(baseFreq + (Math.random() - 0.5) * 45, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.065, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }
}
