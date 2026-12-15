import { BufferGeometry, CircleGeometry, Float32BufferAttribute, Group, Mesh, SphereGeometry, Vector2, type Object3D } from 'three';
import { DRIVING } from '../config/driving';
import { GAMEPLAY } from '../config/gameplay';
import { PALETTE } from '../config/palette';
import { poseOnPath } from '../game/driving/pose';
import type { PathSampler } from '../game/driving/RoadPath';
import { rightOf, type Vec2 } from '../game/driving/vec2';
import type { Hazard, Landmark } from '../game/navigation/RoadNetwork';
import type { MaterialLibrary } from './materials';
import { extrudeAlongPath } from './roadMesh';

// Tunnel: a grassy hill with a stone arch, high enough for the follow camera (4.6 m up).
const TUNNEL_INNER = { halfWidth: 3.3, height: 5.6 };
const TUNNEL_OUTER = { halfWidth: 7.5, height: 6.8 };
const ARCH_STEPS = 14;
/** Stone rim around the tunnel opening, as a factor of the opening size. */
const PORTAL_RIM = 1.18;
const PORTAL_LIFT = 0.02;
// Bridge: a little stream across the road, wooden rails along both sides.
const STREAM_HALF_LENGTH = 9;
const BANK_WIDTH = 0.6;
const WATER_HEIGHT = 0.02;
const RAIL = { width: 0.14, height: 0.45, offset: DRIVING.roadWidth / 2 + 0.2 };

/** What a landmark or a hazard leaves to free with its piece. */
export interface Built {
  readonly object: Object3D;
  readonly geometries: BufferGeometry[];
}

export function buildLandmark(landmark: Landmark, path: PathSampler, materials: MaterialLibrary): Built {
  return landmark.kind === 'tunnel' ? buildTunnel(landmark, path, materials) : buildBridge(landmark, path, materials);
}

/**
 * A short tunnel through a round grassy hill (user request "des tunnels"): bright stone arch,
 * open at both ends, curving with the road. Never dark or scary: the sun still lights both ends.
 */
function buildTunnel(landmark: Landmark, path: PathSampler, materials: MaterialLibrary): Built {
  const inner = arch(TUNNEL_INNER.halfWidth, TUNNEL_INNER.height);
  const outer = arch(TUNNEL_OUTER.halfWidth, TUNNEL_OUTER.height);
  // The profile turns from the right foot to the left one: as is, its surface faces the road
  // (the vault); reversed, it faces the sky (the hill).
  const vault = extrudeProfile(path, inner, landmark.from, landmark.to);
  const hill = extrudeProfile(path, [...outer].reverse(), landmark.from, landmark.to);
  const group = new Group();
  const geometries: BufferGeometry[] = [vault, hill];
  const vaultMesh = new Mesh(vault, materials.get(PALETTE.tunnelStone));
  const hillMesh = new Mesh(hill, materials.get(PALETTE.hillGrass));
  vaultMesh.receiveShadow = true;
  hillMesh.castShadow = true;
  hillMesh.receiveShadow = true;
  group.add(vaultMesh, hillMesh);

  // The hill closes around the opening at both ends, with a stone rim round the arch.
  const rim = arch(TUNNEL_INNER.halfWidth * PORTAL_RIM, TUNNEL_INNER.height * PORTAL_RIM);
  const faces: Array<[readonly Vec2Profile[], readonly Vec2Profile[], string]> = [
    [outer, rim, PALETTE.hillGrass],
    [rim, inner, PALETTE.tunnelStone],
  ];
  for (const [s, facing, lift] of [
    [landmark.from, Math.PI, -PORTAL_LIFT],
    [landmark.to, 0, PORTAL_LIFT],
  ] as const) {
    const pose = poseOnPath(path, s);
    for (const [big, small, colour] of faces) {
      const geometry = archRing(big, small);
      geometries.push(geometry);
      const face = new Mesh(geometry, materials.get(colour));
      // The rim stands a hair proud of the hill face, so the two never flicker.
      const out = colour === PALETTE.tunnelStone ? lift : 0;
      face.position.set(pose.position.x + Math.sin(pose.heading) * out, 0, pose.position.z + Math.cos(pose.heading) * out);
      face.rotation.y = pose.heading + facing;
      face.castShadow = true;
      group.add(face);
    }
  }
  return { object: group, geometries };
}

/**
 * A little bridge over a stream (user request "des ponts"): water and soft banks across the road,
 * wooden rails along the road over the water. The road itself stays flat: no climb, no fall.
 */
function buildBridge(landmark: Landmark, path: PathSampler, materials: MaterialLibrary): Built {
  const group = new Group();
  const geometries: BufferGeometry[] = [];
  const middle = poseOnPath(path, (landmark.from + landmark.to) / 2);
  const width = landmark.to - landmark.from;
  for (const [w, height, colour] of [
    [width + 2 * BANK_WIDTH, WATER_HEIGHT * 0.5, PALETTE.waterBank],
    [width, WATER_HEIGHT, PALETTE.water],
  ] as const) {
    const geometry = roundedStrip(w, STREAM_HALF_LENGTH * 2, height);
    geometries.push(geometry);
    const strip = new Mesh(geometry, materials.get(colour));
    strip.position.set(middle.position.x, 0, middle.position.z);
    strip.rotation.y = middle.heading;
    strip.receiveShadow = true;
    group.add(strip);
  }
  for (const offset of [-RAIL.offset, RAIL.offset]) {
    const geometry = extrudeAlongPath(path, { offset, width: RAIL.width, height: RAIL.height, from: landmark.from - BANK_WIDTH, to: landmark.to + BANK_WIDTH, step: 0.25 });
    geometries.push(geometry);
    const rail = new Mesh(geometry, materials.get(PALETTE.wood));
    rail.castShadow = true;
    group.add(rail);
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
    const mesh = new Mesh(geometry, materials.get(colour));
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
function extrudeProfile(path: PathSampler, profile: readonly Vec2Profile[], from: number, to: number, step = 0.5): BufferGeometry {
  const count = Math.max(2, Math.ceil((to - from) / step) + 1);
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < count; i++) {
    const s = from + ((to - from) * i) / (count - 1);
    const centre: Vec2 = path.pointAt(s);
    const right = rightOf(path.tangentAt(s));
    for (const p of profile) positions.push(centre.x + right.x * p.x, p.y, centre.z + right.z * p.x);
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
