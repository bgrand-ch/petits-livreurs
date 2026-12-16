import type { Object3D } from 'three';

/**
 * Goods put down by hand, not lined up like soldiers (user feedback: "plus naturel, du fun"):
 * each item keeps its own slot but gets a small offset, its own turn and a slight lean. Derived
 * from the slot and the product, so an item never shuffles from one frame to the next.
 */
const LOOSE = { offset: 0.1, turn: Math.PI, lean: 0.14 };

/** Deterministic value in [−1, 1) from a slot index and a name. */
function wobble(index: number, name: string, salt: number): number {
  let hash = (index + 1) * 2654435761 + salt * 40503;
  for (let i = 0; i < name.length; i++) hash = Math.imul(hash ^ name.charCodeAt(i), 2246822519);
  return ((hash >>> 0) % 2000) / 1000 - 1;
}

/** Places `item` at slot (x, z), loosely: a little off, turned its own way, leaning a touch. */
export function placeLoosely(item: Object3D, index: number, product: string, x: number, z: number, halfWidth: number, halfLength: number): void {
  item.position.set((x + LOOSE.offset * wobble(index, product, 1)) * halfWidth, 0, (z + LOOSE.offset * wobble(index, product, 2)) * halfLength);
  item.rotation.set(LOOSE.lean * wobble(index, product, 3), LOOSE.turn * wobble(index, product, 4), LOOSE.lean * wobble(index, product, 5));
}
