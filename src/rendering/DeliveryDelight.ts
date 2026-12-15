import { Group, Vector3, type Object3D } from 'three';
import type { EffectId } from '../config/audio';
import { GAMEPLAY } from '../config/gameplay';
import type { Delight, ProductId } from '../game/catalog/catalog';
import type { Vec2 } from '../game/driving/vec2';
import type { ModelSource } from './ModelLibrary';
import { createProductMesh } from './products';
import { VASE_MODEL } from '../config/models';

/** Where the product is held, in the keeper's space (it faces +Z): in front of its mouth. */
const HELD = { height: 0.95, front: 0.65 };
/** It rises from the counter first. */
const RISE = { from: { height: 0.4, front: 1.3 }, duration: 0.6 };
/** Eating: three bites, the last one finishes it. */
const BITES = [1.0, 1.7, 2.4] as const;
const BITE_SCALE = [0.72, 0.48, 0] as const;
/** Arranging: one slow sniff, then the flowers go into a vase beside the keeper and stay there. */
const SNIFFS = [0.9] as const;
const SNIFF = { duration: 0.6, closer: 0.25 };
const VASE = { x: 0.8, front: 0.55, appear: 0.3, top: 0.42, place: { from: 1.8, to: 2.7 } };
/** Playing: the little vehicle drives slow circles in front of the keeper. */
const PLAY = { centre: 1.4, radius: 0.7, turnsPerSecond: 0.35 };
/** The whole scene (one source with the game, which shows the star card after it). */
const DURATION = GAMEPLAY.delight;

/**
 * The keeper enjoys the delivery (user request "livraison vivante"): eats it with a happy
 * "miam", puts the flowers in a vase, or plays with the toy vehicle, then hops for joy. The child sees
 * what the delivery was for. Read-only view: it is started and stopped by the world.
 */
export class DeliveryDelight {
  readonly root = new Group();
  private item: Group | null = null;
  private vase: Group | null = null;
  private style: Delight = 'eat';
  private time = 0;
  private next = 0;
  private finished = true;

  constructor(
    private readonly models: ModelSource,
    private readonly playEffect: (effect: EffectId) => void,
  ) {}

  /** True while the scene plays. */
  get playing(): boolean {
    return !this.finished;
  }

  /** Starts the scene in front of `keeper` (placed in the same parent). */
  start(style: Delight, productId: ProductId, keeper: Object3D): void {
    this.stop();
    keeper.parent?.add(this.root);
    this.root.position.copy(keeper.position);
    this.root.rotation.copy(keeper.rotation);
    this.style = style;
    this.time = 0;
    this.next = 0;
    this.finished = false;
    this.item = createProductMesh(productId, this.models);
    this.root.add(this.item);
    if (style === 'arrange') {
      this.vase = this.models.create(VASE_MODEL);
      this.vase.position.set(VASE.x, 0, VASE.front);
      this.vase.scale.setScalar(0);
      this.root.add(this.vase);
    }
    if (style === 'play') this.playEffect('pop');
    this.update(0);
  }

  stop(): void {
    if (this.item) this.root.remove(this.item);
    if (this.vase) this.root.remove(this.vase);
    this.item = null;
    this.vase = null;
    this.finished = true;
    this.root.removeFromParent();
  }

  /**
   * Advances the scene. Returns true once, when it ends (the keeper then hops for joy).
   */
  update(dt: number): boolean {
    if (this.finished || !this.item) return false;
    this.time += dt;
    if (this.style === 'play') this.updatePlay();
    else this.updateHeld();
    if (this.time >= DURATION[this.style]) {
      // The scene ends, what it left stays (flowers in their vase, the toy) until the world moves on.
      this.finished = true;
      return true;
    }
    return false;
  }

  /** Where the keeper should look while it plays (world position), else null. */
  lookTarget(): Vec2 | null {
    if (this.finished || !this.item || this.style !== 'play') return null;
    const world = this.item.getWorldPosition(LOOK);
    return { x: world.x, z: world.z };
  }

  private updateHeld(): void {
    const item = this.item!;
    const rise = Math.min(1, this.time / RISE.duration);
    const eased = rise * rise * (3 - 2 * rise);
    let front = RISE.from.front + (HELD.front - RISE.from.front) * eased;
    const height = RISE.from.height + (HELD.height - RISE.from.height) * eased;
    let scale = 1;
    if (this.style === 'eat') {
      // Each bite shrinks the treat with a little squash and a happy "miam".
      while (this.next < BITES.length && this.time >= BITES[this.next]!) {
        if (this.next !== 1) this.playEffect('yum');
        this.next += 1;
      }
      const eaten = this.next === 0 ? 1 : BITE_SCALE[this.next - 1]!;
      const sinceBite = this.next === 0 ? 1 : this.time - BITES[this.next - 1]!;
      const squash = sinceBite < 0.2 ? 0.12 * Math.sin((sinceBite / 0.2) * Math.PI) : 0;
      scale = eaten;
      item.scale.set(scale * (1 + squash), scale * (1 - squash), scale * (1 + squash));
    } else {
      // A slow sniff: the flowers come close to the nose and go back.
      for (const at of SNIFFS) {
        const t = (this.time - at) / SNIFF.duration;
        if (t > 0 && t < 1) front -= SNIFF.closer * Math.sin(t * Math.PI);
      }
      if (this.next < SNIFFS.length && this.time >= SNIFFS[this.next]!) {
        this.playEffect('yum');
        this.next += 1;
      }
      // Then into the vase beside the keeper, where they stay.
      const k = Math.min(1, Math.max(0, (this.time - VASE.place.from) / (VASE.place.to - VASE.place.from)));
      const eased = k * k * (3 - 2 * k);
      const vaseShown = Math.min(1, Math.max(0, (this.time - VASE.appear) / 0.35));
      this.vase?.scale.setScalar(vaseShown);
      item.position.set(VASE.x * eased, height + (VASE.top - height) * eased + 0.25 * Math.sin(k * Math.PI), front + (VASE.front - front) * eased);
      return;
    }
    item.position.set(0, height, front);
  }

  private updatePlay(): void {
    const item = this.item!;
    const angle = this.time * PLAY.turnsPerSecond * Math.PI * 2;
    item.position.set(Math.sin(angle) * PLAY.radius, 0, PLAY.centre + Math.cos(angle) * PLAY.radius);
    // Faces where it drives: along the circle.
    item.rotation.y = angle + Math.PI / 2;
  }
}

const LOOK = new Vector3();
