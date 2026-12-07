let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function unlockAudio(): void {
  getAudioContext();
}

export function speakChinese(text: string): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'zh-CN';
    utterance.rate = 0.82;

    const voices = window.speechSynthesis.getVoices();
    const zhVoice =
      voices.find((v) => v.lang.toLowerCase() === 'zh-cn') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('zh'));
    if (zhVoice) {
      utterance.voice = zhVoice;
    }

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export type GameSoundKind =
  | 'start'
  | 'submit'
  | 'tick'
  | 'tickUrgent'
  | 'correct'
  | 'wrong'
  | 'reveal'
  | 'lobbyJoin'
  | 'finish';

export function playFeedbackTone(kind: GameSoundKind, muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  const playNote = (
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType,
    gainVal: number,
    slideToFreq?: number
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + startOffset);
    if (slideToFreq) {
      osc.frequency.exponentialRampToValueAtTime(slideToFreq, now + startOffset + duration);
    }
    gain.gain.setValueAtTime(0.001, now + startOffset);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + startOffset + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.02);
  };

  const playDrumPunch = (startOffset: number, gainVal = 0.18) => {
    playNote(150, startOffset, 0.14, 'sine', gainVal, 48);
  };

  switch (kind) {
    case 'lobbyJoin': {
      playNote(587.33, 0, 0.09, 'sine', 0.09);
      playNote(880, 0.06, 0.14, 'triangle', 0.1);
      break;
    }
    case 'submit': {
      playNote(523.25, 0, 0.07, 'triangle', 0.11);
      playNote(783.99, 0.045, 0.13, 'triangle', 0.12);
      break;
    }
    case 'tick': {
      playNote(820, 0, 0.06, 'triangle', 0.09, 680);
      break;
    }
    case 'tickUrgent': {
      playNote(1160, 0, 0.075, 'triangle', 0.13, 940);
      playDrumPunch(0, 0.08);
      break;
    }
    case 'start': {
      // Energetic Chinese pentatonic fanfare (C5 - D5 - E5 - G5 - C6)
      playDrumPunch(0, 0.2);
      playNote(523.25, 0, 0.11, 'triangle', 0.12);
      playNote(587.33, 0.07, 0.11, 'triangle', 0.12);
      playNote(659.25, 0.14, 0.11, 'triangle', 0.13);
      playNote(783.99, 0.21, 0.14, 'triangle', 0.14);
      playDrumPunch(0.28, 0.16);
      playNote(1046.5, 0.28, 0.28, 'triangle', 0.16);
      playNote(523.25, 0.28, 0.28, 'sine', 0.08);
      break;
    }
    case 'reveal': {
      // Game-show Ta-Da chord reveal
      playDrumPunch(0, 0.16);
      playNote(392.0, 0, 0.16, 'triangle', 0.09);
      playNote(523.25, 0.05, 0.22, 'triangle', 0.11);
      playNote(659.25, 0.1, 0.26, 'triangle', 0.12);
      playNote(783.99, 0.15, 0.34, 'triangle', 0.13);
      break;
    }
    case 'correct': {
      // Joyful winning chime + harmonic sparkle
      playNote(523.25, 0, 0.12, 'triangle', 0.13);
      playNote(659.25, 0.07, 0.14, 'triangle', 0.14);
      playNote(783.99, 0.14, 0.18, 'triangle', 0.15);
      playNote(1046.5, 0.21, 0.32, 'triangle', 0.17);
      playNote(1318.5, 0.25, 0.26, 'sine', 0.09);
      break;
    }
    case 'wrong': {
      // Playful descending buzz
      playNote(275, 0, 0.16, 'sawtooth', 0.055, 220);
      playNote(215, 0.14, 0.26, 'triangle', 0.11, 155);
      break;
    }
    case 'finish': {
      // Championship victory fanfare
      playDrumPunch(0, 0.22);
      playNote(523.25, 0, 0.14, 'triangle', 0.13);
      playNote(659.25, 0.11, 0.14, 'triangle', 0.14);
      playNote(783.99, 0.22, 0.16, 'triangle', 0.15);
      playDrumPunch(0.36, 0.22);
      playNote(1046.5, 0.36, 0.2, 'triangle', 0.18);
      playNote(783.99, 0.5, 0.14, 'triangle', 0.14);
      playDrumPunch(0.62, 0.24);
      playNote(1046.5, 0.62, 0.52, 'triangle', 0.19);
      playNote(659.25, 0.62, 0.52, 'sine', 0.11);
      playNote(1318.5, 0.66, 0.48, 'sine', 0.09);
      break;
    }
  }
}
