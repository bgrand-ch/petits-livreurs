import { Box3, Group, Raycaster, Vector3, type Object3D } from 'three';

/**
 * Wheels of a pack vehicle: every node whose name starts with "wheel" (Kenney car and train kits),
 * each returned as a pivot at its own centre. Some pack wheels have their origin off the axle:
 * turned as they are, they would swing round and pass through the deck. Bogies (two axles in one
 * mesh, as on the train kit wagons) are left still.
 */
export function findWheels(root: Object3D): Object3D[] {
  const wheels: Object3D[] = [];
  root.traverse((child) => {
    if (child !== root && /^wheel/i.test(child.name)) wheels.push(child);
  });
  // Keep outer wheel nodes only (a "wheels-front" axle may hold single wheels).
  return wheels
    .filter((wheel) => !wheels.some((other) => other !== wheel && isAncestor(other, wheel)))
    .filter(isRound)
    .map(centredPivot);
}

/** Longer than it is tall: a whole bogie (two axles in one mesh), which must never spin. */
const BOGIE_RATIO = 1.3;

/** A wheel or a single axle seen from the side is round; a bogie is long. */
function isRound(wheel: Object3D): boolean {
  const size = localBox(wheel).getSize(new Vector3());
  return size.z <= size.y * BOGIE_RATIO;
}

/** Puts `wheel` inside a pivot at the centre of its bounding box, in the same place on screen. */
function centredPivot(wheel: Object3D): Object3D {
  const parent = wheel.parent;
  if (!parent) return wheel;
  const centre = localBox(wheel).getCenter(new Vector3());
  const pivot = new Group();
  pivot.name = `${wheel.name}-pivot`;
  pivot.position.copy(centre);
  parent.add(pivot);
  pivot.add(wheel);
  wheel.position.sub(centre);
  return pivot;
}

/** Radius of a wheel in world units (half its height), or `fallback` if it has no size. */
export function wheelRadius(wheel: Object3D | undefined, fallback: number): number {
  if (!wheel) return fallback;
  wheel.updateWorldMatrix(true, true);
  const size = new Box3().setFromObject(wheel).getSize(new Vector3());
  return size.y > 0 ? size.y / 2 : fallback;
}

/** Bounding box of `object` in its parent's space. */
export function localBox(object: Object3D): Box3 {
  object.updateWorldMatrix(true, true);
  const box = new Box3().setFromObject(object);
  if (object.parent) box.applyMatrix4(object.parent.matrixWorld.clone().invert());
  return box;
}

/**
 * Height of the first surface met looking straight down on `object` at local (x, z): the floor of
 * a wagon or a truck bed, measured on the pack model itself. `fallback` when nothing is hit.
 */
export function surfaceHeight(object: Object3D, x: number, z: number, fallback: number): number {
  object.updateWorldMatrix(true, true);
  const top = localBox(object).max.y + 1;
  const origin = object.localToWorld(new Vector3(x, top, z));
  const hit = new Raycaster(origin, new Vector3(0, -1, 0)).intersectObject(object, true)[0];
  return hit ? object.worldToLocal(hit.point.clone()).y : fallback;
}

function isAncestor(ancestor: Object3D, node: Object3D): boolean {
  for (let parent = node.parent; parent; parent = parent.parent) if (parent === ancestor) return true;
  return false;
}
