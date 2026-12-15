import { describe, expect, it } from 'vitest';
import { Inventory } from '../../src/game/inventory/Inventory';

describe('Inventory', () => {
  const order = [{ productId: 'iceCream', quantity: 2 }] as const;

  it('loads requested products and detects a complete order', () => {
    const inventory = new Inventory(order);
    expect(inventory.load('iceCream')).toBe('loaded');
    expect(inventory.isOrderComplete()).toBe(false);
    expect(inventory.load('iceCream')).toBe('loaded');
    expect(inventory.isOrderComplete()).toBe(true);
    expect(inventory.totalLoaded).toBe(2);
  });

  it('gently returns products that are not needed, and refuses extras', () => {
    const inventory = new Inventory(order);
    expect(inventory.load('cake')).toBe('notNeeded');
    expect(inventory.totalLoaded).toBe(0);
    inventory.load('iceCream');
    inventory.load('iceCream');
    expect(inventory.load('iceCream')).toBe('alreadyComplete');
    expect(inventory.totalLoaded).toBe(2);
  });

  it('always delivers the full order, even after many mistakes', () => {
    const inventory = new Inventory(order);
    for (let i = 0; i < 50; i++) inventory.load('apple');
    inventory.load('iceCream');
    inventory.load('iceCream');
    expect(inventory.deliverNext()).toBe('iceCream');
    expect(inventory.deliverNext()).toBe('iceCream');
    expect(inventory.deliverNext()).toBeNull();
    expect(inventory.isDelivered()).toBe(true);
    expect(inventory.deliveredCount()).toBe(2);
  });

  it('uses the reserve stock if the truck is empty (no definitive loss)', () => {
    const inventory = new Inventory(order);
    expect(inventory.deliverNext()).toBe('iceCream');
    expect(inventory.deliverNext()).toBe('iceCream');
    expect(inventory.isDelivered()).toBe(true);
  });
});
