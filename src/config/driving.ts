/**
 * Assisted driving parameters (GDD §8.2, §26, §31). Units: metres and seconds.
 * Single source of truth: never copy these values elsewhere.
 */
export const DRIVING = {
  /** Width of the drivable road surface. */
  roadWidth: 4,
  /** Offset of the edge lanes from the centre line; beyond them, only the grass verge (`vergeLateral`). */
  maxLateral: 1.2,
  /**
   * Number of virtual lanes, spread evenly across ±maxLateral
   * (left, middle-left, centre, middle-right, right).
   * A tap changes lane and the truck stays there; holding slides across the lanes.
   */
  lanes: 5,

  /**
   * The child chooses the speed (user request 15/12/2026), kept for a few seconds once the key is
   * released (`speedReturnDelay`): holding ↑ raises it gradually up to `maxSpeed`, holding ↓ lowers
   * it gradually down to `minSpeed`, a walking pace to look at the countryside. Never zero: the
   * vehicle always moves (§31). The real speed then follows softly, so the child feels it change.
   *
   * Standard speed, comfortable for every child: the start, and where the speed comes back to.
   */
  cruiseSpeed: 3,
  /** Walking pace: the slowest the child can choose. */
  minSpeed: 0.8,
  /** Top speed. */
  maxSpeed: 6.2,
  /**
   * A few seconds after the last press on ↑ or ↓, the chosen speed glides back to the standard
   * one (user request): a child who changed speed by accident is never stuck too fast or too slow.
   */
  speedReturnDelay: 4,
  /** How fast it glides back (m/s per s). */
  speedReturnRate: 0.7,
  /** How fast holding ↑ raises the chosen speed (m/s per s): lively, standard to top in 1.6 s (≥ 1.5 s, §31). */
  throttleRate: 2,
  /** How fast holding ↓ lowers the chosen speed (m/s per s). */
  slowDownRate: 1.5,
  /** The real speed follows the chosen one: acceleration (≥ 1.5 s to top speed, §31)… */
  acceleration: 2.4,
  /** …and deceleration, both soft. */
  coastDeceleration: 1.8,
  /** Factor on the chosen speed for a road piece (a detour goes a little faster). */
  speedBoost: 1,
  /** Comfortable deceleration used by the assisted stop. */
  assistedStopDeceleration: 1.4,
  /** Below this distance, the assisted stop snaps the truck to its stop point. */
  stopSnapDistance: 0.05,

  /** Lateral speed at full steering (m/s): a normal press (≈ 0.2–0.35 s) moves exactly one lane. */
  steerRate: 1.5,
  /** How firmly the truck settles into its lane once steering is released (1/s). */
  laneSettleRate: 4,
  /** Top lateral speed while settling into a lane (m/s). */
  laneSettleSpeed: 1.8,
  /** Steering below this magnitude counts as no steering. */
  steerDeadzone: 0.05,
  /** Maximum visual yaw of the truck body when changing lane (rad). */
  maxYawOffset: 0.3,

  /**
   * Off-road (user request 15/12/2026, GDD §8.3): beyond the edge lanes, one more lane on the
   * grass verge each side. The truck is slower there, and the assistance brings it gently back
   * onto the road after a while. Never a trap: the child can steer back at any time.
   */
  vergeLateral: 2.8,
  vergeMaxSpeed: 3.2,
  vergeReturnDelay: 3,
} as const;

/** Same shape as DRIVING, with plain numbers so a segment can adapt a value (e.g. cruise boost). */
export type DrivingConfig = { readonly [K in keyof typeof DRIVING]: number };

export type VehicleId = 'truck' | 'train';

/**
 * Driving profile per vehicle. The train reuses the same assisted driving with a single lane
 * of zero width: it follows its rails exactly and can never derail (GDD §8.4).
 */
export const VEHICLES: Readonly<Record<VehicleId, DrivingConfig>> = {
  truck: DRIVING,
  train: { ...DRIVING, lanes: 1, maxLateral: 0, vergeLateral: 0, cruiseSpeed: 3, maxSpeed: 5.6 },
};
