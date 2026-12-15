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
  /** Celebration duration before the choices appear (≤ 4 s, §31). */
  celebrationDuration: 2.5,
  /** A train may pass its station this many times (extra lap); after that the stop is assisted. */
  maxStationPasses: 1,
  /** Honking within this distance of a friendly animal makes it wave (appendix A4). */
  hornReactionRadius: 10,
  /** Length of an animal's slow wave (≥ 2 s, GDD §31). */
  animalReactionDuration: 2.4,
  /** Rest time before the same animal reacts again: one gentle reaction, never a frantic loop. */
  animalReactionCooldown: 6,

  /**
   * Cargo that falls off (user request 15/12/2026, "sans trop de frustration"): only when the
   * child drives fast over a hole or a bump, or rolls on the verge for a while. The item lands
   * ahead on the road and can be picked up by driving over it; if it is missed, the shopkeeper's
   * reserve completes the order (GDD §10.4, §27): never a failure.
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
    /** The item lands this far ahead of the truck. */
    dropAhead: 9,
    /** ... and at this offset from the centre line, on the other side of the road. */
    dropLateral: 0.6,
    /** Driving this close (sideways) over a fallen item picks it up. */
    recoverHalfWidth: 1,
    /** The verge closes this far before a bridge, a tunnel, a fork's decision zone or the arrival. */
    vergeClosedNear: 6,
  },
} as const;
