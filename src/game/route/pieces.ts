import { vec2, type Vec2 } from '../driving/vec2';

/** A position and a heading on the ground (heading 0 faces +Z, positive turns to the left, +X). */
export interface Placement {
  readonly position: Vec2;
  readonly heading: number;
}

/** One step of a piece's shape: a straight run, or an arc (positive angle = left turn). */
export type ShapeStep =
  | { readonly kind: 'straight'; readonly length: number }
  | { readonly kind: 'arc'; readonly radius: number; readonly angle: number };

export const straight = (length: number): ShapeStep => ({ kind: 'straight', length });
export const arc = (radius: number, angle: number): ShapeStep => ({ kind: 'arc', radius, angle });

export const forward = (heading: number): Vec2 => vec2(Math.sin(heading), Math.cos(heading));

/** Total length of a shape. */
export const shapeLength = (shape: readonly ShapeStep[]): number =>
  shape.reduce((total, step) => total + (step.kind === 'straight' ? step.length : Math.abs(step.angle) * step.radius), 0);

/**
 * Traces a shape from `start`: points every `spacing` metres (plus the exact end), and the
 * placement at the end. Arcs are exact circles, so the spline through the points keeps their
 * radius, and straight ends make pieces join without any kink.
 */
export function tracePiece(start: Placement, shape: readonly ShapeStep[], spacing: number): { points: Vec2[]; end: Placement } {
  let { x, z } = start.position;
  let heading = start.heading;
  const points: Vec2[] = [vec2(x, z)];

  for (const step of shape) {
    const length = step.kind === 'straight' ? step.length : Math.abs(step.angle) * step.radius;
    const count = Math.max(1, Math.round(length / spacing));
    const ds = length / count;
    const turn = step.kind === 'arc' ? step.angle / count : 0;
    for (let i = 0; i < count; i++) {
      if (step.kind === 'arc') {
        // Exact chord of a circular arc: rotate by half the turn, move by the chord, rotate again.
        const chord = 2 * step.radius * Math.sin(Math.abs(turn) / 2);
        heading += turn / 2;
        x += Math.sin(heading) * chord;
        z += Math.cos(heading) * chord;
        heading += turn / 2;
      } else {
        x += Math.sin(heading) * ds;
        z += Math.cos(heading) * ds;
      }
      points.push(vec2(x, z));
    }
  }
  return { points, end: { position: vec2(x, z), heading } };
}

/** A point `distance` ahead of a placement, shifted `side` metres to its right (negative = left). */
export function offsetFrom(placement: Placement, distance: number, side = 0): Vec2 {
  const f = forward(placement.heading);
  // Right of the travel direction (sin h, cos h) is (−cos h, sin h).
  return vec2(placement.position.x + f.x * distance - f.z * side, placement.position.z + f.z * distance + f.x * side);
}
