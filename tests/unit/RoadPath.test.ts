import { describe, expect, it } from 'vitest';
import { RoadPath } from '../../src/game/driving/RoadPath';
import { distance, length, vec2 } from '../../src/game/driving/vec2';

describe('RoadPath', () => {
  it('measures a straight open path exactly', () => {
    const path = new RoadPath([vec2(0, 0), vec2(0, 10), vec2(0, 20)]);
    expect(path.length).toBeCloseTo(20, 5);
    expect(path.pointAt(5).z).toBeCloseTo(5, 5);
    expect(path.tangentAt(5)).toEqual({ x: 0, z: 1 });
  });

  it('clamps open paths and wraps closed paths', () => {
    const open = new RoadPath([vec2(0, 0), vec2(0, 10)]);
    expect(open.pointAt(-5)).toEqual(open.pointAt(0));
    expect(open.pointAt(50)).toEqual(open.pointAt(open.length));

    const loop = new RoadPath([vec2(0, 0), vec2(10, 0), vec2(10, 10), vec2(0, 10)], true);
    expect(distance(loop.pointAt(0), loop.pointAt(loop.length))).toBeLessThan(1e-9);
    expect(distance(loop.pointAt(1), loop.pointAt(loop.length + 1))).toBeLessThan(1e-9);
  });

  it('passes through every control point', () => {
    const points = [vec2(0, 0), vec2(3, 6), vec2(0, 14), vec2(-4, 20)];
    const path = new RoadPath(points);
    for (const p of points) {
      let best = Infinity;
      for (let s = 0; s <= path.length; s += 0.05) best = Math.min(best, distance(path.pointAt(s), p));
      expect(best).toBeLessThan(0.05);
    }
  });

  it('returns unit tangents everywhere and stays continuous', () => {
    const ring = Array.from({ length: 8 }, (_, i) => vec2(12 * Math.cos((i * Math.PI) / 4), 12 * Math.sin((i * Math.PI) / 4)));
    const path = new RoadPath(ring, true);
    let previous = path.tangentAt(0);
    for (let s = 0; s <= path.length; s += 0.1) {
      const t = path.tangentAt(s);
      expect(length(t)).toBeCloseTo(1, 6);
      expect(distance(t, previous)).toBeLessThan(0.15);
      previous = t;
    }
  });
});
