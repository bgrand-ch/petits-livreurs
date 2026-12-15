import { AUDIO } from '../config/audio';

/** What the choice needs from a `SpeechSynthesisVoice` (a plain object in the tests). */
export interface VoiceInfo {
  readonly name: string;
  readonly lang: string;
  readonly localService: boolean;
}

type VoiceChoiceConfig = typeof AUDIO.voiceChoice;

const plain = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** How well a voice suits a young child, or null when it does not speak French. */
export function voiceScore(voice: VoiceInfo, lang: string = AUDIO.speechFallback.lang, config: VoiceChoiceConfig = AUDIO.voiceChoice): number | null {
  const voiceLang = voice.lang.replace('_', '-').toLowerCase();
  const wanted = lang.toLowerCase();
  if (!voiceLang.startsWith(wanted.slice(0, 2))) return null;
  const name = plain(voice.name);
  const has = (words: readonly string[]): boolean => words.some((word) => name.includes(word));
  const { score } = config;
  return (
    (voiceLang === wanted ? score.exactLang : score.otherFrench) +
    (has(config.natural) ? score.natural : 0) +
    (has(config.gentle) ? score.gentle : 0) +
    (voice.localService ? score.local : 0) +
    (has(config.robotic) ? score.robotic : 0)
  );
}

/**
 * The most natural French voice available, or null (the browser then picks one for the language).
 * With `localOnly`, voices that need the network are left out (they go silent offline).
 */
export function pickVoice<V extends VoiceInfo>(voices: readonly V[], localOnly = false, lang: string = AUDIO.speechFallback.lang, config: VoiceChoiceConfig = AUDIO.voiceChoice): V | null {
  let best: V | null = null;
  let bestScore = -Infinity;
  for (const voice of voices) {
    if (localOnly && !voice.localService) continue;
    const score = voiceScore(voice, lang, config);
    if (score !== null && score > bestScore) {
      best = voice;
      bestScore = score;
    }
  }
  return best;
}

/**
 * The line as the synthesis should read it: plain apostrophes, and no space before French
 * punctuation (some voices read it as a long, odd pause).
 */
export const speakable = (text: string): string => text.replace(/[’‘]/g, "'").replace(/\s+([!?;:])/g, '$1');
