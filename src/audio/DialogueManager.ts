import { AUDIO } from '../config/audio';
import { lineText, type LineId } from '../game/dialogue/lines';

/** Says one sentence. Implementation: the browser's speech synthesis. */
export interface VoicePlayer {
  play(text: string, volume: number): void;
  stop(): void;
  readonly speaking: boolean;
}

/**
 * Voice line scheduling rules (GDD §14.4, §31):
 * - never two lines at the same time;
 * - a priority line interrupts the current one (e.g. counting during the delivery);
 * - non-priority lines keep a calm gap; only the latest pending line is kept (no queue build-up);
 * - nothing is ever repeated automatically, and the game never waits for a line to finish;
 * - a menu label (what is selected) is said once the child rests on it, and cuts what is said: the
 *   child drives these labels one at a time (user request: everything audio-guided).
 */
export class DialogueManager {
  private pending: string | null = null;
  private label: { readonly text: string; readonly at: number } | null = null;
  private lastEnded = -Infinity;
  private wasSpeaking = false;
  private enabled = true;
  private volume: number = AUDIO.volumes.voice;

  constructor(
    private readonly player: VoicePlayer,
    private readonly now: () => number,
    private readonly minGap: number = AUDIO.minGapBetweenLines,
    private readonly labelDelay: number = AUDIO.labelDelay,
    /** The words of a line: they name the keys of the device in use. */
    private readonly textOf: (line: LineId) => string = (line) => lineText(line, 'xbox'),
  ) {}

  /** Names what is selected in a menu, once the selection rests (replaces a label not said yet). */
  sayLabel(text: string): void {
    if (!this.enabled) return;
    this.label = { text, at: this.now() };
  }

  say(line: LineId, priority = false): void {
    this.schedule(this.textOf(line), priority);
  }

  /** A sentence put together during play (the drawn order), same calm rules as the lines. */
  sayText(text: string, priority = false): void {
    this.schedule(text, priority);
  }

  private schedule(text: string, priority: boolean): void {
    if (!this.enabled) return;
    if (priority) {
      this.pending = null;
      this.player.stop();
      this.start(text);
      return;
    }
    this.pending = text;
    this.flush();
  }

  /** Call once per frame. */
  update(): void {
    const speaking = this.player.speaking;
    if (this.wasSpeaking && !speaking) this.lastEnded = this.now();
    this.wasSpeaking = speaking;
    if (this.label && this.now() - this.label.at >= this.labelDelay) {
      const { text } = this.label;
      this.label = null;
      this.pending = null;
      this.player.stop();
      this.start(text);
      return;
    }
    this.flush();
  }

  /** Silences the voice and forgets pending lines (pause, mission change). */
  stop(): void {
    this.pending = null;
    this.label = null;
    if (this.player.speaking) this.lastEnded = this.now();
    this.player.stop();
    this.wasSpeaking = false;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.stop();
  }

  setVolume(volume: number): void {
    this.volume = volume;
  }

  private flush(): void {
    if (this.pending === null || this.player.speaking) return;
    if (this.now() - this.lastEnded < this.minGap) return;
    const text = this.pending;
    this.pending = null;
    this.start(text);
  }

  private start(text: string): void {
    this.player.play(text, this.volume);
    this.wasSpeaking = true;
  }
}
