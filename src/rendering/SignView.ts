import { CylinderGeometry, Group, Mesh, MeshLambertMaterial, type BufferGeometry, type CanvasTexture } from 'three';
import { SIDE_ARROW_ICONS, signFace } from '../art/icons';
import type { LetterProgress } from '../game/progression/learning';
import { PALETTE } from '../config/palette';
import type { Pose } from '../game/driving/pose';
import type { Branch, Side } from '../game/navigation/RoadNetwork';
import { curved } from './curvedWorld';
import { iconTexture, signFaceLayers } from './iconTexture';
import type { MaterialLibrary } from './materials';
import { createSignBoard, SIGN_BOARD_DEPTH } from './signBoard';

const BOARD_SIZE = 2;
const BOARD_HEIGHT = 2.9;
const BOARD_GAP = 0.25;
const SPACING = BOARD_SIZE + BOARD_GAP;

/** Width of a panel showing `count` boards. */
export const signPanelWidth = (count: number): number => count * SPACING;
const POST_RADIUS = 0.12;
/** Each post reaches above the middle of its board, hidden behind it. */
const POST_HEIGHT = BOARD_HEIGHT + 0.6;
/** Gameplay hint pulse: slow and soft (period ≥ 2 s, GDD §31). */
const HINT_PERIOD = 2.4;
/** The chosen board rises (m) and grows a hair, over the 400 ms of a menu's selected tile. */
const CHOSEN = { lift: 0.25, scale: 1.08, duration: 0.4 };

/**
 * Fork sign beside the road, at the fork: one large picture board per branch, in the same
 * order as the roads (left to right) and each with its arrow (GDD §11.2, appendix A1).
 * `pose` is the centre of the panel, facing the way the vehicle drives.
 */
export class SignView {
  readonly root = new Group();
  private readonly boards = new Map<Side, MeshLambertMaterial>();
  /** Each board and how far it has risen (0–1): the chosen one rises like a selected tile. */
  private readonly lifts = new Map<Side, { readonly board: Group; rise: number }>();
  private readonly textures: CanvasTexture[] = [];
  private readonly geometries: BufferGeometry[] = [];
  private hintTime = 0;

  constructor(pose: Pose, branches: readonly Branch[], letters: LetterProgress | null, materials: MaterialLibrary) {
    // Rule (user feedback): every board stands on its own post, centred under it, so no board
    // ever seems to float. The post rises behind the board to above its middle.
    const postGeometry = new CylinderGeometry(POST_RADIUS, POST_RADIUS + 0.02, POST_HEIGHT, 12);
    this.geometries.push(postGeometry);

    branches.forEach((branch, i) => {
      const texture = iconTexture(
        [...signFaceLayers(signFace(branch.sign, letters), [0.2, 0.08, 0.6, 0.6]), { svg: SIDE_ARROW_ICONS[branch.side], rect: [0.3, 0.66, 0.4, 0.3] }],
        PALETTE.signBoard,
      );
      this.textures.push(texture);
      const material = curved(new MeshLambertMaterial({ map: texture, alphaTest: 0.5, emissive: PALETTE.signHintGlow, emissiveIntensity: 0 }));
      this.boards.set(branch.side, material);

      const board = createSignBoard('square', BOARD_SIZE, material, materials, this.geometries);
      // The panel faces the approaching vehicle (towards −Z locally); +X locally is the driver's left.
      // Its back rests against its own post.
      const x = ((branches.length - 1) / 2 - i) * SPACING;
      board.position.set(x, BOARD_HEIGHT, -(POST_RADIUS + SIGN_BOARD_DEPTH / 2));
      board.rotation.y = Math.PI;
      this.root.add(board);
      this.lifts.set(branch.side, { board, rise: 0 });
      const post = new Mesh(postGeometry, materials.get(PALETTE.signPost));
      post.position.set(x, POST_HEIGHT / 2, 0);
      post.castShadow = true;
      this.root.add(post);
    });

    this.root.position.set(pose.position.x, 0, pose.position.z);
    this.root.rotation.y = pose.heading;
  }

  /**
   * Gently pulses the board on `hintSide`, or none; the board of `chosenSide` rises a little and
   * grows a hair, like the selected tile of a menu (the same selection everywhere, 400 ms).
   */
  update(dt: number, hintSide: Side | null, chosenSide: Side | null = null): void {
    this.hintTime = hintSide ? this.hintTime + dt : 0;
    for (const [side, material] of this.boards) {
      material.emissiveIntensity = side === hintSide ? 0.25 * (1 - Math.cos((2 * Math.PI * this.hintTime) / HINT_PERIOD)) : 0;
    }
    for (const [side, lift] of this.lifts) {
      const target = side === chosenSide ? 1 : 0;
      lift.rise = target > lift.rise ? Math.min(target, lift.rise + dt / CHOSEN.duration) : Math.max(target, lift.rise - dt / CHOSEN.duration);
      const eased = lift.rise * lift.rise * (3 - 2 * lift.rise);
      lift.board.position.y = BOARD_HEIGHT + CHOSEN.lift * eased;
      lift.board.scale.setScalar(1 + (CHOSEN.scale - 1) * eased);
    }
  }

  dispose(): void {
    for (const material of this.boards.values()) material.dispose();
    for (const texture of this.textures) texture.dispose();
    for (const geometry of this.geometries) geometry.dispose();
  }
}
