import { VEHICLES, type VehicleId } from '../../config/driving';
import type { RouteRecipe } from '../../config/levels';
import { AMBIANCES, type Ambiance } from '../../config/models';
import { WORLD } from '../../config/world';
import type { SymbolId } from '../catalog/catalog';
import { laneOffsets } from '../driving/AssistedSteering';
import { distance, headingOf, sub, type Vec2 } from '../driving/vec2';
import { ANIMAL_SPECIES, PEEKABOO_SPECIES, type SceneryItem } from '../mission/Mission';
import { RoadNetwork, successors, type Branch, type Hazard, type Landmark, type SegmentDef, type SegmentEnd, type Side, type Surface } from '../navigation/RoadNetwork';
import { between, pick, pickWeighted, seededRandom, shuffled, type Random } from '../util/random';
import { arc, offsetFrom, straight, tracePiece, type Placement, type ShapeStep } from './pieces';

export type WorldConfig = typeof WORLD;

/** What the generator needs to know about a mission. */
export interface RouteSpec {
  readonly vehicle: VehicleId;
  readonly recipe: RouteRecipe;
  /** Picture of the destination: on the right branch of every fork. */
  readonly destinationSign: SymbolId;
  /** Pictures that may stand on the other branches (other shops). */
  readonly otherSigns: readonly SymbolId[];
  /** The training: the road never ends and every branch of a fork is a good one. */
  readonly endless?: boolean;
  /**
   * A tour (level 6): the picture of the second client. The first fork shows both clients and
   * every branch is good (the child picks who comes first); the road goes on past the first
   * shop to the second one.
   */
  readonly tourWith?: SymbolId;
}

/** Steps of the main route, in order: road pieces, forks, the choice of a tour, the arrivals. */
type PlanStep = 'road' | 'fork' | 'choice' | 'arrival';

/**
 * A piece that will be built when the vehicle gets close (its id is already known by its parent).
 * `target`: picture of the shop this part of the road leads to (the second one after a tour's first stop).
 */
type Pending =
  /** `misses`: wrong turns in a row already taken at the fork of this step; `clearStart`: scenery-free start (beside a shop). */
  | { readonly kind: 'plan'; readonly start: Placement; readonly step: number; readonly target: SymbolId; readonly misses?: number; readonly clearStart?: number }
  | { readonly kind: 'branch'; readonly start: Placement; readonly step: number; readonly target: SymbolId; readonly side: Side; readonly correct: boolean; readonly misses: number; readonly surface: Surface | undefined }
  | { readonly kind: 'detour'; readonly start: Placement; readonly step: number; readonly target: SymbolId; readonly misses: number }
  | { readonly kind: 'lap'; readonly start: Placement; readonly left: number };

const LAP_PIECES = 2;
const SIDES: Readonly<Record<2 | 3, readonly Side[]>> = { 2: ['left', 'right'], 3: ['left', 'middle', 'right'] };
/** Around the join of two pieces, roads meet on purpose: no clearance check there. */
const JOIN_ZONE = 10;
/** Room kept free of scenery before and after a landmark. */
const LANDMARK_SCENERY_MARGIN = 4;
/** Scenery keeps away from the ends of a piece, where the next pieces turn. */
const SCENERY_END_MARGIN = 6;
const SCENERY_FORK_MARGIN = 14;

/**
 * Builds the road piece by piece while the vehicle drives (small planet world): a few pieces
 * ahead of it on every branch, nothing far away, nothing behind except the previous piece.
 * A wrong turn leads to a short detour and then to a new fork with the same sign: the child
 * never sees a recovery loop, and the destination always comes (GDD §11.6, §27).
 * Pure and deterministic: the same seed always builds the same world.
 */
export class RouteGenerator {
  readonly network = new RoadNetwork();
  private readonly plan: readonly PlanStep[];
  private readonly pending = new Map<string, Pending>();
  /** Ground of fork branches not built yet: their siblings' scenery and roads keep off it. */
  private readonly reserved = new Map<string, readonly Vec2[]>();
  private random: Random = seededRandom(1);
  private nextId = 0;
  private startId = '';
  private current = '';
  private previous: string | null = null;
  /** This play's ambiance: which trees and small things grow along the road. */
  private ambiance: (typeof AMBIANCES)[Ambiance] = AMBIANCES.summer;
  private ambianceName: Ambiance = 'summer';

  /** This play's ambiance (summer, spring, autumn or winter). */
  get currentAmbiance(): Ambiance {
    return this.ambianceName;
  }
  /** Surface of the piece being built: its fork branches take the same one (no two surfaces overlap at the throat). */
  private pieceSurface: Surface | undefined;
  /** The railway of the piece being built, if it has a level crossing: its own scenery keeps off it too. */
  private pieceRailway: readonly Vec2[] = [];
  private pastSiblingZone = false;
  /** The roads not taken at the last fork, and how many pieces ago the vehicle left that fork. */
  private siblings: string[] = [];
  private piecesSinceFork = 0;

  constructor(
    private readonly spec: RouteSpec,
    private readonly world: WorldConfig = WORLD,
  ) {
    const plan: PlanStep[] = [];
    const roads = (): PlanStep[] => Array<PlanStep>(spec.recipe.roadPieces).fill('road');
    // A tour: first the choice of the client, then the road to that shop.
    if (spec.tourWith) plan.push(...roads(), 'choice', ...roads(), 'arrival');
    for (let fork = 0; fork < spec.recipe.forks; fork++) plan.push(...roads(), 'fork');
    // The training repeats "roads, then a fork" for ever; a mission ends with the arrival.
    plan.push(...roads(), spec.endless ? 'fork' : 'arrival');
    this.plan = plan;
    if (spec.otherSigns.length < 2) throw new Error('RouteGenerator needs at least two other signs');
  }

  get start(): string {
    return this.startId;
  }

  /** Starts a fresh route from the depot (origin, facing +Z); `snow: false` keeps it green. */
  reset(seed: number, { snow = true }: { readonly snow?: boolean } = {}): void {
    this.random = seededRandom(seed);
    this.ambianceName = pickWeighted(this.random, snow ? this.world.ambiances : { ...this.world.ambiances, winter: 0 });
    this.ambiance = AMBIANCES[this.ambianceName];
    this.network.clear();
    this.pending.clear();
    this.reserved.clear();
    this.nextId = 0;
    this.previous = null;
    this.pastSiblingZone = false;
    this.siblings = [];
    this.piecesSinceFork = 0;
    this.startId = this.newId();
    this.pending.set(this.startId, { kind: 'plan', start: { position: { x: 0, z: 0 }, heading: 0 }, step: 0, target: this.spec.destinationSign });
    this.current = this.startId;
    this.materialise(this.startId);
    this.refresh();
  }

  /** Called at every step with where the vehicle is: grows the road ahead, removes what is behind. */
  advance(segmentId: string, s: number): void {
    const pastSiblingZone = s >= this.world.siblingKeepDistance;
    if (segmentId === this.current && pastSiblingZone === this.pastSiblingZone) return;
    if (segmentId !== this.current) {
      const fork = successors(this.network.segment(this.current));
      if (fork.length > 1) {
        this.siblings = fork.filter((id) => id !== segmentId);
        this.piecesSinceFork = 0;
      } else {
        this.piecesSinceFork += 1;
      }
      this.previous = this.current;
      this.current = segmentId;
    }
    this.pastSiblingZone = pastSiblingZone;
    this.refresh();
  }

  // ---- Growing and pruning --------------------------------------------------------------------

  private refresh(): void {
    const keep = new Set<string>([this.current]);
    if (this.previous && this.network.has(this.previous)) {
      keep.add(this.previous);
    }
    // The roads not taken stay along the whole branch and a little into the next road, so nothing
    // vanishes while it is still close and in sight (user feedback).
    if (this.piecesSinceFork === 0 || (this.piecesSinceFork === 1 && !this.pastSiblingZone)) {
      for (const id of this.siblings) if (this.network.has(id)) keep.add(id);
    }

    let frontier = [this.current];
    for (let depth = 0; depth < this.world.generationDepth; depth++) {
      const next: string[] = [];
      for (const id of frontier) {
        for (const child of successors(this.network.segment(id))) {
          if (!this.network.has(child)) this.materialise(child);
          keep.add(child);
          next.push(child);
        }
      }
      frontier = next;
    }

    for (const id of this.network.segmentIds) if (!keep.has(id)) this.network.remove(id);
    // Forget plans that can no longer be reached.
    const reachable = new Set(this.network.segmentIds.flatMap((id) => successors(this.network.segment(id))));
    for (const id of [...this.pending.keys()]) {
      if (!reachable.has(id)) {
        this.pending.delete(id);
        this.reserved.delete(id);
      }
    }
  }

  private newId(): string {
    return `piece-${this.nextId++}`;
  }

  private materialise(id: string): void {
    const pending = this.pending.get(id);
    if (!pending) throw new Error(`No plan for road piece "${id}"`);
    this.pending.delete(id);
    this.reserved.delete(id);
    this.network.add(this.build(id, pending));
  }

  // ---- Pieces ----------------------------------------------------------------------------------

  private build(id: string, pending: Pending): SegmentDef {
    switch (pending.kind) {
      case 'plan':
        return this.buildPlanStep(id, pending);
      case 'branch':
        return this.buildBranch(id, pending);
      case 'detour':
        // A wrong turn leads back to a fork with the same sign, or on past it after a few misses.
        return this.piece(
          id,
          this.roadShape(pending.start),
          pending.start,
          (end) => (pending.misses >= this.world.maxMissesPerFork ? this.planEnd(end, pending.step + 1, pending.target) : this.planEnd(end, pending.step, pending.target, pending.misses)),
          { cruiseBoost: this.world.detourBoost, animal: true, hazards: true },
        );
      case 'lap': {
        return this.piece(
          id,
          this.roadShape(pending.start),
          pending.start,
          (end) => {
            const next = this.newId();
            this.pending.set(
              next,
              pending.left > 1 ? { kind: 'lap', start: end, left: pending.left - 1 } : { kind: 'plan', start: end, step: this.plan.length - 1, target: this.spec.destinationSign },
            );
            return { kind: 'continue', next };
          },
          { cruiseBoost: this.world.lapBoost, landmarks: true },
        );
      }
    }
  }

  private buildPlanStep(id: string, pending: Extract<Pending, { kind: 'plan' }>): SegmentDef {
    const { start, step, target } = pending;
    const misses = pending.misses ?? 0;
    // The training loops over its plan for ever.
    const kind = this.plan[this.spec.endless ? step % this.plan.length : step]!;
    if (kind === 'road') {
      return this.piece(id, this.roadShape(start), start, (end) => this.planEnd(end, step + 1, target), {
        landmarks: true,
        hazards: true,
        ...(pending.clearStart !== undefined ? { sceneryStartMargin: pending.clearStart } : {}),
      });
    }

    if (kind === 'arrival') {
      const shape = [straight(this.world.arrivalLength)];
      return this.piece(id, shape, start, (end) => {
        if (step < this.plan.length - 1) {
          // A tour's first shop: the road goes on to the other client, the shop stands beside it.
          const onward = this.newId();
          const next = target === this.spec.destinationSign ? this.spec.tourWith! : this.spec.destinationSign;
          this.pending.set(onward, { kind: 'plan', start: end, step: step + 1, target: next, clearStart: this.world.shopFootprint });
          return { kind: 'destination', sign: target, onward };
        }
        if (this.spec.vehicle !== 'train') return { kind: 'destination', sign: target };
        // The rails go on past the station: holding ↑ through it makes an extra lap (GDD §8.4).
        const lap = this.newId();
        this.pending.set(lap, { kind: 'lap', start: end, left: LAP_PIECES });
        return { kind: 'destination', sign: target, passNext: lap };
      });
    }

    if (kind === 'choice') {
      // A tour's first fork: one road to each client, both good ones (the child picks who comes first).
      return this.piece(
        id,
        [straight(this.world.approachLength)],
        start,
        (end) => {
          const signs = shuffled(this.random, [this.spec.destinationSign, this.spec.tourWith!]);
          const branches: Branch[] = SIDES[2].map((side, i) => {
            const segment = this.newId();
            const sign = signs[i]!;
            this.pending.set(segment, { kind: 'branch', start: end, step, target: sign, side, correct: true, misses: 0, surface: this.pieceSurface });
            this.reserved.set(segment, tracePiece(end, this.branchShape(side), this.world.sampleSpacing).points);
            return { segment, side, sign };
          });
          return { kind: 'junction', branches };
        },
        { sceneryEndMargin: SCENERY_FORK_MARGIN },
      );
    }

    // Fork: a long straight approach, then two or three branches with their signs.
    return this.piece(
      id,
      [straight(this.world.approachLength)],
      start,
      (end) => {
        const sides = SIDES[this.spec.recipe.branches];
        const correct = pick(this.random, sides);
        const wrongSigns = shuffled(this.random, this.spec.otherSigns);
        let wrongIndex = 0;
        const branches: Branch[] = sides.map((side) => {
          const segment = this.newId();
          // In the training every road is a good one: each branch simply shows another picture.
          const isCorrect = this.spec.endless ? true : side === correct;
          if (this.spec.endless) {
            this.pending.set(segment, { kind: 'branch', start: end, step, target, side, correct: true, misses, surface: this.pieceSurface });
            this.reserved.set(segment, tracePiece(end, this.branchShape(side), this.world.sampleSpacing).points);
            return { segment, side, sign: wrongSigns[wrongIndex++ % wrongSigns.length]! };
          }
          this.pending.set(segment, { kind: 'branch', start: end, step, target, side, correct: isCorrect, misses, surface: this.pieceSurface });
          this.reserved.set(segment, tracePiece(end, this.branchShape(side), this.world.sampleSpacing).points);
          return { segment, side, sign: isCorrect ? target : wrongSigns[wrongIndex++]! };
        });
        return { kind: 'junction', branches };
      },
      { sceneryEndMargin: SCENERY_FORK_MARGIN },
    );
  }

  /** A fork branch: straight on in the middle, a soft turn on each side. */
  private branchShape(side: Side): ShapeStep[] {
    const { joinStraight, branchRadius, branchTurn, branchLength } = this.world;
    if (side === 'middle') return [straight(branchLength)];
    const turnLength = branchRadius * branchTurn;
    return [
      straight(joinStraight),
      arc(branchRadius, side === 'left' ? branchTurn : -branchTurn),
      straight(Math.max(joinStraight, branchLength - joinStraight - turnLength)),
    ];
  }

  private buildBranch(id: string, pending: Extract<Pending, { kind: 'branch' }>): SegmentDef {
    return this.piece(
      id,
      this.branchShape(pending.side),
      pending.start,
      (end) => {
        const next = this.newId();
        // The right branch goes on with the plan; a wrong one goes through a short detour back to a fork.
        this.pending.set(
          next,
          pending.correct
            ? { kind: 'plan', start: end, step: pending.step + 1, target: pending.target }
            : { kind: 'detour', start: end, step: pending.step, target: pending.target, misses: pending.misses + 1 },
        );
        return { kind: 'continue', next };
      },
      { cruiseBoost: pending.correct ? undefined : this.world.detourBoost, sceneryStartMargin: SCENERY_FORK_MARGIN, surface: pending.surface },
    );
  }

  /** End of a piece that continues with step `step` of the plan. */
  private planEnd(end: Placement, step: number, target: SymbolId, misses = 0): SegmentEnd {
    const next = this.newId();
    this.pending.set(next, { kind: 'plan', start: end, step, target, misses });
    return { kind: 'continue', next };
  }

  /** A gentle road: a straight, one bend or a soft S, always starting and ending straight. */
  private roadShape(start: Placement): ShapeStep[] {
    const { joinStraight, roadLength, maxRoadTurn, minBendRadius, headingPull } = this.world;
    const heading = Math.atan2(Math.sin(start.heading), Math.cos(start.heading));
    for (let attempt = 0; attempt < this.world.shapeAttempts; attempt++) {
      const length = between(this.random, roadLength.min, roadLength.max);
      const turn = Math.max(-maxRoadTurn, Math.min(maxRoadTurn, between(this.random, -maxRoadTurn, maxRoadTurn) - headingPull * heading));
      const room = length - 2 * joinStraight;
      const radius = Math.max(minBendRadius, between(this.random, minBendRadius, 2 * minBendRadius));
      const sShape = this.random() < 0.3;
      const angle = sShape ? turn / 2 : turn;
      const arcLength = Math.abs(angle) * radius * (sShape ? 2 : 1);
      if (arcLength > room) continue;
      const middle = room - arcLength;
      const shape: ShapeStep[] = sShape
        ? [straight(joinStraight + middle / 2), arc(radius, angle), arc(radius, -angle), straight(joinStraight + middle / 2)]
        : [straight(joinStraight + middle / 2), arc(radius, angle), straight(joinStraight + middle / 2)];
      if (this.isClear(start, shape)) return shape;
    }
    return [straight(roadLength.min)];
  }

  private isClear(start: Placement, shape: readonly ShapeStep[]): boolean {
    const { points } = tracePiece(start, shape, this.world.sampleSpacing);
    return this.clearOfRoads(points, start.position) && this.clearOfScenery(points);
  }

  // ---- Collision checks ------------------------------------------------------------------------

  /** True if `points` keep away from every road already built (except around their own start). */
  private clearOfRoads(points: readonly Vec2[], join: Vec2): boolean {
    const roads = this.roadPoints();
    for (const point of points) {
      if (distance(point, join) < JOIN_ZONE) continue;
      if (roads.some((road) => road.some((p) => distance(p, point) < this.world.pieceClearance))) return false;
    }
    return true;
  }

  /** Points of every road built or reserved, every `sampleSpacing` metres, and of every railway. */
  private roadPoints(): (readonly Vec2[])[] {
    const roads = this.network.segmentIds.map((id) => this.network.segment(id));
    const railways = roads.flatMap((segment) => (segment.landmarks ?? []).filter((l) => l.kind === 'crossing').map((l) => this.railway(segment.points, l)));
    return [...roads.map((segment) => segment.points), ...this.reserved.values(), ...railways];
  }

  private railway(points: readonly Vec2[], landmark: Landmark): Vec2[] {
    return railwayGround(points, landmark, this.world);
  }

  /** A railway lies only on free ground: no road (its own piece's far parts included), no scenery, not the village. */
  private railwayFree(points: readonly Vec2[], landmark: Landmark): boolean {
    const ground = this.railway(points, landmark);
    const middle = placementAt(points, (landmark.from + landmark.to) / 2, this.world.sampleSpacing).position;
    const own = points.filter((p) => distance(p, middle) > this.world.features.railwayClear * 2);
    const roads = [...this.roadPoints(), own];
    if (ground.some((g) => roads.some((road) => road.some((p) => distance(p, g) < this.world.sceneryClearance)))) return false;
    return this.clearOfScenery(ground);
  }

  private clearOfScenery(points: readonly Vec2[]): boolean {
    // The village spots around the depot stay free of roads.
    const village = this.world.village;
    const roadRoom = village.radius + VEHICLES.truck.roadWidth / 2 + village.margin;
    if (Object.values(village.spots).some((spot) => points.some((p) => distance(p, spot) < roadRoom))) return false;
    for (const id of this.network.segmentIds) {
      for (const item of this.network.segment(id).scenery ?? []) {
        const clearance = item.kind === 'house' || item.kind === 'patch' ? this.world.houseClearance : this.world.sceneryClearance;
        if (points.some((p) => distance(p, item.at) < clearance)) return false;
      }
    }
    return true;
  }

  // ---- Assembly ------------------------------------------------------------------------------

  private piece(
    id: string,
    shape: readonly ShapeStep[],
    start: Placement,
    endOf: (end: Placement) => SegmentEnd,
    options: { cruiseBoost?: number; animal?: boolean; sceneryStartMargin?: number; sceneryEndMargin?: number; landmarks?: boolean; hazards?: boolean; surface?: Surface | undefined } = {},
  ): SegmentDef {
    const { points, end } = tracePiece(start, shape, this.world.sampleSpacing);
    const surface = this.spec.vehicle === 'truck' ? (options.surface ?? pickWeighted(this.random, this.world.features.surfaces)) : undefined;
    this.pieceSurface = surface;
    const segmentEnd = endOf(end);
    // Measured along the points: close to the driven length, which is a little shorter in bends.
    const total = points.slice(1).reduce((sum, p, i) => sum + distance(points[i]!, p), 0);
    const landmarks = options.landmarks ? this.landmarks(points, total) : [];
    const hazards = options.hazards && this.spec.vehicle === 'truck' ? this.hazards(id, total, landmarks) : [];
    this.pieceRailway = landmarks.filter((l) => l.kind === 'crossing').flatMap((l) => this.railway(points, l));
    const scenery = this.scenery(points, segmentEnd, options, landmarks);
    this.pieceRailway = [];
    return {
      id,
      points,
      end: segmentEnd,
      scenery,
      ...(surface ? { surface } : {}),
      ...(landmarks.length > 0 ? { landmarks } : {}),
      ...(hazards.length > 0 ? { hazards } : {}),
      ...(options.cruiseBoost !== undefined ? { cruiseBoost: options.cruiseBoost } : {}),
    };
  }

  /** Trees, sometimes a house or a friendly animal, on both sides of a new piece. */
  private scenery(
    points: readonly Vec2[],
    end: SegmentEnd,
    options: { animal?: boolean; sceneryStartMargin?: number; sceneryEndMargin?: number },
    landmarks: readonly Landmark[],
  ): SceneryItem[] {
    const items: SceneryItem[] = [];
    const total = (points.length - 1) * this.world.sampleSpacing;
    const startMargin = options.sceneryStartMargin ?? SCENERY_END_MARGIN;
    const endMargin = end.kind === 'destination' ? this.world.shopFootprint + SCENERY_END_MARGIN : (options.sceneryEndMargin ?? SCENERY_END_MARGIN);
    let wantAnimal = options.animal === true || this.random() < this.world.animalChance;

    // The friendly animal stands on either side of the road (never always the same one).
    const animalSide = this.random() < 0.5 ? -1 : 1;
    for (const side of this.random() < 0.5 ? [-1, 1] : [1, -1]) {
      let s = startMargin + between(this.random, 0, this.world.treeSpacing.min);
      while (s < total - endMargin) {
        if (nearLandmark(s, landmarks)) {
          s += this.world.treeSpacing.min; // The landmark needs the room.
          continue;
        }
        const placement = placementAt(points, s, this.world.sampleSpacing);
        const roll = this.random();
        const house = roll < this.world.houseChance;
        // In summer, now and then a little field, a flower bed or a tent, a bit farther from the road.
        const patch = !house && this.ambianceName === 'summer' && roll > 1 - this.world.summer.patchChance;
        // Now and then a little grassy hill, far from the road.
        const hill = !house && !patch && roll > this.world.houseChance && roll < this.world.houseChance + this.world.hills.chance;
        const range = patch ? this.world.summer.offset : hill ? this.world.hills.offset : this.world.sceneryOffset;
        const offset = house ? this.world.sceneryOffset.max : between(this.random, range.min, range.max);
        const at = offsetFrom(placement, 0, side * offset);
        const facingRoad = headingOf(sub(placement.position, at));
        // The animal is tried first; where it does not fit, the usual tree or house takes the spot
        // (a failed try never leaves a gap, so both sides of the road are as full).
        if (wantAnimal && side === animalSide) {
          const animal: SceneryItem = { kind: 'animal', species: pick(this.random, ANIMAL_SPECIES), at: offsetFrom(placement, 0, side * this.world.sceneryOffset.min), rotation: facingRoad };
          if (this.canPlace(animal, points, items)) {
            items.push(animal);
            wantAnimal = false;
          }
        }
        let item: SceneryItem;
        if (house) {
          item = { kind: 'house', at, rotation: facingRoad, variant: this.variant() };
        } else if (patch) {
          item = { kind: 'patch', patch: pickWeighted(this.random, this.world.summer.weights), at, rotation: facingRoad };
        } else if (hill) {
          item = { kind: 'patch', patch: 'hill', at, rotation: this.angle() };
        } else {
          item = { kind: 'tree', at, scale: between(this.random, 0.8, 1.25), rotation: this.angle(), variant: pick(this.random, this.ambiance.trees) };
        }
        if (this.canPlace(item, points, items)) items.push(item);
        // Small things fill the verge between the trees: never two trees in a row looking bare.
        for (let k = 0; k < this.world.decorPerStep; k++) {
          const decorS = s + between(this.random, -2, 2);
          if (nearLandmark(decorS, landmarks)) continue;
          const decorAt = offsetFrom(placementAt(points, decorS, this.world.sampleSpacing), 0, side * between(this.random, this.world.decorOffset.min, this.world.decorOffset.max));
          const decor: SceneryItem = { kind: 'decor', at: decorAt, scale: between(this.random, 0.8, 1.2), rotation: this.angle(), variant: pick(this.random, this.ambiance.decor) };
          if (this.canPlace(decor, points, items)) items.push(decor);
        }
        s += between(this.random, this.world.treeSpacing.min, this.world.treeSpacing.max);
      }
    }
    const surprise = this.surprise(points, landmarks, items, startMargin, total - endMargin);
    if (surprise) items.push(surprise);
    const lilies = this.lilies(points, landmarks, items);
    if (lilies) items.push(lilies);
    return items;
  }

  /** In summer, water lilies on the stream under a bridge (where a fish may jump). */
  private lilies(points: readonly Vec2[], landmarks: readonly Landmark[], placed: readonly SceneryItem[]): SceneryItem | null {
    const bridge = landmarks.find((landmark) => landmark.kind === 'bridge');
    if (!bridge || this.ambianceName !== 'summer' || this.random() >= this.world.summer.lilyChance) return null;
    const placement = placementAt(points, (bridge.from + bridge.to) / 2, this.world.sampleSpacing);
    for (const side of [1, -1]) {
      const item: SceneryItem = { kind: 'patch', patch: 'lilies', at: offsetFrom(placement, 0, side * this.world.summer.lilyOffset), rotation: placement.heading };
      if (this.canPlace(item, points, placed)) return item;
    }
    return null;
  }

  /**
   * At most one little surprise per piece (user request): under a bridge, a fish jumping
   * out of the stream or ducklings; elsewhere a peekaboo, a parrot or a balloon. Rare, so it stays a treat.
   */
  private surprise(points: readonly Vec2[], landmarks: readonly Landmark[], placed: readonly SceneryItem[], from: number, to: number): SceneryItem | null {
    const f = this.world.surprises;
    const species = pick(this.random, PEEKABOO_SPECIES);
    const side = this.random() < 0.5 ? -1 : 1;
    const bridge = landmarks.find((landmark) => landmark.kind === 'bridge');
    if (bridge && this.random() < f.bridgeChance) {
      const placement = placementAt(points, (bridge.from + bridge.to) / 2, this.world.sampleSpacing);
      // The fish jumps (or the ducklings waddle) along the stream, which crosses the road.
      const kind = pickWeighted(this.random, f.bridgeWeights);
      const at = offsetFrom(placement, 0, side * f.fishOffset);
      // Along the stream, always away from the road: the ducklings never waddle towards it.
      const item: SceneryItem = { kind: 'surprise', surprise: kind, species, at, rotation: headingOf(sub(at, placement.position)) };
      return this.canPlace(item, points, placed) ? item : null;
    }
    if (this.random() >= f.chance || to <= from) return null;
    const surprise = pickWeighted(this.random, f.weights);
    for (let attempt = 0; attempt < 4; attempt++) {
      const s = between(this.random, from, to);
      if (nearLandmark(s, landmarks)) continue;
      const placement = placementAt(points, s, this.world.sampleSpacing);
      const at = offsetFrom(placement, 0, side * f.offset);
      const item: SceneryItem = { kind: 'surprise', surprise, species, at, rotation: headingOf(sub(placement.position, at)) };
      if (this.canPlace(item, points, placed)) return item;
    }
    return null;
  }

  /**
   * Sometimes a landmark (bridge, tunnel; for the truck, car wash or level crossing) in the middle
   * part of an ordinary piece. All but the bridge need a nearly straight stretch: in a bend, the
   * wide mountain of a tunnel would fold through the ground.
   */
  private landmarks(points: readonly Vec2[], total: number): Landmark[] {
    const f = this.world.features;
    if (this.random() >= f.landmarkChance) return [];
    // The car wash and the level crossing are for the truck: the train keeps to bridges and tunnels.
    const weights = this.spec.vehicle === 'truck' ? f.landmarkWeights : { ...f.landmarkWeights, wash: 0, crossing: 0 };
    const kind = pickWeighted(this.random, weights);
    const length = kind === 'tunnel' ? f.tunnelLength : kind === 'wash' ? f.washLength : kind === 'crossing' ? f.crossingLength : f.bridgeLength;
    if (total < length + 2 * f.landmarkMargin) return [];
    for (let attempt = 0; attempt < f.landmarkAttempts; attempt++) {
      const from = between(this.random, f.landmarkMargin, total - f.landmarkMargin - length);
      // A bridge fits anywhere; the others need a nearly straight stretch.
      if (kind === 'bridge' || this.turnAlong(points, from - f.tunnelStraightMargin, from + length + f.tunnelStraightMargin) <= f.tunnelMaxTurn) {
        const landmark: Landmark = { kind, from, to: from + length };
        // The long railway of a level crossing needs its own free ground across the meadow.
        if (kind === 'crossing' && !this.railwayFree(points, landmark)) continue;
        return [landmark];
      }
    }
    return [];
  }

  /** Largest heading change (radians) between the start of a stretch and any later point of it. */
  private turnAlong(points: readonly Vec2[], from: number, to: number): number {
    const spacing = this.world.sampleSpacing;
    const start = placementAt(points, Math.max(0, from), spacing).heading;
    let turn = 0;
    for (let s = Math.max(0, from); s <= to; s += spacing) {
      const delta = placementAt(points, s, spacing).heading - start;
      turn = Math.max(turn, Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))));
    }
    return turn;
  }

  /** Up to the recipe's count of holes, bumps and puddles, each in one lane: never across the whole road. */
  private hazards(segmentId: string, total: number, landmarks: readonly Landmark[]): Hazard[] {
    const f = this.world.features;
    const wanted = Math.floor(this.random() * (this.spec.recipe.hazards + 1));
    const lanes = laneOffsets(VEHICLES.truck);
    const hazards: Hazard[] = [];
    for (let attempt = 0; hazards.length < wanted && attempt < wanted * 6; attempt++) {
      const s = between(this.random, f.hazardMargin, total - f.hazardMargin);
      if (s <= f.hazardMargin) break;
      const tooClose = landmarks.some((l) => s > l.from - f.hazardSpacing && s < l.to + f.hazardSpacing) || hazards.some((h) => Math.abs(h.s - s) < f.hazardSpacing);
      if (tooClose) continue;
      hazards.push({ id: `${segmentId}~${hazards.length}`, kind: pickWeighted(this.random, f.hazardWeights), s, lateral: pick(this.random, lanes) });
    }
    return hazards.sort((a, b) => a.s - b.s);
  }

  /** A model choice: the renderer wraps it around its own list (KISS, no model knowledge here). */
  private variant(): number {
    return Math.floor(this.random() * 1000);
  }

  private angle(): number {
    return this.random() * Math.PI * 2;
  }

  private canPlace(item: SceneryItem, own: readonly Vec2[], placed: readonly SceneryItem[]): boolean {
    // Houses and summer patches are big: they keep farther from every road.
    const clearance = item.kind === 'house' || item.kind === 'patch' ? this.world.houseClearance : this.world.sceneryClearance;
    if (own.some((p) => distance(p, item.at) < clearance)) return false;
    if ([...this.roadPoints(), this.pieceRailway].some((road) => road.some((p) => distance(p, item.at) < clearance))) return false;
    // The village spots around the depot stay free of scenery.
    const village = this.world.village;
    const room = village.radius + (item.kind === 'house' ? this.world.sceneryGap.house / 2 : village.margin);
    if (Object.values(village.spots).some((spot) => distance(spot, item.at) < room)) return false;
    // Nothing stands on or in anything else: neither on this piece nor on the pieces already built
    // (around a join or a fork, two pieces' scenery are neighbours). A logical composition (a bird
    // on its stump, an animal behind its bush) is one item, fitted together by the renderer (GDD §5.8).
    const others = [...placed, ...this.network.segmentIds.flatMap((id) => this.network.segment(id).scenery ?? [])];
    if (!others.every((other) => distance(other.at, item.at) >= sceneryGap(item.kind, other.kind, this.world.sceneryGap))) return false;
    // A parrot flies up and away from its stump: no house in its way (whichever comes first).
    const isParrot = (other: SceneryItem): boolean => other.kind === 'surprise' && other.surprise === 'parrot';
    const clear = this.world.surprises.parrotClearance;
    if (isParrot(item)) return others.every((other) => other.kind !== 'house' || distance(other.at, item.at) >= clear);
    if (item.kind === 'house') return others.every((other) => !isParrot(other) || distance(other.at, item.at) >= clear);
    return true;
  }
}

/**
 * Room between two scenery items: houses need the most, an animal keeps its own space (nothing
 * stands on or against it, user feedback), small decor may nestle around trees and other decor.
 */
function sceneryGap(a: SceneryItem['kind'], b: SceneryItem['kind'], gap: WorldConfig['sceneryGap']): number {
  if (a === 'house' || b === 'house') return gap.house;
  if (a === 'patch' || b === 'patch') return gap.patch;
  // A surprise hides an animal too: it keeps an animal's room.
  if (a === 'animal' || b === 'animal' || a === 'surprise' || b === 'surprise') return gap.animal;
  if (a === 'decor' || b === 'decor') return gap.decor;
  return gap.tree;
}

/** Scenery keeps off a landmark: the mountain, the stream and the car wash need the room. */
function nearLandmark(s: number, landmarks: readonly Landmark[]): boolean {
  return landmarks.some((l) => s > l.from - LANDMARK_SCENERY_MARGIN && s < l.to + LANDMARK_SCENERY_MARGIN);
}

/** The ground of a level crossing's railway, on both sides of the road (points every few metres). */
export function railwayGround(points: readonly Vec2[], landmark: Landmark, world: Pick<WorldConfig, 'features' | 'sampleSpacing'> = WORLD): Vec2[] {
  const f = world.features;
  const middle = placementAt(points, (landmark.from + landmark.to) / 2, world.sampleSpacing);
  const ground: Vec2[] = [];
  for (let d = f.railwayClear; d <= f.railwayHalfLength; d += f.railwayStep) ground.push(offsetFrom(middle, 0, -d), offsetFrom(middle, 0, d));
  return ground;
}

/** Placement at arc length `s` along evenly spaced points. */
function placementAt(points: readonly Vec2[], s: number, spacing: number): Placement {
  const i = Math.min(points.length - 2, Math.max(0, Math.floor(s / spacing)));
  const a = points[i]!;
  const b = points[i + 1]!;
  const t = Math.min(1, Math.max(0, s / spacing - i));
  return { position: { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, heading: headingOf(sub(b, a)) };
}
