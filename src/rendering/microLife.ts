import { Group, Mesh, MeshLambertMaterial, SphereGeometry, Vector3, type BufferAttribute, type Object3D } from 'three';
import { PALETTE } from '../config/palette';
import { WORLD } from '../config/world';
import { curved } from './curvedWorld';

/**
 * Micro-animations (user feedback 15/12/2026): tiny, slow movements that make the world look
 * alive without catching the child's eye (GDD §5.3, §31: periods of several seconds, no fast motion).
 */

/** A tree or a plant leaning a hair in the breeze, around its foot. */
export class Sway {
  private readonly phase = Math.random() * Math.PI * 2;

  constructor(
    private readonly object: Object3D,
    private readonly angle: number,
    private readonly period: number,
  ) {}

  update(time: number): void {
    const t = (time / this.period) * Math.PI * 2 + this.phase;
    this.object.rotation.z = this.angle * Math.sin(t);
    this.object.rotation.x = this.angle * 0.6 * Math.sin(t * 0.77 + 1);
  }
}

/**
 * Parts the pack meant to turn (nodes named `rotate-x`, `rotate-y`, `rotate-z`, e.g. windmill
 * sails), turning very slowly around their own axis.
 */
export class Spin {
  private constructor(
    private readonly node: Object3D,
    private readonly axis: 'x' | 'y' | 'z',
  ) {}

  /** Every turning part of `root`. */
  static find(root: Object3D): Spin[] {
    const spins: Spin[] = [];
    root.traverse((child) => {
      const match = /^rotate-([xyz])$/.exec(child.name);
      if (match) spins.push(new Spin(child, match[1] as 'x' | 'y' | 'z'));
    });
    return spins;
  }

  update(dt: number): void {
    this.node.rotation[this.axis] += WORLD.life.spin * dt;
  }
}

/**
 * Turns a model with sails so that its sails face local +Z, the front the game expects of every
 * building (user feedback: buildings show their front to the player). Pack windmills turn their
 * sails round X, so their front looks sideways: the sails' side is found from the turning part.
 * Returns the model inside a holder that the caller places and turns like any building.
 */
export function faceSailsFront(model: Object3D): Object3D {
  let sails: Object3D | null = null;
  model.traverse((child) => {
    if (!sails && /^rotate-x$/.test(child.name)) sails = child;
  });
  if (!sails) return model;
  model.updateMatrixWorld(true);
  const side = model.worldToLocal((sails as Object3D).getWorldPosition(new Vector3())).x;
  const holder = new Group();
  // Bring the sails' side (+X or −X) round to +Z.
  model.rotation.y = side >= 0 ? -Math.PI / 2 : Math.PI / 2;
  holder.add(model);
  return holder;
}

const SMOKE = WORLD.life.smoke;
/** Shared by every chimney: created once, never freed while the game runs (like the pieces' shared geometry). */
const PUFF = {
  geometry: new SphereGeometry(1, 10, 8),
  material: curved(new MeshLambertMaterial({ color: PALETTE.cloud, transparent: true, opacity: SMOKE.opacity, depthWrite: false })),
};

/** A few soft puffs rising slowly from a chimney, growing then melting away. */
export class ChimneySmoke {
  readonly root = new Group();
  private readonly puffs: Mesh[] = [];
  private time = Math.random() * SMOKE.cycle;

  constructor(top: Vector3) {
    this.root.position.copy(top);
    for (let i = 0; i < SMOKE.puffs; i++) {
      const puff = new Mesh(PUFF.geometry, PUFF.material);
      this.puffs.push(puff);
      this.root.add(puff);
    }
  }

  update(dt: number): void {
    this.time += dt;
    this.puffs.forEach((puff, i) => {
      const age = (((this.time / SMOKE.cycle + i / SMOKE.puffs) % 1) + 1) % 1;
      // Grows while rising, then shrinks away at the top: no pop, no flash.
      const size = (SMOKE.size.from + (SMOKE.size.to - SMOKE.size.from) * age) * Math.sin(age * Math.PI);
      puff.scale.setScalar(Math.max(0.001, size));
      puff.position.set(SMOKE.drift * age * age, SMOKE.rise * age, 0);
    });
  }
}

/** Highest points closer than this to the top count as the top. */
const TOP_BAND = 0.06;
/** A chimney is a small top: wider than this, the top is a roof ridge (no smoke). */
const CHIMNEY_MAX_WIDTH = 0.9;
const chimneys = new Map<string, Vector3 | null>();

/**
 * Top of the chimney of a house model, found on its geometry (the pack names no chimney): the
 * highest vertices, if they form a small cluster. Null for a house whose top is its roof ridge.
 * Measured once per model, on an unplaced clone (`house` at the origin, not rotated).
 */
export function chimneyTop(model: string, house: Object3D): Vector3 | null {
  const known = chimneys.get(model);
  if (known !== undefined) return known?.clone() ?? null;
  house.updateMatrixWorld(true);
  const points: Vector3[] = [];
  house.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    const positions = child.geometry.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < positions.count; i++) points.push(new Vector3().fromBufferAttribute(positions, i).applyMatrix4(child.matrixWorld));
  });
  let top: Vector3 | null = null;
  if (points.length > 0) {
    const highest = points.reduce((max, p) => Math.max(max, p.y), -Infinity);
    const cluster = points.filter((p) => p.y > highest - TOP_BAND);
    const min = cluster.reduce((m, p) => m.min(p), cluster[0]!.clone());
    const max = cluster.reduce((m, p) => m.max(p), cluster[0]!.clone());
    if (Math.max(max.x - min.x, max.z - min.z) < CHIMNEY_MAX_WIDTH) top = new Vector3((min.x + max.x) / 2, highest, (min.z + max.z) / 2);
  }
  chimneys.set(model, top);
  return top?.clone() ?? null;
}
