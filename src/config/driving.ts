/**
 * Assisted driving parameters (GDD §8.2, §26, §31). Units: metres and seconds.
 * Single source of truth: never copy these values elsewhere.
 */
export const DRIVING = {
  /** Width of the drivable road surface. */
  roadWidth: 4,
  /** Maximum lateral offset from the centre line: the truck always stays on the road. */
  maxLateral: 1.2,
  /**
   * Number of virtual lanes, spread evenly across ±maxLateral
   * (left, middle-left, centre, middle-right, right).
   * A tap changes lane and the truck stays there; holding slides across the lanes.
   */
  lanes: 5,

  /** Cruise speed with no input: the truck always moves forward a little (§31). */
  cruiseSpeed: 2.4,
  /** Top speed (A held). */
  maxSpeed: 5.5,
  /** Acceleration: (5.5 − 2.4) / 1.9 ≈ 1.6 s ramp, ≥ 1.5 s (§31). */
  acceleration: 1.9,
  /** Voluntary braking (B or D-pad down), gentle. */
  brakeDeceleration: 3,
  /** Natural return to cruise speed when A is released. */
  coastDeceleration: 1.2,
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
  train: { ...DRIVING, lanes: 1, maxLateral: 0, vergeLateral: 0, cruiseSpeed: 2.8, maxSpeed: 5 },
};
