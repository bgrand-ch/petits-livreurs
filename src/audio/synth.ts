import type { EffectDef, Note } from '../config/audio';

/**
 * The sound maker: plays an effect described in `config/audio.ts` with Web Audio, no file needed.
 * A source (a tone, or noise for breath and water) goes through an optional mouth (`formants`: the
 * resonances that make "meuh" or "miaou") and filter, then a soft envelope: never a sudden or
 * harsh sound (GDD §14.5). Any `BaseAudioContext` works, so a sound can also be rendered offline.
 */
const ATTACK = 0.02;
/** A sustained note (a horn) fades out over its last moments (s): no click, still a clear end. */
const SUSTAIN_RELEASE = 0.05;
const SILENCE = 0.001;

export function playSound(context: BaseAudioContext, output: AudioNode, sound: EffectDef | readonly EffectDef[], at: number): void {
  for (const layer of [sound].flat() as EffectDef[]) {
    for (const note of layer.notes) playNote(context, output, layer, note, at + note.start);
  }
}

function playNote(context: BaseAudioContext, output: AudioNode, def: EffectDef, note: Note, start: number): void {
  const end = start + note.duration;
  const source = def.wave === 'noise' ? noiseSource(context) : toneSource(context, def.wave, note, start, end);
  const sources: AudioScheduledSourceNode[] = [source];
  const envelope = context.createGain();
  const attack = Math.min(def.attack ?? ATTACK, note.duration / 2);
  envelope.gain.setValueAtTime(0, start);
  envelope.gain.linearRampToValueAtTime(def.gain, start + attack);
  if (def.sustain) envelope.gain.setValueAtTime(def.gain, Math.max(start + attack, end - (def.release ?? SUSTAIN_RELEASE)));
  envelope.gain.exponentialRampToValueAtTime(SILENCE, end);

  let voice: AudioNode = source;
  if (def.vibrato && source instanceof OscillatorNode) sources.push(wobble(context, source.detune, def.vibrato.rate, def.vibrato.cents));
  if (def.flutter) {
    // The level trembles quickly: a growl, a snort, a bee's wings.
    const level = context.createGain();
    level.gain.value = 1 - def.flutter.depth / 2;
    sources.push(wobble(context, level.gain, def.flutter.rate, def.flutter.depth / 2));
    voice = voice.connect(level);
  }
  if (def.formants) {
    const mouth = context.createGain();
    for (const { path, q, gain } of def.formants) {
      const resonance = context.createBiquadFilter();
      resonance.type = 'bandpass';
      resonance.Q.value = q;
      follow(resonance.frequency, path, start, note.duration);
      const level = context.createGain();
      level.gain.value = gain;
      voice.connect(resonance).connect(level).connect(mouth);
    }
    voice = mouth;
  }
  if (def.filter) {
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = def.filter;
    voice = voice.connect(filter);
  }
  voice.connect(envelope).connect(output);
  for (const node of sources) {
    node.start(start);
    node.stop(end + 0.05);
  }
}

function toneSource(context: BaseAudioContext, wave: OscillatorType, note: Note, start: number, end: number): OscillatorNode {
  const oscillator = context.createOscillator();
  oscillator.type = wave;
  if (note.path) follow(oscillator.frequency, note.path, start, note.duration);
  else {
    oscillator.frequency.setValueAtTime(note.frequency, start);
    // A glide (a spring's "boing", a happy "pop") ends on its own pitch.
    if (note.glideTo) oscillator.frequency.exponentialRampToValueAtTime(note.glideTo, end);
  }
  return oscillator;
}

/** The parameter goes through these values, evenly spread over the note. */
function follow(parameter: AudioParam, path: readonly number[], start: number, duration: number): void {
  parameter.setValueAtTime(path[0]!, start);
  for (let i = 1; i < path.length; i++) parameter.linearRampToValueAtTime(path[i]!, start + (duration * i) / (path.length - 1));
}

/** A slow or quick sine added to a parameter. */
function wobble(context: BaseAudioContext, parameter: AudioParam, rate: number, depth: number): OscillatorNode {
  const oscillator = context.createOscillator();
  const amount = context.createGain();
  oscillator.frequency.value = rate;
  amount.gain.value = depth;
  oscillator.connect(amount).connect(parameter);
  return oscillator;
}

const noises = new WeakMap<BaseAudioContext, AudioBuffer>();

/** One second of white noise, made once and looped: breath, steam, water, brushes. */
export function noiseSource(context: BaseAudioContext): AudioBufferSourceNode {
  let buffer = noises.get(context);
  if (!buffer) {
    buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    noises.set(context, buffer);
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  return source;
}
