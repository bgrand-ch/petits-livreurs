import { describe, expect, it } from 'vitest';
import { poseOnPath } from '../../src/game/driving/pose';
import { RoadPath } from '../../src/game/driving/RoadPath';
import { vec2 } from '../../src/game/driving/vec2';
import { Group } from 'three';
import type { ModelSource } from '../../src/rendering/ModelLibrary';
import { TrainView } from '../../src/rendering/TrainView';
import { STEP } from './helpers';

/** Stand-in library: every model is an empty group (geometry does not matter here). */
const EMPTY_MODELS: ModelSource = { create: () => new Group(), animations: () => [], paint: () => {} };

describe('TrainView', () => {
  it('moves every wagon smoothly at every frame: no standstill then jump (user feedback)', () => {
    const train = new TrainView(EMPTY_MODELS);
    const path = new RoadPath([vec2(0, 0), vec2(0, 20), vec2(10, 32), vec2(24, 36), vec2(36, 30)]);
    const speed = 2.8;
    const wagons = train.root.children.slice(1); // [locomotive, wagon 1, wagon 2]
    let previous: Array<{ x: number; z: number }> | null = null;
    const moves: number[] = [];

    for (let s = 0; s < path.length - 1; s += speed * STEP) {
      train.sync(poseOnPath(path, s, 0), 0, s);
      const now = wagons.map((w) => ({ x: w.position.x, z: w.position.z }));
      if (previous && s > 8) {
        now.forEach((p, i) => moves.push(Math.hypot(p.x - previous![i]!.x, p.z - previous![i]!.z)));
      }
      previous = now;
    }

    const expected = speed * STEP;
    for (const move of moves) {
      expect(move).toBeGreaterThan(expected * 0.8);
      expect(move).toBeLessThan(expected * 1.2);
    }
  });
});
