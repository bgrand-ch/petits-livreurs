import { AUDIO } from '../config/audio';
import type { LineId } from '../game/dialogue/lines';
import type { VoicePlayer } from './DialogueManager';
import { pickVoice, speakable } from './voiceChoice';

/**
 * Plays recorded French voice lines from assets/audio/voices/<id>.mp3 (offline, GDD §14.2).
 * Lines not yet recorded (see `AUDIO.recordedLines`) fall back to the browser's French speech
 * synthesis, which is the project's voice until optional recordings are made at the very end.
 * The synthesis uses the most natural French voice the system offers (`voiceChoice.ts`); if a
 * voice that needs the network fails (offline), the line is said again with a local voice, and
 * only local voices are used from then on.
 */
export class BrowserVoicePlayer implements VoicePlayer {
  private audio: HTMLAudioElement | null = null;
  private utterance: SpeechSynthesisUtterance | null = null;
  private safetyTimer: ReturnType<typeof setTimeout> | null = null;
  private active = false;
  private networkFailed = false;

  constructor() {
    // Chrome loads its voice list on the first request: ask early so the first line has it.
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.getVoices();
  }

  get speaking(): boolean {
    return this.active;
  }

  play(id: LineId | null, text: string, volume: number): void {
    this.stop();
    this.active = true;
    if (id !== null && AUDIO.recordedLines.includes(id)) this.playFile(id, text, volume);
    else this.speak(text, volume);
  }

  stop(): void {
    if (this.audio) {
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio.pause();
      this.audio = null;
    }
    if (this.utterance && typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    this.utterance = null;
    if (this.safetyTimer !== null) clearTimeout(this.safetyTimer);
    this.safetyTimer = null;
    this.active = false;
  }

  private playFile(id: LineId, text: string, volume: number): void {
    const audio = new Audio(AUDIO.voicePath(id));
    audio.volume = volume;
    audio.onended = () => {
      if (this.audio === audio) this.stop();
    };
    audio.onerror = () => {
      if (this.audio === audio) this.speak(text, volume);
    };
    this.audio = audio;
    audio.play().catch(() => {
      if (this.audio === audio) this.stop(); // Autoplay refused: stay silent, the game goes on.
    });
  }

  private speak(text: string, volume: number): void {
    this.audio = null;
    if (this.safetyTimer !== null) clearTimeout(this.safetyTimer);
    this.safetyTimer = null;
    if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') {
      this.active = false;
      return;
    }
    const utterance = new SpeechSynthesisUtterance(speakable(text));
    const { lang, rate, pitch } = AUDIO.speechFallback;
    utterance.lang = lang;
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.volume = volume;
    const voice = pickVoice(speechSynthesis.getVoices(), this.networkFailed);
    if (voice) utterance.voice = voice;
    utterance.onend = () => {
      if (this.utterance === utterance) this.stop();
    };
    utterance.onerror = (event) => {
      if (this.utterance !== utterance) return;
      // An online voice failed (no network): say the line again with a local voice.
      const retry = voice !== null && !voice.localService && !this.networkFailed && event.error !== 'interrupted' && event.error !== 'canceled';
      this.networkFailed ||= retry;
      if (retry) this.speak(text, volume);
      else this.stop();
    };
    this.utterance = utterance;
    speechSynthesis.speak(utterance);

    // Some platforms never fire `end`: never let a silent voice block the next lines.
    const estimated = 1500 + text.length * 90;
    this.safetyTimer = setTimeout(() => {
      if (this.utterance === utterance) this.stop();
    }, estimated);
  }
}
