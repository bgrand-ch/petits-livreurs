import { lerp, normalize, sub, type Vec2 } from './vec2';

/** What the driving logic needs from a path (interface segregation). */
export interface PathSampler {
  readonly length: number;
  readonly closed: boolean;
  /** Point on the centre line at arc length `s`. */
  pointAt(s: number): Vec2;
  /** Unit travel direction at arc length `s`. */
  tangentAt(s: number): Vec2;
}

/** Target distance between two samples of the curve (metres). */
const DEFAULT_SAMPLE_SPACING = 0.25;
/** Centripetal parameterisation: no cusps, no overshoot, evenly spread curvature. */
const CENTRIPETAL_ALPHA = 0.5;

/**
 * Centripetal Catmull-Rom spline through control points on the ground plane, sampled once
 * and parameterised by arc length. Open or closed.
 * Centripetal (not uniform) because uniform Catmull-Rom makes local tight spots when control
 * points are unevenly spaced: vehicles would swing suddenly there (user feedback: small jerks).
 */
export class RoadPath implements PathSampler {
  readonly length: number;
  readonly closed: boolean;
  private readonly samples: Vec2[];
  private readonly cumulative: number[];
  private readonly vertexTangents: Vec2[];

  constructor(controlPoints: readonly Vec2[], closed = false, sampleSpacing = DEFAULT_SAMPLE_SPACING) {
    if (controlPoints.length < 2) throw new Error('RoadPath needs at least two control points');
    this.closed = closed;
    this.samples = sampleCatmullRom(controlPoints, closed, sampleSpacing);

    this.cumulative = [0];
    for (let i = 1; i < this.samples.length; i++) {
      const a = this.samples[i - 1]!;
      const b = this.samples[i]!;
      this.cumulative.push(this.cumulative[i - 1]! + Math.hypot(b.x - a.x, b.z - a.z));
    }
    this.length = this.cumulative[this.cumulative.length - 1]!;
    this.vertexTangents = this.computeVertexTangents();
  }

  pointAt(s: number): Vec2 {
    const { index, t } = this.locate(s);
    return lerp(this.samples[index]!, this.samples[index + 1]!, t);
  }

  tangentAt(s: number): Vec2 {
    const { index, t } = this.locate(s);
    return normalize(lerp(this.vertexTangents[index]!, this.vertexTangents[index + 1]!, t));
  }

  /** Wraps (closed) or clamps (open) an arc length into [0, length]. */
  normalizeS(s: number): number {
    if (this.closed) return ((s % this.length) + this.length) % this.length;
    return Math.min(this.length, Math.max(0, s));
  }

  private locate(s: number): { index: number; t: number } {
    const target = this.normalizeS(s);
    let low = 0;
    let high = this.cumulative.length - 2;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if (this.cumulative[mid]! <= target) low = mid;
      else high = mid - 1;
    }
    const start = this.cumulative[low]!;
    const span = this.cumulative[low + 1]! - start;
    return { index: low, t: span > 0 ? (target - start) / span : 0 };
  }

  private computeVertexTangents(): Vec2[] {
    const n = this.samples.length;
    const segmentDirections: Vec2[] = [];
    for (let i = 0; i < n - 1; i++) segmentDirections.push(normalize(sub(this.samples[i + 1]!, this.samples[i]!)));

    const tangents: Vec2[] = [];
    for (let i = 0; i < n; i++) {
      const before = segmentDirections[i - 1] ?? (this.closed ? segmentDirections[n - 2] : undefined);
      const after = segmentDirections[i] ?? (this.closed ? segmentDirections[0] : undefined);
      if (before && after) tangents.push(normalize(lerp(before, after, 0.5)));
      else tangents.push((before ?? after)!);
    }
    return tangents;
  }
}

function sampleCatmullRom(points: readonly Vec2[], closed: boolean, sampleSpacing: number): Vec2[] {
  const n = points.length;
  const at = (i: number): Vec2 => {
    if (closed) return points[((i % n) + n) % n]!;
    if (i < 0) return reflect(points[0]!, points[1]!);
    if (i >= n) return reflect(points[n - 1]!, points[n - 2]!);
    return points[i]!;
  };

  const spans = closed ? n : n - 1;
  const result: Vec2[] = [];
  for (let span = 0; span < spans; span++) {
    const p0 = at(span - 1);
    const p1 = at(span);
    const p2 = at(span + 1);
    const p3 = at(span + 2);
    const samples = Math.max(4, Math.ceil(Math.hypot(p2.x - p1.x, p2.z - p1.z) / sampleSpacing));
    for (let k = 0; k < samples; k++) result.push(centripetalCatmullRom(p0, p1, p2, p3, k / samples));
  }
  result.push(closed ? points[0]! : points[n - 1]!);
  return result;
}

/** Mirror of `neighbour` around `origin`, used as a virtual end point for open splines. */
const reflect = (origin: Vec2, neighbour: Vec2): Vec2 => ({
  x: 2 * origin.x - neighbour.x,
  z: 2 * origin.z - neighbour.z,
});

/** Point at `u` ∈ [0, 1] between p1 and p2 (Barry–Goldman pyramid, centripetal knots). */
function centripetalCatmullRom(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, u: number): Vec2 {
  const knot = (a: Vec2, b: Vec2): number => Math.max(1e-4, Math.hypot(b.x - a.x, b.z - a.z) ** CENTRIPETAL_ALPHA);
  const t0 = 0;
  const t1 = t0 + knot(p0, p1);
  const t2 = t1 + knot(p1, p2);
  const t3 = t2 + knot(p2, p3);
  const t = t1 + (t2 - t1) * u;
  const mix = (a: Vec2, b: Vec2, ta: number, tb: number): Vec2 => {
    const w = (t - ta) / (tb - ta);
    return { x: a.x + (b.x - a.x) * w, z: a.z + (b.z - a.z) * w };
  };
  const a1 = mix(p0, p1, t0, t1);
  const a2 = mix(p1, p2, t1, t2);
  const a3 = mix(p2, p3, t2, t3);
  const b1 = mix(a1, a2, t0, t2);
  const b2 = mix(a2, a3, t1, t3);
  return mix(b1, b2, t1, t2);
}
