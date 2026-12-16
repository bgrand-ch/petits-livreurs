import type { ProductId } from '../game/catalog/catalog';
import type { LineId } from '../game/dialogue/lines';
import type { EffectId } from './audio';

/** A moment of a landmark show: a sound and, sometimes, a short sentence (user request: every action is heard and explained). */
export interface ShowCue {
  readonly at: number;
  readonly effect?: EffectId;
  readonly line?: LineId;
}

/** Where a show holds the van: before the landmark's start (level crossing) or in its middle (car wash). */
export type ShowAnchor = 'start' | 'middle';

/** Mission pacing and assistance (GDD §3.5, §11, §13.1, §31). Units: seconds and metres. */
export const GAMEPLAY = {
  /** Idle hint: delay before the useful icon starts pulsing (§31, appendix A5). */
  idleHintDelay: 8,
  /** Distance before a junction where the choice becomes possible (the sign is visible much earlier). */
  decisionZoneLength: 9,
  /**
   * Stop margin before the junction point. Once a side is chosen the truck rolls this distance
   * before committing, which leaves the child a couple of seconds to change their mind.
   */
  junctionStopMargin: 4,
  /** Arrival zone before the shop: the assisted stop takes over. */
  arrivalZoneLength: 12,
  /** Stop margin before the end of the shop road. */
  arrivalStopMargin: 2.5,
  /** Interval between two unloaded items (embodied counting, appendix A3). */
  unloadInterval: 1.3,
  /** Pause after the last item before the thanks. */
  thanksDelay: 0.8,
  /**
   * Once the order is fully loaded: a short, soft celebration (the goods fly into the vehicle,
   * a few confetti), then the vehicle leaves on its own. No extra button to press (user feedback).
   */
  departDelay: 2.2,
  /**
   * Once everything lies on the counter, the keeper hops for joy (seconds); only then does the star
   * card appear, so the child sees the happy keeper (user feedback: no eating or playing scene).
   */
  keeperJoy: 2,
  /** Celebration duration before the choices appear (≤ 4 s, §31). */
  celebrationDuration: 2.5,
  /** A train may pass its station this many times (extra lap); after that the stop is assisted. */
  maxStationPasses: 1,
  /**
   * Level crossing (user request): as the truck comes near, the barriers come down with a soft
   * "ding ding", the truck stops by itself before the rails, a little train passes with a whistle,
   * the barriers go up and the truck goes on. A short show (s), never a wait the child must manage.
   */
  crossing: {
    anchor: 'start' as ShowAnchor,
    approach: 20,
    stopBefore: 3,
    barriersDown: 0.8,
    /** The little train appears and disappears this far from the road (m), far enough to roll in calmly. */
    trainRun: 35,
    /** About 5.5 m/s: slow enough for a child to watch it pass (user feedback: it was twice as fast). */
    trainFrom: 0.8,
    trainTo: 13.5,
    /** The train has left the road: the barriers go up and the truck goes on while it rolls away. */
    barriersLift: 8.6,
    release: 9.6,
    duration: 13.5,
    /** It whistles from afar, once the sentence is over, then again just before the road. */
    cues: [{ at: 0, effect: 'bell', line: 'crossingWait' }, { at: 4, effect: 'whistle' }, { at: 6.4, effect: 'whistle' }] as readonly ShowCue[],
  },
  /**
   * Car wash (user feedback: the foam was too short to understand). The van stops in the middle
   * and the child watches each step, each with its sound: foam covers the van, the brushes come
   * and scrub, water rinses, the van sparkles and goes on. Two short sentences (≥ 3 s apart, §31).
   * Times in seconds from the start of the show.
   */
  wash: {
    anchor: 'middle' as ShowAnchor,
    approach: 10,
    stopBefore: 0,
    release: 9,
    duration: 9,
    foam: { from: 1.2, full: 2.8, rinse: 5.8, gone: 7.2 },
    scrub: { from: 2.8, to: 5.8 },
    rinse: { from: 5.6, to: 7.4 },
    sparkle: { from: 7, to: 9 },
    cues: [
      { at: 0, line: 'washHello' },
      { at: 1.2, effect: 'foam' },
      { at: 3, effect: 'scrub' },
      { at: 4.4, effect: 'scrub' },
      { at: 5.6, effect: 'rinse' },
      { at: 7, effect: 'sparkle', line: 'washClean' },
    ] as readonly ShowCue[],
  },
  /**
   * The training (user request: "Entraînement"): one button at a time, first with the train, then
   * with the van. Nothing ever blocks: the button pulses after `hintAfter`, the step passes by
   * itself after `autoPassAfter`, and a fork waiting too long picks a road by itself.
   */
  training: {
    /** Holding ↑ (or ↓) this long passes the "go faster" (or "slow down") step. */
    holdToPass: 1,
    /** Steering this long passes the steering step. */
    steerToPass: 0.8,
    hintAfter: 6,
    autoPassAfter: 14,
    /** Pause after a "bravo", before the next button: at least 3 s between two sentences (§31). */
    between: 3.2,
    /**
     * One rule for the whole training (user request): the tick of a success stays until the next
     * goal on the road (an animal to honk at, the fork, the parcel) is this near (m, more than the fork's decision zone),
     * or `longestBravo` seconds anyway. A button step has no goal on the road: it follows `between`.
     */
    goalApproach: 25,
    longestBravo: 25,
    /** The parcel is put this far ahead (m) as soon as the step before it succeeds, as far as the road allows. */
    parcelAhead: 40,
    /** The parcel put on the road for the pick-up step. */
    parcel: 'iceCream' as ProductId,
    /**
     * After the last step: "you are ready!" with the star card of a mission's end; its button shows
     * after this delay and B (or A) takes the child to the village (user feedback: no sudden jump to the menu).
     */
    finish: 2.5,
  },
  /**
   * The level ladder (`config/levels.ts`): the next level opens after this many successes at the
   * last open one, with the same vehicle (the train is the little one's, the van the older one's).
   */
  levels: { openAfter: 2 },
  /**
   * Letters (GDD §3.4, user request: an order, never at random): two letters to start, a new one
   * after `newAfter` successes with the letters already known. A letter comes with its picture,
   * big at first, small once the letter has been followed `smallAfter` times (the picture fades
   * into a helper as the letter is learnt).
   */
  letters: { start: 2, newAfter: 3, smallAfter: 3 },
  /**
   * Honking within this distance of a friendly animal makes it wave (appendix A4), and puts it
   * in the album: the little challenge (user request: an animal joins only once honked).
   * 14 m (was 10): an animal 6.5 m from the road stays in reach over about 25 m of road, so
   * about 8 s at the usual speed and 4 s at full speed, enough for a 3-year-old to press A.
   */
  hornReactionRadius: 14,
  /** Length of an animal's slow wave (≥ 2 s, GDD §31). */
  animalReactionDuration: 2.4,
  /** Rest time before the same animal reacts again: one gentle reaction, never a frantic loop. */
  animalReactionCooldown: 6,

  /**
   * Cargo that falls off (user request 15/12/2026, "sans trop de frustration"): only when the
   * child drives fast over a hole or a bump, or rolls on the verge for a while. The item lands
   * ahead on the road and can be picked up by driving over it. If it is missed, it shows up again
   * farther on (user request: the child keeps a chance and remembers to pick it up); anything still
   * missing at the shop comes from the shopkeeper's reserve (GDD §10.4, §27): never a failure.
   */
  cargo: {
    /** Half width of a hole, bump or puddle across the road. */
    hazardHalfWidth: 0.7,
    /** Faster than this over a hole or a bump: one item falls. Slower: just a soft bounce. */
    hazardDropSpeed: 3.4,
    /** Time on the verge before one item falls (once per trip onto the verge). */
    offRoadDropAfter: 1.6,
    /** At most one fall in this time. */
    dropCooldown: 5,
    /** The item lands this far ahead of the truck: time to see it and steer onto it. */
    dropAhead: 14,
    /** Never closer than this (near the end of a road it waits for the next road instead). */
    dropMinAhead: 8,
    /** ... and at this offset from the centre line, on the other side of the road. */
    dropLateral: 0.6,
    /** Driving this close (sideways) over a fallen item picks it up. */
    recoverHalfWidth: 1,
    /** The verge closes this far before a bridge, a tunnel, a fork's decision zone or the arrival. */
    vergeClosedNear: 6,
  },
} as const;
