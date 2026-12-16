import { AUDIO } from '../config/audio';
import type { VoicePlayer } from './DialogueManager';
import { pickVoice, speakable } from './voiceChoice';

/**
 * The voice of the game: the browser's French speech synthesis. No audio file to ship, and another
 * language only needs other texts.
 * The synthesis uses the most natural French voice the system offers (`voiceChoice.ts`); if a
 * voice that needs the network fails (offline), the line is said again with a local voice, and
 * only local voices are used from then on.
 */
export class BrowserVoicePlayer implements VoicePlayer {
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

  play(text: string, volume: number): void {
    this.stop();
    this.active = true;
    this.speak(text, volume);
  }

  stop(): void {
    if (this.utterance && typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    this.utterance = null;
    if (this.safetyTimer !== null) clearTimeout(this.safetyTimer);
    this.safetyTimer = null;
    this.active = false;
  }

  private speak(text: string, volume: number): void {
    if (this.safetyTimer !== null) clearTimeout(this.safetyTimer);
    this.safetyTimer = null;
    if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') {
      this.active = false;
      return;
    }
    const utterance = new SpeechSynthesisUtterance(speakable(text));
    const { lang, rate, pitch } = AUDIO.speech;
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
