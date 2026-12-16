import { BoxGeometry, BufferGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, Float32BufferAttribute, Group, Mesh, OctahedronGeometry, Raycaster, SphereGeometry, Vector2, Vector3, type Object3D } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DRIVING } from '../config/driving';
import { GAMEPLAY } from '../config/gameplay';
import { PALETTE } from '../config/palette';
import { WORLD } from '../config/world';
import { poseOnPath } from '../game/driving/pose';
import type { PathSampler } from '../game/driving/RoadPath';
import { rightOf, type Vec2 } from '../game/driving/vec2';
import type { Hazard, Landmark } from '../game/navigation/RoadNetwork';
import type { MaterialLibrary } from './materials';
import type { ModelSource } from './ModelLibrary';
import { localBox } from './vehicleParts';
import { BRIDGE_RAIL_MODEL, MOUNTAIN_MODELS, VEHICLE_MODELS, WASH_CHICK_MODEL } from '../config/models';
import { waterMaterial } from './water';

// Tunnel: a grassy hill with a stone arch, high enough for the follow camera (4.6 m up).
const TUNNEL_INNER = { halfWidth: 3.3, height: 5.6 };
/** The little rocky mountain: half width and height at its peak, roughness, how fast it rises. */
const MOUNTAIN = {
  halfWidth: 8.5,
  height: 8.5,
  roughness: 0.08,
  rise: 0.6,
  /** Size of the mountain at its two rock faces, as a share of its peak size. */
  endScale: 0.82,
  /** Rocks stand this share of the foot's half width from the road (half in the slope). */
  footRocks: 0.95,
  /** Rocks on its flanks: position along (0–1), side, size factor, turn. */
  rocks: [[0.22, 1, 1, 0.3], [0.5, -1, 1.2, 1.4], [0.75, 1, 0.9, 2.2], [0.3, -1, 0.8, 4.1], [0.62, 1, 1.1, 5]] as const,
  /** Pines on top: position along (0–1), side offset (m). */
  pines: [[0.42, 1.4], [0.58, -1.2]] as const,
  /**
   * A pine stands on the lowest rock round its trunk (`pineFoot`: radius looked at, m) and sinks in
   * just a little: deeper, its foot came out through the far side of a ridge (user feedback).
   */
  pineFoot: 0.3,
  pineSink: 0.1,
};
const ARCH_STEPS = 14;
/** Stone rim around the tunnel opening, as a factor of the opening size. */
const PORTAL_RIM = 1.18;
// Bridge: a little stream across the road, wooden rails along both sides.
const STREAM_HALF_LENGTH = 9;
/** Earth bank all around the water, ends included (user feedback: water seemed to overflow). */
const BANK_WIDTH = 0.8;
const WATER_HEIGHT = 0.02;
/** The fence stands just outside the road edge. */
const RAIL = { offset: DRIVING.roadWidth / 2 + 0.25 };

/** What a landmark or a hazard leaves to free with its piece. */
export interface Built {
  readonly object: Object3D;
  readonly geometries: BufferGeometry[];
  /**
   * Animation of the landmark, if any (car wash, level crossing). `showTime`: the clock of the
   * show when it is this landmark's, else null.
   */
  readonly update?: (dt: number, vehicle: Vec2, showTime: number | null) => void;
}

export function buildLandmark(landmark: Landmark, path: PathSampler, materials: MaterialLibrary, models: ModelSource, roadTop: number): Built {
  if (landmark.kind === 'tunnel') return buildTunnel(landmark, path, materials, models);
  if (landmark.kind === 'wash') return buildWash(landmark, path, materials, models, roadTop);
  if (landmark.kind === 'crossing') return buildCrossing(landmark, path, materials, models, roadTop);
  return buildBridge(landmark, path, materials, models);
}

/**
 * A short tunnel through a round grassy hill (user request "des tunnels"): bright stone arch,
 * open at both ends, curving with the road. Never dark or scary: the sun still lights both ends.
 */
function buildTunnel(landmark: Landmark, path: PathSampler, materials: MaterialLibrary, models: ModelSource): Built {
  const inner = arch(TUNNEL_INNER.halfWidth, TUNNEL_INNER.height);
  const rim = arch(TUNNEL_INNER.halfWidth * PORTAL_RIM, TUNNEL_INNER.height * PORTAL_RIM);
  // The mountain: an irregular rocky silhouette, highest in the middle, coming down to the stone
  // rim at both mouths (no flat end, no tube: user feedback "c'est pas une colline ça").
  const peak = arch(MOUNTAIN.halfWidth, MOUNTAIN.height).map((p, k) => {
    const rough = 1 + MOUNTAIN.roughness * (Math.sin(k * 2.7) * 0.6 + Math.cos(k * 5.1) * 0.4);
    return { x: p.x * rough, y: p.y * rough };
  });
  // At both ends the mountain is still big (a rock face pierced by the mouth), never a tube.
  const end = peak.map((p) => ({ x: p.x * MOUNTAIN.endScale, y: p.y * MOUNTAIN.endScale }));
  const rise = (t: number): number => Math.pow(Math.sin(Math.PI * t), MOUNTAIN.rise);
  const mountain = (t: number, k: number): Vec2Profile => {
    const a = end[k]!;
    const b = peak[k]!;
    const r = rise(t);
    return { x: a.x + (b.x - a.x) * r, y: a.y + (b.y - a.y) * r };
  };
  // Along the path, the profile as is faces the sky (the mountain); reversed, it faces the road
  // (the vault). Checked in a render (user feedback: the shell faced inwards, so the summit was
  // invisible from outside and its pines seemed to pierce it, while the sky showed through the vault).
  const vault = extrudeProfile(path, inner, landmark.from, landmark.to, 0.5, undefined, true);
  const last = rim.length - 1;
  const rock = extrudeProfile(path, rim, landmark.from, landmark.to, 0.5, mountain);
  const group = new Group();
  const geometries: BufferGeometry[] = [vault, rock];
  const vaultMesh = new Mesh(vault, materials.getGlowing(PALETTE.tunnelVault, PALETTE.tunnelVaultGlow));
  // The rock is a thin shell: at some angles its inside shows past the rock faces at the mouths (user
  // feedback: "filaments" round the mountain), so it is drawn on both faces and always looks solid.
  const rockMesh = new Mesh(rock, materials.getDoubleSided(PALETTE.mountainRock));
  vaultMesh.receiveShadow = true;
  rockMesh.castShadow = true;
  rockMesh.receiveShadow = true;
  group.add(vaultMesh, rockMesh);

  // At each mouth: the rock face of the mountain, then a stone rim round the opening.
  for (const [s, facing] of [
    [landmark.from, Math.PI],
    [landmark.to, 0],
  ] as const) {
    const pose = poseOnPath(path, s);
    for (const [big, small, colour] of [
      [end, rim, PALETTE.mountainRock],
      [rim, inner, PALETTE.tunnelStone],
    ] as const) {
      const geometry = archRing(big, small);
      geometries.push(geometry);
      const face = new Mesh(geometry, materials.get(colour));
      face.position.set(pose.position.x, 0, pose.position.z);
      face.rotation.y = pose.heading + facing;
      face.receiveShadow = true;
      group.add(face);
    }
  }

  // Big rocks on its flanks and two pines on top make it a little mountain.
  const length = landmark.to - landmark.from;
  // Rocks sit on the ground against the mountain's foot (where it meets the grass), never in the air.
  const footWidth = (t: number): number => MOUNTAIN.halfWidth * (MOUNTAIN.endScale + (1 - MOUNTAIN.endScale) * rise(t));
  MOUNTAIN.rocks.forEach(([t, side, scale, turn], i) => {
    const at = poseOnPath(path, landmark.from + t * length, side * footWidth(t) * MOUNTAIN.footRocks);
    const object = models.create(i % 2 === 0 ? MOUNTAIN_MODELS.rockA : MOUNTAIN_MODELS.rockB);
    object.position.set(at.position.x, 0, at.position.z);
    object.scale.multiplyScalar(scale);
    object.rotation.y = turn;
    group.add(object);
  });
  // Each pine stands on the rock right under it (measured on the shell), its foot sunk a little.
  const down = new Raycaster();
  for (const [t, side] of MOUNTAIN.pines) {
    const at = poseOnPath(path, landmark.from + t * length, side);
    const pine = models.create(MOUNTAIN_MODELS.pine);
    const r = MOUNTAIN.pineFoot;
    const heights = [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].map(([dx, dz]) => {
      down.set(new Vector3(at.position.x + dx!, MOUNTAIN.height * 3, at.position.z + dz!), new Vector3(0, -1, 0));
      return down.intersectObject(rockMesh)[0]?.point.y ?? mountain(t, Math.round(last / 2)).y;
    });
    const surface = Math.min(...heights);
    pine.position.set(at.position.x, surface - MOUNTAIN.pineSink, at.position.z);
    group.add(pine);
  }
  return { object: group, geometries };
}

/**
 * Car wash (user feedback: two bare arches "looked like nothing"): a pale floor between two glass
 * walls, a striped awning along each, bristly brushes on their stands, a soap bottle and a chick on
 * its sponge: "washing" without a word to read. Nothing on the roofs (user request). Rule (user request): everything runs along the road, nothing
 * ever crosses it, so the follow camera goes through freely and always sees the van.
 */
const WASH = {
  side: DRIVING.roadWidth / 2 + 0.45,
  post: { width: 0.42, height: 3.1, foot: 0.45 },
  /** From the ground up: a low wall, the glass with its white bars, a white rail. */
  wall: { height: 0.7, thickness: 0.22 },
  glass: { height: 1.7, thickness: 0.06, opacity: 0.38, bars: [-1, 1] as const },
  rail: 0.16,
  /** The beam on the posts, and the awning sloping down on both sides of it. */
  beam: 0.24,
  awning: { stripes: 9, inward: 0.55, outward: 0.8, drop: 0.3, thickness: 0.06, overhang: 0.25, cap: { width: 0.22, height: 0.12 } },
  /** A water pipe under each beam, its nozzles towards the van. */
  pipe: { radius: 0.06, nozzles: 5 },
  /** Brushes: at rest by the walls, they come against the van's sides to scrub, then go back. */
  brush: { radius: 0.32, height: 2.2, rings: 5, bristles: 12, hollow: 0.76, inset: 0.45, spin: 1.4, scrubSpin: 6, sway: 0.5, swaySpeed: 1.6 },
  /** The van as seen by the foam and the brushes (truck-flat, 2.8 m long). */
  body: { halfWidth: 0.8, halfLength: 1.45, height: 1.5 },
  /** Beside the entry: the soap bottle on the driver's left, the sponge and its chick on the right. */
  soap: { x: 3.75, along: 0.9, width: 1, height: 1.7, depth: 0.75 },
  sponge: { x: -3.8, along: 1, width: 1.3, height: 0.6, scourer: 0.2, depth: 1.1, chickTurn: Math.PI * 0.88 },
  /** The floor lies just over the road and its edge lines; it runs a little past the walls. */
  floor: { lift: 0.035, margin: 0.4, edge: 0.3 },
};
/** Foam blobs over the van, water drops, sparkles. */
const FOAM = { count: 26, radius: { min: 0.22, max: 0.42 }, wobble: 0.08, wobbleSpeed: 3 };
const DROPS = { count: 30, from: 3.3, speed: 5, radius: 0.06, stretch: 2.6 };
const SPARKLES = { count: 9, size: 0.2, twinkle: 5, spread: 1.3 };

/** The fixed parts of the car wash, one mesh per colour (few draw calls). Local +Z runs along the road. */
function washStation(depth: number, roadTop: number, materials: MaterialLibrary, track: <G extends BufferGeometry>(geometry: G) => G): Mesh[] {
  const parts = new Map<string, BufferGeometry[]>();
  const add = (colour: string, geometry: BufferGeometry, x: number, y: number, z: number): void => {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (flat !== geometry) geometry.dispose();
    const list = parts.get(colour) ?? [];
    list.push(flat.translate(x, y, z));
    parts.set(colour, list);
  };
  const blue = PALETTE.washPipe;
  const white = PALETTE.bubble;

  // Floor: pale blue, a white band at each end. A vertex every metre, to follow the round world.
  const { lift, margin, edge } = WASH.floor;
  const floorTop = roadTop + lift;
  const floorWidth = 2 * WASH.side + WASH.post.width;
  const floorLength = depth + 2 * margin;
  add(PALETTE.washFloor, new BoxGeometry(floorWidth, floorTop, floorLength - 2 * edge, 1, 1, Math.ceil(floorLength)), 0, floorTop / 2, 0);
  for (const end of [-1, 1]) add(white, new BoxGeometry(floorWidth, floorTop, edge), 0, floorTop / 2, (end * (floorLength - edge)) / 2);

  const { post, wall, glass, rail, beam, awning, pipe } = WASH;
  const railY = wall.height + glass.height;
  const ridge = post.height + beam;
  const ends = depth / 2 - post.width / 2;
  for (const side of [-1, 1]) {
    const x = side * WASH.side;
    for (const z of [-ends, ends]) {
      add(PALETTE.washCream, new RoundedBoxGeometry(post.width, post.height, post.width, 2, 0.08), x, post.height / 2, z);
      add(PALETTE.washCoral, new RoundedBoxGeometry(post.width * 1.2, post.foot, post.width * 1.2, 2, 0.08), x, post.foot / 2, z);
    }
    add(PALETTE.washCoral, new BoxGeometry(wall.thickness, wall.height, 2 * ends), x, wall.height / 2, 0);
    for (const z of glass.bars) add(white, new BoxGeometry(glass.thickness * 2, glass.height, 0.12), x, wall.height + glass.height / 2, z);
    add(white, new BoxGeometry(wall.thickness, rail, 2 * ends), x, railY + rail / 2, 0);
    add(PALETTE.washCoral, new BoxGeometry(wall.thickness, beam, depth), x, post.height + beam / 2, 0);

    // The awning: stripes across, its two slopes meeting under a cap, a round scallop hanging from each stripe.
    const length = depth + 2 * awning.overhang;
    const stripe = length / awning.stripes;
    add(PALETTE.washCoral, new RoundedBoxGeometry(awning.cap.width, awning.cap.height, length, 2, 0.05), x, ridge + 0.03, 0);
    for (const [reach, towards] of [[awning.inward, -side], [awning.outward, side]] as const) {
      const slope = Math.hypot(reach, awning.drop);
      const tilt = -towards * Math.atan2(awning.drop, reach);
      for (let i = 0; i < awning.stripes; i++) {
        const colour = i % 2 === 0 ? PALETTE.washCoral : white;
        const z = (i - (awning.stripes - 1) / 2) * stripe;
        add(colour, new BoxGeometry(slope, awning.thickness, stripe).rotateZ(tilt), x + (towards * reach) / 2, ridge - awning.drop / 2, z);
        add(colour, new CylinderGeometry(stripe / 2, stripe / 2, awning.thickness, 14, 1, false, 0, Math.PI).rotateZ(-Math.PI / 2), x + towards * reach, ridge - awning.drop, z);
      }
    }

    const pipeX = x - side * (wall.thickness / 2 + pipe.radius);
    const pipeY = post.height - 0.12;
    add(blue, new CylinderGeometry(pipe.radius, pipe.radius, 2 * ends, 10).rotateX(Math.PI / 2), pipeX, pipeY, 0);
    for (let i = 0; i < pipe.nozzles; i++) {
      const z = ((i / (pipe.nozzles - 1)) * 2 - 1) * WASH.body.halfLength;
      add(white, new CylinderGeometry(0.04, 0.09, 0.18, 10).rotateZ(-side * 0.9), pipeX - side * 0.12, pipeY - 0.08, z);
    }
  }

  // The soap bottle: its body, a label with a drop, its neck and pump.
  const { soap, sponge } = WASH;
  const soapZ = -depth / 2 + soap.along;
  const label = { y: soap.height / 2, z: soapZ - soap.depth / 2 };
  add(PALETTE.washSoap, new RoundedBoxGeometry(soap.width, soap.height, soap.depth, 4, 0.22), soap.x, soap.height / 2, soapZ);
  add(white, new CylinderGeometry(0.3, 0.3, 0.06, 24).rotateX(Math.PI / 2), soap.x, label.y, label.z - 0.02);
  add(blue, new SphereGeometry(0.15, 12, 10).scale(1, 1.15, 0.4), soap.x, label.y - 0.03, label.z - 0.06);
  add(blue, new ConeGeometry(0.12, 0.22, 12).scale(1, 1, 0.4), soap.x, label.y + 0.17, label.z - 0.06);
  add(white, new CylinderGeometry(0.2, 0.28, 0.25, 16), soap.x, soap.height + 0.1, soapZ);
  add(white, new CylinderGeometry(0.07, 0.07, 0.35, 10), soap.x, soap.height + 0.35, soapZ);
  add(white, new RoundedBoxGeometry(0.62, 0.17, 0.25, 2, 0.06), soap.x - 0.15, soap.height + 0.57, soapZ);

  // The sponge, its green side up.
  const spongeZ = -depth / 2 + sponge.along;
  add(PALETTE.washRollerA, new RoundedBoxGeometry(sponge.width, sponge.height, sponge.depth, 3, 0.14), sponge.x, sponge.height / 2, spongeZ);
  add(PALETTE.washRollerB, new RoundedBoxGeometry(sponge.width, sponge.scourer, sponge.depth, 2, 0.08), sponge.x, sponge.height + sponge.scourer / 2 - 0.02, spongeZ);

  return [...parts].map(([colour, pieces]) => {
    const geometry = track(mergeGeometries(pieces));
    for (const piece of pieces) piece.dispose();
    const mesh = new Mesh(geometry, materials.get(colour));
    mesh.castShadow = colour !== PALETTE.washFloor;
    mesh.receiveShadow = true;
    return mesh;
  });
}

/** Every other ring of a brush (`first`: 0 or 1): a star-shaped section, so the bristles are seen turning. */
function brushRings(first: 0 | 1): BufferGeometry {
  const { radius, height, rings, bristles, hollow } = WASH.brush;
  const ring = height / rings;
  const step = Math.PI / bristles;
  const pieces: BufferGeometry[] = [];
  for (let i = first; i < rings; i += 2) {
    const indexed = new CylinderGeometry(radius, radius, ring, 2 * bristles);
    const piece = indexed.toNonIndexed();
    indexed.dispose();
    const position = piece.getAttribute('position');
    for (let v = 0; v < position.count; v++) {
      const [x, z] = [position.getX(v), position.getZ(v)];
      if (Math.round(Math.atan2(x, z) / step) % 2 !== 0) position.setXYZ(v, x * hollow, position.getY(v), z * hollow);
    }
    piece.computeVertexNormals();
    pieces.push(piece.translate(0, (i - (rings - 1) / 2) * ring, 0));
  }
  const merged = mergeGeometries(pieces);
  for (const piece of pieces) piece.dispose();
  return merged;
}

/** What holds a brush: a round foot on the floor, `below` the brush's centre, an axle and a cap. */
function brushStand(below: number): BufferGeometry {
  const { radius, height } = WASH.brush;
  const top = height / 2;
  const pieces = [
    new CylinderGeometry(radius * 0.8, radius * 0.95, 0.1, 18).translate(0, -below + 0.05, 0),
    new CylinderGeometry(0.07, 0.07, below + top + 0.2, 10).translate(0, (top + 0.2 - below) / 2, 0),
    new CylinderGeometry(radius * 0.5, radius * 0.8, 0.12, 18).translate(0, top + 0.06, 0),
  ];
  const merged = mergeGeometries(pieces);
  for (const piece of pieces) piece.dispose();
  return merged;
}

/**
 * A car wash across a truck road (user requests: "une station de lavage où le camion ressort tout
 * propre avec des bulles"; then "la mousse est trop brève, on ne comprend pas"). The van stops
 * in the middle and the show (`GAMEPLAY.wash`) plays slowly, each step with its sound: white foam
 * grows over the van, the brushes come and scrub, blue water rinses the foam away, little
 * sparkles say it is clean. Then the van goes on.
 */
function buildWash(landmark: Landmark, path: PathSampler, materials: MaterialLibrary, models: ModelSource, roadTop: number): Built {
  const group = new Group();
  const geometries: BufferGeometry[] = [];
  const middle = poseOnPath(path, (landmark.from + landmark.to) / 2);
  const depth = landmark.to - landmark.from;
  group.position.set(middle.position.x, 0, middle.position.z);
  group.rotation.y = middle.heading;
  const track = <G extends BufferGeometry>(geometry: G): G => {
    geometries.push(geometry);
    return geometry;
  };
  const sphere = track(new SphereGeometry(1, 14, 10));
  const white = materials.get(PALETTE.bubble);
  group.add(...washStation(depth, roadTop, materials, track));
  // The panes let the meadow show through (drawn apart: one see-through mesh).
  const pane = track(new BoxGeometry(WASH.glass.thickness, WASH.glass.height, depth - 2 * WASH.post.width));
  for (const x of [-WASH.side, WASH.side]) {
    const glass = new Mesh(pane, materials.getGlass(PALETTE.washGlass, WASH.glass.opacity));
    glass.position.set(x, WASH.wall.height + WASH.glass.height / 2, 0);
    group.add(glass);
  }
  const chick = models.create(WASH_CHICK_MODEL);
  chick.position.set(WASH.sponge.x, WASH.sponge.height + WASH.sponge.scourer - 0.02, -depth / 2 + WASH.sponge.along);
  chick.rotation.y = WASH.sponge.chickTurn;
  group.add(chick);

  const restX = WASH.side - WASH.brush.inset;
  const bristles = track(brushRings(0));
  const whiteBristles = track(brushRings(1));
  const stand = track(brushStand(WASH.brush.height / 2 + 0.2 - roadTop - WASH.floor.lift));
  const brushes = [-1, 1].map((side, i) => {
    const brush = new Group();
    const colour = materials.get(i === 0 ? PALETTE.washRollerA : PALETTE.washRollerB);
    for (const [geometry, material] of [[bristles, colour], [whiteBristles, white], [stand, materials.get(PALETTE.washPipe)]] as const) {
      const part = new Mesh(geometry, material);
      part.castShadow = true;
      brush.add(part);
    }
    brush.position.set(side * restX, WASH.brush.height / 2 + 0.2, 0);
    group.add(brush);
    return { brush, side };
  });

  // Foam: blobs spread over the van's roof and sides (fixed pattern, grows and shrinks with the show).
  const foam = Array.from({ length: FOAM.count }, (_, i) => {
    const mesh = new Mesh(sphere, white);
    mesh.visible = false;
    group.add(mesh);
    const k = ((i * 37) % FOAM.count) / FOAM.count;
    const along = (((i * 13) % FOAM.count) / FOAM.count - 0.5) * 2 * WASH.body.halfLength;
    const onTop = i % 3 === 0;
    const side = i % 2 === 0 ? 1 : -1;
    const offset = onTop ? { x: (k - 0.5) * WASH.body.halfWidth * 1.6, y: WASH.body.height, z: along } : { x: side * WASH.body.halfWidth, y: 0.4 + k * (WASH.body.height - 0.4), z: along };
    return { mesh, offset, radius: FOAM.radius.min + k * (FOAM.radius.max - FOAM.radius.min), phase: i * 1.7 };
  });
  const dropGeometry = track(new SphereGeometry(1, 8, 6));
  const dropMaterial = materials.get(PALETTE.washWater);
  const drops = Array.from({ length: DROPS.count }, (_, i) => {
    const mesh = new Mesh(dropGeometry, dropMaterial);
    mesh.scale.set(DROPS.radius, DROPS.radius * DROPS.stretch, DROPS.radius);
    mesh.visible = false;
    group.add(mesh);
    const k = ((i * 7) % DROPS.count) / DROPS.count;
    return { mesh, x: (k - 0.5) * 2 * (WASH.body.halfWidth + 0.3), z: ((((i * 11) % DROPS.count) / DROPS.count) - 0.5) * 2 * WASH.body.halfLength, delay: k };
  });
  const sparkleGeometry = track(new OctahedronGeometry(1, 0));
  const sparkleMaterial = materials.get(PALETTE.washSparkle);
  const sparkles = Array.from({ length: SPARKLES.count }, (_, i) => {
    const mesh = new Mesh(sparkleGeometry, sparkleMaterial);
    mesh.visible = false;
    group.add(mesh);
    const angle = (i / SPARKLES.count) * Math.PI * 2;
    return { mesh, x: Math.cos(angle) * SPARKLES.spread * 0.8, y: 0.5 + ((i * 5) % SPARKLES.count) / SPARKLES.count * 1.5, z: Math.sin(angle) * SPARKLES.spread * 1.4, phase: i * 0.9 };
  });

  const w = GAMEPLAY.wash;
  const ramp = (t: number, from: number, to: number): number => Math.min(1, Math.max(0, (t - from) / (to - from)));
  const ease = (x: number): number => x * x * (3 - 2 * x);
  let clock = 0;
  const update = (dt: number, vehicle: Vec2, time: number | null): void => {
    clock += dt;
    const local = group.worldToLocal(LOCAL.set(vehicle.x, 0, vehicle.z));
    const t = time ?? -1;
    // Brushes: turn slowly at rest; during the scrub they come against the van and turn fast.
    const scrub = time === null ? 0 : ease(ramp(t, w.scrub.from, w.scrub.from + 0.8)) * (1 - ease(ramp(t, w.scrub.to - 0.6, w.scrub.to)));
    for (const { brush, side } of brushes) {
      const contact = local.x + side * (WASH.body.halfWidth + WASH.brush.radius);
      brush.position.x = side * restX + (contact - side * restX) * scrub;
      brush.position.z = scrub * Math.sin(clock * WASH.brush.swaySpeed) * WASH.brush.sway;
      brush.rotation.y += (WASH.brush.spin + (WASH.brush.scrubSpin - WASH.brush.spin) * scrub) * dt;
    }
    // Foam: grows over the van, wobbles while it is scrubbed, then the water washes it away.
    const amount = time === null ? 0 : ease(ramp(t, w.foam.from, w.foam.full)) * (1 - ease(ramp(t, w.foam.rinse, w.foam.gone)));
    for (const blob of foam) {
      blob.mesh.visible = amount > 0.01;
      if (!blob.mesh.visible) continue;
      const wobble = 1 + FOAM.wobble * scrub * Math.sin(clock * FOAM.wobbleSpeed + blob.phase);
      blob.mesh.scale.setScalar(blob.radius * amount * wobble);
      blob.mesh.position.set(local.x + blob.offset.x, blob.offset.y, local.z + blob.offset.z);
    }
    // Water: drops fall over the van, between the two pipes, during the rinse.
    const rinsing = time !== null && t >= w.rinse.from && t < w.rinse.to;
    for (const drop of drops) {
      drop.mesh.visible = rinsing;
      if (!rinsing) continue;
      const fall = ((t - w.rinse.from) * DROPS.speed + drop.delay * DROPS.from) % DROPS.from;
      drop.mesh.position.set(local.x + drop.x, DROPS.from - fall, local.z + drop.z);
    }
    // Clean: little sparkles twinkle around the van.
    const shine = time === null ? 0 : Math.sin(Math.PI * ramp(t, w.sparkle.from, w.sparkle.to));
    for (const sparkle of sparkles) {
      sparkle.mesh.visible = shine > 0.01;
      if (!sparkle.mesh.visible) continue;
      const twinkle = 0.5 + 0.5 * Math.sin(clock * SPARKLES.twinkle + sparkle.phase);
      sparkle.mesh.scale.set(SPARKLES.size * shine * twinkle * 0.5, SPARKLES.size * shine * twinkle, SPARKLES.size * shine * twinkle * 0.5);
      sparkle.mesh.position.set(local.x + sparkle.x, sparkle.y, local.z + sparkle.z);
      sparkle.mesh.rotation.y = clock;
    }
  };
  return { object: group, geometries, update };
}

/** Level crossing: a railway across the road, two striped barriers, a little train passing. */
const CROSSING = {
  /** The railway reaches past the horizon on both sides (its ground is kept free by the generator). */
  halfLength: WORLD.features.railwayHalfLength,
  /** Pieces longer than this follow the round world: a vertex every `bendEvery` metres. */
  longPiece: 3,
  bendEvery: 1,
  /** The ballast stays just under the road top; sleepers and rails lie on top (never half sunk: no flicker). */
  ballast: { width: 2.2, below: 0.02 },
  gauge: 1,
  rail: { width: 0.1, height: 0.1 },
  sleeper: { width: 0.24, height: 0.05, length: 1.5 },
  sleeperEvery: 0.8,
  barrier: { side: DRIVING.roadWidth / 2 + 0.7, height: 1, length: DRIVING.roadWidth + 0.6, thickness: 0.14, stripes: 6, before: 2.2 },
  train: { height: 0.27, gap: 0.4 },
};

/**
 * A level crossing (user request: "passage à niveau"): a railway across the truck road, a striped
 * barrier on each side of it, and a little train. When the show starts (the truck comes near), the
 * barriers come down, the train crosses slowly, the barriers go up. Calm: slow and soft.
 */
function buildCrossing(landmark: Landmark, path: PathSampler, materials: MaterialLibrary, models: ModelSource, roadTop: number): Built {
  const group = new Group();
  const geometries: BufferGeometry[] = [];
  const middle = poseOnPath(path, (landmark.from + landmark.to) / 2);
  group.position.set(middle.position.x, 0, middle.position.z);
  // Local X runs along the railway (across the road), local Z along the road.
  group.rotation.y = middle.heading;
  const box = (w: number, h: number, d: number, colour: string, x: number, y: number, z: number, parent: Object3D = group): Mesh => {
    // Long pieces (ballast, rails) get a vertex every metre: the world is curved vertex by vertex,
    // and a 30 m box bent only at its ends would sink under the round meadow in its middle.
    const geometry = w > CROSSING.longPiece ? new BoxGeometry(w, h, d, Math.ceil(w / CROSSING.bendEvery), 1, 1) : new RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * 0.3);
    geometries.push(geometry);
    const mesh = new Mesh(geometry, materials.get(colour));
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const length = 2 * CROSSING.halfLength;
  const ballastTop = roadTop - CROSSING.ballast.below;
  box(length, ballastTop, CROSSING.ballast.width, PALETTE.ballast, 0, ballastTop / 2, 0);
  // The sleepers make one geometry (over a hundred of them): one draw call.
  const sleeper = CROSSING.sleeper;
  const pieces: BufferGeometry[] = [];
  for (let x = -CROSSING.halfLength + 0.4; x < CROSSING.halfLength; x += CROSSING.sleeperEvery) {
    pieces.push(new BoxGeometry(sleeper.width, sleeper.height, sleeper.length).translate(x, roadTop + sleeper.height / 2, 0));
  }
  const sleepers = mergeGeometries(pieces);
  for (const piece of pieces) piece.dispose();
  geometries.push(sleepers);
  const sleeperMesh = new Mesh(sleepers, materials.get(PALETTE.sleeper));
  sleeperMesh.receiveShadow = true;
  group.add(sleeperMesh);
  const railBase = roadTop + sleeper.height;
  for (const z of [-CROSSING.gauge / 2, CROSSING.gauge / 2]) box(length, CROSSING.rail.height, CROSSING.rail.width, PALETTE.rail, 0, railBase + CROSSING.rail.height / 2, z);
  // Two barriers, one before and one after the railway, each pivoting from its post at the road side.
  const barriers = [-1, 1].map((side) => {
    const b = CROSSING.barrier;
    const z = side * b.before;
    const x = side * b.side;
    box(0.22, b.height + 0.3, 0.22, PALETTE.barrierWhite, x, (b.height + 0.3) / 2, z);
    const pivot = new Group();
    pivot.position.set(x, b.height, z);
    for (let i = 0; i < b.stripes; i++) {
      const piece = b.length / b.stripes;
      box(piece, b.thickness, b.thickness, i % 2 === 0 ? PALETTE.barrierRed : PALETTE.barrierWhite, -side * (piece / 2 + i * piece), 0, 0, pivot);
    }
    group.add(pivot);
    return { pivot, side };
  });
  // The little train: the locomotive and a wagon of the pack, waiting out of sight at the end.
  const train = new Group();
  const locomotive = models.create(VEHICLE_MODELS.locomotive);
  const wagon = models.create(VEHICLE_MODELS.wagon);
  locomotive.rotation.y = Math.PI / 2;
  wagon.rotation.y = Math.PI / 2;
  wagon.position.x = -(VEHICLE_MODELS.locomotive.size + VEHICLE_MODELS.wagon.size) / 2 - CROSSING.train.gap;
  train.add(locomotive, wagon);
  train.position.y = CROSSING.train.height;
  train.visible = false;
  group.add(train);
  const c = GAMEPLAY.crossing;
  const ease = (x: number): number => x * x * (3 - 2 * x);
  const update = (_dt: number, _vehicle: Vec2, time: number | null): void => {
    // Barriers: raised (pointing up to the sky) at rest; down across the road during the show.
    // The arm lies towards −side·X from its post: turning it by −side·90° raises it (user feedback:
    // turned the other way, the raised arm went down into the ground and disappeared).
    let down = 0;
    if (time !== null) down = time < c.barriersDown ? time / c.barriersDown : time < c.barriersLift ? 1 : Math.max(0, 1 - (time - c.barriersLift) / (c.release - c.barriersLift));
    for (const { pivot, side } of barriers) pivot.rotation.z = -side * (Math.PI / 2) * (1 - ease(Math.min(1, down)));
    // Train: rolls along the railway; the barriers stay down until it has left the road.
    const run = time === null ? -1 : (time - c.trainFrom) / (c.trainTo - c.trainFrom);
    train.visible = run > 0 && run < 1;
    train.position.x = -c.trainRun + 2 * c.trainRun * Math.max(0, Math.min(1, run));
  };
  update(0, { x: 0, z: 0 }, null);
  return { object: group, geometries, update };
}

/**
 * A little bridge over a stream (user request "des ponts"): water and soft banks across the road,
 * wooden rails along the road over the water. The road itself stays flat: no climb, no fall.
 */
function buildBridge(landmark: Landmark, path: PathSampler, materials: MaterialLibrary, models: ModelSource): Built {
  const group = new Group();
  const geometries: BufferGeometry[] = [];
  const middle = poseOnPath(path, (landmark.from + landmark.to) / 2);
  const width = landmark.to - landmark.from;
  for (const [w, long, height, colour] of [
    [width + 2 * BANK_WIDTH, STREAM_HALF_LENGTH * 2 + 2 * BANK_WIDTH, WATER_HEIGHT * 0.5, PALETTE.waterBank],
    [width, STREAM_HALF_LENGTH * 2, WATER_HEIGHT, PALETTE.water],
  ] as const) {
    const geometry = roundedStrip(w, long, height);
    geometries.push(geometry);
    const strip = new Mesh(geometry, colour === PALETTE.water ? waterMaterial() : materials.get(colour));
    strip.position.set(middle.position.x, 0, middle.position.z);
    strip.rotation.y = middle.heading;
    strip.receiveShadow = true;
    group.add(strip);
  }
  // The pack's wooden plank fence lines both sides, piece after piece along the road (also in bends).
  const sample = models.create(BRIDGE_RAIL_MODEL);
  const size = localBox(sample).getSize(new Vector3());
  const along = size.x > size.z; // which way the model's length runs
  const length = Math.max(0.3, Math.max(size.x, size.z));
  const from = landmark.from - BANK_WIDTH;
  const to = landmark.to + BANK_WIDTH;
  const pieces = Math.max(1, Math.round((to - from) / length));
  for (const offset of [-RAIL.offset, RAIL.offset]) {
    for (let i = 0; i < pieces; i++) {
      const pose = poseOnPath(path, from + (i + 0.5) * ((to - from) / pieces), offset);
      const rail = i === 0 && offset < 0 ? sample : models.create(BRIDGE_RAIL_MODEL);
      rail.position.set(pose.position.x, 0, pose.position.z);
      rail.rotation.y = pose.heading + (along ? Math.PI / 2 : 0);
      group.add(rail);
    }
  }
  return { object: group, geometries };
}

/** A hole, a bump or a puddle on the road surface (drawn just above it). */
export function buildHazard(hazard: Hazard, path: PathSampler, roadTop: number, materials: MaterialLibrary): Built {
  const pose = poseOnPath(path, hazard.s, hazard.lateral);
  const group = new Group();
  group.position.set(pose.position.x, roadTop, pose.position.z);
  group.rotation.y = pose.heading;
  const radius = GAMEPLAY.cargo.hazardHalfWidth * 0.85;
  const geometries: BufferGeometry[] = [];
  const add = (geometry: BufferGeometry, colour: string, y: number, scaleZ = 1): Mesh => {
    geometries.push(geometry);
    const mesh = new Mesh(geometry, colour === PALETTE.water ? waterMaterial() : materials.get(colour));
    mesh.position.y = y;
    mesh.scale.z = scaleZ;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  if (hazard.kind === 'hole') {
    add(new CircleGeometry(radius, 24).rotateX(-Math.PI / 2), PALETTE.hazardHoleRim, 0.006, 0.8);
    add(new CircleGeometry(radius * 0.75, 24).rotateX(-Math.PI / 2), PALETTE.hazardHole, 0.008, 0.8);
  } else if (hazard.kind === 'bump') {
    add(new SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(radius, 0.22, radius * 0.7), PALETTE.hazardBump, 0).castShadow = true;
  } else {
    add(new CircleGeometry(radius * 1.1, 28).rotateX(-Math.PI / 2), PALETTE.water, 0.006, 0.7);
  }
  return { object: group, geometries };
}

/**
 * A flat ring between two arches with the same number of points, built strip by strip: the
 * opening always stays open. (A shape with a hole whose bottom lies on the outline's own bottom
 * edge triangulates badly and filled the tunnel mouth with a triangle hiding the rails.)
 * Both sides are drawn: the ring is seen from outside and from inside the tunnel.
 */
function archRing(outer: readonly Vec2Profile[], inner: readonly Vec2Profile[]): BufferGeometry {
  const front: number[] = [];
  outer.forEach((o, i) => {
    const a = vectorOf(o);
    const b = vectorOf(inner[i]!);
    front.push(a.x, a.y, 0, b.x, b.y, 0);
  });
  // The back side has its own vertices, so each side keeps its own normal.
  const count = front.length / 3;
  const positions = [...front, ...front];
  const indices: number[] = [];
  for (let i = 1; i < outer.length; i++) {
    const [o0, n0, o1, n1] = [(i - 1) * 2, (i - 1) * 2 + 1, i * 2, i * 2 + 1];
    indices.push(o0, o1, n0, n0, o1, n1);
    indices.push(count + o0, count + n0, count + o1, count + n0, count + n1, count + o1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Half-ellipse arch from the right foot to the left foot (x: lateral, y: height). */
function arch(halfWidth: number, height: number): Vec2Profile[] {
  return Array.from({ length: ARCH_STEPS + 1 }, (_, i) => {
    const angle = (Math.PI * i) / ARCH_STEPS;
    return { x: Math.cos(angle) * halfWidth, y: Math.sin(angle) * height };
  });
}

interface Vec2Profile {
  readonly x: number;
  readonly y: number;
}

/** Profile point → shape point in the cross-section plane (the local X axis points left). */
const vectorOf = (p: Vec2Profile): Vector2 => new Vector2(-p.x, p.y);

/**
 * Sweeps an open profile (lateral offset x, height y) along a path between two arc lengths.
 * The surface faces the side the profile turns to (counter-clockwise = outwards).
 */
function extrudeProfile(
  path: PathSampler,
  profile: readonly Vec2Profile[],
  from: number,
  to: number,
  step = 0.5,
  /** Optional reshaping of point `k` at `t` (0 at `from`, 1 at `to`): the profile may change along the way. */
  shape?: (t: number, k: number) => Vec2Profile,
  /** Uses the profile in reverse order (the surface then faces the other way). */
  reversed = false,
): BufferGeometry {
  const count = Math.max(2, Math.ceil((to - from) / step) + 1);
  const positions: number[] = [];
  const indices: number[] = [];
  const order = profile.map((_, k) => (reversed ? profile.length - 1 - k : k));
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const s = from + (to - from) * t;
    const centre: Vec2 = path.pointAt(s);
    const right = rightOf(path.tangentAt(s));
    for (const k of order) {
      const p = shape ? shape(t, k) : profile[k]!;
      positions.push(centre.x + right.x * p.x, p.y, centre.z + right.z * p.x);
    }
    if (i === 0) continue;
    const a = (i - 1) * profile.length;
    const b = i * profile.length;
    for (let k = 0; k + 1 < profile.length; k++) indices.push(a + k, b + k, a + k + 1, a + k + 1, b + k, b + k + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A flat strip with round ends: `width` along the road (local Z), `length` across it (local X),
 * lying `height` above the ground. Finely tessellated, so it bends with the round world like the
 * ground does (a few big triangles would stay straight and sink under the grass).
 */
function roundedStrip(width: number, length: number, height: number, step = 0.5): BufferGeometry {
  const r = width / 2;
  const half = length / 2 - r;
  const rows = Math.max(2, Math.ceil(length / step));
  const columns = 4;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const x = -length / 2 + (length * i) / rows;
    const beyond = Math.max(0, Math.abs(x) - half);
    const halfWidth = Math.sqrt(Math.max(0, r * r - beyond * beyond));
    for (let j = 0; j <= columns; j++) positions.push(x, height, -halfWidth + (2 * halfWidth * j) / columns);
    if (i === 0) continue;
    const a = (i - 1) * (columns + 1);
    const b = i * (columns + 1);
    for (let j = 0; j < columns; j++) indices.push(a + j, a + j + 1, b + j, b + j, a + j + 1, b + j + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const LOCAL = new Vector3();
