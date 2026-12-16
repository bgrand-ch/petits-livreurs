import { describe, expect, it } from 'vitest';
import { pickVoice, speakable, type VoiceInfo } from '../../src/audio/voiceChoice';

const voice = (name: string, lang: string, localService = true): VoiceInfo => ({ name, lang, localService });

describe('voice choice (a natural, gentle French voice)', () => {
  it('prefers a natural voice to the first French voice of the list', () => {
    const voices = [voice('eSpeak French', 'fr'), voice('Microsoft Hortense - French (France)', 'fr-FR'), voice('Microsoft Denise Online (Natural) - French (France)', 'fr-FR', false)];
    expect(pickVoice(voices)?.name).toContain('Denise');
  });

  it('keeps to local voices once the network voice failed (offline)', () => {
    const voices = [voice('Microsoft Denise Online (Natural) - French (France)', 'fr-FR', false), voice('Microsoft Hortense - French (France)', 'fr-FR')];
    expect(pickVoice(voices, true)?.name).toContain('Hortense');
  });

  it('uses a robotic voice only when nothing else speaks French, and never another language', () => {
    expect(pickVoice([voice('eSpeak French', 'fr'), voice('Amélie', 'fr-CA')])?.name).toBe('Amélie');
    expect(pickVoice([voice('eSpeak French', 'fr'), voice('Samantha (Enhanced)', 'en-US')])?.name).toBe('eSpeak French');
    expect(pickVoice([voice('Samantha', 'en-US')])).toBeNull();
  });

  it('prefers French from France, and reads underscores in language tags', () => {
    expect(pickVoice([voice('Amélie', 'fr_CA'), voice('Audrey', 'fr_FR')])?.name).toBe('Audrey');
  });

  it('gives the synthesis plain apostrophes and no space before French punctuation', () => {
    expect(speakable('Bravo, tu l’as rattrapé !')).toBe("Bravo, tu l'as rattrapé!");
    expect(speakable('Où est le glacier ? Cherche.')).toBe('Où est le glacier? Cherche.');
  });
});
