import { BufferGeometry, Float32BufferAttribute, type Color } from 'three';
import type { PathSampler } from '../game/driving/RoadPath';
import { distance, rightOf, type Vec2 } from '../game/driving/vec2';

export interface StripOptions {
  /** Signed offset of the strip centre from the path centre line (positive = right). */
  readonly offset: number;
  readonly width: number;
  readonly height: number;
  /** Arc-length range to extrude. */
  readonly from?: number;
  readonly to?: number;
  /** Distance between two cross-sections. */
  readonly step?: number;
  /** Optional vertex colour at arc length `s` (for a material with vertex colours). */
  readonly colourAt?: (s: number) => Color;
}

/**
 * Extrudes a raised strip along a path: top face plus two side walls, like a toy track.
 * Used for both the road surface and its curbs (single implementation, DRY).
 */
export function extrudeAlongPath(path: PathSampler, options: StripOptions): BufferGeometry {
  const from = options.from ?? 0;
  const to = options.to ?? path.length;
  const step = options.step ?? 0.5;
  const count = Math.max(2, Math.ceil((to - from) / step) + 1);
  const half = options.width / 2;

  const positions: number[] = [];
  const indices: number[] = [];
  const colours: number[] = [];

  // Three vertex strips (top, left wall, right wall), each with two vertices per cross-section.
  const strips: Array<(left: Vec2, right: Vec2) => [number[], number[]]> = [
    (l, r) => [
      [l.x, options.height, l.z],
      [r.x, options.height, r.z],
    ],
    (l) => [
      [l.x, 0, l.z],
      [l.x, options.height, l.z],
    ],
    (_, r) => [
      [r.x, options.height, r.z],
      [r.x, 0, r.z],
    ],
  ];

  for (const [stripIndex, strip] of strips.entries()) {
    const base = stripIndex * count * 2;
    for (let i = 0; i < count; i++) {
      const s = from + ((to - from) * i) / (count - 1);
      const centre = path.pointAt(s);
      const right = rightOf(path.tangentAt(s));
      const left = { x: centre.x + right.x * (options.offset - half), z: centre.z + right.z * (options.offset - half) };
      const rightEdge = { x: centre.x + right.x * (options.offset + half), z: centre.z + right.z * (options.offset + half) };
      const [a, b] = strip(left, rightEdge);
      positions.push(...a, ...b);
      if (options.colourAt) {
        const { r, g, b: blue } = options.colourAt(s);
        colours.push(r, g, blue, r, g, blue);
      }
      if (i > 0) {
        const p = base + (i - 1) * 2;
        const q = base + i * 2;
        // Counter-clockwise seen from outside: top faces up, walls face outwards.
        indices.push(p, p + 1, q, p + 1, q + 1, q);
      }
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  if (options.colourAt) geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Arc-length ranges where the line `offset` metres to the right of a path stays at least
 * `clearance` away from every given point. Curbs are left out where they would lie on another
 * road (the throat of a fork, where sibling branches still overlap).
 */
export function clearRanges(path: PathSampler, points: readonly Vec2[], clearance: number, offset = 0, step = 0.25): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];
  let start: number | null = null;
  for (let s = 0; s <= path.length + 1e-9; s += step) {
    const at = Math.min(s, path.length);
    const centre = path.pointAt(at);
    const right = rightOf(path.tangentAt(at));
    const p = { x: centre.x + right.x * offset, z: centre.z + right.z * offset };
    const clear = points.every((point) => distance(p, point) >= clearance);
    if (clear && start === null) start = s;
    if (!clear && start !== null) {
      if (s - start > step) ranges.push([start, s - step]);
      start = null;
    }
  }
  if (start !== null && path.length - start > step) ranges.push([start, path.length]);
  return ranges;
}
