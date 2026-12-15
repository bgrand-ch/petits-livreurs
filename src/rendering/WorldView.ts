import { Group, Mesh, RingGeometry, Vector3, type Scene } from 'three';
import { GAMEPLAY } from '../config/gameplay';
import { LEVELS, type LevelId } from '../config/levels';
import { PALETTE } from '../config/palette';
import type { QualityProfile } from '../config/quality';
import { WORLD } from '../config/world';
import { KEEPER_MODELS } from '../config/models';
import { SHOPS, type KeeperId, type ProductId } from '../game/catalog/catalog';
import type { DriveState } from '../game/driving/AssistedSteering';
import { poseOnPath, type Pose } from '../game/driving/pose';
import { distance, lerp, type Vec2 } from '../game/driving/vec2';
import type { GameStateId } from '../game/GameState';
import type { MissionDef } from '../game/mission/Mission';
import type { RoadNetwork, Side } from '../game/navigation/RoadNetwork';
import { PLATFORM_HEIGHT, ShopView } from './buildings';
import { CameraController, type CameraMode } from './CameraController';
import { setCurveCentre } from './curvedWorld';
import { MaterialLibrary } from './materials';
import { ahead, FACE_TRACK_FROM_LEFT, PieceView, place, RAIL_TOP, ROAD_HEIGHT, sideways, stationCentre } from './PieceView';
import { CreatureView } from './CreatureView';
import type { ModelSource } from './ModelLibrary';
import { TrainView } from './TrainView';
import { TruckView } from './TruckView';
import type { VehicleMotion, VehicleView } from './VehicleView';
import { createProductMesh } from './products';
import type { FallenItem } from '../game/inventory/FallingCargo';
import { DRIVING } from '../config/driving';

/** Where the vehicle is: a road segment and the driving state on it. */
export interface VehicleState {
  readonly segmentId: string;
  readonly drive: DriveState;
}

/** Everything the 3D view needs to know about the game, read-only (dependency inversion). */
export interface WorldModel extends VehicleState {
  readonly state: GameStateId;
  readonly cameraMode: CameraMode;
  /** Vehicle state one simulation step earlier, and how far the frame is towards the current one. */
  readonly previous: VehicleState;
  readonly alpha: number;
  readonly cargo: readonly ProductId[];
  readonly delivered: readonly ProductId[];
  /** Fork board to pulse gently, if any (GDD §3.5). */
  readonly signHint: Side | null;
  /** Colour chosen in the journal for the vehicle. */
  readonly vehicleColour: string;
  /** Character of the sticker chosen for the vehicle roof (a little mascot), if any. */
  readonly roofMascot: KeeperId | null;
  /** Wave progress of a friendly animal, null when still (appendix A4). */
  readonly animalProgress: (id: string) => number | null;
  /** Items lying on the road after falling off the truck. */
  readonly fallen: readonly FallenItem[];
  /** Bumps taken so far: each new one bounces the truck. */
  readonly bumpCount: number;
}

/** The truck goes down from the raised road onto the grass over this lateral distance. */
const ROAD_EDGE_SOFTNESS = 0.6;
const BUMP = { height: 0.16, duration: 0.45 };
/** On the grass: a soft rumble, never a shake. */
const RUMBLE = { height: 0.025, frequency: 3, roll: 0.06 };
/** Cargo leaning in turns (GDD §8.3): a hint to slow down, never a fall by itself. */
const SWAY = { gain: 0.035, max: 0.14, response: 4 };
const FALLEN = { scale: 1.6, dropHeight: 1.4, bounce: 0.25, dropDuration: 0.8, bob: 0.06, bobPeriod: 2.4, spin: 0.6 };

/** Farther than this between two steps is a restart or a new mission: no interpolation. */
const MAX_INTERPOLATED_JUMP = 1;
const SHOP_SETBACK = 5.2;
const STATION_SHOP_SIDE = -7;
const STATION_KEEPER_SIDE = -2.6;
const GROUND_RINGS = 28;
const GROUND_SEGMENTS = 72;

interface Moving {
  readonly view: PieceView;
  time: number;
}

/**
 * The 3D scene of one mission on the small round world: only the road pieces alive in the game
 * are drawn. New pieces rise gently far ahead, old ones sink behind; the ground and the light
 * follow the vehicle and the curved drawing hides what is far (GDD §5.1, §6).
 */
export class WorldView {
  readonly camera: CameraController;
  private readonly materials = new MaterialLibrary();
  private readonly pieces = new Map<string, PieceView>();
  private readonly rising: Moving[] = [];
  private readonly sinking: Moving[] = [];
  private readonly ground: Mesh;
  private readonly vehicle: VehicleView;
  private readonly groundHeight: number;
  private readonly shop: ShopView;
  private readonly keeper: CreatureView;
  /** Time until the world may start one small idle move of a creature (one at a time, GDD §5.3). */
  private idleTimer: number = WORLD.life.idleEvery;
  private readonly signStyle;
  private networkVersion = -1;
  private destination: string | null = null;
  private vehicleColour = '';
  private previousState: GameStateId | null = null;
  private focusPoint: Vec2 = { x: 0, z: 0 };
  private readonly fallenViews = new Map<number, { root: Group; age: number }>();
  private bumpsSeen = 0;
  private bumpTime = Infinity;
  private motionTime = 0;
  private lastHeading = 0;
  private cargoTilt = 0;

  constructor(
    private readonly scene: Scene,
    private readonly mission: MissionDef,
    level: LevelId,
    private readonly network: RoadNetwork,
    private readonly quality: QualityProfile,
    aspect: number,
    private readonly models: ModelSource,
  ) {
    this.camera = new CameraController(aspect);
    const train = mission.vehicle === 'train';
    this.vehicle = train ? new TrainView(models) : new TruckView(models);
    this.groundHeight = train ? RAIL_TOP : ROAD_HEIGHT;
    this.signStyle = LEVELS[level].signStyle;
    this.shop = new ShopView(mission.shop, this.signStyle, this.materials, models);
    this.keeper = new CreatureView(KEEPER_MODELS[SHOPS[mission.shop].keeper], models);
    this.ground = new Mesh(groundGeometry(), this.materials.get(PALETTE.ground));
    this.ground.receiveShadow = true;
    scene.add(this.ground, this.vehicle.root);
  }

  /** Point the light and shadows should follow: the vehicle. */
  get focus(): Vec2 {
    return this.focusPoint;
  }

  update(dt: number, model: WorldModel): void {
    this.syncPieces(model.segmentId);
    this.animatePieces(dt);

    const pose = this.interpolatedPose(model);
    this.focusPoint = pose.position;
    setCurveCentre(pose.position.x, pose.position.z);
    this.ground.position.set(pose.position.x, -0.01, pose.position.z);

    const blend = (before: number, now: number): number => before + (now - before) * model.alpha;
    const travelled = blend(model.previous.drive.distance, model.drive.distance);
    this.vehicle.sync(pose, this.groundHeight * this.roadContact(model), travelled, blend(model.previous.drive.yaw, model.drive.yaw));
    this.vehicle.setMotion(this.motion(dt, pose, model));
    this.syncFallen(dt, model.fallen);
    this.vehicle.setCargo(model.cargo);
    if (model.vehicleColour !== this.vehicleColour) {
      this.vehicleColour = model.vehicleColour;
      this.vehicle.setColour(model.vehicleColour);
    }
    this.vehicle.setRoofMascot(model.roofMascot);
    this.vehicle.animate(dt);
    this.shop.setDelivered(model.delivered);

    if (model.state !== this.previousState && (model.state === 'ARRIVAL' || model.state === 'MISSION_COMPLETE')) {
      this.keeper.wave(); // Welcome on arrival, thanks after the delivery (GDD §13.1).
    }
    this.previousState = model.state;
    this.keeper.update(dt, model.segmentId === this.destination ? pose.position : null);

    for (const [id, piece] of this.pieces) {
      piece.updateSign(dt, id === model.segmentId ? model.signHint : null);
      piece.updateLife(dt, model.animalProgress, pose.position);
    }
    this.updateIdleLife(dt, pose.position);
    this.camera.update(dt, model.cameraMode, pose);
  }

  // ---- Motion and fallen cargo ------------------------------------------------------------------

  /** 1 on the raised road, 0 on the grass verge, in between while rolling off the edge. */
  private roadContact(model: WorldModel): number {
    const outside = Math.abs(model.drive.lateral) - DRIVING.roadWidth / 2;
    return Math.min(1, Math.max(0, 0.5 - outside / ROAD_EDGE_SOFTNESS));
  }

  /** A soft bounce on each bump, a gentle rumble on the grass, cargo leaning in turns. */
  private motion(dt: number, pose: Pose, model: WorldModel): VehicleMotion {
    this.motionTime += dt;
    if (model.bumpCount !== this.bumpsSeen) {
      this.bumpsSeen = model.bumpCount;
      this.bumpTime = 0;
    }
    this.bumpTime += dt;
    let bounce = this.bumpTime < BUMP.duration ? BUMP.height * Math.sin((Math.PI * this.bumpTime) / BUMP.duration) : 0;
    const onGrass = 1 - this.roadContact(model);
    bounce += onGrass * RUMBLE.height * Math.abs(Math.sin(this.motionTime * Math.PI * RUMBLE.frequency)) * Math.min(1, model.drive.speed / DRIVING.cruiseSpeed);
    const roll = Math.sign(model.drive.lateral) * RUMBLE.roll * (1 - Math.abs(onGrass * 2 - 1)); // Leans while crossing the edge.

    const turn = dt > 0 ? Math.atan2(Math.sin(pose.heading - this.lastHeading), Math.cos(pose.heading - this.lastHeading)) / dt : 0;
    this.lastHeading = pose.heading;
    const target = Math.max(-SWAY.max, Math.min(SWAY.max, turn * model.drive.speed * SWAY.gain));
    this.cargoTilt += (target - this.cargoTilt) * Math.min(1, dt * SWAY.response);
    return { bounce, roll, cargoTilt: this.cargoTilt };
  }

  /** Fallen items lie on the road: they drop in with a little bounce, then turn slowly to be seen. */
  private syncFallen(dt: number, fallen: readonly FallenItem[]): void {
    for (const [id, view] of this.fallenViews) {
      if (fallen.some((item) => item.id === id)) continue;
      view.root.removeFromParent();
      this.fallenViews.delete(id);
    }
    for (const item of fallen) {
      let view = this.fallenViews.get(item.id);
      if (!view) {
        if (!this.network.has(item.segmentId)) continue;
        const root = createProductMesh(item.productId, this.models);
        root.scale.setScalar(FALLEN.scale);
        const at = poseOnPath(this.network.path(item.segmentId), item.s, item.lateral).position;
        root.position.set(at.x, this.groundHeight, at.z);
        this.scene.add(root);
        view = { root, age: 0 };
        this.fallenViews.set(item.id, view);
      }
      view.age += dt;
      const t = Math.min(1, view.age / FALLEN.dropDuration);
      const drop = (1 - t) * (1 - t) * FALLEN.dropHeight + Math.abs(Math.sin(t * Math.PI * 2)) * (1 - t) * FALLEN.bounce;
      view.root.position.y = this.groundHeight + drop + FALLEN.bob * Math.sin((view.age / FALLEN.bobPeriod) * Math.PI * 2);
      view.root.rotation.y += FALLEN.spin * dt;
    }
  }

  /** Frees every GPU resource of this world (called when another mission's world replaces it). */
  dispose(): void {
    for (const piece of [...this.pieces.values(), ...this.sinking.map((m) => m.view)]) piece.dispose();
    this.pieces.clear();
    this.sinking.length = 0;
    this.rising.length = 0;
    // Model geometries belong to the model library and stay loaded for the next world.
    for (const root of [this.vehicle.root, this.shop.root]) root.removeFromParent();
    this.keeper.dispose();
    for (const view of this.fallenViews.values()) view.root.removeFromParent();
    this.fallenViews.clear();
    this.shop.dispose();
    this.vehicle.dispose();
    this.ground.geometry.dispose();
    this.materials.dispose();
    this.scene.remove(this.ground);
  }

  // ---- Road pieces -----------------------------------------------------------------------------

  /** Builds views for new pieces and retires the ones the game removed. */
  private syncPieces(vehicleSegment: string): void {
    if (this.network.version === this.networkVersion) return;
    this.networkVersion = this.network.version;

    for (const [id, piece] of this.pieces) {
      if (!this.network.has(id) || this.network.segment(id) !== piece.def) {
        this.pieces.delete(id);
        this.retire(piece);
      }
    }
    const added = this.network.segmentIds.filter((id) => !this.pieces.has(id));
    // A brand new road under the vehicle (start or replay): everything is simply there.
    const instant = added.includes(vehicleSegment);
    if (instant) for (const moving of this.sinking.splice(0)) moving.view.dispose();
    for (const id of added) {
      const piece = this.build(id);
      this.pieces.set(id, piece);
      this.scene.add(piece.root);
      if (!instant) {
        piece.setLift(-WORLD.sinkDepth);
        this.rising.push({ view: piece, time: 0 });
      }
      if (piece.def.end.kind === 'destination') this.placeShop(id);
    }
  }

  private build(id: string): PieceView {
    const def = this.network.segment(id);
    const path = this.network.path(id);
    const start = path.pointAt(0);
    const siblings = this.network.segmentIds
      .filter((other) => other !== id && distance(this.network.path(other).pointAt(0), start) < 0.5)
      .flatMap((other) => samples(this.network.path(other)));
    return new PieceView(
      def,
      path,
      {
        vehicle: this.mission.vehicle,
        signStyle: this.signStyle,
        quality: this.quality,
        siblings,
        depot: distance(start, { x: 0, z: 0 }) < 0.01,
        stationStopMargin: GAMEPLAY.arrivalStopMargin,
      },
      this.materials,
      this.models,
    );
  }

  /**
   * Now and then, one creature near the vehicle makes a small idle move: the world feels alive,
   * yet never more than one decorative animation at a time (GDD §5.3, §31).
   */
  private updateIdleLife(dt: number, vehicle: Vec2): void {
    this.idleTimer -= dt;
    if (this.idleTimer > 0) return;
    this.idleTimer = WORLD.life.idleEvery;
    const near = [...this.pieces.values()].flatMap((piece) => piece.creatures).concat(this.keeper.root.parent ? [this.keeper] : []);
    const candidates = near.filter((creature) => {
      creature.root.getWorldPosition(WORLD_POSITION);
      return distance({ x: WORLD_POSITION.x, z: WORLD_POSITION.z }, vehicle) < WORLD.life.idleRadius;
    });
    if (candidates.some((creature) => creature.busy) || candidates.length === 0) return;
    candidates[Math.floor(Math.random() * candidates.length)]!.idle();
  }

  private retire(piece: PieceView): void {
    const rising = this.rising.findIndex((m) => m.view === piece);
    if (rising >= 0) this.rising.splice(rising, 1);
    this.sinking.push({ view: piece, time: 0 });
  }

  /** Slow, eased rise and sink (≥ 400 ms, GDD §31). */
  private animatePieces(dt: number): void {
    const ease = (t: number): number => t * t * (3 - 2 * t);
    for (const list of [this.rising, this.sinking]) {
      for (let i = list.length - 1; i >= 0; i--) {
        const moving = list[i]!;
        moving.time = Math.min(WORLD.sinkDuration, moving.time + dt);
        const t = ease(moving.time / WORLD.sinkDuration);
        const done = moving.time >= WORLD.sinkDuration;
        if (list === this.rising) {
          moving.view.setLift(-WORLD.sinkDepth * (1 - t));
          if (done) list.splice(i, 1);
        } else {
          moving.view.setLift(-WORLD.sinkDepth * t);
          if (done) {
            moving.view.dispose();
            list.splice(i, 1);
          }
        }
      }
    }
  }

  /** The shop and its keeper stand at the newest destination, and rise and sink with it. */
  private placeShop(id: string): void {
    this.destination = id;
    const piece = this.pieces.get(id)!;
    const path = this.network.path(id);
    piece.root.add(this.shop.root, this.keeper.root);
    this.keeper.root.position.y = 0;
    if (this.mission.vehicle === 'train') {
      // The track runs on past the station, so the shop stands beside it.
      const centre = stationCentre(path, GAMEPLAY.arrivalStopMargin);
      place(this.shop.root, sideways(centre, STATION_SHOP_SIDE), FACE_TRACK_FROM_LEFT);
      place(this.keeper.root, sideways(poseOnPath(path, path.length - GAMEPLAY.arrivalStopMargin), STATION_KEEPER_SIDE), FACE_TRACK_FROM_LEFT);
      this.keeper.root.position.y = PLATFORM_HEIGHT;
    } else {
      // The road ends in front of the shop, the keeper waits beside the counter.
      const arrival = poseOnPath(path, path.length);
      place(this.shop.root, ahead(arrival, SHOP_SETBACK), Math.PI);
      place(this.keeper.root, sideways(ahead(arrival, 2.4), 3.4), Math.PI);
    }
  }

  // ---- Vehicle ---------------------------------------------------------------------------------

  /**
   * Vehicle pose drawn between the last two simulation steps (fixed timestep): smooth movement
   * whatever the screen refresh rate. Works across segment changes, since it blends world poses.
   */
  private interpolatedPose(model: WorldModel): Pose {
    const current = this.poseOf(model);
    if (!this.network.has(model.previous.segmentId)) return current;
    const previous = this.poseOf(model.previous);
    if (distance(previous.position, current.position) > MAX_INTERPOLATED_JUMP) return current;
    const turn = Math.atan2(Math.sin(current.heading - previous.heading), Math.cos(current.heading - previous.heading));
    return { position: lerp(previous.position, current.position, model.alpha), heading: previous.heading + turn * model.alpha };
  }

  private poseOf(vehicle: VehicleState): Pose {
    const path = this.network.path(vehicle.segmentId);
    return poseOnPath(path, Math.min(vehicle.drive.s, path.length), vehicle.drive.lateral);
  }
}

const WORLD_POSITION = new Vector3();

/** Centre line points of a path, every metre. */
function samples(path: { length: number; pointAt(s: number): Vec2 }): Vec2[] {
  const points: Vec2[] = [];
  for (let s = 0; s <= path.length; s += 1) points.push(path.pointAt(s));
  return points;
}

/**
 * Flat ground disc around the vehicle, with rings closer together near the centre: the curved
 * drawing bends it smoothly where the child looks, and coarsely far away where nobody sees it.
 */
function groundGeometry() {
  const geometry = new RingGeometry(0, 1, GROUND_SEGMENTS, GROUND_RINGS).rotateX(-Math.PI / 2);
  const position = geometry.attributes.position!;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const r = Math.hypot(x, z);
    if (r === 0) continue;
    const scaled = WORLD.groundRadius * Math.pow(r, 1.6);
    position.setXYZ(i, (x / r) * scaled, 0, (z / r) * scaled);
  }
  geometry.computeVertexNormals();
  return geometry;
}
