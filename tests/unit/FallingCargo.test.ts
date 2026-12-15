import { describe, expect, it } from 'vitest';
import { GAMEPLAY } from '../../src/config/gameplay';
import { initialDrive, type DriveState } from '../../src/game/driving/AssistedSteering';
import { FallingCargo, type CargoEvent } from '../../src/game/inventory/FallingCargo';
import { Inventory } from '../../src/game/inventory/Inventory';
import type { Hazard } from '../../src/game/navigation/RoadNetwork';

const config = GAMEPLAY.cargo;
const hole: Hazard = { id: 'h', kind: 'hole', s: 10, lateral: 0 };

function loaded(): Inventory {
  const inventory = new Inventory([{ productId: 'apple', quantity: 2 }]);
  inventory.load('apple');
  inventory.load('apple');
  return inventory;
}

const drive = (s: number, speed: number, lateral = 0, offRoad = 0): DriveState => ({ ...initialDrive(s), speed, lateral, offRoad });

function cross(cargo: FallingCargo, inventory: Inventory, speed: number, lateral = 0, hazards = [hole]): CargoEvent[] {
  return cargo.update(1 / 60, { segmentId: 'a', pathLength: 40, previousS: 9.9, drive: drive(10.1, speed, lateral), hazards }, inventory);
}

describe('FallingCargo (cargo may tumble off, never a failure)', () => {
  it('only bounces at normal speed over a hole', () => {
    const inventory = loaded();
    const events = cross(new FallingCargo(config), inventory, 2.4);
    expect(events).toEqual([{ type: 'bump', kind: 'hole' }]);
    expect(inventory.totalLoaded).toBe(2);
  });

  it('drops one item ahead on the road when driving fast over a hole', () => {
    const inventory = loaded();
    const cargo = new FallingCargo(config);
    const events = cross(cargo, inventory, config.hazardDropSpeed + 1);
    expect(events.map((e) => e.type)).toEqual(['bump', 'fell']);
    expect(inventory.totalLoaded).toBe(1);
    expect(cargo.fallen).toHaveLength(1);
    expect(cargo.fallen[0]!.s).toBeCloseTo(10.1 + config.dropAhead);
  });

  it('never drops for a puddle, nor when the hazard is in another lane', () => {
    const inventory = loaded();
    expect(cross(new FallingCargo(config), inventory, 5, 0, [{ ...hole, kind: 'puddle' }]).map((e) => e.type)).toEqual(['bump']);
    expect(cross(new FallingCargo(config), inventory, 5, 1.2)).toEqual([]);
    expect(inventory.totalLoaded).toBe(2);
  });

  it('lets the child pick the item up by driving over it', () => {
    const inventory = loaded();
    const cargo = new FallingCargo(config);
    cross(cargo, inventory, 5);
    const item = cargo.fallen[0]!;
    const events = cargo.update(1 / 60, { segmentId: 'a', pathLength: 40, previousS: item.s - 0.1, drive: drive(item.s + 0.1, 3, item.lateral), hazards: [] }, inventory);
    expect(events.map((e) => e.type)).toEqual(['caught']);
    expect(inventory.totalLoaded).toBe(2);
    expect(cargo.fallen).toHaveLength(0);
  });

  it('shows a passed item again farther on, never right by the truck', () => {
    const inventory = loaded();
    const cargo = new FallingCargo(config);
    cross(cargo, inventory, 5);
    const item = cargo.fallen[0]!;
    // Passing beside it: it shows up again ahead, on the same road.
    const passed = cargo.update(1 / 60, { segmentId: 'a', pathLength: 60, previousS: item.s - 0.1, drive: drive(item.s + 0.1, 3, -item.lateral), hazards: [] }, inventory);
    expect(passed.map((e) => e.type)).toEqual(['missed', 'reappeared']);
    expect(cargo.fallen[0]!.s).toBeCloseTo(item.s + 0.1 + config.dropAhead);
    // Left behind on another road: it shows up again on the new road.
    const next = cargo.update(1 / 60, { segmentId: 'b', pathLength: 40, previousS: 0, drive: drive(0.1, 3), hazards: [] }, inventory);
    expect(next.map((e) => e.type)).toEqual(['missed', 'reappeared']);
    expect(cargo.fallen[0]!.segmentId).toBe('b');
  });

  it('waits for the next road when the end of this one is too close', () => {
    const inventory = loaded();
    const cargo = new FallingCargo(config);
    const events = cargo.update(1 / 60, { segmentId: 'a', pathLength: 14, previousS: 9.9, drive: drive(10.1, 5), hazards: [hole] }, inventory);
    expect(events.map((e) => e.type)).toEqual(['bump', 'fell']);
    expect(cargo.fallen).toHaveLength(0);
    cargo.update(1 / 60, { segmentId: 'b', pathLength: 40, previousS: 0, drive: drive(0.1, 3), hazards: [] }, inventory);
    expect(cargo.fallen[0]!.s).toBeGreaterThanOrEqual(0.1 + config.dropMinAhead);
  });

  it('never needs the item picked up: the reserve completes the order at the shop', () => {
    const inventory = loaded();
    const cargo = new FallingCargo(config);
    cross(cargo, inventory, 5);
    while (inventory.deliverNext() !== null);
    expect(inventory.isDelivered()).toBe(true);
  });

  it('drops at most one item per trip onto the verge, and waits between two falls', () => {
    const inventory = new Inventory([{ productId: 'apple', quantity: 5 }]);
    for (let i = 0; i < 5; i++) inventory.load('apple');
    const cargo = new FallingCargo(config);
    let falls = 0;
    for (let t = 0; t < 10; t += 1 / 60) {
      const events = cargo.update(1 / 60, { segmentId: 'a', pathLength: 400, previousS: t, drive: drive(t + 0.01, 3, 2.8, t), hazards: [] }, inventory);
      falls += events.filter((e) => e.type === 'fell').length;
    }
    expect(falls).toBe(1);
  });
});
