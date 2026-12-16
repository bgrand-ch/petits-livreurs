import type { SymbolId } from '../catalog/catalog';
import { RoadPath } from '../driving/RoadPath';
import type { Vec2 } from '../driving/vec2';
import type { SceneryItem } from '../mission/Mission';

/** Direction of a fork branch, as seen from the driver: left, straight on, right. */
export type Side = 'left' | 'middle' | 'right';

export interface Branch {
  readonly segment: string;
  readonly side: Side;
  /** Picture shown on the sign for this branch. */
  readonly sign: SymbolId;
}

/** What happens at the end of a road segment. */
export type SegmentEnd =
  | { readonly kind: 'continue'; readonly next: string }
  /** A fork: two or three branches, ordered left to right. */
  | { readonly kind: 'junction'; readonly branches: readonly Branch[] }
  | {
      readonly kind: 'destination';
      /** The shop's picture (a tour has two shops: each stop shows its own). */
      readonly sign: SymbolId;
      /**
       * The road goes on past this shop (first stop of a tour): the shop stands beside the road,
       * and once delivered the vehicle drives on to the next client.
       */
      readonly onward?: string;
      /**
       * Track followed when the vehicle passes the stop instead of halting (train station,
       * GDD §8.4): a gentle extra lap that brings it to the station again. Never a failure.
       */
      readonly passNext?: string;
    };

/** What a truck road is made of (GDD §4.1: varied roads). The train always runs on rails. */
/** A real road: tarmac or a dirt road, always clearly apart from the grass (user feedback). */
export type Surface = 'asphalt' | 'dirt';

/** A bridge over a little stream, or a short tunnel through a hill, between two arc lengths. */
export interface Landmark {
  /** A bridge over a stream, a tunnel through a hill; on truck roads, a car wash or a level crossing. */
  readonly kind: 'bridge' | 'tunnel' | 'wash' | 'crossing';
  readonly from: number;
  readonly to: number;
}

/** Things to drive around on a truck road (never across the whole road, GDD §8.3). */
export type HazardKind = 'hole' | 'bump' | 'puddle';

export interface Hazard {
  readonly id: string;
  readonly kind: HazardKind;
  /** Arc length along the segment. */
  readonly s: number;
  /** Offset from the centre line (a lane centre), positive to the right. */
  readonly lateral: number;
}

export interface SegmentDef {
  readonly id: string;
  readonly points: readonly Vec2[];
  readonly end: SegmentEnd;
  /**
   * Optional cruise-speed multiplier for this segment. Used on detours so that a wrong turn
   * feels like a short, lively way back to the choice rather than a long detour.
   */
  readonly cruiseBoost?: number;
  /** Houses, trees and animals along this piece of road. */
  readonly scenery?: readonly SceneryItem[];
  readonly surface?: Surface;
  readonly landmarks?: readonly Landmark[];
  readonly hazards?: readonly Hazard[];
}

/**
 * Road graph made of segments linked end to start (GDD §11). It grows and shrinks while the
 * vehicle drives: the route generator adds pieces ahead and removes the ones left behind.
 * A segment's successors may not exist yet; they are always added before the vehicle gets there.
 */
export class RoadNetwork {
  private readonly defs = new Map<string, SegmentDef>();
  private readonly paths = new Map<string, RoadPath>();
  private changes = 0;

  /** Increases at every change: views rebuild only what changed. */
  get version(): number {
    return this.changes;
  }

  get segmentIds(): string[] {
    return [...this.defs.keys()];
  }

  has(id: string): boolean {
    return this.defs.has(id);
  }

  add(segment: SegmentDef): void {
    if (this.defs.has(segment.id)) throw new Error(`Duplicate road segment "${segment.id}"`);
    if (segment.end.kind === 'junction' && segment.end.branches.length < 2) throw new Error(`Junction "${segment.id}" needs two branches`);
    this.defs.set(segment.id, segment);
    this.paths.set(segment.id, new RoadPath(segment.points));
    this.changes++;
  }

  remove(id: string): void {
    if (this.defs.delete(id)) {
      this.paths.delete(id);
      this.changes++;
    }
  }

  clear(): void {
    this.defs.clear();
    this.paths.clear();
    this.changes++;
  }

  segment(id: string): SegmentDef {
    const def = this.defs.get(id);
    if (!def) throw new Error(`Unknown road segment "${id}"`);
    return def;
  }

  path(id: string): RoadPath {
    const path = this.paths.get(id);
    if (!path) throw new Error(`Unknown road segment "${id}"`);
    return path;
  }

  /** The junction side whose sign shows `symbol`, if any. */
  branchShowing(end: Extract<SegmentEnd, { kind: 'junction' }>, symbol: SymbolId): Side | null {
    return end.branches.find((branch) => branch.sign === symbol)?.side ?? null;
  }
}

/** Segments that can follow `def` (all branches of a fork). */
export function successors(def: SegmentDef): string[] {
  switch (def.end.kind) {
    case 'continue':
      return [def.end.next];
    case 'junction':
      return def.end.branches.map((branch) => branch.segment);
    case 'destination':
      return [def.end.passNext, def.end.onward].filter((id): id is string => id !== undefined);
  }
}
