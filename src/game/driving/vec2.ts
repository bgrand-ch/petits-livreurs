/** Minimal 2D vector maths on the ground plane (X, Z). Pure functions, no rendering dependency. */
export interface Vec2 {
  readonly x: number;
  readonly z: number;
}

export const vec2 = (x: number, z: number): Vec2 => ({ x, z });

export const add = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, z: a.z + b.z });

export const sub = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, z: a.z - b.z });

export const scale = (a: Vec2, k: number): Vec2 => ({ x: a.x * k, z: a.z * k });

export const length = (a: Vec2): number => Math.hypot(a.x, a.z);

export const distance = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);

export const lerp = (a: Vec2, b: Vec2, t: number): Vec2 => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });

export function normalize(a: Vec2): Vec2 {
  const len = length(a);
  return len > 1e-9 ? { x: a.x / len, z: a.z / len } : { x: 0, z: 1 };
}

/**
 * Right-hand normal of a travel direction, seen from behind the vehicle (Y up).
 * Heading +Z → right is −X.
 */
export const rightOf = (tangent: Vec2): Vec2 => ({ x: -tangent.z, z: tangent.x });

/** Yaw angle around Y for a direction, 0 when facing +Z. */
export const headingOf = (direction: Vec2): number => Math.atan2(direction.x, direction.z);
