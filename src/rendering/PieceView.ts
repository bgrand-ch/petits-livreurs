import { ANIMAL_VOICES, type EffectId } from '../config/audio';
import { curved } from './curvedWorld';
import { BoxGeometry, Color, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Quaternion, RingGeometry, Vector3, type BufferGeometry } from 'three';
import type { VehicleId } from '../config/driving';
import { DRIVING } from '../config/driving';
import type { LetterProgress } from '../game/progression/learning';
import { PALETTE } from '../config/palette';
import type { QualityProfile } from '../config/quality';
import { poseOnPath, type Pose } from '../game/driving/pose';
import type { RoadPath } from '../game/driving/RoadPath';
import { headingOf, type Vec2 } from '../game/driving/vec2';
import type { SceneryItem } from '../game/mission/Mission';
import type { LandmarkShow } from '../game/mission/MissionRunner';
import type { SegmentDef, Side, Surface } from '../game/navigation/RoadNetwork';
import { animalId } from '../game/scenery/AnimalReactions';
import { ANIMAL_MODELS, DECOR_MODELS, HOUSE_MODELS, MARKER_MODELS, TREE_MODELS, type ModelSpec } from '../config/models';
import { WORLD } from '../config/world';
import { distance } from '../game/driving/vec2';
import { createDepot, createHouse, createPlatform, PLATFORM_HEIGHT } from './buildings';
import { ChimneySmoke, chimneyTop, Spin, Sway } from './microLife';
import { buildPatch } from './patches';
import { SurpriseView } from './SurpriseView';
import type { AnimalSpecies } from '../game/mission/Mission';
import { CreatureView } from './CreatureView';
import type { ModelSource } from './ModelLibrary';
import type { MaterialLibrary } from './materials';
import { buildHazard, buildLandmark, type Built } from './landmarks';
import { clearRanges, extrudeAlongPath } from './roadMesh';
import { signPanelWidth, SignView } from './SignView';

/** Height of the raised toy-track road surface. */
export const ROAD_HEIGHT = 0.12;
/**
 * Markings sit this bit above (or below) the road top, so they never flicker into it. Wide enough
 * for the depth buffer far away (at a fork, one branch's dirt edge runs under the other's road).
 */
const MARK_LIFT = 0.01;
/** The paved arrival square lies this much above the road top, clear of every road mark. */
const PLAZA_LIFT = 2 * MARK_LIFT;
const EDGE_LINE_WIDTH = 0.18;
const EDGE_LINE_INSET = 0.25;
const DIRT_EDGE_WIDTH = 0.5;
/** Round yard at the end of the road, in front of the shop (the road never just stops). */
const SHOP_YARD_RADIUS = 4.2;
/** Spacing between the rings of a round road end (it must bend with the round world). */
const CAP_RING_SPACING = 0.6;
const SURFACE_COLOURS: Readonly<Record<Surface, string>> = { asphalt: PALETTE.road, dirt: PALETTE.roadDirt };
/**
 * Where the surface changes, the new one blends in over this length at the piece start (m), and its
 * edge marks begin once the blend is well under way (user feedback: the change was too abrupt).
 */
const SURFACE_BLEND = { length: 6, edgesFrom: 3.5 };

// Toy railway (GDD §8.4): ballast bed, two rails, wooden sleepers.
const BALLAST_WIDTH = 2.2;
const BALLAST_HEIGHT = 0.15;
const RAIL_GAUGE = 1;
const RAIL_WIDTH = 0.1;
/** Height of the rail tops: the train wheels rest here. */
export const RAIL_TOP = 0.27;
const SLEEPER_SPACING = 0.8;

/**
 * The fork sign stands on the right, just past the fork point: still in view when the vehicle
 * waits at the fork, and clear of the right-hand road, which only starts turning further on.
 */
const SIGN_PAST_FORK = 2;
const SIGN_SIDE_CLEARANCE = 1.1;
/** The depot stands beside the start, never behind it: the follow camera would sit inside it. */
const DEPOT_SIDE_OFFSET = -6.5;
const DEPOT_BACK_OFFSET = -1;
// Train station beside the track (left side), centred on the stopped train.
const STATION_CENTRE_BACK = 3;
const PLATFORM_LENGTH = 9;
export const PLATFORM_SIDE = -2.2;
/** The train's start station: track behind the train to a buffer stop, platform alongside. */
const STATION = { trackBehind: 8, platformAhead: -2, propsSide: 0.4, buffer: { width: 1.6, height: 0.7, depth: 0.4 } };
/**
 * Start and arrival markers: banners each side of the road (or of track and platform), lanterns.
 * Road banners stand beyond the verge the truck may roll on: 2.8 m + half its width.
 */
const MARKERS = { roadSides: [-4.2, 4.2], trainSides: [-2.6, 4.2], startAhead: 3, poleHeight: 3, clothDrop: 0.8, lanternAhead: 1.2, lanternSide: 1.1 };
/** Turn that makes local +Z face the track from its left side (and local X run along it). */
export const FACE_TRACK_FROM_LEFT = -Math.PI / 2;

export interface PieceOptions {
  readonly vehicle: VehicleId;
  /** Letters shown on the signs (level 5+), or null for pictures only. */
  readonly letters: LetterProgress | null;
  readonly quality: QualityProfile;
  /** Centre lines of the other branches leaving from the same fork (curbs keep off them). */
  readonly siblings: readonly Vec2[];
  /** The depot stands at the start of this piece. */
  readonly depot: boolean;
  /** Where the train stops before the end of its station piece. */
  readonly stationStopMargin: number;
  /** Surface of the road leading into this piece, if any: a different one blends in softly. */
  readonly previousSurface: Surface | null;
}

/**
 * One generated piece of road (small planet world) with everything on it: road and curbs or
 * railway, trees, houses, friendly animals, the fork sign and the station platform. It rises
 * from the ground when it appears far ahead and sinks back when the vehicle has left it, slowly
 * (no pop, GDD §5.1). Only calm life moves here: the breeze, chimney smoke, the animals and the landmark shows.
 */
export class PieceView {
  readonly root = new Group();
  readonly sign: SignView | null = null;
  private readonly animals = new Map<string, CreatureView>();
  private readonly geometries: BufferGeometry[] = [];

  constructor(
    readonly def: SegmentDef,
    path: RoadPath,
    options: PieceOptions,
    private readonly materials: MaterialLibrary,
    private readonly models: ModelSource,
    private readonly playEffect: (effect: EffectId) => void,
  ) {
    if (options.vehicle === 'train') this.addRails(path, materials);
    // A tour's first shop stands beside the road, which goes on: no arrival square there.
    else this.addRoad(path, options.siblings, materials, def.end.kind === 'destination' && !def.end.onward, options.depot, options.previousSurface);
    for (const landmark of def.landmarks ?? []) this.addBuilt(buildLandmark(landmark, path, materials, models, options.vehicle === 'train' ? RAIL_TOP : ROAD_HEIGHT), landmark.from);
    this.addScenery(thin(def.scenery ?? [], options.quality.sceneryDensity));

    const end = def.end;
    if (end.kind === 'junction') {
      const side = DRIVING.roadWidth / 2 + SIGN_SIDE_CLEARANCE + signPanelWidth(end.branches.length) / 2;
      this.sign = new SignView(sideways(ahead(poseOnPath(path, path.length), SIGN_PAST_FORK), side), end.branches, options.letters, materials);
      this.root.add(this.sign.root);
    }
    if (end.kind === 'destination' && options.vehicle === 'train') {
      const platform = createPlatform(PLATFORM_LENGTH, materials);
      this.track(platform.geometry);
      place(platform, sideways(stationCentre(path, options.stationStopMargin), PLATFORM_SIDE), FACE_TRACK_FROM_LEFT);
      this.root.add(platform);
    }
    this.depot = options.depot;
    if (options.depot) {
      const depot = createDepot(models);
      place(depot, sideways(ahead(poseOnPath(path, 0), DEPOT_BACK_OFFSET), DEPOT_SIDE_OFFSET), -Math.PI / 2); // Front faces the road.
      this.root.add(depot);
      // The start has its own look: green banners on both sides; for the train, a real station.
      const start = poseOnPath(path, 0);
      if (options.vehicle === 'train') this.addStation(start, materials);
      const sides = options.vehicle === 'train' ? MARKERS.trainSides : MARKERS.roadSides;
      for (const side of sides) this.addBanner(sideways(ahead(start, MARKERS.startAhead), side), MARKER_MODELS.bannerGreen, materials);
    }
    // The arrival too: red banners and lanterns at the entrance of the shop's paved square.
    if (end.kind === 'destination' && options.vehicle === 'truck') {
      const entrance = ahead(poseOnPath(path, path.length), -SHOP_YARD_RADIUS);
      for (const side of MARKERS.roadSides) {
        this.addBanner(sideways(entrance, side), MARKER_MODELS.bannerRed, materials);
        const lantern = models.create(MARKER_MODELS.lantern);
        place(lantern, sideways(ahead(entrance, MARKERS.lanternAhead), side * MARKERS.lanternSide), 0);
        this.root.add(lantern);
      }
    }
  }

  /**
   * The train's start station (user request: no more starting from the grass): the track goes on
   * behind the train to a red buffer stop, beside a platform with a bench and a lantern (the depot
   * is the station building).
   */
  private addStation(start: Pose, materials: MaterialLibrary): void {
    const group = new Group();
    place(group, start, 0);
    const length = STATION.trackBehind;
    const box = (w: number, h: number, d: number, colour: string, x: number, y: number, z: number): void => {
      const mesh = new Mesh(this.track(new BoxGeometry(w, h, d)), materials.get(colour));
      mesh.position.set(x, y, z);
      mesh.receiveShadow = true;
      group.add(mesh);
    };
    box(BALLAST_WIDTH, BALLAST_HEIGHT, length, PALETTE.ballast, 0, BALLAST_HEIGHT / 2, -length / 2);
    for (const x of [-RAIL_GAUGE / 2, RAIL_GAUGE / 2]) box(RAIL_WIDTH, RAIL_TOP, length, PALETTE.rail, x, RAIL_TOP / 2, -length / 2);
    for (let z = -SLEEPER_SPACING / 2; z > -length; z -= SLEEPER_SPACING) {
      const sleeper = new Mesh(SHARED.sleeper, materials.get(PALETTE.sleeper));
      sleeper.position.z = z;
      group.add(sleeper);
    }
    box(STATION.buffer.width, STATION.buffer.height, STATION.buffer.depth, PALETTE.bufferStop, 0, STATION.buffer.height / 2, -length);
    this.root.add(group);
    // The platform alongside, with a bench and a lantern on it.
    const platform = createPlatform(PLATFORM_LENGTH, materials);
    this.track(platform.geometry);
    const centre = sideways(ahead(start, STATION.platformAhead), PLATFORM_SIDE);
    place(platform, centre, FACE_TRACK_FROM_LEFT);
    this.root.add(platform);
    for (const [model, along] of [
      [MARKER_MODELS.bench, -1.5],
      [MARKER_MODELS.lantern, 2.5],
    ] as const) {
      const object = this.models.create(model);
      place(object, ahead(sideways(centre, STATION.propsSide), along), -Math.PI / 2);
      object.position.y = PLATFORM_HEIGHT;
      this.root.add(object);
    }
  }

  /** A banner on its wooden pole, facing the road (start: green, arrival: red). */
  private addBanner(at: Pose, banner: ModelSpec, materials: MaterialLibrary): void {
    const pole = new Mesh(SHARED.bannerPole, materials.get(PALETTE.signPost));
    place(pole, at, 0);
    pole.position.y = MARKERS.poleHeight / 2;
    pole.castShadow = true;
    // The cloth is flat across X: turned a quarter, it faces the vehicle coming along the road.
    const cloth = this.models.create(banner);
    place(cloth, at, Math.PI / 2);
    cloth.position.y = MARKERS.poleHeight - MARKERS.clothDrop;
    this.root.add(pole, cloth);
  }

  /** True for the start piece, at the depot (the village stands around it). */
  get isDepot(): boolean {
    return this.depot;
  }

  /** Height offset while rising or sinking (0 = in place). */
  setLift(y: number): void {
    this.root.position.y = y;
  }

  /** Pulses the board of `hint` on this piece's fork sign, if any, and lifts the chosen board. */
  updateSign(dt: number, hint: Side | null, chosen: Side | null = null): void {
    this.sign?.update(dt, hint, chosen);
  }

  /** The creatures of this piece (for the world's calm idle moves). */
  get creatures(): CreatureView[] {
    return [...this.animals.values()];
  }

  /**
   * The piece's calm life: trees and plants lean a hair in the breeze, chimneys smoke slowly,
   * animals look at the vehicle when it passes near and wave when the game says so.
   */
  updateLife(dt: number, progressOf: (id: string) => number | null, vehicle: Vec2, show: LandmarkShow | null): void {
    this.lifeTime += dt;
    for (const sway of this.sways) sway.update(this.lifeTime);
    for (const smoke of this.smokes) smoke.update(dt);
    for (const spin of this.spins) spin.update(dt);
    for (const surprise of this.surprises) surprise.update(dt, vehicle);
    for (const { from, update } of this.landmarkUpdates) {
      const mine = show !== null && show.segmentId === this.def.id && show.from === from;
      update(dt, vehicle, mine ? show.time : null);
    }
    for (const [id, animal] of this.animals) {
      const at = animal.root.position;
      const near = distance({ x: at.x, z: at.z }, vehicle) < WORLD.life.lookRadius;
      const progress = progressOf(id);
      // It answers the horn with its own voice, once, as it starts to wave.
      if (progress !== null && !this.waving.has(id)) this.playEffect(ANIMAL_VOICES[this.species.get(id)!]);
      if (progress === null) this.waving.delete(id);
      else this.waving.add(id);
      animal.update(dt, near ? vehicle : null, progress);
    }
  }

  dispose(): void {
    this.sign?.dispose();
    this.blendMaterial?.dispose();
    for (const geometry of this.geometries) geometry.dispose();
    // Model geometries belong to the model library: only the piece's own geometries are freed.
    for (const animal of this.animals.values()) animal.dispose();
    for (const surprise of this.surprises) surprise.dispose();
    this.root.traverse((child) => {
      if (child instanceof InstancedMesh) child.dispose();
    });
    this.root.removeFromParent();
  }

  private track<T extends BufferGeometry>(geometry: T): T {
    this.geometries.push(geometry);
    return geometry;
  }

  /**
   * The truck road, in its surface (GDD §4.1, user request "de l'herbe, de la terre"): sandy
   * village road with flush edge lines, or a dirt road with darker edges. Nothing stands
   * up at the edge: the truck may roll onto the verge. Round ends: no road is ever cut off.
   */
  private addRoad(path: RoadPath, siblings: readonly Vec2[], materials: MaterialLibrary, destination: boolean, depot: boolean, previous: Surface | null): void {
    const surface = this.def.surface ?? 'asphalt';
    const blend = previous !== null && previous !== surface ? Math.min(SURFACE_BLEND.length, path.length / 2) : 0;
    const strip = (offset: number, width: number, height: number, colour: string, from = 0, to = path.length): void => {
      const mesh = new Mesh(this.track(extrudeAlongPath(path, { offset, width, height, from, to })), materials.get(colour));
      mesh.receiveShadow = true;
      this.root.add(mesh);
    };
    const base = SURFACE_COLOURS[surface];
    if (blend > 0) {
      // The previous surface fades into this one: an eased gradient along the road, no hard line.
      const before = new Color(SURFACE_COLOURS[previous!]);
      const after = new Color(base);
      const colour = new Color();
      const colourAt = (s: number): Color => {
        const t = Math.min(1, s / blend);
        return colour.copy(before).lerp(after, t * t * (3 - 2 * t));
      };
      const material = curved(new MeshLambertMaterial({ vertexColors: true }));
      this.blendMaterial = material;
      const mesh = new Mesh(this.track(extrudeAlongPath(path, { offset: 0, width: DRIVING.roadWidth, height: ROAD_HEIGHT, from: 0, to: blend, step: 0.25, colourAt })), material);
      mesh.receiveShadow = true;
      this.root.add(mesh);
      strip(0, DRIVING.roadWidth, ROAD_HEIGHT, base, blend);
    } else {
      strip(0, DRIVING.roadWidth, ROAD_HEIGHT, base);
    }
    const edgesFrom = blend > 0 ? (blend * SURFACE_BLEND.edgesFrom) / SURFACE_BLEND.length : 0;
    const half = DRIVING.roadWidth / 2;
    if (surface === 'asphalt') {
      for (const offset of [-(half - EDGE_LINE_INSET), half - EDGE_LINE_INSET]) {
        for (const [from, to] of clearRanges(path, siblings, half + EDGE_LINE_INSET, offset)) if (to > edgesFrom) strip(offset, EDGE_LINE_WIDTH, ROAD_HEIGHT + MARK_LIFT, PALETTE.curb, Math.max(from, edgesFrom), to);
      }
    } else {
      for (const offset of [-half, half]) {
        for (const [from, to] of clearRanges(path, siblings, half + DIRT_EDGE_WIDTH, offset)) if (to > edgesFrom) strip(offset, DIRT_EDGE_WIDTH, ROAD_HEIGHT - MARK_LIFT, PALETTE.roadDirtEdge, Math.max(from, edgesFrom), to);
      }
    }
    // A round end, below the road top and its edge marks (no flickering line through them): hidden under the next piece, visible where none is yet
    // (and a round yard in front of the shop). Only the depot piece needs a round start.
    if (depot) this.addCap(poseOnPath(path, 0), half, base, materials);
    // The arrival square is paved: its own ground, unlike the road.
    // It lies a little above the road and covers its end: same height as the dirt edges would
    // make them flicker through it (user feedback).
    if (destination) this.addCap(poseOnPath(path, path.length), SHOP_YARD_RADIUS, PALETTE.plaza, materials, ROAD_HEIGHT + PLAZA_LIFT);
    else this.addCap(poseOnPath(path, path.length), half, base, materials);
    for (const hazard of this.def.hazards ?? []) this.addBuilt(buildHazard(hazard, path, ROAD_HEIGHT, materials));
  }

  /**
   * A round road end: a top in rings, so it bends with the round world like the road strips do
   * (a plain disc stays flat and pokes through the next piece, flickering), and a short side.
   */
  private addCap(pose: Pose, radius: number, colour: string, materials: MaterialLibrary, height = ROAD_HEIGHT - 3 * MARK_LIFT): void {
    const rings = Math.max(2, Math.ceil(radius / CAP_RING_SPACING));
    const top = this.track(new RingGeometry(0, radius, 32, rings).rotateX(-Math.PI / 2).translate(0, height, 0));
    const side = this.track(new CylinderGeometry(radius, radius, height, 32, 1, true).translate(0, height / 2, 0));
    for (const geometry of [top, side]) {
      const mesh = new Mesh(geometry, materials.get(colour));
      mesh.position.set(pose.position.x, 0, pose.position.z);
      mesh.receiveShadow = true;
      this.root.add(mesh);
    }
  }

  private addBuilt(built: Built, from = 0): void {
    this.geometries.push(...built.geometries);
    this.root.add(built.object);
    if (built.update) this.landmarkUpdates.push({ from, update: built.update });
  }

  private addRails(path: RoadPath, materials: MaterialLibrary): void {
    const ballast = new Mesh(this.track(extrudeAlongPath(path, { offset: 0, width: BALLAST_WIDTH, height: BALLAST_HEIGHT })), materials.get(PALETTE.ballast));
    ballast.receiveShadow = true;
    this.root.add(ballast);
    for (const offset of [-RAIL_GAUGE / 2, RAIL_GAUGE / 2]) {
      const rail = new Mesh(this.track(extrudeAlongPath(path, { offset, width: RAIL_WIDTH, height: RAIL_TOP })), materials.get(PALETTE.rail));
      rail.castShadow = true;
      this.root.add(rail);
    }

    const poses: Array<{ point: Vec2; heading: number }> = [];
    for (let s = SLEEPER_SPACING / 2; s < path.length; s += SLEEPER_SPACING) poses.push({ point: path.pointAt(s), heading: headingOf(path.tangentAt(s)) });
    const sleepers = new InstancedMesh(SHARED.sleeper, materials.get(PALETTE.sleeper), poses.length);
    const matrix = new Matrix4();
    const rotation = new Quaternion();
    poses.forEach(({ point, heading }, i) => {
      matrix.compose(new Vector3(point.x, 0, point.z), rotation.setFromAxisAngle(UP, heading), UNIT);
      sleepers.setMatrixAt(i, matrix);
    });
    sleepers.receiveShadow = true;
    this.root.add(sleepers);
  }

  private readonly sways: Sway[] = [];
  private readonly smokes: ChimneySmoke[] = [];
  private readonly spins: Spin[] = [];
  private readonly surprises: SurpriseView[] = [];
  private readonly depot: boolean;
  private readonly landmarkUpdates: Array<{ from: number; update: NonNullable<Built['update']> }> = [];
  /** Vertex-coloured material of the surface blend, if this piece has one. */
  private blendMaterial: MeshLambertMaterial | null = null;
  private readonly species = new Map<string, AnimalSpecies>();
  /** Animals waving right now (each says its voice once per wave). */
  private readonly waving = new Set<string>();
  private lifeTime = 0;

  private addScenery(items: readonly SceneryItem[]): void {
    const sway = WORLD.life.sway;
    items.forEach((item, index) => {
      if (item.kind === 'animal') {
        const animal = new CreatureView(ANIMAL_MODELS[item.species], this.models);
        animal.root.position.set(item.at.x, 0, item.at.z);
        animal.root.rotation.y = item.rotation;
        this.animals.set(animalId(this.def.id, index), animal);
        this.species.set(animalId(this.def.id, index), item.species);
        this.root.add(animal.root);
        return;
      }
      if (item.kind === 'patch') {
        const patch = buildPatch(item.patch, this.models, this.sways, this.materials);
        patch.position.set(item.at.x, 0, item.at.z);
        patch.rotation.y = item.rotation;
        this.root.add(patch);
        return;
      }
      if (item.kind === 'surprise') {
        const surprise = new SurpriseView(item.surprise, item.species, this.models, this.playEffect);
        surprise.root.position.set(item.at.x, 0, item.at.z);
        surprise.root.rotation.y = item.rotation;
        this.surprises.push(surprise);
        this.root.add(surprise.root);
        return;
      }
      if (item.kind === 'house') {
        const house = createHouse(item.variant, this.models);
        const spins = Spin.find(house);
        this.spins.push(...spins);
        // A windmill turns its sails; a house may smoke from its chimney.
        const top = spins.length > 0 ? null : chimneyTop(HOUSE_MODELS[item.variant % HOUSE_MODELS.length]!.model, house);
        if (top) {
          const smoke = new ChimneySmoke(top);
          this.smokes.push(smoke);
          house.add(smoke.root);
        }
        house.position.set(item.at.x, 0, item.at.z);
        house.rotation.y = item.rotation;
        this.root.add(house);
        return;
      }
      const list = item.kind === 'tree' ? TREE_MODELS : DECOR_MODELS;
      const spec = list[item.variant % list.length]!;
      // The plant leans inside a holder turned to its own heading: the breeze never fights its rotation.
      const holder = new Group();
      const plant = this.models.create(spec);
      plant.scale.setScalar(item.scale);
      holder.add(plant);
      holder.position.set(item.at.x, 0, item.at.z);
      holder.rotation.y = item.rotation;
      if (!spec.still) {
        const settings = item.kind === 'tree' ? sway.tree : sway.decor;
        const period = settings.period.min + ((item.variant * 7919) % 1000) / 1000 * (settings.period.max - settings.period.min);
        this.sways.push(new Sway(plant, settings.angle, period));
      }
      this.root.add(holder);
    });
  }
}

/** Geometries every piece shares (GDD §19.3): created once, never freed while the game runs. */
const SHARED = {
  bannerPole: new CylinderGeometry(0.07, 0.08, 3, 8),
  sleeper: new BoxGeometry(1.5, 0.06, 0.24).translate(0, BALLAST_HEIGHT + 0.03, 0),
};
const UP = new Vector3(0, 1, 0);
const UNIT = new Vector3(1, 1, 1);

/** Centre of the station: beside the stopped train. */
export function stationCentre(path: RoadPath, stopMargin: number): Pose {
  return ahead(poseOnPath(path, path.length - stopMargin), -STATION_CENTRE_BACK);
}

/** Keeps a regular subset of the trees on low-end devices (GDD §19.4). Houses and animals are always kept. */
function thin(items: readonly SceneryItem[], density: number): SceneryItem[] {
  if (density >= 1) return [...items];
  const keepEvery = Math.max(1, Math.round(1 / density));
  let treeIndex = 0;
  return items.filter((item) => (item.kind !== 'tree' && item.kind !== 'decor') || treeIndex++ % keepEvery === 0);
}

export function ahead(pose: Pose, distance: number): Pose {
  return {
    heading: pose.heading,
    position: { x: pose.position.x + Math.sin(pose.heading) * distance, z: pose.position.z + Math.cos(pose.heading) * distance },
  };
}

/** Shifts a pose to the right (positive) or left (negative) of its heading. */
export function sideways(pose: Pose, distance: number): Pose {
  return {
    heading: pose.heading,
    position: { x: pose.position.x - Math.cos(pose.heading) * distance, z: pose.position.z + Math.sin(pose.heading) * distance },
  };
}

export function place(object: { position: { set(x: number, y: number, z: number): unknown }; rotation: { y: number } }, pose: Pose, turn = 0): void {
  object.position.set(pose.position.x, 0, pose.position.z);
  object.rotation.y = pose.heading + turn;
}
