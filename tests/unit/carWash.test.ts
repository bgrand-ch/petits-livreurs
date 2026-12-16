import { describe, expect, it } from 'vitest';
import { Group, Mesh } from 'three';
import { WORLD } from '../../src/config/world';
import { RoadPath } from '../../src/game/driving/RoadPath';
import { vec2 } from '../../src/game/driving/vec2';
import { buildLandmark } from '../../src/rendering/landmarks';
import { MaterialLibrary } from '../../src/rendering/materials';
import type { ModelSource } from '../../src/rendering/ModelLibrary';

const EMPTY_MODELS: ModelSource = { create: () => new Group(), animations: () => [], paint: () => {} };
const ROAD_TOP = 0.12;

describe('car wash station', () => {
  const length = WORLD.features.washLength;
  const path = new RoadPath([vec2(0, 0), vec2(0, 20), vec2(0, 40)]);
  const built = buildLandmark({ kind: 'wash', from: 20 - length / 2, to: 20 + length / 2 }, path, new MaterialLibrary(), EMPTY_MODELS, ROAD_TOP);
  built.update!(0, vec2(0, 20), null);
  built.object.updateMatrixWorld(true);
  const points: Array<{ x: number; y: number; z: number }> = [];
  built.object.traverseVisible((child) => {
    if (!(child instanceof Mesh)) return;
    const position = child.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const p = child.localToWorld(child.position.clone().fromBufferAttribute(position, i));
      points.push({ x: p.x, y: p.y, z: p.z });
    }
  });

  it('is made of valid geometry, within the ground kept free along the road', () => {
    expect(points.every((p) => Number.isFinite(p.x + p.y + p.z))).toBe(true);
    expect(Math.max(...points.map((p) => Math.abs(p.x)))).toBeLessThan(WORLD.sceneryClearance);
    expect(Math.min(...points.map((p) => p.y))).toBeGreaterThanOrEqual(-0.01);
  });

  it('never crosses the road, at any height: the van and the follow camera go through freely', () => {
    const across = points.filter((p) => Math.abs(p.x) < 1.6 && p.y > ROAD_TOP + 0.05);
    expect(across).toEqual([]);
  });
});
