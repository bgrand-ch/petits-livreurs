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

/**
 * The middle of a vehicle's roof, measured on the model itself in its own space (user feedback: the
 * roof mascot stood too far forward and floated over the windscreen). Looks straight down along the
 * vehicle between `range` (shares of its half length, −1 back to +1 front; it faces +Z) and keeps the
 * highest stretch of surface: the cab roof. Returns where its middle lies, on its surface.
 */
export function roofSpot(object: Object3D, range: readonly [number, number], samples = 48): Vector3 {
  object.updateWorldMatrix(true, true);
  const box = new Box3().setFromObject(object).applyMatrix4(object.matrixWorld.clone().invert());
  const centreZ = (box.min.z + box.max.z) / 2;
  const half = (box.max.z - box.min.z) / 2;
  const heights: Array<{ z: number; y: number }> = [];
  for (let i = 0; i < samples; i++) {
    const z = centreZ + half * (range[0] + ((range[1] - range[0]) * (i + 0.5)) / samples);
    heights.push({ z, y: surfaceHeight(object, 0, z, -Infinity) });
  }
  const top = Math.max(...heights.map((h) => h.y));
  // The roof: samples within a small share of the vehicle height of the top (a flat stretch).
  const tolerance = (box.max.y - box.min.y) * 0.04;
  const roof = heights.filter((h) => h.y >= top - tolerance);
  const z = roof.reduce((sum, h) => sum + h.z, 0) / roof.length;
  return new Vector3(0, top, z);
}
