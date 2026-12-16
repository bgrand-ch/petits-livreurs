import { BoxGeometry, Group, Matrix4, Mesh, MeshLambertMaterial, Vector3, type BufferGeometry, type Object3D } from 'three';
import { PALETTE } from '../config/palette';
import { curved } from './curvedWorld';
import { VEHICLE_MODELS, VEHICLE_PAINT_SWATCHES } from '../config/models';
import type { KeeperId, ProductId } from '../game/catalog/catalog';
import type { Pose } from '../game/driving/pose';
import { distance, type Vec2 } from '../game/driving/vec2';
import type { ModelSource } from './ModelLibrary';
import { placeLoosely } from './cargoLayout';
import { createProductMesh } from './products';
import { RoofMascot } from './RoofMascot';
import { findWheels, localBox, roofSpot, surfaceHeight, wheelRadius } from './vehicleParts';
import type { VehicleView } from './VehicleView';

/** Gap between two cars of the train, buffer to buffer. */
const CAR_GAP = 0.3;
/** Cargo slots on the wagon, as fractions of its half width and half length (wagon faces +Z): five, the largest order. */
const WAGON_SLOTS = [
  [-0.4, 0.55],
  [0.4, 0.55],
  [0, 0],
  [-0.4, -0.55],
  [0.4, -0.55],
] as const;
/** One wagon is enough for an order (user feedback 15/12/2026). */
const WAGON_COUNT = 1;
/** Half the distance between a wagon's two axles: the wagon is oriented from both, like a real one. */
const AXLE_HALF_SPACING = 0.6;
/** Trail kept behind the locomotive: a little longer than the last wagon's rear axle. */
const TRAIL_LENGTH = 8;
/** Minimum spacing between recorded trail points (the live locomotive position fills the gap). */
const TRAIL_STEP = 0.05;
/** A jump longer than this is a new mission or a restart, not a movement. */
const TELEPORT_DISTANCE = 3;
/** The cab is in the back half of the locomotive (the chimney is in front): its roof is looked for there. */
const CAB_RANGE = [-1, 0] as const;
/** Floor height used if the wagon model has no floor under its centre. */
const WAGON_FLOOR_FALLBACK = 0.3;
/**
 * Side boards that turn the pack's flat wagon into a little trailer wagon (user request), in metres:
 * two planks per side, low enough for the goods to show from the camera; the pack's tall stakes are
 * cut down to the top of the boards and stay as posts. `inset`: share of the wagon's half size.
 */
const BOARDS = { height: 0.3, thickness: 0.06, planks: 2, gap: 0.025, rail: 0.05, inset: 0.9 };

/**
 * The toy train (GDD §8.4): Kenney's locomotive and a wooden flat wagon showing the cargo.
 * Read-only view. Wagons follow the locomotive along a trail of its past positions, so they
 * follow the rails across track segments without the game logic knowing about them.
 */
export class TrainView implements VehicleView {
  readonly root = new Group();
  private readonly locomotive: Group;
  private readonly mascot: RoofMascot;
  private readonly wagons: Group[] = [];
  private readonly wagonCargo: Group[] = [];
  /** Distance from the locomotive centre to each wagon centre, measured along the track. */
  private readonly wagonOffsets: number[] = [];
  private readonly wheels: Object3D[] = [];
  private readonly radius: number;
  private wagonHalf = { width: 0.6, length: 1 };
  private readonly ownGeometries: BufferGeometry[] = [];
  private readonly boardMaterial = curved(new MeshLambertMaterial({ color: PALETTE.wagonBoard }));
  private readonly railMaterial = curved(new MeshLambertMaterial({ color: PALETTE.wagonRail }));
  /** Past locomotive positions, newest first. The live position is `head`, always ahead of them. */
  private trail: Vec2[] = [];
  private head: Vec2 = { x: 0, z: 0 };
  private cargoKey = '';

  constructor(private readonly models: ModelSource) {
    this.locomotive = models.create(VEHICLE_MODELS.locomotive);
    const box = localBox(this.locomotive);
    const locoHalfLength = Math.max(1, (box.max.z - box.min.z) / 2);
    this.mascot = new RoofMascot(models, roofSpot(this.locomotive, CAB_RANGE), this.locomotive.scale.x);
    this.locomotive.add(this.mascot.root);
    this.wheels.push(...findWheels(this.locomotive));
    this.root.add(this.locomotive);

    let offset = locoHalfLength + CAR_GAP;
    for (let i = 0; i < WAGON_COUNT; i++) {
      const wagon = models.create(VEHICLE_MODELS.wagon);
      const wagonBox = localBox(wagon);
      this.wagonHalf = { width: Math.max(0.4, (wagonBox.max.x - wagonBox.min.x) / 2), length: Math.max(0.6, (wagonBox.max.z - wagonBox.min.z) / 2) };
      offset += this.wagonHalf.length;
      this.wagonOffsets.push(offset);
      offset += this.wagonHalf.length + CAR_GAP;
      const cargo = new Group();
      // The goods stand on the wooden floor, measured on the model: they never float.
      cargo.position.y = surfaceHeight(wagon, 0, 0, WAGON_FLOOR_FALLBACK);
      wagon.add(cargo);
      this.addSideBoards(wagon, cargo.position.y);
      this.wheels.push(...findWheels(wagon));
      this.wagons.push(wagon);
      this.wagonCargo.push(cargo);
      this.root.add(wagon);
    }
    this.radius = wheelRadius(this.wheels[0], 0.28);
  }

  sync(pose: Pose, groundHeight: number, distance: number): void {
    this.updateTrail(pose);
    placeOnTrack(this.locomotive, pose.position, pose.heading, groundHeight);
    this.wagons.forEach((wagon, i) => {
      const offset = this.wagonOffsets[i]!;
      const front = this.pointBehind(offset - AXLE_HALF_SPACING);
      const back = this.pointBehind(offset + AXLE_HALF_SPACING);
      const centre = { x: (front.x + back.x) / 2, z: (front.z + back.z) / 2 };
      placeOnTrack(wagon, centre, Math.atan2(front.x - back.x, front.z - back.z), groundHeight);
    });
    const wheelAngle = distance / this.radius;
    for (const wheel of this.wheels) wheel.rotation.x = wheelAngle;
  }

  /** The train runs on rails: no bumps, no verge, its cargo stays put. */
  setMotion(): void {}

  setRoofMascot(keeper: KeeperId | null): void {
    this.mascot.set(keeper);
  }

  cheer(): void {
    this.mascot.cheer();
  }

  animate(dt: number): void {
    this.mascot.update(dt);
  }

  dispose(): void {
    this.mascot.dispose();
    for (const geometry of this.ownGeometries) geometry.dispose();
    this.boardMaterial.dispose();
    this.railMaterial.dispose();
  }

  /**
   * Low wooden sides round the wagon floor, like a trailer wagon. The wagon keeps the pack's chassis
   * and wooden floor; its tall stakes are lowered to the boards' top (they stay as posts).
   * Works in the wagon's own space (`floor`: floor height there).
   */
  private addSideBoards(wagon: Group, floor: number): void {
    const unit = 1 / wagon.scale.x; // metres → wagon units
    const top = floor + BOARDS.height * unit;
    wagon.updateWorldMatrix(true, true);
    const toWagon = new Matrix4();
    const toMesh = new Matrix4();
    const point = new Vector3();
    // The body only: the wheels are their own nodes (they keep turning).
    const body: Mesh[] = [];
    const inWheels = (node: Object3D | null): boolean => node !== null && node !== wagon && (node.name.startsWith('wheels') || inWheels(node.parent));
    wagon.traverse((child) => {
      if (child instanceof Mesh && !inWheels(child)) body.push(child);
    });
    for (const mesh of body) {
      const geometry = mesh.geometry.clone(); // the library's geometry is shared: change a copy
      this.ownGeometries.push(geometry);
      toWagon.copy(wagon.matrixWorld).invert().multiply(mesh.matrixWorld);
      toMesh.copy(toWagon).invert();
      const position = geometry.attributes.position!;
      for (let i = 0; i < position.count; i++) {
        point.fromBufferAttribute(position, i).applyMatrix4(toWagon);
        if (point.y <= top) continue;
        point.y = top;
        point.applyMatrix4(toMesh);
        position.setXYZ(i, point.x, point.y, point.z);
      }
      position.needsUpdate = true;
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
      mesh.geometry = geometry;
    }
    const half = { width: this.wagonHalf.width * unit * BOARDS.inset, length: this.wagonHalf.length * unit * BOARDS.inset };
    const thickness = BOARDS.thickness * unit;
    const plank = (BOARDS.height * unit - (BOARDS.planks - 1) * BOARDS.gap * unit) / BOARDS.planks;
    const add = (geometry: BufferGeometry, material: MeshLambertMaterial, x: number, y: number, z: number): void => {
      this.ownGeometries.push(geometry);
      const mesh = new Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      wagon.add(mesh);
    };
    for (const [width, depth, x, z] of [
      [thickness, 2 * half.length, -half.width, 0],
      [thickness, 2 * half.length, half.width, 0],
      [2 * half.width, thickness, 0, -half.length],
      [2 * half.width, thickness, 0, half.length],
    ] as const) {
      for (let k = 0; k < BOARDS.planks; k++) add(new BoxGeometry(width, plank, depth), this.boardMaterial, x, floor + plank / 2 + k * (plank + BOARDS.gap * unit), z);
      const rail = BOARDS.rail * unit;
      add(new BoxGeometry(width + (depth > width ? rail : 0), rail, depth + (width > depth ? rail : 0)), this.railMaterial, x, top, z);
    }
  }

  /** Paints the locomotive; the wagons keep their own colour. */
  setColour(colour: string): void {
    this.models.paint(this.locomotive, colour, VEHICLE_PAINT_SWATCHES.train);
  }

  /** Spreads the loaded products over the wagons, front wagon first. */
  setCargo(products: readonly ProductId[]): void {
    const key = products.join(',');
    if (key === this.cargoKey) return;
    this.cargoKey = key;
    for (const cargo of this.wagonCargo) cargo.clear();
    products.slice(0, WAGON_SLOTS.length * this.wagons.length).forEach((productId, i) => {
      const wagon = Math.floor(i / WAGON_SLOTS.length);
      const [x, z] = WAGON_SLOTS[i % WAGON_SLOTS.length]!;
      const item = createProductMesh(productId, this.models);
      placeLoosely(item, i, productId, x, z, this.wagonHalf.width, this.wagonHalf.length);
      this.wagonCargo[wagon]!.add(item);
    });
  }

  /** Records the locomotive path; a jump (new mission, restart) lays a straight trail behind it. */
  private updateTrail(pose: Pose): void {
    const position = pose.position;
    this.head = { ...position };
    const newest = this.trail[0];
    if (!newest || distance(newest, position) > TELEPORT_DISTANCE) {
      const back = { x: -Math.sin(pose.heading), z: -Math.cos(pose.heading) };
      this.trail = Array.from({ length: Math.ceil(TRAIL_LENGTH / TRAIL_STEP) + 1 }, (_, i) => ({
        x: position.x + back.x * i * TRAIL_STEP,
        z: position.z + back.z * i * TRAIL_STEP,
      }));
      return;
    }
    if (distance(newest, position) < TRAIL_STEP) return; // Record only once the train has moved a little.
    this.trail.unshift({ ...position });
    // Drop points beyond the trail length.
    let total = 0;
    for (let i = 1; i < this.trail.length; i++) {
      total += distance(this.trail[i - 1]!, this.trail[i]!);
      if (total > TRAIL_LENGTH) {
        this.trail.length = i + 1;
        break;
      }
    }
  }

  /**
   * Point `offset` metres behind the live locomotive position, measured along its trail.
   * Measuring from the live position (not the last recorded point) keeps wagons moving smoothly
   * every frame instead of jumping each time a trail point is recorded.
   */
  private pointBehind(offset: number): Vec2 {
    let remaining = offset;
    let front = this.head;
    for (const back of this.trail) {
      const step = distance(front, back);
      if (step >= remaining && step > 0) {
        const t = remaining / step;
        return { x: front.x + (back.x - front.x) * t, z: front.z + (back.z - front.z) * t };
      }
      remaining -= step;
      front = back;
    }
    return front;
  }
}

function placeOnTrack(object: Object3D, position: Vec2, heading: number, groundHeight: number): void {
  object.position.set(position.x, groundHeight, position.z);
  object.rotation.y = heading;
}
