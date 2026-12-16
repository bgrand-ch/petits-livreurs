import { Group, type Vector3 } from 'three';
import { KEEPER_MODELS } from '../config/models';
import type { KeeperId } from '../game/catalog/catalog';
import { CreatureView } from './CreatureView';
import type { ModelSource } from './ModelLibrary';

/** Height of the little mascot riding on the roof (metres): tiny, like a key ring charm (user feedback). */
const MASCOT_HEIGHT = 0.3;
/** It faces the follow camera behind the vehicle: the child sees its face. */
const FACE_CAMERA = Math.PI;

/**
 * The character of the sticker chosen in the journal, as a little plush riding on the vehicle
 * roof (decorative reward, GDD §15.3; user choice 15/12/2026, more fun than a flat sticker).
 * It breathes slowly, and hops for joy at the delivery or with a start on a bump (user request:
 * a companion that reacts).
 */
export class RoofMascot {
  readonly root = new Group();
  private creature: CreatureView | null = null;
  private keeper: KeeperId | null = null;

  /**
   * `spot`: middle of the roof, on its surface, in the vehicle model's own space; `parentScale`: that
   * model's scale, undone here so the mascot keeps its real size.
   */
  constructor(
    private readonly models: ModelSource,
    spot: Vector3,
    parentScale: number,
  ) {
    this.root.position.copy(spot);
    this.root.scale.setScalar(1 / parentScale);
  }

  /** Puts the character of `keeper` on the roof, or nobody. */
  set(keeper: KeeperId | null): void {
    if (keeper === this.keeper) return;
    this.keeper = keeper;
    this.creature?.dispose();
    this.creature = null;
    if (!keeper) return;
    const spec = KEEPER_MODELS[keeper];
    this.creature = new CreatureView(spec, this.models);
    this.creature.root.scale.setScalar(MASCOT_HEIGHT / spec.size);
    this.creature.root.rotation.y = FACE_CAMERA;
    this.root.add(this.creature.root);
  }

  /** A little happy hop (delivery done, or a bump on the road): it lives the ride with the child. */
  cheer(): void {
    this.creature?.wave();
  }

  update(dt: number): void {
    this.creature?.update(dt, null);
  }

  dispose(): void {
    this.creature?.dispose();
    this.root.removeFromParent();
  }
}
