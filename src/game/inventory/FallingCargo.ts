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
  | { readonly type: 'missed'; readonly item: FallenItem };

/** What the cargo needs to know about one driving step. */
export interface CargoStep {
  readonly segmentId: string;
  readonly pathLength: number;
  /** Arc length before the step (same segment). */
  readonly previousS: number;
  readonly drive: DriveState;
  readonly hazards: readonly Hazard[];
}

/**
 * Cargo that may tumble off the truck (user request 15/12/2026, like the farm games the child
 * loves), without frustration (GDD §10.4, §27): only when driving fast over a hole or a bump, or
 * after a while on the verge; at most one item in a while; it lands ahead on the road, where
 * driving over it picks it up; a missed item is covered by the shopkeeper's reserve.
 * Pure logic: the 3D view only draws `fallen`.
 */
export class FallingCargo {
  private items: FallenItem[] = [];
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

    // Items left behind on another segment can no longer be reached.
    for (const item of this.items.filter((i) => i.segmentId !== step.segmentId)) events.push({ type: 'missed', item });
    this.items = this.items.filter((i) => i.segmentId === step.segmentId);

    // Driving over a fallen item picks it up; passing beside it leaves it (the reserve covers it).
    for (const item of this.items.filter((i) => crossed(i.s))) {
      if (Math.abs(drive.lateral - item.lateral) <= this.config.recoverHalfWidth) {
        inventory.recover(item.productId);
        events.push({ type: 'caught', item });
      } else {
        events.push({ type: 'missed', item });
      }
    }
    this.items = this.items.filter((i) => !crossed(i.s));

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

  reset(): void {
    this.items = [];
    this.cooldown = 0;
    this.vergeDropDone = false;
  }

  private drop(step: CargoStep, inventory: Inventory, events: CargoEvent[]): void {
    if (this.cooldown > 0) return;
    const productId = inventory.drop();
    if (productId === null) return;
    this.cooldown = this.config.dropCooldown;
    const item: FallenItem = {
      id: this.nextId++,
      productId,
      segmentId: step.segmentId,
      s: Math.min(step.drive.s + this.config.dropAhead, step.pathLength - 1),
      // It rolls to the other half of the road: a little steering picks it up.
      lateral: step.drive.lateral > 0 ? -this.config.dropLateral : this.config.dropLateral,
    };
    events.push({ type: 'fell', item });
    if (item.s > step.drive.s + 1) this.items.push(item);
    else events.push({ type: 'missed', item }); // No room ahead: the reserve covers it.
  }
}
