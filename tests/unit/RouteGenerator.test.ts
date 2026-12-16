import { describe, expect, it } from 'vitest';
import { DRIVING } from '../../src/config/driving';
import { GAMEPLAY } from '../../src/config/gameplay';
import { laneOffsets } from '../../src/game/driving/AssistedSteering';
import { ROUTES, LEVEL_IDS, VEHICLE_LEVELS, routeFor, type LevelId } from '../../src/config/levels';
import { AMBIANCES, type Ambiance } from '../../src/config/models';
import { WORLD } from '../../src/config/world';
import type { RoadPath } from '../../src/game/driving/RoadPath';
import type { SceneryItem } from '../../src/game/mission/Mission';
import { distance, headingOf, type Vec2 } from '../../src/game/driving/vec2';
import { successors, type RoadNetwork } from '../../src/game/navigation/RoadNetwork';
import { railwayGround, RouteGenerator, type RouteSpec } from '../../src/game/route/RouteGenerator';
import { seededRandom } from './helpers';

/** Bends tighter than this make the vehicle swing faster than the camera may turn (GDD §31). */
const MIN_BEND_RADIUS = 5;
/** A join between two pieces may only bend the road a little (vehicles never snap round). */
const MAX_JOIN_ANGLE = (10 * Math.PI) / 180;
/** Two roads may only touch around a shared end (a join or a fork). */
const JOIN_RADIUS = 12;
/** Branches of one fork leave from the same point and part gently (a Y-shaped throat). */
const FORK_THROAT = 20;
/** Half the width of the truck: on the verge, its side reaches this far beyond the verge lane. */
const TRUCK_HALF_WIDTH = 0.8;

const angleBetween = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

function tightestRadius(path: RoadPath): number {
  const ds = 0.25;
  let worst = 0;
  for (let s = 0; s + ds <= path.length; s += ds) {
    worst = Math.max(worst, Math.abs(angleBetween(headingOf(path.tangentAt(s)), headingOf(path.tangentAt(s + ds)))) / ds);
  }
  return worst === 0 ? Infinity : 1 / worst;
}

const spec = (vehicle: 'truck' | 'train', level: LevelId, tourWith?: 'lollipop'): RouteSpec => ({
  vehicle,
  recipe: routeFor(vehicle, level),
  destinationSign: 'iceCream',
  otherSigns: ['croissant', 'apple', 'redFlower'],
  ...(tourWith ? { tourWith } : {}),
});

function samples(path: RoadPath, step = 1): Vec2[] {
  const points: Vec2[] = [];
  for (let s = 0; s <= path.length; s += step) points.push(path.pointAt(s));
  return points;
}

/** Checks every guarantee the child relies on, on the road alive right now. */
function checkLiveRoad(network: RoadNetwork, context: string): void {
  const ids = network.segmentIds;
  const ends = new Map(ids.map((id) => [id, [network.path(id).pointAt(0), network.path(id).pointAt(network.path(id).length)]] as const));

  for (const id of ids) {
    const path = network.path(id);
    expect(tightestRadius(path), `${context}: tightest bend of ${id}`).toBeGreaterThanOrEqual(MIN_BEND_RADIUS);
    for (const next of successors(network.segment(id))) {
      if (!network.has(next)) continue;
      const turn = Math.abs(angleBetween(headingOf(path.tangentAt(path.length)), headingOf(network.path(next).tangentAt(0))));
      expect(turn, `${context}: join ${id} → ${next}`).toBeLessThanOrEqual(MAX_JOIN_ANGLE);
    }
  }

  // Roads never cross or overlap, except where they meet on purpose.
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const [startA] = ends.get(ids[i]!)!;
      const [startB] = ends.get(ids[j]!)!;
      const siblings = distance(startA!, startB!) < 0.5;
      const shared = ends.get(ids[i]!)!.filter((a) => ends.get(ids[j]!)!.some((b) => distance(a, b) < 0.5));
      for (const p of samples(network.path(ids[i]!))) {
        if (shared.some((join) => distance(join, p) < (siblings ? FORK_THROAT : JOIN_RADIUS))) continue;
        for (const q of samples(network.path(ids[j]!))) {
          if (distance(p, q) < DRIVING.roadWidth) expect.fail(`${context}: ${ids[i]} overlaps ${ids[j]} at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
        }
      }
    }
  }

  // Holes, bumps and puddles always leave a free lane; bridges and tunnels stay inside their piece.
  for (const id of ids) {
    const def = network.segment(id);
    // Fork branches keep the approach's surface: two surfaces never overlap (and flicker) at the throat.
    if (def.end.kind === 'junction') {
      for (const branch of def.end.branches) {
        if (network.has(branch.segment)) expect(network.segment(branch.segment).surface, `${context}: surface of ${branch.segment}`).toBe(def.surface);
      }
    }
    const length = network.path(id).length;
    for (const hazard of def.hazards ?? []) {
      const freeLanes = laneOffsets(DRIVING).filter((lane) => Math.abs(lane - hazard.lateral) > GAMEPLAY.cargo.hazardHalfWidth);
      expect(freeLanes.length, `${context}: hazard ${hazard.id} blocks the road`).toBeGreaterThan(0);
      expect(hazard.s).toBeGreaterThan(0);
      expect(hazard.s).toBeLessThan(length);
    }
    for (const landmark of def.landmarks ?? []) {
      expect(landmark.from, `${context}: landmark of ${id}`).toBeGreaterThanOrEqual(WORLD.features.landmarkMargin - 1e-6);
      // The driven curve is a little shorter than the generator's polyline in bends.
      expect(landmark.to, `${context}: landmark of ${id}`).toBeLessThanOrEqual(length - WORLD.features.landmarkMargin / 2);
      // A tunnel sits on a nearly straight stretch: its mountain never folds through the ground in a bend.
      if (landmark.kind === 'tunnel') {
        const path = network.path(id);
        const heading = (s: number): number => Math.atan2(path.tangentAt(s).x, path.tangentAt(s).z);
        const start = heading(landmark.from);
        for (let s = landmark.from; s <= Math.min(length, landmark.to); s += 0.5) {
          const delta = heading(s) - start;
          expect(Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))), `${context}: tunnel of ${id} in a bend`).toBeLessThanOrEqual(WORLD.features.tunnelMaxTurn + 0.1);
        }
      }
    }
  }

  // Nothing stands on or in anything else, across the whole live road (pieces are neighbours at
  // joins and forks): no animal half in a tree, no bush in a house.
  const all = ids.flatMap((id) => (network.segment(id).scenery ?? []).map((item) => ({ id, item })));
  const gapOf = (a: string, b: string): number => {
    const gap = WORLD.sceneryGap;
    if (a === 'house' || b === 'house') return gap.house;
    if (a === 'patch' || b === 'patch') return gap.patch;
    if (a === 'animal' || b === 'animal' || a === 'surprise' || b === 'surprise') return gap.animal;
    if (a === 'decor' || b === 'decor') return gap.decor;
    return gap.tree;
  };
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i]!;
      const b = all[j]!;
      if (distance(a.item.at, b.item.at) < gapOf(a.item.kind, b.item.kind) - 1e-6) expect.fail(`${context}: ${a.item.kind} of ${a.id} overlaps ${b.item.kind} of ${b.id}`);
    }
  }
  // The village spots around the depot stay free of roads and scenery while the depot is there
  // (the village belongs to the depot: it is hidden once the start road is gone).
  const depotLive = ids.some((id) => distance(network.path(id).pointAt(0), { x: 0, z: 0 }) < 0.01);
  for (const spot of depotLive ? Object.values(WORLD.village.spots) : []) {
    for (const { id, item } of all) expect(distance(item.at, spot), `${context}: ${item.kind} of ${id} on a village spot`).toBeGreaterThanOrEqual(WORLD.village.radius);
    for (const id of ids) for (const p of samples(network.path(id))) expect(distance(p, spot), `${context}: road ${id} on a village spot`).toBeGreaterThanOrEqual(WORLD.village.radius + DRIVING.roadWidth / 2);
  }
  // A parrot flies up and away: no house in its way.
  for (const { item } of all.filter(({ item }) => item.kind === 'surprise' && item.surprise === 'parrot')) {
    for (const { item: house } of all.filter(({ item: other }) => other.kind === 'house')) {
      expect(distance(house.at, item.at), `${context}: house in the parrot's way`).toBeGreaterThanOrEqual(WORLD.surprises.parrotClearance - 1e-6);
    }
  }

  // Scenery never stands on a road, nor on the verge where the truck may roll (off-road).
  for (const id of ids) {
    for (const item of network.segment(id).scenery ?? []) {
      const clearance = DRIVING.vergeLateral + TRUCK_HALF_WIDTH;
      for (const other of ids) {
        for (const p of samples(network.path(other), 0.5)) {
          if (distance(p, item.at) < clearance) expect.fail(`${context}: ${item.kind} of ${id} on road ${other}`);
        }
      }
    }
  }
}

/** Drives along the route, picking branches with `choose`, until the destination or `maxPieces`. */
function drive(generator: RouteGenerator, choose: (count: number) => number, maxPieces: number, check?: string): { pieces: number; arrived: boolean; wrongTurns: number } {
  let id = generator.start;
  let wrongTurns = 0;
  for (let pieces = 1; pieces <= maxPieces; pieces++) {
    const def = generator.network.segment(id);
    const length = generator.network.path(id).length;
    for (const s of [0, WORLD.siblingKeepDistance + 1, length]) {
      generator.advance(id, Math.min(s, length));
      if (check) checkLiveRoad(generator.network, `${check} piece ${pieces} s=${s}`);
    }
    const end = def.end;
    if (end.kind === 'destination') return { pieces, arrived: true, wrongTurns };
    if (end.kind === 'continue') id = end.next;
    else {
      const branch = end.branches[choose(end.branches.length)]!;
      if (branch.sign !== 'iceCream') wrongTurns++;
      id = branch.segment;
    }
    expect(generator.network.has(id), `next piece ${id} exists before the vehicle gets there`).toBe(true);
  }
  return { pieces: maxPieces, arrived: false, wrongTurns };
}

describe('RouteGenerator', () => {
  it('builds the same world from the same seed, and another one from another seed', () => {
    const points = (seed: number) => {
      const generator = new RouteGenerator(spec('truck', 3));
      generator.reset(seed);
      return generator.network.segmentIds.map((id) => generator.network.segment(id).points.map((p) => `${p.x.toFixed(3)},${p.z.toFixed(3)}`).join(' '));
    };
    expect(points(42)).toEqual(points(42));
    expect(points(42)).not.toEqual(points(43));
  });

  it('starts at the depot, facing forward', () => {
    const generator = new RouteGenerator(spec('truck', 1));
    generator.reset(1);
    const path = generator.network.path(generator.start);
    expect(distance(path.pointAt(0), { x: 0, z: 0 })).toBeLessThan(1e-6);
    expect(Math.abs(headingOf(path.tangentAt(0)))).toBeLessThan(1e-6);
  });

  it('only keeps the road around the vehicle (nothing far away, nothing far behind)', () => {
    const generator = new RouteGenerator(spec('truck', 3));
    generator.reset(5);
    const { arrived } = drive(generator, () => 0, 60);
    expect(arrived).toBe(true);
    expect(generator.network.segmentIds.length).toBeLessThanOrEqual(8);
  });

  it.each(LEVEL_IDS)('puts the destination sign on exactly one branch of every fork (truck level %i)', (level) => {
    const generator = new RouteGenerator(spec('truck', level));
    generator.reset(level);
    let forks = 0;
    drive(
      generator,
      (count) => {
        forks++;
        return count - 1;
      },
      80,
    );
    for (const id of generator.network.segmentIds) {
      const end = generator.network.segment(id).end;
      if (end.kind === 'junction') {
        expect(end.branches.length).toBe(ROUTES.truck[level].branches);
        expect(end.branches.filter((b) => b.sign === 'iceCream')).toHaveLength(1);
        expect(new Set(end.branches.map((b) => b.sign)).size).toBe(end.branches.length);
      }
    }
    expect(forks).toBeGreaterThanOrEqual(ROUTES.truck[level].forks);
  });

  const CASES = (['truck', 'train'] as const).flatMap((vehicle) => VEHICLE_LEVELS[vehicle].map((level) => [vehicle, level] as const));

  it.each(CASES)('%s level %i: gentle, never crossing roads, and the destination always comes (fuzz)', (vehicle, level) => {
    for (let seed = 1; seed <= 25; seed++) {
      const generator = new RouteGenerator(spec(vehicle, level));
      generator.reset(seed);
      const random = seededRandom(seed * 13);
      // Random choices, but never wrong more than 3 times in a row (the sign hint helps by then).
      let wrongInARow = 0;
      let id = generator.start;
      let arrived = false;
      for (let pieces = 0; pieces < 80 && !arrived; pieces++) {
        const length = generator.network.path(id).length;
        for (const s of [0, WORLD.siblingKeepDistance + 1, length]) {
          generator.advance(id, s);
          checkLiveRoad(generator.network, `${vehicle} ${level} seed ${seed} piece ${pieces}`);
        }
        const end = generator.network.segment(id).end;
        if (end.kind === 'destination') arrived = true;
        else if (end.kind === 'continue') id = end.next;
        else {
          const right = end.branches.findIndex((b) => b.sign === 'iceCream');
          const pickIndex = wrongInARow >= 3 ? right : Math.floor(random() * end.branches.length);
          wrongInARow = pickIndex === right ? 0 : wrongInARow + 1;
          id = end.branches[pickIndex]!.segment;
        }
      }
      expect(arrived, `${vehicle} ${level} seed ${seed}`).toBe(true);
    }
  }, 120_000);

  it('on a tour, lets the child pick the first client, then goes on past that shop to the other one (fuzz)', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const generator = new RouteGenerator(spec('truck', 6, 'lollipop'));
      generator.reset(seed);
      const random = seededRandom(seed * 7);
      let id = generator.start;
      let target: string | null = null;
      const shops: string[] = [];
      let wrongInARow = 0;
      for (let pieces = 0; pieces < 80 && shops.length < 2; pieces++) {
        const length = generator.network.path(id).length;
        for (const s of [0, WORLD.siblingKeepDistance + 1, length]) {
          generator.advance(id, s);
          checkLiveRoad(generator.network, `tour seed ${seed} piece ${pieces}`);
        }
        const end = generator.network.segment(id).end;
        if (end.kind === 'destination') {
          expect(end.sign, `tour seed ${seed}: arrives at the client chosen`).toBe(target);
          shops.push(end.sign);
          if (shops.length === 1) {
            // The first shop stands beside a road that goes on to the other client.
            expect(end.onward).toBeDefined();
            id = end.onward!;
            target = end.sign === 'iceCream' ? 'lollipop' : 'iceCream';
          }
        } else if (end.kind === 'continue') id = end.next;
        else if (target === null) {
          // The choice: one road to each client, both good.
          expect(end.branches.map((b) => b.sign).sort()).toEqual(['iceCream', 'lollipop']);
          const pickIndex = Math.floor(random() * end.branches.length);
          target = end.branches[pickIndex]!.sign;
          id = end.branches[pickIndex]!.segment;
        } else {
          expect(end.branches.filter((b) => b.sign === target)).toHaveLength(1);
          const right = end.branches.findIndex((b) => b.sign === target);
          const pickIndex = wrongInARow >= 3 ? right : Math.floor(random() * end.branches.length);
          wrongInARow = pickIndex === right ? 0 : wrongInARow + 1;
          id = end.branches[pickIndex]!.segment;
        }
      }
      expect(shops.sort(), `tour seed ${seed}`).toEqual(['iceCream', 'lollipop']);
    }
  }, 120_000);

  it('makes a wrong turn a short detour to a new fork with the same sign, and leads on after a few misses', () => {
    const generator = new RouteGenerator(spec('truck', 1));
    generator.reset(3);
    // Always wrong: the road never gets stuck, and still reaches the shop (GDD §27).
    const result = drive(
      generator,
      (count) => {
        const fork = generator.network.segmentIds.map((id) => generator.network.segment(id).end).find((end) => end.kind === 'junction');
        const wrong = fork?.kind === 'junction' ? fork.branches.findIndex((b) => b.sign !== 'iceCream') : 0;
        return Math.max(0, Math.min(count - 1, wrong));
      },
      60,
      'always wrong',
    );
    expect(result.arrived).toBe(true);
    expect(result.wrongTurns).toBe(WORLD.maxMissesPerFork * ROUTES.truck[1].forks);
  });

  it('lets the train pass its station for another lap that comes back to a station', () => {
    const generator = new RouteGenerator(spec('train', 1));
    generator.reset(9);
    let id = generator.start;
    let stations = 0;
    for (let pieces = 0; pieces < 30 && stations < 2; pieces++) {
      const length = generator.network.path(id).length;
      generator.advance(id, 0);
      generator.advance(id, length);
      checkLiveRoad(generator.network, `train lap piece ${pieces}`);
      const end = generator.network.segment(id).end;
      if (end.kind === 'destination') {
        stations++;
        if (stations < 2) id = end.passNext!;
      } else if (end.kind === 'continue') id = end.next;
      else id = end.branches[0]!.segment;
    }
    expect(stations).toBe(2);
  });

  it('gives each play one ambiance (its trees and small things), and all ambiances across plays', () => {
    const seen = new Set<string>();
    const patches = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const generator = new RouteGenerator(spec('truck', 2));
      generator.reset(seed);
      // Collected along the drive: pieces left behind are removed from the live road.
      const items: SceneryItem[] = [];
      let id = generator.start;
      for (let piece = 0; piece < 8; piece++) {
        const def = generator.network.segment(id);
        items.push(...(def.scenery ?? []));
        generator.advance(id, generator.network.path(id).length);
        if (def.end.kind === 'destination') break;
        id = def.end.kind === 'continue' ? def.end.next : def.end.branches[0]!.segment;
      }
      const trees = items.flatMap((item) => (item.kind === 'tree' ? [item.variant] : []));
      const decor = items.flatMap((item) => (item.kind === 'decor' ? [item.variant] : []));
      const ambiance: Ambiance = generator.currentAmbiance;
      seen.add(ambiance);
      for (const v of trees) expect(AMBIANCES[ambiance].trees, `seed ${seed} tree`).toContain(v);
      for (const v of decor) expect(AMBIANCES[ambiance].decor, `seed ${seed} decor`).toContain(v);
      // Summer patches (fields, flower beds, tent, lilies) only grow in summer.
      for (const item of items) {
        if (item.kind !== 'patch' || item.patch === 'hill') continue; // little hills grow in every season
        expect(ambiance, `seed ${seed} patch`).toBe('summer');
        patches.add(item.patch);
      }
    }
    for (const kind of ['wheat', 'corn', 'flowers', 'tent']) expect(patches).toContain(kind);
    expect([...seen].sort()).toEqual(['autumn', 'spring', 'summer', 'winter']);
  });

  it('hides little surprises by the road, at most one per piece, and fish or ducklings only by a bridge', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 80; seed++) {
      const generator = new RouteGenerator(spec('truck', 3));
      generator.reset(seed);
      drive(generator, () => 0, 12);
      for (const id of generator.network.segmentIds) {
        const def = generator.network.segment(id);
        const surprises = (def.scenery ?? []).filter((item) => item.kind === 'surprise');
        expect(surprises.length, `piece ${id}`).toBeLessThanOrEqual(1);
        for (const item of surprises) {
          seen.add(item.surprise);
          if (item.surprise === 'fish' || item.surprise === 'ducks') expect(def.landmarks?.some((landmark) => landmark.kind === 'bridge')).toBe(true);
        }
      }
    }
    expect([...seen].sort()).toEqual(['balloon', 'ducks', 'fish', 'parrot', 'peekaboo']);
  });

  it('still builds tunnels for both vehicles, on straight stretches only', () => {
    for (const vehicle of ['truck', 'train'] as const) {
      let tunnels = 0;
      for (let seed = 1; seed <= 40; seed++) {
        const generator = new RouteGenerator(spec(vehicle, 3));
        generator.reset(seed);
        // Counted along the drive: pieces left behind are removed from the live road.
        let id = generator.start;
        for (let piece = 0; piece < 12; piece++) {
          const def = generator.network.segment(id);
          tunnels += (def.landmarks ?? []).filter((l) => l.kind === 'tunnel').length;
          generator.advance(id, generator.network.path(id).length);
          if (def.end.kind === 'destination') break;
          id = def.end.kind === 'continue' ? def.end.next : def.end.branches[0]!.segment;
        }
      }
      expect(tunnels, `${vehicle} tunnels`).toBeGreaterThan(0);
    }
  });
});

describe('RouteGenerator — level crossings', () => {
  it('builds level crossings for the truck only, on straight stretches', () => {
    for (const vehicle of ['truck', 'train'] as const) {
      let crossings = 0;
      for (let seed = 1; seed <= 40; seed++) {
        const generator = new RouteGenerator(spec(vehicle, 3));
        generator.reset(seed);
        drive(generator, () => 0, 12);
        for (const id of generator.network.segmentIds) {
          const path = generator.network.path(id);
          for (const landmark of (generator.network.segment(id).landmarks ?? []).filter((l) => l.kind === 'crossing')) {
            crossings++;
            const turn = angleBetween(headingOf(path.tangentAt(landmark.from)), headingOf(path.tangentAt(Math.min(path.length, landmark.to))));
            expect(Math.abs(turn), `crossing of ${id} in a bend`).toBeLessThanOrEqual(WORLD.features.tunnelMaxTurn + 0.1);
          }
        }
      }
      if (vehicle === 'truck') expect(crossings, 'truck crossings').toBeGreaterThan(0);
      else expect(crossings, 'train crossings').toBe(0);
    }
  });
  it('keeps the long railway on free ground: no tree, house or other road on the rails', () => {
    let railways = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const generator = new RouteGenerator(spec('truck', 3));
      generator.reset(seed);
      drive(generator, () => 0, 12);
      const segments = generator.network.segmentIds.map((id) => generator.network.segment(id));
      for (const segment of segments) {
        for (const landmark of (segment.landmarks ?? []).filter((l) => l.kind === 'crossing')) {
          railways++;
          const ground = railwayGround(segment.points, landmark);
          for (const other of segments) {
            for (const item of other.scenery ?? []) {
              const near = Math.min(...ground.map((g) => distance(g, item.at)));
              expect(near, `seed ${seed}: ${item.kind} on the railway`).toBeGreaterThan(WORLD.features.railwayStep);
            }
            if (other.id === segment.id) continue;
            for (const p of other.points) expect(Math.min(...ground.map((g) => distance(g, p))), `seed ${seed}: road ${other.id} on the railway`).toBeGreaterThan(DRIVING.roadWidth / 2);
          }
        }
      }
    }
    expect(railways).toBeGreaterThan(0);
  });
});

describe('RouteGenerator — friendly animals', () => {
  it('puts a friendly animal on every detour (something nice after a wrong turn)', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const generator = new RouteGenerator(spec('truck', 1));
      generator.reset(seed);
      let id = generator.start;
      for (let pieces = 0; pieces < 12; pieces++) {
        generator.advance(id, 0);
        const def = generator.network.segment(id);
        if (def.cruiseBoost !== undefined && def.end.kind === 'continue' && pieces > 0) {
          const previous = generator.network.segmentIds.map((other) => generator.network.segment(other)).find((other) => other.end.kind === 'continue' && other.end.next === id);
          // A detour follows a wrong branch (both are boosted); check the detour itself.
          if (previous?.cruiseBoost !== undefined) expect(def.scenery?.some((item) => item.kind === 'animal'), `seed ${seed} ${id}`).toBe(true);
        }
        const end = def.end;
        if (end.kind === 'destination') break;
        id = end.kind === 'continue' ? end.next : end.branches.find((b) => b.sign !== 'iceCream')!.segment;
      }
    }
  });
});
