import { VEHICLES, type VehicleId } from '../../config/driving';
import type { RouteRecipe } from '../../config/levels';
import { WORLD } from '../../config/world';
import type { SymbolId } from '../catalog/catalog';
import { laneOffsets } from '../driving/AssistedSteering';
import { distance, headingOf, sub, type Vec2 } from '../driving/vec2';
import { ANIMAL_SPECIES, type SceneryItem } from '../mission/Mission';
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
}

/** Steps of the main route, in order: road pieces, forks, the arrival. */
type PlanStep = 'road' | 'fork' | 'arrival';

/** A piece that will be built when the vehicle gets close (its id is already known by its parent). */
type Pending =
  /** `misses`: wrong turns in a row already taken at the fork of this step. */
  | { readonly kind: 'plan'; readonly start: Placement; readonly step: number; readonly misses?: number }
  | { readonly kind: 'branch'; readonly start: Placement; readonly step: number; readonly side: Side; readonly correct: boolean; readonly misses: number; readonly surface: Surface | undefined }
  | { readonly kind: 'detour'; readonly start: Placement; readonly step: number; readonly misses: number }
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
  /** Surface of the piece being built: its fork branches take the same one (no two surfaces overlap at the throat). */
  private pieceSurface: Surface | undefined;
  private pastSiblingZone = false;

  constructor(
    private readonly spec: RouteSpec,
    private readonly world: WorldConfig = WORLD,
  ) {
    const plan: PlanStep[] = [];
    for (let fork = 0; fork < spec.recipe.forks; fork++) plan.push(...Array<PlanStep>(spec.recipe.roadPieces).fill('road'), 'fork');
    plan.push(...Array<PlanStep>(spec.recipe.roadPieces).fill('road'), 'arrival');
    this.plan = plan;
    if (spec.otherSigns.length < 2) throw new Error('RouteGenerator needs at least two other signs');
  }

  get start(): string {
    return this.startId;
  }

  /** Starts a fresh route from the depot (origin, facing +Z). */
  reset(seed: number): void {
    this.random = seededRandom(seed);
    this.network.clear();
    this.pending.clear();
    this.reserved.clear();
    this.nextId = 0;
    this.previous = null;
    this.pastSiblingZone = false;
    this.startId = this.newId();
    this.pending.set(this.startId, { kind: 'plan', start: { position: { x: 0, z: 0 }, heading: 0 }, step: 0 });
    this.current = this.startId;
    this.materialise(this.startId);
    this.refresh();
  }

  /** Called at every step with where the vehicle is: grows the road ahead, removes what is behind. */
  advance(segmentId: string, s: number): void {
    const pastSiblingZone = s >= this.world.siblingKeepDistance;
    if (segmentId === this.current && pastSiblingZone === this.pastSiblingZone) return;
    if (segmentId !== this.current) {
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
      // The branches not taken stay a little while, so nothing vanishes next to the vehicle.
      if (!this.pastSiblingZone) for (const id of successors(this.network.segment(this.previous))) keep.add(id);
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
        return this.buildPlanStep(id, pending.start, pending.step, pending.misses ?? 0);
      case 'branch':
        return this.buildBranch(id, pending);
      case 'detour':
        // A wrong turn leads back to a fork with the same sign, or on past it after a few misses.
        return this.piece(
          id,
          this.roadShape(pending.start),
          pending.start,
          (end) => (pending.misses >= this.world.maxMissesPerFork ? this.planEnd(end, pending.step + 1) : this.planEnd(end, pending.step, pending.misses)),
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
              pending.left > 1 ? { kind: 'lap', start: end, left: pending.left - 1 } : { kind: 'plan', start: end, step: this.plan.length - 1 },
            );
            return { kind: 'continue', next };
          },
          { cruiseBoost: this.world.lapBoost, landmarks: true },
        );
      }
    }
  }

  private buildPlanStep(id: string, start: Placement, step: number, misses: number): SegmentDef {
    const kind = this.plan[step]!;
    if (kind === 'road') return this.piece(id, this.roadShape(start), start, (end) => this.planEnd(end, step + 1), { landmarks: true, hazards: true });

    if (kind === 'arrival') {
      const shape = [straight(this.world.arrivalLength)];
      return this.piece(id, shape, start, (end) => {
        if (this.spec.vehicle !== 'train') return { kind: 'destination' };
        // The rails go on past the station: holding A through it makes an extra lap (GDD §8.4).
        const lap = this.newId();
        this.pending.set(lap, { kind: 'lap', start: end, left: LAP_PIECES });
        return { kind: 'destination', passNext: lap };
      });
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
          const isCorrect = side === correct;
          this.pending.set(segment, { kind: 'branch', start: end, step, side, correct: isCorrect, misses, surface: this.pieceSurface });
          this.reserved.set(segment, tracePiece(end, this.branchShape(side), this.world.sampleSpacing).points);
          return { segment, side, sign: isCorrect ? this.spec.destinationSign : wrongSigns[wrongIndex++]! };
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
            ? { kind: 'plan', start: end, step: pending.step + 1 }
            : { kind: 'detour', start: end, step: pending.step, misses: pending.misses + 1 },
        );
        return { kind: 'continue', next };
      },
      { cruiseBoost: pending.correct ? undefined : this.world.detourBoost, sceneryStartMargin: SCENERY_FORK_MARGIN, surface: pending.surface },
    );
  }

  /** End of a piece that continues with step `step` of the plan. */
  private planEnd(end: Placement, step: number, misses = 0): SegmentEnd {
    const next = this.newId();
    this.pending.set(next, { kind: 'plan', start: end, step, misses });
    return { kind: 'continue', next };
  }

  /** A gentle road: a straight, one bend or a soft S, always starting and ending straight. */
  private roadShape(start: Placement): ShapeStep[] {
    const { joinStraight, roadLength, maxRoadTurn, minBendRadius } = this.world;
    for (let attempt = 0; attempt < this.world.shapeAttempts; attempt++) {
      const length = between(this.random, roadLength.min, roadLength.max);
      const turn = between(this.random, -maxRoadTurn, maxRoadTurn);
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

  /** Points of every road built or reserved, every `sampleSpacing` metres. */
  private roadPoints(): (readonly Vec2[])[] {
    return [...this.network.segmentIds.map((id) => this.network.segment(id).points), ...this.reserved.values()];
  }

  private clearOfScenery(points: readonly Vec2[]): boolean {
    for (const id of this.network.segmentIds) {
      for (const item of this.network.segment(id).scenery ?? []) {
        const clearance = item.kind === 'house' ? this.world.houseClearance : this.world.sceneryClearance;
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
    const scenery = this.scenery(points, segmentEnd, options, landmarks);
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

    for (const side of [-1, 1]) {
      let s = startMargin + between(this.random, 0, this.world.treeSpacing.min);
      while (s < total - endMargin) {
        if (nearLandmark(s, landmarks)) {
          s += this.world.treeSpacing.min; // The hill or the stream needs the room.
          continue;
        }
        const placement = placementAt(points, s, this.world.sampleSpacing);
        const roll = this.random();
        const house = roll < this.world.houseChance;
        const offset = house ? this.world.sceneryOffset.max : between(this.random, this.world.sceneryOffset.min, this.world.sceneryOffset.max);
        const at = offsetFrom(placement, 0, side * offset);
        const facingRoad = headingOf(sub(placement.position, at));
        let item: SceneryItem;
        if (wantAnimal && side === 1) {
          item = { kind: 'animal', species: pick(this.random, ANIMAL_SPECIES), at: offsetFrom(placement, 0, side * this.world.sceneryOffset.min), rotation: facingRoad };
        } else if (house) {
          item = { kind: 'house', at, rotation: facingRoad, variant: this.variant() };
        } else {
          item = { kind: 'tree', at, scale: between(this.random, 0.8, 1.25), rotation: this.angle(), variant: this.variant() };
        }
        if (this.canPlace(item, points, items)) {
          items.push(item);
          if (item.kind === 'animal') wantAnimal = false; // Otherwise it tries the next spot.
        }
        // Small things fill the verge between the trees: never two trees in a row looking bare.
        for (let k = 0; k < this.world.decorPerStep; k++) {
          const decorS = s + between(this.random, -2, 2);
          if (nearLandmark(decorS, landmarks)) continue;
          const decorAt = offsetFrom(placementAt(points, decorS, this.world.sampleSpacing), 0, side * between(this.random, this.world.decorOffset.min, this.world.decorOffset.max));
          const decor: SceneryItem = { kind: 'decor', at: decorAt, scale: between(this.random, 0.8, 1.2), rotation: this.angle(), variant: this.variant() };
          if (this.canPlace(decor, points, items)) items.push(decor);
        }
        s += between(this.random, this.world.treeSpacing.min, this.world.treeSpacing.max);
      }
    }
    return items;
  }

  /**
   * Sometimes a bridge over a stream or a short tunnel, in the middle part of an ordinary piece.
   * A tunnel needs a nearly straight stretch: in a bend its wide hill would fold through the ground.
   */
  private landmarks(points: readonly Vec2[], total: number): Landmark[] {
    const f = this.world.features;
    if (this.random() >= f.landmarkChance) return [];
    const kind = pickWeighted(this.random, f.landmarkWeights);
    const length = kind === 'tunnel' ? f.tunnelLength : f.bridgeLength;
    if (total < length + 2 * f.landmarkMargin) return [];
    for (let attempt = 0; attempt < f.landmarkAttempts; attempt++) {
      const from = between(this.random, f.landmarkMargin, total - f.landmarkMargin - length);
      if (kind === 'bridge' || this.turnAlong(points, from - f.tunnelStraightMargin, from + length + f.tunnelStraightMargin) <= f.tunnelMaxTurn) {
        return [{ kind, from, to: from + length }];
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
    const clearance = item.kind === 'house' ? this.world.houseClearance : this.world.sceneryClearance;
    if (own.some((p) => distance(p, item.at) < clearance)) return false;
    if (this.roadPoints().some((road) => road.some((p) => distance(p, item.at) < clearance))) return false;
    return placed.every((other) => distance(other.at, item.at) >= sceneryGap(item.kind, other.kind, this.world.sceneryGap));
  }
}

/**
 * Room between two scenery items: houses need the most, an animal keeps its own space (nothing
 * stands on or against it, user feedback), small decor may nestle around trees and other decor.
 */
function sceneryGap(a: SceneryItem['kind'], b: SceneryItem['kind'], gap: WorldConfig['sceneryGap']): number {
  if (a === 'house' || b === 'house') return gap.house;
  if (a === 'animal' || b === 'animal') return gap.animal;
  if (a === 'decor' || b === 'decor') return gap.decor;
  return gap.tree;
}

/** Scenery keeps off a landmark: the tunnel hill and the stream need the room. */
function nearLandmark(s: number, landmarks: readonly Landmark[]): boolean {
  return landmarks.some((l) => s > l.from - LANDMARK_SCENERY_MARGIN && s < l.to + LANDMARK_SCENERY_MARGIN);
}

/** Placement at arc length `s` along evenly spaced points. */
function placementAt(points: readonly Vec2[], s: number, spacing: number): Placement {
  const i = Math.min(points.length - 2, Math.max(0, Math.floor(s / spacing)));
  const a = points[i]!;
  const b = points[i + 1]!;
  const t = Math.min(1, Math.max(0, s / spacing - i));
  return { position: { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, heading: headingOf(sub(b, a)) };
}
