import { CircleGeometry, CylinderGeometry, Group, Mesh, PlaneGeometry, type BufferGeometry, type Material } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PALETTE } from '../config/palette';
import type { MaterialLibrary } from './materials';

/** Thickness of a sign board: a real wooden plank, like every other object of the toy world. */
export const SIGN_BOARD_DEPTH = 0.14;
/** The picture face covers this share of the board: a thin wooden rim stays visible around it. */
const FACE_SHARE = 0.92;
/** The face stands a hair in front of the wood, so the two never flicker. */
const FACE_LIFT = 0.006;

/**
 * A sign board with thickness (user feedback 15/12/2026: flat signs looked 2D): a wooden plank,
 * round or square, with the picture face on its front (local +Z). The created geometries are
 * pushed to `geometries`, which the owner frees; `face` belongs to the owner too.
 */
export function createSignBoard(
  shape: 'round' | 'square',
  size: number,
  face: Material,
  materials: MaterialLibrary,
  geometries: BufferGeometry[],
): Group {
  const wood =
    shape === 'round'
      ? new CylinderGeometry(size / 2, size / 2, SIGN_BOARD_DEPTH, 40).rotateX(Math.PI / 2)
      : new RoundedBoxGeometry(size, size, SIGN_BOARD_DEPTH, 2, 0.06);
  const picture = shape === 'round' ? new CircleGeometry((size / 2) * FACE_SHARE, 40) : new PlaneGeometry(size * FACE_SHARE, size * FACE_SHARE);
  geometries.push(wood, picture);

  const board = new Group();
  const plank = new Mesh(wood, materials.get(PALETTE.signPost));
  plank.castShadow = true;
  const front = new Mesh(picture, face);
  front.position.z = SIGN_BOARD_DEPTH / 2 + FACE_LIFT;
  board.add(plank, front);
  return board;
}
