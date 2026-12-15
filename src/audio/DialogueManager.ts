import { AUDIO } from '../config/audio';
import { LINES, type LineId } from '../game/dialogue/lines';

/** Plays one voice line. Implementations: recorded files, or speech synthesis. */
export interface VoicePlayer {
  play(id: LineId, text: string, volume: number): void;
  stop(): void;
  readonly speaking: boolean;
}

/**
 * Voice line scheduling rules (GDD §14.4, §31):
 * - never two lines at the same time;
 * - a priority line interrupts the current one (e.g. counting during the delivery);
 * - non-priority lines keep a calm gap; only the latest pending line is kept (no queue build-up);
 * - nothing is ever repeated automatically, and the game never waits for a line to finish.
 */
export class DialogueManager {
  private pending: LineId | null = null;
  private lastEnded = -Infinity;
  private wasSpeaking = false;
  private enabled = true;
  private volume: number = AUDIO.volumes.voice;

  constructor(
    private readonly player: VoicePlayer,
    private readonly now: () => number,
    private readonly minGap: number = AUDIO.minGapBetweenLines,
  ) {}

  say(line: LineId, priority = false): void {
    if (!this.enabled) return;
    if (priority) {
      this.pending = null;
      this.player.stop();
      this.start(line);
      return;
    }
    this.pending = line;
    this.flush();
  }

  /** Call once per frame. */
  update(): void {
    const speaking = this.player.speaking;
    if (this.wasSpeaking && !speaking) this.lastEnded = this.now();
    this.wasSpeaking = speaking;
    this.flush();
  }

  /** Silences the voice and forgets pending lines (pause, mission change). */
  stop(): void {
    this.pending = null;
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
    const line = this.pending;
    this.pending = null;
    this.start(line);
  }

  private start(line: LineId): void {
    this.player.play(line, LINES[line], this.volume);
    this.wasSpeaking = true;
  }
}
