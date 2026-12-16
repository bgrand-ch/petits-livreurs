import type { GAMEPLAY } from '../../config/gameplay';
import type { ProductId } from '../catalog/catalog';
import type { DriveState } from '../driving/AssistedSteering';
import type { Hazard, HazardKind } from '../navigation/RoadNetwork';
import type { Inventory } from './Inventory';

export type CargoConfig = (typeof GAMEPLAY)['cargo'];

/** An item lying on the road after falling off the truck. */
export interface FallenItem {
  readonly id: number;
  readonly productId: ProductId;
  readonly segmentId: string;
  readonly s: number;
  readonly lateral: number;
}

export type CargoEvent =
  | { readonly type: 'bump'; readonly kind: HazardKind }
  | { readonly type: 'fell'; readonly item: FallenItem }
  | { readonly type: 'caught'; readonly item: FallenItem }
  /** Passed beside it: it will show up again farther on. */
  | { readonly type: 'missed'; readonly item: FallenItem }
  | { readonly type: 'reappeared'; readonly item: FallenItem };

/** What the cargo needs to know about one driving step. */
export interface CargoStep {
  readonly segmentId: string;
  readonly pathLength: number;
  /** Farthest arc length the vehicle will reach on this road (before the shop, the end of the road). */
  readonly reachable?: number;
  /** Arc length before the step (same segment). */
  readonly previousS: number;
  readonly drive: DriveState;
  readonly hazards: readonly Hazard[];
}

/**
 * Cargo that may tumble off the truck (user request 15/12/2026, like the farm games the child
 * loves), without frustration (GDD §10.4, §27): only when driving fast over a hole or a bump, or
 * after a while on the verge; at most one item in a while; it lands well ahead on the road, where
 * driving over it picks it up; a missed item shows up again farther on, and whatever is still
 * missing at the shop is covered by the shopkeeper's reserve.
 * Pure logic: the 3D view only draws `fallen`.
 */
export class FallingCargo {
  private items: FallenItem[] = [];
  /** Items passed by (or put on the road), waiting to show up farther on; `ahead`: how far (m). */
  private waiting: Array<{ readonly productId: ProductId; readonly ahead?: number }> = [];
  private cooldown = 0;
  private vergeDropDone = false;
  private nextId = 1;

  constructor(private readonly config: CargoConfig) {}

  get fallen(): readonly FallenItem[] {
    return this.items;
  }

  update(dt: number, step: CargoStep, inventory: Inventory): CargoEvent[] {
    const events: CargoEvent[] = [];
    this.cooldown = Math.max(0, this.cooldown - dt);
    const { drive, previousS } = step;
    const crossed = (s: number): boolean => previousS < s && s <= drive.s;

    // Items left behind on another road wait to show up again ahead.
    for (const item of this.items.filter((i) => i.segmentId !== step.segmentId)) this.miss(item, events);
    this.items = this.items.filter((i) => i.segmentId === step.segmentId);

    // Driving over a fallen item picks it up; passing beside it, it will show up again farther on.
    for (const item of this.items.filter((i) => crossed(i.s))) {
      if (Math.abs(drive.lateral - item.lateral) <= this.config.recoverHalfWidth) {
        inventory.recover(item.productId);
        events.push({ type: 'caught', item });
      } else {
        this.miss(item, events);
      }
    }
    this.items = this.items.filter((i) => !crossed(i.s));

    // A passed item shows up again ahead, as soon as the road has room for it.
    const again = this.waiting[0];
    if (again !== undefined && this.items.length === 0) {
      const item = this.place(again.productId, step, again.ahead);
      if (item) {
        this.waiting.shift();
        this.items.push(item);
        events.push({ type: 'reappeared', item });
      }
    }

    for (const hazard of step.hazards) {
      if (!crossed(hazard.s) || Math.abs(drive.lateral - hazard.lateral) > this.config.hazardHalfWidth) continue;
      events.push({ type: 'bump', kind: hazard.kind });
      if (hazard.kind !== 'puddle' && drive.speed > this.config.hazardDropSpeed) this.drop(step, inventory, events);
    }

    if (drive.offRoad === 0) this.vergeDropDone = false;
    else if (drive.offRoad >= this.config.offRoadDropAfter && !this.vergeDropDone) {
      this.vergeDropDone = true;
      this.drop(step, inventory, events);
    }
    return events;
  }

  /**
   * Puts an item on the road ahead (the training's parcel), `ahead` metres away if given (as far as
   * the road allows): it shows up as soon as there is room.
   */
  add(productId: ProductId, ahead?: number): void {
    this.waiting.push(ahead === undefined ? { productId } : { productId, ahead });
  }

  reset(): void {
    this.items = [];
    this.waiting = [];
    this.cooldown = 0;
    this.vergeDropDone = false;
  }

  private drop(step: CargoStep, inventory: Inventory, events: CargoEvent[]): void {
    if (this.cooldown > 0) return;
    const productId = inventory.drop();
    if (productId === null) return;
    this.cooldown = this.config.dropCooldown;
    const item = this.place(productId, step);
    if (item) {
      this.items.push(item);
      events.push({ type: 'fell', item });
    } else {
      // No room left on this road: it falls, and lands on the next road (never right by the truck).
      this.waiting.push({ productId });
      events.push({ type: 'fell', item: { id: this.nextId++, productId, segmentId: step.segmentId, s: step.drive.s, lateral: 0 } });
    }
  }

  private miss(item: FallenItem, events: CargoEvent[]): void {
    this.waiting.push({ productId: item.productId });
    events.push({ type: 'missed', item });
  }

  /** Where an item lands: well ahead of the truck, on the other half of the road; null if no room. */
  private place(productId: ProductId, step: CargoStep, ahead: number = this.config.dropAhead): FallenItem | null {
    const reachable = step.reachable ?? step.pathLength - 1;
    const s = Math.min(step.drive.s + ahead, reachable);
    if (s < step.drive.s + this.config.dropMinAhead) return null;
    // It rolls to the other half of the road: a little steering picks it up.
    const lateral = step.drive.lateral > 0 ? -this.config.dropLateral : this.config.dropLateral;
    return { id: this.nextId++, productId, segmentId: step.segmentId, s, lateral };
  }
}
