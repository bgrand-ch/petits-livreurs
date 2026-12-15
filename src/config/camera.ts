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
} as const;
