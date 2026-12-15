import type { Group } from 'three';
import type { KeeperId, ProductId } from '../game/catalog/catalog';
import type { Pose } from '../game/driving/pose';

export interface VehicleMotion {
  readonly bounce: number;
  readonly roll: number;
  readonly cargoTilt: number;
  /** Cartoon squash (negative: flattened) or stretch (positive) of the body, as a share of its height. */
  readonly squash: number;
  /** The cargo hops above the bed for a moment after a bump (m). */
  readonly cargoHop: number;
  /** Nose up (negative) when speeding up, down when slowing (rad). */
  readonly pitch: number;
}

/** What the world needs from any vehicle model (truck, train): placed from the game state only. */
export interface VehicleView {
  readonly root: Group;
  /** Places the vehicle. `yaw` is the small steering yaw (positive towards the right). */
  sync(pose: Pose, groundHeight: number, distance: number, yaw: number): void;
  /** Shows the loaded products (visible cargo, appendix A2). */
  setCargo(products: readonly ProductId[]): void;
  /** Paints the vehicle in the colour chosen in the journal (decorative reward, GDD §15.3). */
  setColour(colour: string): void;
  /** Puts the chosen sticker's character on the roof as a little mascot, or nobody (decorative reward, GDD §15.3). */
  setRoofMascot(keeper: KeeperId | null): void;
  /** The roof mascot hops (delivery done, a bump). */
  cheer(): void;
  /** Micro-animations of the vehicle itself (the mascot breathing). */
  animate(dt: number): void;
  /** Body bounce (m), body roll (rad) and cargo tilt in turns (rad): small, readable motion (GDD §8.3). */
  setMotion(motion: VehicleMotion): void;
  /** Frees what the vehicle created for itself (its shared materials belong to the world). */
  dispose(): void;
}
