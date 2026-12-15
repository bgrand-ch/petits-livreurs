/** Third-person camera (GDD §6, §31). */
export const CAMERA = {
  fov: 50,
  /** Distance behind the vehicle. */
  distance: 8,
  /** Height above the ground. */
  height: 4.6,
  /** Look-at point ahead of the vehicle (anticipates bends). */
  lookAhead: 5,
  /** Exponential position damping (1/s). */
  positionDamping: 2.2,
  /** Exponential heading damping (1/s). */
  headingDamping: 1.8,
  /** Maximum heading rotation speed (rad/s): 45°/s (§31). */
  maxHeadingRate: Math.PI / 4,
  /**
   * Overview behind the menus: high above and behind the vehicle, looking ahead, so that the
   * little round world shows its curve (small planet look).
   */
  overview: { distance: 18, height: 15, lookAhead: 12 },
  /**
   * In a bend or a lane change the camera swings a little to the outside (user request), so the
   * child feels the vehicle turn and sees a bit of its flank. Small and smooth: at most `max` rad,
   * reached gradually (`rate`, 1/s), never faster than the 45°/s cap.
   */
  lean: { fromTurn: 0.55, fromSteer: 0.6, max: 0.18, rate: 1.6 },
  /** Going fast, the camera drops back a little (m per m/s above the standard speed): speed is felt, never a zoom. */
  speedPullBack: 0.28,
  /**
   * Departure: the child first admires the vehicle from high on its side (user request), then the
   * camera glides round to its place behind it. Peak turn stays under 45°/s (§31):
   * angle × 1.5 (smoothstep peak) / glide = 100° × 1.5 / 4 s ≈ 37°/s.
   */
  intro: { hold: 1.2, glide: 4, angle: (100 * Math.PI) / 180, distance: 6.5, height: 6, targetHeight: 0.5 },
} as const;
