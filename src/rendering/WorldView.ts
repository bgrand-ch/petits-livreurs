import type { EffectId } from '../config/audio';
import { Group, Mesh, RingGeometry, Vector3, type Scene } from 'three';
import { GAMEPLAY } from '../config/gameplay';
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
import type { LandmarkShow } from '../game/mission/MissionRunner';
import { successors, type RoadNetwork, type SegmentEnd, type Side, type Surface } from '../game/navigation/RoadNetwork';
import { PLATFORM_HEIGHT, PLATFORM_WIDTH, ShopView } from './buildings';
import { CameraController, type CameraMode } from './CameraController';
import { setCurveCentre } from './curvedWorld';
import { MaterialLibrary } from './materials';
import { ahead, FACE_TRACK_FROM_LEFT, PieceView, PLATFORM_SIDE, place, RAIL_TOP, ROAD_HEIGHT, sideways, stationCentre } from './PieceView';
import { CreatureView } from './CreatureView';
import { VillageView } from './VillageView';
import { Splash } from './Splash';
import { HonkWaves } from './HonkWaves';
import { ConfettiBurst } from './ConfettiBurst';
import type { VillageDecoration } from '../game/progression/village';
import type { LetterProgress } from '../game/progression/learning';
import type { Ambiance } from '../config/models';
import { updateWater } from './water';
import { meadowMaterial } from './ground';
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
  /** The road chosen at the coming fork, if any: its board rises like a selected tile. */
  readonly chosenBranch: Side | null;
  /** Fork board to pulse gently, if any (GDD §3.5). */
  readonly signHint: Side | null;
  /** Colour chosen in the journal for the vehicle. */
  readonly vehicleColour: string;
  /** Character of the sticker chosen for the vehicle roof (a little mascot), if any. */
  readonly roofMascot: KeeperId | null;
  /** Village decorations earned so far, shown around the depot. */
  readonly village: readonly VillageDecoration[];
  /** This play's ambiance: in winter the meadow and the hills turn white with snow. */
  readonly ambiance: Ambiance;
  /** The landmark show in progress (level crossing, car wash), if any. */
  readonly show: LandmarkShow | null;
  /** The client being driven to (index in the world's clients), or null on a tour before the choice. */
  readonly stop: number | null;
  /** Wave progress of a friendly animal, null when still (appendix A4). */
  readonly animalProgress: (id: string) => number | null;
  /** Items lying on the road after falling off the truck. */
  readonly fallen: readonly FallenItem[];
  /** Bumps taken so far: each new one bounces the truck. */
  readonly bumpCount: number;
  /** Items fallen off so far, and the last one: each new one tumbles off the truck. */
  readonly dropCount: number;
  readonly lastDrop: ProductId | null;
  /** Time on the grass, as a share of the time before an item falls (≥ 1: it may fall). */
  readonly offRoadWarning: number;
  /** Puddles driven through: a few drops splash on each new one. */
  readonly splashCount: number;
  /** Items picked up from the road so far: each one flies into the vehicle. */
  readonly catchCount: number;
  /** Horn sounds so far: little sound waves leave the vehicle on each new one. */
  readonly honkCount: number;
  /** New friends met so far, and where the last one stands: confetti there on each new one. */
  readonly friendBurst: { readonly count: number; readonly at: Vec2 | null };
}

/** The truck goes down from the raised road onto the grass over this lateral distance. */
const ROAD_EDGE_SOFTNESS = 0.6;
/**
 * A funny bump (user request "bosses rigolotes"): a damped double bounce with cartoon squash and
 * stretch, the cargo hopping a moment later. Soft and short: fun, never a shake.
 */
const BUMP = { height: 0.32, duration: 1.1, hops: 2.5, damping: 3.2, squash: 0.08, cargoHop: 0.22, cargoLag: 0.08 };
/**
 * On the grass (user feedback): little irregular jolts, like a bumpy meadow, so the child feels
 * "this is not the road". The cargo jiggles more and more as an item is about to fall. Small and
 * quick: a tremble, never a shake.
 */
const RUMBLE = { height: 0.045, frequencies: [7.3, 11.9, 4.1], roll: 0.06, jitterRoll: 0.025, cargo: 0.05, cargoWarning: 0.09 };
/**
 * An item falling off (user request): it jumps off the back of the truck with a spin, lands on the
 * grass, shrinks away; then it pops up ahead on the road, where the child can pick it up.
 */
const TUMBLE = { start: 1.1, back: 2.2, side: 1.2, up: 2.6, gravity: 9, duration: 0.9, shrinkFrom: 0.6, spin: 7 };
/**
 * An item picked up from the road flies into the vehicle (the same "into the cargo" move as on the
 * loading screen): a soft arc onto the bed, shrinking to its cargo size (s, m).
 */
const CATCH = { duration: 0.45, arc: 1.2, bed: 0.8, endScale: 0.55 };
/** The vehicle lifts its nose a little when speeding up, dips it when slowing down (rad per m/s², eased). */
const PITCH = { gain: 0.022, max: 0.05, response: 5 };
/** Cargo leaning in turns (GDD §8.3): a hint to slow down, never a fall by itself. */
const SWAY = { gain: 0.035, max: 0.14, response: 4 };
const FALLEN = { scale: 1.6, dropHeight: 1.4, bounce: 0.25, dropDuration: 0.8, bob: 0.06, bobPeriod: 2.4, spin: 0.6, appearDelay: 0.7 };

/** Farther than this between two steps is a restart or a new mission: no interpolation. */
const MAX_INTERPOLATED_JUMP = 1;
const SHOP_SETBACK = 5.2;
/** At a station or beside a tour's road, the shop's furniture keeps this far from the platform or the road (m). */
const SHOP_FURNITURE_GAP = 0.6;
/** Half the width of the van: on the verge, its side reaches this far beyond the verge lane (m). */
const TRUCK_HALF_WIDTH = 0.8;
const STATION_KEEPER_SIDE = -2.6;
/** On a tour, the keeper of the first shop waits on the verge, beside the van. */
const ROADSIDE_KEEPER_SIDE = -3.2;
const GROUND_RINGS = 28;
const GROUND_SEGMENTS = 72;

/** A client of the trip: its mission, shop and keeper, and the road piece its shop stands at. */
interface Client {
  readonly mission: MissionDef;
  readonly shop: ShopView;
  readonly keeper: CreatureView;
  destination: string | null;
}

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
  /** Each client of the trip with its shop and keeper (two on a tour). */
  private readonly clients: readonly Client[];
  /** The keeper enjoying the delivery once it is complete. */
  /** The village around the depot, prettier with each mission completed. */
  private readonly village: VillageView;
  private readonly splash: Splash;
  private readonly honkWaves = new HonkWaves();
  private readonly confetti = new ConfettiBurst();
  private burstsSeen = 0;
  private honksSeen = 0;
  private ambiance: Ambiance = 'summer';
  /** The meadow under the whole world: soft patches and grain (its own material). */
  private readonly meadow = meadowMaterial(PALETTE.ground);
  private splashesSeen = 0;
  /** Time until the world may start one small idle move of a creature (one at a time, GDD §5.3). */
  private idleTimer: number = WORLD.life.idleEvery;
  private networkVersion = -1;
  /** The client whose shop the vehicle is at, or was last at (its keeper waves and enjoys). */
  private host = 0;
  private vehicleColour = '';
  private previousState: GameStateId | null = null;
  private focusPoint: Vec2 = { x: 0, z: 0 };
  private readonly fallenViews = new Map<number, { root: Group; age: number }>();
  private bumpsSeen = 0;
  private dropsSeen = 0;
  private readonly tumbles: { root: Group; age: number; velocity: Vector3 }[] = [];
  /** Items picked up, flying into the vehicle. */
  private readonly catches: { root: Group; age: number; from: Vector3 }[] = [];
  private catchesSeen = 0;
  private bumpTime = Infinity;
  private motionTime = 0;
  private lastHeading = 0;
  private cargoTilt = 0;
  private lastSpeed = 0;
  private pitch = 0;

  constructor(
    private readonly scene: Scene,
    private readonly stops: readonly MissionDef[],
    private readonly letters: LetterProgress | null,
    private readonly network: RoadNetwork,
    private readonly quality: QualityProfile,
    aspect: number,
    private readonly models: ModelSource,
    private readonly playEffect: (effect: EffectId) => void,
  ) {
    this.camera = new CameraController(aspect);
    this.village = new VillageView(models, this.materials);
    scene.add(this.village.root);
    this.splash = new Splash(this.materials.get(PALETTE.water));
    scene.add(this.splash.root, this.honkWaves.root, this.confetti.root);
    const train = this.vehicleId === 'train';
    this.vehicle = train ? new TrainView(models) : new TruckView(models);
    this.groundHeight = train ? RAIL_TOP : ROAD_HEIGHT;
    this.clients = stops.map((mission) => ({
      mission,
      shop: new ShopView(mission.shop, letters, this.materials, models),
      keeper: new CreatureView(KEEPER_MODELS[SHOPS[mission.shop].keeper], models),
      destination: null,
    }));
    this.ground = new Mesh(groundGeometry(), this.meadow);
    this.ground.receiveShadow = true;
    scene.add(this.ground, this.vehicle.root);
  }

  private get vehicleId(): MissionDef['vehicle'] {
    return this.stops[0]!.vehicle;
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
    this.syncTumbles(dt, model);
    this.syncFallen(dt, model.fallen, model.catchCount);
    this.vehicle.setCargo(model.cargo);
    if (model.vehicleColour !== this.vehicleColour) {
      this.vehicleColour = model.vehicleColour;
      this.vehicle.setColour(model.vehicleColour);
    }
    updateWater(dt);
    this.village.set(model.village);
    if (model.ambiance !== this.ambiance) this.setAmbiance(model.ambiance);
    this.village.update(dt);
    if (model.honkCount !== this.honksSeen) {
      this.honksSeen = model.honkCount;
      if (model.honkCount > 0) this.honkWaves.start();
    }
    this.honkWaves.update(dt, pose);
    if (model.friendBurst.count !== this.burstsSeen) {
      this.burstsSeen = model.friendBurst.count;
      if (model.friendBurst.at) this.confetti.start(model.friendBurst.at);
    }
    this.confetti.update(dt);
    if (model.splashCount !== this.splashesSeen) {
      this.splashesSeen = model.splashCount;
      if (model.splashCount > 0) this.splash.start(pose);
    }
    this.splash.update(dt);
    this.vehicle.setRoofMascot(model.roofMascot);
    this.vehicle.animate(dt);
    // Each shop shows on its counter what it received (a tour has two shops).
    for (const client of this.clients) {
      // The goods fly from the vehicle's bed (a little above its centre) onto the counter.
      client.shop.setDelivered(model.delivered.filter((id) => client.mission.goods.includes(id)), UNLOAD_FROM.copy(this.vehicle.root.position).setY(this.vehicle.root.position.y + CATCH.bed));
      client.shop.update(dt);
    }
    if (model.stop !== null && (model.state === 'ARRIVAL' || model.state === 'DELIVERY' || model.state === 'MISSION_COMPLETE')) this.host = model.stop;
    const host = this.clients[this.host]!;

    // Departure: first admire the vehicle from its side, then the camera glides behind it.
    if (model.state === 'DRIVING' && this.previousState === 'LOADING') this.camera.startIntro();
    if (model.state !== this.previousState) {
      if (model.state === 'ARRIVAL') host.keeper.wave(); // Welcome on arrival (GDD §13.1).
      if (model.state === 'DRIVING' && this.previousState === 'DELIVERY') host.keeper.wave(); // A tour: goodbye, see you!
      if (model.state === 'MISSION_COMPLETE') this.vehicle.cheer(); // the roof mascot is happy too
      // Everything lies on the counter: the keeper hops for joy (user feedback: no eating or playing scene).
      if (model.state === 'MISSION_COMPLETE') host.keeper.wave();
    }
    this.previousState = model.state;
    for (const client of this.clients) {
      client.keeper.update(dt, model.segmentId === client.destination ? pose.position : null);
    }

    for (const [id, piece] of this.pieces) {
      piece.updateSign(dt, id === model.segmentId ? model.signHint : null, id === model.segmentId ? model.chosenBranch : null);
      piece.updateLife(dt, model.animalProgress, pose.position, model.show);
    }
    // The village belongs to the depot: shown while the start road is there, never under a later road.
    this.village.root.visible = [...this.pieces.values()].some((piece) => piece.isDepot);
    this.updateIdleLife(dt, pose.position);
    this.camera.update(dt, model.cameraMode, pose, model.drive.yaw, model.drive.speed);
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
      this.vehicle.cheer(); // the roof mascot hops with a start
    }
    this.bumpTime += dt;
    const hop = (t: number): number => (t >= 0 && t < BUMP.duration ? Math.exp(-BUMP.damping * t) * Math.abs(Math.sin((Math.PI * BUMP.hops * t) / BUMP.duration)) : 0);
    let bounce = BUMP.height * hop(this.bumpTime);
    // Flattened as it lands, stretched at the top of each hop.
    const squash = this.bumpTime < BUMP.duration ? -BUMP.squash * Math.exp(-BUMP.damping * this.bumpTime) * Math.cos((2 * Math.PI * BUMP.hops * this.bumpTime) / BUMP.duration) : 0;
    const onGrass = 1 - this.roadContact(model);
    // Irregular little jolts on the grass: a few quick waves summed, only their upper halves.
    const moving = Math.min(1, model.drive.speed / DRIVING.cruiseSpeed);
    const wave = (k: number): number => Math.sin(this.motionTime * Math.PI * 2 * RUMBLE.frequencies[k]!);
    const jolt = Math.max(0, wave(0) * 0.5 + wave(1) * 0.3 + wave(2) * 0.4);
    bounce += onGrass * moving * RUMBLE.height * jolt;
    let roll = Math.sign(model.drive.lateral) * RUMBLE.roll * (1 - Math.abs(onGrass * 2 - 1)); // Leans while crossing the edge.
    roll += onGrass * moving * RUMBLE.jitterRoll * wave(1);
    // The cargo jiggles on the grass, more and more as an item is about to fall.
    const warning = Math.min(1, Math.max(0, model.offRoadWarning));
    let cargoHop = BUMP.cargoHop * hop(this.bumpTime - BUMP.cargoLag);
    cargoHop += onGrass * moving * (RUMBLE.cargo + RUMBLE.cargoWarning * warning * warning) * Math.max(0, wave(0) * wave(2));

    const turn = dt > 0 ? Math.atan2(Math.sin(pose.heading - this.lastHeading), Math.cos(pose.heading - this.lastHeading)) / dt : 0;
    this.lastHeading = pose.heading;
    const target = Math.max(-SWAY.max, Math.min(SWAY.max, turn * model.drive.speed * SWAY.gain));
    this.cargoTilt += (target - this.cargoTilt) * Math.min(1, dt * SWAY.response);
    // Nose up when speeding up, down when slowing: the child feels the acceleration.
    const acceleration = dt > 0 ? (model.drive.speed - this.lastSpeed) / dt : 0;
    this.lastSpeed = model.drive.speed;
    const wantedPitch = Math.max(-PITCH.max, Math.min(PITCH.max, -acceleration * PITCH.gain));
    this.pitch += (wantedPitch - this.pitch) * Math.min(1, dt * PITCH.response);
    return { bounce, roll, cargoTilt: this.cargoTilt, squash, cargoHop, pitch: this.pitch };
  }

  /** A new item off the truck: it jumps off the back with a spin, lands and shrinks away. */
  private syncTumbles(dt: number, model: WorldModel): void {
    if (model.dropCount !== this.dropsSeen) {
      this.dropsSeen = model.dropCount;
      if (model.lastDrop && model.dropCount > 0) {
        const root = createProductMesh(model.lastDrop, this.models);
        root.scale.setScalar(FALLEN.scale);
        const at = this.vehicle.root.position;
        const heading = this.vehicle.root.rotation.y;
        root.position.set(at.x, at.y + TUMBLE.start, at.z);
        // Backwards and a little to one side of the truck.
        const side = model.dropCount % 2 === 0 ? -1 : 1;
        const velocity = new Vector3(-Math.sin(heading) * TUMBLE.back + Math.cos(heading) * TUMBLE.side * side, TUMBLE.up, -Math.cos(heading) * TUMBLE.back - Math.sin(heading) * TUMBLE.side * side);
        this.scene.add(root);
        this.tumbles.push({ root, age: 0, velocity });
      }
    }
    for (const tumble of [...this.tumbles]) {
      tumble.age += dt;
      tumble.velocity.y -= TUMBLE.gravity * dt;
      tumble.root.position.addScaledVector(tumble.velocity, dt);
      if (tumble.root.position.y <= this.groundHeight) {
        tumble.root.position.y = this.groundHeight;
        tumble.velocity.set(0, 0, 0);
      }
      tumble.root.rotation.x += TUMBLE.spin * dt * (tumble.velocity.lengthSq() > 0 ? 1 : 0);
      const fade = Math.max(0, (tumble.age - TUMBLE.shrinkFrom) / (TUMBLE.duration - TUMBLE.shrinkFrom));
      tumble.root.scale.setScalar(FALLEN.scale * Math.max(0.001, 1 - fade));
      if (tumble.age >= TUMBLE.duration) {
        tumble.root.removeFromParent();
        this.tumbles.splice(this.tumbles.indexOf(tumble), 1);
      }
    }
  }

  /**
   * Fallen items lie on the road: after the tumble they pop up ahead with a little bounce, then
   * turn slowly to be seen.
   */
  private syncFallen(dt: number, fallen: readonly FallenItem[], catchCount: number): void {
    const caught = catchCount !== this.catchesSeen;
    this.catchesSeen = catchCount;
    for (const [id, view] of this.fallenViews) {
      if (fallen.some((item) => item.id === id)) continue;
      this.fallenViews.delete(id);
      // Picked up: it flies into the vehicle; passed by: it simply goes (it shows up again farther on).
      if (caught) this.catches.push({ root: view.root, age: 0, from: view.root.position.clone() });
      else view.root.removeFromParent();
    }
    const target = this.vehicle.root.position;
    for (const flight of [...this.catches]) {
      flight.age += dt;
      const t = Math.min(1, flight.age / CATCH.duration);
      const eased = t * t * (3 - 2 * t);
      flight.root.position.set(
        flight.from.x + (target.x - flight.from.x) * eased,
        flight.from.y + (target.y + CATCH.bed - flight.from.y) * eased + CATCH.arc * Math.sin(Math.PI * t),
        flight.from.z + (target.z - flight.from.z) * eased,
      );
      flight.root.scale.setScalar(FALLEN.scale * (1 + (CATCH.endScale - 1) * eased));
      if (t >= 1) {
        flight.root.removeFromParent();
        this.catches.splice(this.catches.indexOf(flight), 1);
      }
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
        view = { root, age: -FALLEN.appearDelay };
        this.fallenViews.set(item.id, view);
      }
      view.age += dt;
      view.root.visible = view.age >= 0;
      // It pops up from nothing (it grows in), then drops onto the road with a little bounce.
      const grow = Math.min(1, Math.max(0, view.age) / (FALLEN.dropDuration * 0.5));
      view.root.scale.setScalar(FALLEN.scale * Math.max(0.001, grow));
      const t = Math.min(1, Math.max(0, view.age) / FALLEN.dropDuration);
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
    this.vehicle.root.removeFromParent();
    for (const client of this.clients) client.shop.root.removeFromParent();
    this.village.dispose();
    this.splash.dispose();
    this.honkWaves.dispose();
    this.confetti.dispose();
    for (const client of this.clients) client.keeper.dispose();
    for (const view of this.fallenViews.values()) view.root.removeFromParent();
    this.fallenViews.clear();
    for (const tumble of this.tumbles) tumble.root.removeFromParent();
    for (const flight of this.catches) flight.root.removeFromParent();
    this.tumbles.length = 0;
    for (const client of this.clients) client.shop.dispose();
    this.vehicle.dispose();
    this.ground.geometry.dispose();
    this.meadow.dispose();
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
      if (piece.def.end.kind === 'destination') this.placeShop(id, piece.def.end);
    }
  }

  /** Surface of the road that leads into piece `id` (its predecessor), if known. */
  private previousSurface(id: string): Surface | null {
    const before = this.network.segmentIds.map((other) => this.network.segment(other)).find((segment) => successors(segment).includes(id));
    return before ? (before.surface ?? 'asphalt') : null;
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
        vehicle: this.vehicleId,
        letters: this.letters,
        quality: this.quality,
        siblings,
        depot: distance(start, { x: 0, z: 0 }) < 0.01,
        stationStopMargin: GAMEPLAY.arrivalStopMargin,
        previousSurface: this.previousSurface(id),
      },
      this.materials,
      this.models,
      this.playEffect,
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
    const keepers = this.clients.map((client) => client.keeper).filter((keeper) => keeper.root.parent !== null);
    const near = [...this.pieces.values()].flatMap((piece) => piece.creatures).concat(keepers);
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

  /** Winter covers the meadow and the little hills with snow; the other seasons keep them green. */
  private setAmbiance(ambiance: Ambiance): void {
    this.ambiance = ambiance;
    const winter = ambiance === 'winter';
    this.meadow.color.set(winter ? PALETTE.snowGround : PALETTE.ground);
    this.materials.get(PALETTE.hillGrass).color.set(winter ? PALETTE.snowHill : PALETTE.hillGrass);
  }

  /** A client's shop and keeper stand at its destination, and rise and sink with it. */
  private placeShop(id: string, end: Extract<SegmentEnd, { kind: 'destination' }>): void {
    const client = this.clients.find((candidate) => candidate.mission.destinationSign === end.sign) ?? this.clients[0]!;
    client.destination = id;
    const piece = this.pieces.get(id)!;
    const path = this.network.path(id);
    const { shop, keeper } = client;
    piece.root.add(shop.root, keeper.root);
    keeper.root.position.y = 0;
    if (this.vehicleId === 'train' || end.onward) {
      // The track (or a tour's road) runs on past the stop, so the shop stands beside it.
      const centre = stationCentre(path, GAMEPLAY.arrivalStopMargin);
      // The counter and the display stand on the ground behind the platform (or the verge), never in it.
      const edge = this.vehicleId === 'train' ? PLATFORM_SIDE - PLATFORM_WIDTH / 2 : -(DRIVING.vergeLateral + TRUCK_HALF_WIDTH);
      place(shop.root, sideways(centre, edge - SHOP_FURNITURE_GAP - shop.frontReach), FACE_TRACK_FROM_LEFT);
      place(keeper.root, sideways(poseOnPath(path, path.length - GAMEPLAY.arrivalStopMargin), this.vehicleId === 'train' ? STATION_KEEPER_SIDE : ROADSIDE_KEEPER_SIDE), FACE_TRACK_FROM_LEFT);
      if (this.vehicleId === 'train') keeper.root.position.y = PLATFORM_HEIGHT;
    } else {
      // The road ends in front of the shop, the keeper waits beside the counter.
      const arrival = poseOnPath(path, path.length);
      place(shop.root, ahead(arrival, SHOP_SETBACK), Math.PI);
      place(keeper.root, sideways(ahead(arrival, 2.4), 3.4), Math.PI);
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
const UNLOAD_FROM = new Vector3();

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
