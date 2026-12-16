import { assetUrl } from './assets';
import type { VehicleId } from './driving';
import type { AnimalSpecies } from '../game/mission/Mission';
import type { FriendId } from '../game/progression/friends';

/**
 * Audio settings (GDD §14, §22). Effects are synthesised with Web Audio, except the few
 * recordings listed in `EFFECT_FILES`.
 */
export const AUDIO = {
  /** Fixed balance between the channels: no volume setting in the game, the parent sets the computer's (GDD §14.6). */
  volumes: { voice: 0.9, effects: 0.5, music: 0.4 },
  /** Minimum silence between two non-priority lines (§31). */
  minGapBetweenLines: 3,
  /**
   * Menu labels (user request: everything audio-guided): what is selected is said once the child
   * rests on it this long (s), so fast scrolling stays quiet; a new label cuts the previous one.
   */
  labelDelay: 0.4,
  /**
   * Browser speech synthesis, the voice of the game (user request: a natural,
   * gentle voice that never frightens a child). Slightly slow, natural pitch: a raised pitch makes
   * synthetic voices sound shrill and robotic.
   */
  speech: { lang: 'fr-FR', rate: 0.88, pitch: 1 },
  /**
   * How the French voice is chosen among those the system offers (`voiceChoice.ts`): the most
   * natural one first, then a soft known voice; robotic or novelty voices only if nothing else.
   * Names are matched in lower case, without accents.
   */
  voiceChoice: {
    /** Words that mark a natural (neural or high quality) voice. */
    natural: ['natural', 'neural', 'premium', 'enhanced', 'wavenet', 'studio'],
    /** Soft French voices known on Windows, macOS, Android and Chrome OS. */
    gentle: ['denise', 'eloise', 'vivienne', 'amelie', 'audrey', 'aurelie', 'marie', 'julie', 'hortense', 'virginie', 'celine', 'chantal', 'google'],
    /** Robotic or comic voices (eSpeak, macOS novelty voices): last resort only. */
    robotic: ['espeak', 'mbrola', 'compact', 'eddy', 'flo', 'grandma', 'grandpa', 'reed', 'rocko', 'sandy', 'shelley', 'jacques'],
    score: { exactLang: 20, otherFrench: 10, natural: 30, gentle: 15, local: 25, robotic: -100 },
  },
  /**
   * Soft engine hum while driving: two slightly detuned low tones through a gentle filter, the
   * pitch rising a little with the speed. Quiet: the voice and the world stay in front (§14.5).
   */
  engine: {
    truck: { pitch: 58, pitchPerSpeed: 9, gain: 0.05, gainPerSpeed: 0.012 },
    train: { pitch: 72, pitchPerSpeed: 6, gain: 0.035, gainPerSpeed: 0.008 },
    filter: 420,
    detune: 7,
    /** Seconds to glide to a new pitch or volume: never a sudden change. */
    glide: 0.35,
  },
  /** Countryside ambience while driving: now and then a little bird, far and soft. */
  ambience: { birdEvery: { min: 7, max: 16 } },
} as const;

/** Effects played from Kenney's CC0 UI Pack recordings (assets/audio/ui); the others are synthesised. */
// A recorded horn (CC0) replaces the synthesised one as soon as its file is listed here, for
// instance `horn: assetUrl('audio/vehicles/horn.ogg')` (file in assets/audio/vehicles/, credited in docs/CREDITS.md).
export const EFFECT_FILES: Partial<Readonly<Record<EffectId, string>>> = {
  select: assetUrl('audio/ui/switch-a.ogg'),
  validate: assetUrl('audio/ui/click-a.ogg'),
};

export type EffectId =
  | 'horn' | 'whistle' | 'load' | 'return' | 'select' | 'validate' | 'unload' | 'star' | 'bump' | 'splash' | 'fall' | 'bird' | 'pop' | 'yum' | 'plop'
  | 'moo' | 'woof' | 'meow' | 'oink' | 'cheep' | 'trumpet' | 'chatter' | 'roar' | 'yip' | 'squeak' | 'bleat' | 'buzz' | 'squawk' | 'hum' | 'bell'
  | 'foam' | 'scrub' | 'rinse' | 'sparkle';

export interface Note {
  readonly frequency: number;
  readonly start: number;
  readonly duration: number;
  /** Optional glide: the pitch slides to this frequency over the note. */
  readonly glideTo?: number;
  /** Optional tune of the note: the pitch goes through these frequencies, evenly spread (an animal's cry). */
  readonly path?: readonly number[];
}

/** One resonance of a mouth: where it goes during the note (Hz), how narrow and how strong it is. */
export interface Formant {
  readonly path: readonly number[];
  readonly q: number;
  readonly gain: number;
}

export interface EffectDef {
  /** A tone, or noise: breath, steam, water, brushes (its notes have no pitch). */
  readonly wave: OscillatorType | 'noise';
  readonly gain: number;
  readonly notes: readonly Note[];
  /** Optional low-pass filter (Hz): softens a rich wave (the horn's buzz) so it never sounds harsh. */
  readonly filter?: number;
  /** Notes hold their level, then fade at their end (a horn), instead of dying away (a bell). */
  readonly sustain?: boolean;
  /** Seconds to rise, and to fade for a sustained note (defaults in `synth.ts`). */
  readonly attack?: number;
  readonly release?: number;
  /** The mouth that shapes the sound: moving resonances make "meuh" or "miaou". */
  readonly formants?: readonly Formant[];
  /** The pitch wavers: times per second, and how far (cents). */
  readonly vibrato?: { readonly rate: number; readonly cents: number };
  /** The level trembles: times per second, and how much (0 to 1). A growl, a bee's wings. */
  readonly flutter?: { readonly rate: number; readonly depth: number };
}

/** The sound of button A for each vehicle: horn for the truck, whistle for the train (GDD §9.3). */
export const VEHICLE_SOUNDS: Readonly<Record<VehicleId, EffectId>> = { truck: 'horn', train: 'whistle' };

/** Each animal answers the horn with its own voice (appendix A4, user request: "la vache fait meuh"). */
export const ANIMAL_VOICES: Readonly<Record<AnimalSpecies, EffectId>> = {
  cow: 'moo',
  dog: 'woof',
  cat: 'meow',
  pig: 'oink',
  hog: 'oink',
  chick: 'cheep',
  penguin: 'squawk',
  elephant: 'trumpet',
  deer: 'bleat',
  beaver: 'squeak',
};

/** Each friend of the album says hello in its own voice when picked in the garage. */
export const FRIEND_VOICES: Readonly<Record<FriendId, EffectId>> = {
  ...ANIMAL_VOICES,
  lion: 'roar',
  giraffe: 'hum',
  rabbit: 'squeak',
  fox: 'yip',
  bee: 'buzz',
  panda: 'bleat',
  monkey: 'chatter',
  caterpillar: 'pop',
  parrot: 'squawk',
  fish: 'plop',
};

/** Levels set by measuring each rendered sound, all close to one another: a mouth changes the level a lot. */
const GAINS = {
  moo: 0.71, woof: 0.5, woofBreath: 0.22, meow: 0.21, oink: 0.61, oinkBreath: 0.18, cheep: 0.08, trumpet: 0.33, chatterOu: 0.2, chatterAh: 0.2, roar: 0.8, roarBreath: 0.24,
  yip: 0.46, squeak: 0.11, bleat: 0.47, buzz: 0.14, squawk: 0.37, hum: 0.55, horn: 0.1, whistle: 0.1, steam: 0.1, bell: 0.14, scrub: 0.39, rinse: 0.08, splash: 0.47, yum: 0.43,
} as const;

/**
 * Small soft sounds, made by `audio/synth.ts`: slow envelopes, moderate volumes (§14.5). An effect
 * may have several layers played together (a voice and its breath).
 */
export const EFFECTS: Readonly<Record<EffectId, EffectDef | readonly EffectDef[]>> = {
  /** A funny spring "boing" over a bump or a hole: round, bouncy, never a crash. */
  bump: {
    wave: 'sine',
    gain: 0.35,
    notes: [
      { frequency: 180, start: 0, duration: 0.16, glideTo: 420 },
      { frequency: 420, start: 0.15, duration: 0.22, glideTo: 220 },
      { frequency: 260, start: 0.36, duration: 0.18, glideTo: 330 },
    ],
  },
  /** A little friend pops up (road surprise): a short happy upward pop. */
  pop: {
    wave: 'sine',
    gain: 0.25,
    notes: [{ frequency: 400, start: 0, duration: 0.14, glideTo: 900 }],
  },
  /** "Miam!": a shopkeeper enjoys the delivery, the mouth opens on "a" and closes on "m". */
  yum: {
    wave: 'sawtooth', gain: GAINS.yum, sustain: true, attack: 0.05, release: 0.2, filter: 2400,
    notes: [{ frequency: 260, path: [230, 300, 330, 270, 220], start: 0, duration: 0.55 }],
    formants: [{ path: [280, 500, 820, 480, 270], q: 4, gain: 1 }, { path: [2000, 1800, 1350, 1100, 900], q: 6, gain: 0.5 }],
  },
  /** Animal voices (soft, friendly, never loud): a throat (rich wave) and a mouth (formants). */
  /** "Meuuuh": the mouth opens then closes again, the pitch rises a little and falls. */
  moo: {
    wave: 'sawtooth', gain: GAINS.moo, sustain: true, attack: 0.15, release: 0.4, filter: 1400,
    vibrato: { rate: 4.5, cents: 14 },
    notes: [{ frequency: 130, path: [118, 148, 152, 146, 128, 104], start: 0, duration: 1.3 }],
    formants: [
      { path: [240, 330, 480, 470, 400, 280], q: 4, gain: 1 },
      { path: [650, 760, 980, 940, 820, 640], q: 6, gain: 0.45 },
    ],
  },
  /** "Ouaf ouaf": two short barks, the mouth snaps open, with a puff of breath. */
  woof: [
    {
      wave: 'sawtooth', gain: GAINS.woof, sustain: true, release: 0.11, attack: 0.012, filter: 2600,
      notes: [0, 0.27].map((start) => ({ frequency: 260, path: [190, 330, 270, 170], start, duration: 0.18 })),
      formants: [
        { path: [380, 850, 720, 430], q: 4, gain: 1 },
        { path: [900, 1450, 1250, 900], q: 5, gain: 0.6 },
      ],
    },
    { wave: 'noise', gain: GAINS.woofBreath, attack: 0.008, notes: [0, 0.27].map((start) => ({ frequency: 0, start, duration: 0.1 })), formants: [{ path: [1300, 900], q: 1.2, gain: 1 }] },
  ],
  /** "Miaou": mi (bright), a (open), ou (closed). */
  meow: {
    wave: 'sawtooth', gain: GAINS.meow, sustain: true, attack: 0.06, release: 0.28, filter: 3600,
    vibrato: { rate: 6, cents: 12 },
    notes: [{ frequency: 560, path: [470, 640, 700, 660, 560, 440], start: 0, duration: 0.8 }],
    formants: [
      { path: [420, 560, 950, 1000, 700, 460], q: 4, gain: 1 },
      { path: [2500, 2300, 1700, 1500, 1050, 850], q: 6, gain: 0.7 },
    ],
  },
  /** "Groin groin": two nasal snorts that tremble. */
  oink: [
    {
      wave: 'sawtooth', gain: GAINS.oink, attack: 0.02, sustain: true, release: 0.1, filter: 2400,
      flutter: { rate: 34, depth: 0.6 },
      notes: [{ frequency: 150, path: [125, 180, 210, 150], start: 0, duration: 0.24 }, { frequency: 150, path: [130, 200, 240, 160], start: 0.32, duration: 0.3 }],
      formants: [{ path: [350, 520, 480], q: 4, gain: 1 }, { path: [1150, 1500, 1250], q: 6, gain: 0.7 }],
    },
    { wave: 'noise', gain: GAINS.oinkBreath, flutter: { rate: 34, depth: 0.8 }, notes: [{ frequency: 0, start: 0, duration: 0.2 }, { frequency: 0, start: 0.32, duration: 0.26 }], formants: [{ path: [1100, 1500], q: 2, gain: 1 }] },
  ],
  /** "Piou piou piou": little whistled drops. */
  cheep: {
    wave: 'sine', gain: GAINS.cheep, sustain: true, release: 0.06, attack: 0.012,
    notes: [0, 0.2, 0.36].map((start) => ({ frequency: 3000, path: [2700, 3700, 3300, 2500], start, duration: 0.12 })),
  },
  /** The elephant: a brassy call that jumps up and shakes. */
  trumpet: {
    wave: 'sawtooth', gain: GAINS.trumpet, sustain: true, attack: 0.05, release: 0.25, filter: 3000,
    vibrato: { rate: 9, cents: 30 }, flutter: { rate: 27, depth: 0.3 },
    notes: [{ frequency: 500, path: [300, 520, 620, 600, 570, 380], start: 0, duration: 0.95 }],
    formants: [{ path: [700, 1000, 900], q: 2, gain: 1 }, { path: [1700, 2100, 1800], q: 3, gain: 0.6 }],
  },
  /** "Ou ou ah ah": two closed calls, then two open ones, higher. */
  chatter: [
    {
      wave: 'sawtooth', gain: GAINS.chatterOu, sustain: true, release: 0.1, attack: 0.02, filter: 1800,
      notes: [0, 0.2].map((start) => ({ frequency: 350, path: [320, 420, 360], start, duration: 0.17 })),
      formants: [{ path: [380, 420], q: 5, gain: 1 }, { path: [820, 900], q: 6, gain: 0.35 }],
    },
    {
      wave: 'sawtooth', gain: GAINS.chatterAh, sustain: true, release: 0.09, attack: 0.015, filter: 3000,
      notes: [0.42, 0.6].map((start) => ({ frequency: 520, path: [460, 640, 500], start, duration: 0.15 })),
      formants: [{ path: [800, 950], q: 4, gain: 1 }, { path: [1350, 1500], q: 5, gain: 0.6 }],
    },
  ],
  /** The lion: a small round "rooar", a cuddly toy's, never frightening. */
  roar: [
    {
      wave: 'sawtooth', gain: GAINS.roar, sustain: true, attack: 0.14, release: 0.4, filter: 1600,
      flutter: { rate: 24, depth: 0.45 },
      notes: [{ frequency: 130, path: [115, 160, 172, 140, 100], start: 0, duration: 1.05 }],
      formants: [{ path: [320, 620, 680, 480, 320], q: 3, gain: 1 }, { path: [800, 1150, 1100, 900, 700], q: 5, gain: 0.5 }],
    },
    { wave: 'noise', gain: GAINS.roarBreath, sustain: true, attack: 0.15, release: 0.4, flutter: { rate: 24, depth: 0.5 }, notes: [{ frequency: 0, start: 0, duration: 0.95 }], formants: [{ path: [400, 750, 450], q: 1.5, gain: 1 }] },
  ],
  /** The fox: two little high yaps. */
  yip: {
    wave: 'sawtooth', gain: GAINS.yip, sustain: true, release: 0.08, attack: 0.012, filter: 3200,
    notes: [0, 0.2].map((start) => ({ frequency: 560, path: [430, 720, 480], start, duration: 0.13 })),
    formants: [{ path: [650, 1050, 700], q: 4, gain: 1 }, { path: [1700, 2100, 1500], q: 5, gain: 0.5 }],
  },
  /** The rabbit and the beaver: two tiny squeaks, rounder than a chick. */
  squeak: {
    wave: 'triangle', gain: GAINS.squeak, sustain: true, release: 0.07, attack: 0.02,
    notes: [0, 0.19].map((start) => ({ frequency: 1200, path: [980, 1450, 1250], start, duration: 0.13 })),
  },
  /** The panda and the deer: a soft trembling "bêê". */
  bleat: {
    wave: 'sawtooth', gain: GAINS.bleat, sustain: true, attack: 0.05, release: 0.2, filter: 2600,
    vibrato: { rate: 8, cents: 45 }, flutter: { rate: 8, depth: 0.35 },
    notes: [{ frequency: 330, path: [310, 350, 340, 290], start: 0, duration: 0.7 }],
    formants: [{ path: [480, 620, 560], q: 4, gain: 1 }, { path: [1750, 1850, 1650], q: 6, gain: 0.6 }],
  },
  /** The bee: "bzzz", coming and going. */
  buzz: {
    wave: 'sawtooth', gain: GAINS.buzz, sustain: true, attack: 0.15, release: 0.3, filter: 1500,
    vibrato: { rate: 5, cents: 60 }, flutter: { rate: 30, depth: 0.35 },
    notes: [{ frequency: 210, path: [190, 230, 205, 245, 200], start: 0, duration: 1 }],
  },
  /** The parrot and the penguin: two funny "couac". */
  squawk: {
    wave: 'sawtooth', gain: GAINS.squawk, sustain: true, release: 0.12, attack: 0.02, filter: 2800,
    flutter: { rate: 45, depth: 0.4 },
    notes: [0, 0.28].map((start) => ({ frequency: 420, path: [340, 520, 400], start, duration: 0.2 })),
    formants: [{ path: [600, 1050, 800], q: 4, gain: 1 }, { path: [1500, 1900, 1500], q: 5, gain: 0.7 }],
  },
  /** The giraffe: a quiet "mmm?", mouth closed. */
  hum: {
    wave: 'sawtooth', gain: GAINS.hum, sustain: true, attack: 0.1, release: 0.25, filter: 700,
    vibrato: { rate: 5, cents: 12 },
    notes: [{ frequency: 200, path: [185, 180, 205, 250], start: 0, duration: 0.75 }],
    formants: [{ path: [260, 300], q: 3, gain: 1 }],
  },
  /** The level crossing's bell: two soft dings, with the overtones of real metal. */
  bell: [
    { wave: 'sine', gain: GAINS.bell, attack: 0.004, notes: [0, 0.5].map((start) => ({ frequency: 1050, start, duration: 0.75 })) },
    { wave: 'sine', gain: GAINS.bell * 0.45, attack: 0.004, notes: [0, 0.5].map((start) => ({ frequency: 2100, start, duration: 0.45 })) },
    { wave: 'sine', gain: GAINS.bell * 0.3, attack: 0.004, notes: [0, 0.5].map((start) => ({ frequency: 2835, start, duration: 0.25 })) },
  ],
  /** Car wash: the foam comes, a little run of soft bubbly pops. */
  foam: {
    wave: 'sine',
    gain: 0.2,
    notes: [
      { frequency: 520, start: 0, duration: 0.09, glideTo: 820 },
      { frequency: 600, start: 0.16, duration: 0.09, glideTo: 940 },
      { frequency: 480, start: 0.3, duration: 0.09, glideTo: 760 },
      { frequency: 660, start: 0.46, duration: 0.09, glideTo: 1000 },
      { frequency: 560, start: 0.62, duration: 0.1, glideTo: 880 },
    ],
  },
  /** Car wash: the brushes scrub, a soft "frotte, frotte" to and fro. */
  scrub: {
    wave: 'noise', gain: GAINS.scrub, attack: 0.09,
    notes: [0, 0.32, 0.64, 0.96].map((start) => ({ frequency: 0, start, duration: 0.28 })),
    formants: [{ path: [900, 1700, 1100], q: 1.2, gain: 1 }],
  },
  /** Car wash: water rinses, a soft shower and its drops. */
  rinse: [
    { wave: 'noise', gain: GAINS.rinse, sustain: true, attack: 0.12, release: 0.3, notes: [{ frequency: 0, start: 0, duration: 0.95 }], formants: [{ path: [2600, 3200, 2400], q: 0.8, gain: 1 }] },
    {
      wave: 'sine',
      gain: 0.14,
      notes: [
        { frequency: 1200, start: 0, duration: 0.1, glideTo: 600 },
        { frequency: 1050, start: 0.14, duration: 0.1, glideTo: 520 },
        { frequency: 1300, start: 0.28, duration: 0.1, glideTo: 640 },
        { frequency: 1100, start: 0.42, duration: 0.1, glideTo: 560 },
        { frequency: 1250, start: 0.56, duration: 0.12, glideTo: 600 },
      ],
    },
  ],
  /** Clean and shiny: a light rising twinkle. */
  sparkle: {
    wave: 'sine',
    gain: 0.18,
    notes: [
      { frequency: 1568, start: 0, duration: 0.12 },
      { frequency: 1976, start: 0.1, duration: 0.12 },
      { frequency: 2349, start: 0.2, duration: 0.14 },
      { frequency: 3136, start: 0.32, duration: 0.3 },
    ],
  },
  /** A fish dives back: a soft "plop". */
  plop: {
    wave: 'sine',
    gain: 0.3,
    notes: [{ frequency: 700, start: 0, duration: 0.16, glideTo: 220 }],
  },
  /** A far little bird: a short whistled phrase. */
  bird: {
    wave: 'sine', gain: 0.06, attack: 0.015,
    notes: [
      { frequency: 2500, path: [2300, 2900, 2500], start: 0, duration: 0.13 },
      { frequency: 2500, path: [2500, 3100, 2700], start: 0.19, duration: 0.12 },
      { frequency: 2900, path: [3000, 2500, 2900, 2400, 2700], start: 0.36, duration: 0.3 },
    ],
  },
  /** A little water splash: "splouch", then two drops. */
  splash: [
    { wave: 'noise', gain: GAINS.splash, attack: 0.015, notes: [{ frequency: 0, start: 0, duration: 0.38 }], formants: [{ path: [700, 2200, 1200], q: 0.9, gain: 1 }] },
    { wave: 'sine', gain: 0.12, attack: 0.008, notes: [{ frequency: 620, start: 0.16, duration: 0.08, glideTo: 1150 }, { frequency: 760, start: 0.29, duration: 0.08, glideTo: 1350 }] },
  ],
  /** Something tumbles off: a descending, friendly glide (never a warning sound). */
  fall: {
    wave: 'sine',
    gain: 0.3,
    notes: [
      { frequency: 523, start: 0, duration: 0.12 },
      { frequency: 440, start: 0.12, duration: 0.12 },
      { frequency: 349, start: 0.24, duration: 0.18 },
    ],
  },
  /**
   * A real little car horn (user request): two tones at once, a major third apart, like the two
   * trumpets of a car horn, in a friendly double "tut-tut"; the buzz softened by a filter.
   */
  horn: [
    {
      wave: 'sawtooth', gain: GAINS.horn, filter: 2200, sustain: true, attack: 0.015, release: 0.06,
      // Each trumpet is doubled a hair apart: the round, slightly beating sound of a real horn.
      notes: [{ start: 0, duration: 0.15 }, { start: 0.23, duration: 0.34 }].flatMap((time) => [415, 417, 523, 526].map((frequency) => ({ ...time, frequency, path: [frequency * 0.97, frequency, frequency, frequency, frequency * 0.985] }))),
      formants: [{ path: [520, 520], q: 0.8, gain: 1 }, { path: [1350, 1350], q: 2, gain: 0.8 }],
    },
  ],
  /** "Tchou… tchouuu": a steam whistle, three pipes that rise into tune, and their steam. Never shrill. */
  whistle: [
    {
      wave: 'triangle', gain: GAINS.whistle, sustain: true, attack: 0.05, release: 0.14, vibrato: { rate: 5.5, cents: 9 },
      notes: [{ start: 0, duration: 0.3 }, { start: 0.38, duration: 0.75 }].flatMap((time) => [466, 554, 698].map((frequency) => ({ ...time, frequency, path: [frequency * 0.9, frequency, frequency, frequency, frequency, frequency * 0.94] }))),
    },
    {
      wave: 'noise', gain: GAINS.steam, sustain: true, attack: 0.03, release: 0.16,
      notes: [{ frequency: 0, start: 0, duration: 0.32 }, { frequency: 0, start: 0.38, duration: 0.8 }],
      formants: [{ path: [1500, 1900, 1700], q: 1, gain: 1 }],
    },
  ],
  load: {
    wave: 'sine',
    gain: 0.4,
    notes: [
      { frequency: 523, start: 0, duration: 0.12 },
      { frequency: 659, start: 0.1, duration: 0.18 },
    ],
  },
  return: {
    wave: 'sine',
    gain: 0.3,
    notes: [
      { frequency: 440, start: 0, duration: 0.14 },
      { frequency: 392, start: 0.14, duration: 0.2 },
    ],
  },
  select: { wave: 'sine', gain: 0.18, notes: [{ frequency: 587, start: 0, duration: 0.08 }] },
  validate: {
    wave: 'sine',
    gain: 0.35,
    notes: [
      { frequency: 523, start: 0, duration: 0.12 },
      { frequency: 784, start: 0.12, duration: 0.24 },
    ],
  },
  unload: { wave: 'triangle', gain: 0.3, notes: [{ frequency: 494, start: 0, duration: 0.16 }] },
  star: {
    wave: 'sine',
    gain: 0.35,
    notes: [
      { frequency: 523, start: 0, duration: 0.18 },
      { frequency: 659, start: 0.16, duration: 0.18 },
      { frequency: 784, start: 0.32, duration: 0.4 },
    ],
  },
};

/**
 * A little cheerful tune (user request, optional: off by default, GDD §14.6 and §27 rule 17), made
 * by the game itself: a gentle major-pentatonic melody in eighths with a soft bass on each beat.
 * Semitones from `root` (Hz); null is a rest. Played quietly, under the voice and the effects.
 */
export const MUSIC = {
  tempo: 92,
  root: 523.25,
  gain: 0.05,
  noteLength: 0.35,
  lookAhead: 0.25,
  melody: [0, 2, 4, 7, 9, 7, 4, 2, 0, null, 4, 7, 9, null, 7, null, 12, 9, 7, 4, 7, null, 4, 2, 0, 2, 4, 2, 0, null, null, null],
  bass: [-24, -17, -15, -20],
} as const;
