import type { VehicleId } from '../config/driving';
import { AUDIO, EFFECT_FILES, EFFECTS, type EffectId } from '../config/audio';

export type VolumeChannel = keyof typeof AUDIO.volumes;

interface Engine {
  readonly oscillators: OscillatorNode[];
  readonly gain: GainNode;
  vehicle: VehicleId;
}

/**
 * Web Audio effects with separate voice / effects / music volumes (GDD §14.5, §22).
 * Effects are short soft tones, or Kenney CC0 recordings when listed in EFFECT_FILES; a soft
 * engine hum and a little countryside ambience accompany the driving.
 * Browsers only start audio after a user gesture: `unlock()` is called on the first input.
 */
export class AudioManager {
  private context: AudioContext | null = null;
  private effectsGain: GainNode | null = null;
  private readonly volumes: Record<VolumeChannel, number> = { ...AUDIO.volumes };
  private readonly buffers = new Map<EffectId, AudioBuffer>();
  private engine: Engine | null = null;
  private nextBird: number = AUDIO.ambience.birdEvery.min;

  /** Creates or resumes the audio context. Safe to call repeatedly. */
  unlock(): void {
    if (typeof AudioContext === 'undefined') return;
    if (!this.context) {
      this.context = new AudioContext();
      this.effectsGain = this.context.createGain();
      this.effectsGain.gain.value = this.volumes.effects;
      this.effectsGain.connect(this.context.destination);
      void this.loadRecordings(this.context);
    }
    if (this.context.state === 'suspended') void this.context.resume();
  }

  volume(channel: VolumeChannel): number {
    return this.volumes[channel];
  }

  setVolume(channel: VolumeChannel, value: number): void {
    this.volumes[channel] = Math.min(1, Math.max(0, value));
    if (channel === 'effects' && this.effectsGain) this.effectsGain.gain.value = this.volumes.effects;
  }

  play(effect: EffectId): void {
    const context = this.running();
    const output = this.effectsGain;
    if (!context || !output) return;
    const buffer = this.buffers.get(effect);
    if (buffer) {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(output);
      source.start();
      return;
    }

    const def = EFFECTS[effect];
    const now = context.currentTime;
    for (const note of def.notes) {
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = def.wave;
      oscillator.frequency.value = note.frequency;

      // Soft attack and release: never a sudden or harsh sound (GDD §14.5).
      const start = now + note.start;
      const end = start + note.duration;
      envelope.gain.setValueAtTime(0, start);
      envelope.gain.linearRampToValueAtTime(def.gain, start + 0.02);
      envelope.gain.exponentialRampToValueAtTime(0.001, end);

      oscillator.connect(envelope).connect(output);
      oscillator.start(start);
      oscillator.stop(end + 0.05);
    }
  }

  /**
   * Driving sounds, called every frame: the engine hums with `speed` (null = no vehicle
   * moving, the hum fades out) and now and then a far bird sings.
   */
  updateDriving(dt: number, vehicle: VehicleId, speed: number | null): void {
    const context = this.running();
    if (!context || !this.effectsGain) return;
    const engine = this.engineFor(context, vehicle);
    const tone = AUDIO.engine[vehicle];
    const now = context.currentTime;
    const glide = AUDIO.engine.glide;
    const target = speed === null ? 0 : tone.gain + tone.gainPerSpeed * speed;
    engine.gain.gain.setTargetAtTime(target, now, glide);
    engine.oscillators.forEach((oscillator, i) => {
      const pitch = tone.pitch + tone.pitchPerSpeed * (speed ?? 0);
      oscillator.frequency.setTargetAtTime(pitch * (i === 0 ? 1 : 2), now, glide);
    });

    if (speed === null) return;
    this.nextBird -= dt;
    if (this.nextBird <= 0) {
      const { min, max } = AUDIO.ambience.birdEvery;
      this.nextBird = min + Math.random() * (max - min);
      this.play('bird');
    }
  }

  private running(): AudioContext | null {
    const context = this.context;
    return context && context.state === 'running' && this.volumes.effects > 0 ? context : null;
  }

  private engineFor(context: AudioContext, vehicle: VehicleId): Engine {
    if (this.engine && this.engine.vehicle === vehicle) return this.engine;
    if (this.engine) {
      for (const oscillator of this.engine.oscillators) oscillator.stop();
      this.engine.gain.disconnect();
    }
    const gain = context.createGain();
    gain.gain.value = 0;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = AUDIO.engine.filter;
    filter.connect(gain).connect(this.effectsGain!);
    // A low tone and its octave, slightly detuned: a round, soft purr.
    const oscillators = [0, 1].map((i) => {
      const oscillator = context.createOscillator();
      oscillator.type = 'triangle';
      oscillator.detune.value = i === 0 ? 0 : AUDIO.engine.detune;
      oscillator.connect(filter);
      oscillator.start();
      return oscillator;
    });
    this.engine = { oscillators, gain, vehicle };
    return this.engine;
  }

  private async loadRecordings(context: AudioContext): Promise<void> {
    await Promise.all(
      (Object.entries(EFFECT_FILES) as Array<[EffectId, string]>).map(async ([effect, url]) => {
        try {
          const response = await fetch(url);
          this.buffers.set(effect, await context.decodeAudioData(await response.arrayBuffer()));
        } catch {
          // Missing or undecodable file: the synthesised sound stays (offline-safe).
        }
      }),
    );
  }
}
