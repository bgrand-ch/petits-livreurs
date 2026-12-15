import { BufferGeometry, Float32BufferAttribute, Group, Mesh, Vector3, type Object3D } from 'three';
import { PALETTE } from '../config/palette';
import type { MaterialLibrary } from './materials';
import { SUMMER_MODELS } from '../config/models';
import { WORLD } from '../config/world';
import type { PatchKind } from '../game/mission/Mission';
import { Sway } from './microLife';
import type { ModelSource } from './ModelLibrary';
import { localBox } from './vehicleParts';

/** Rows of a little field: columns across, rows along, spacing (m). Fits inside `sceneryGap.patch`. */
const FIELD = { wheat: { columns: 4, rows: 3, spacing: 0.75 }, corn: { columns: 3, rows: 3, spacing: 0.9 } };
/** The field's fence: pieces side by side along its road side (m). */
const FENCE = { pieces: 3, spacing: 1, gap: 0.7 };
/** A round flower bed (offsets from the centre), and water lilies floating on the stream. */
const FLOWER_BED: ReadonlyArray<readonly [number, number]> = [
  [0, 0], [0.7, 0.2], [-0.6, 0.4], [0.3, -0.7], [-0.4, -0.6], [1.1, -0.4], [-1.1, -0.1], [0.1, 0.9], [0.9, 0.8], [-0.8, 0.9],
];
const LILIES: ReadonlyArray<readonly [number, number, number]> = [
  [-0.9, 0.2, 0.4], [0.3, -0.5, 2.1], [1.1, 0.6, 1.2],
];
/**
 * A little grassy hill (m): wide and low, rising gently from the ground level at its edge to a
 * soft round top, like a bump of the meadow (user feedback), never steep. Fits in `sceneryGap.patch`.
 */
const HILL = { radius: 4.6, height: 1.1, depth: 0.8, rings: 10, segments: 32 };

/** A bell-shaped mound of radius 1 and height 1: y = (1 − r²)², flat at the edge and at the top. */
function bellGeometry(rings: number, segments: number): BufferGeometry {
  const positions: number[] = [0, 1, 0];
  const indices: number[] = [];
  for (let i = 1; i <= rings; i++) {
    const r = i / rings;
    const y = (1 - r * r) ** 2;
    for (let j = 0; j < segments; j++) {
      const angle = (j / segments) * Math.PI * 2;
      positions.push(Math.sin(angle) * r, y, Math.cos(angle) * r);
    }
  }
  const ring = (i: number, j: number): number => 1 + (i - 1) * segments + (j % segments);
  for (let j = 0; j < segments; j++) indices.push(0, ring(1, j), ring(1, j + 1));
  for (let i = 2; i <= rings; i++) {
    for (let j = 0; j < segments; j++) indices.push(ring(i - 1, j), ring(i, j), ring(i, j + 1), ring(i - 1, j), ring(i, j + 1), ring(i - 1, j + 1));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Shared by every hill: created once, never freed while the game runs. */
const HILL_GEOMETRY = bellGeometry(HILL.rings, HILL.segments);
/** The lilies float just above the water surface. */
const WATER_TOP = 0.03;

/**
 * A summer patch (summer ambiance): a little wheat or corn field whose plants sway in the
 * breeze, a flower bed, a camping tent, or water lilies on a stream. Built from the pack
 * models as one composition; the generator keeps room around it.
 */
export function buildPatch(kind: PatchKind, models: ModelSource, sways: Sway[], materials: MaterialLibrary): Object3D {
  const group = new Group();
  if (kind === 'hill') {
    // A low, round grassy hill: finely divided so it bends with the round world.
    const hill = new Mesh(HILL_GEOMETRY, materials.get(PALETTE.hillGrass));
    hill.scale.set(HILL.radius, HILL.height, HILL.radius * HILL.depth);
    hill.receiveShadow = true;
    group.add(hill);
  } else if (kind === 'wheat' || kind === 'corn') {
    const { columns, rows, spacing } = FIELD[kind];
    const settings = WORLD.life.sway.decor;
    for (let c = 0; c < columns; c++) {
      for (let r = 0; r < rows; r++) {
        const plant = models.create(SUMMER_MODELS[kind]);
        plant.position.set((c - (columns - 1) / 2) * spacing, 0, (r - (rows - 1) / 2) * spacing);
        plant.rotation.y = ((c * 7 + r * 3) % 4) * (Math.PI / 2);
        group.add(plant);
        const period = settings.period.min + (((c * 5 + r * 11) % 10) / 10) * (settings.period.max - settings.period.min);
        sways.push(new Sway(plant, settings.angle, period));
      }
    }
    // A little wooden fence along the road side (+Z): a tended field, not wild grass.
    const front = ((rows - 1) / 2) * spacing + FENCE.gap;
    for (let c = 0; c < FENCE.pieces; c++) {
      const fence = models.create(SUMMER_MODELS.fence);
      fence.position.set((c - (FENCE.pieces - 1) / 2) * FENCE.spacing, 0, front);
      // Run along the field's front (local X), whichever way the model was made.
      const size = localBox(fence).getSize(SIZE);
      fence.rotation.y = size.z > size.x ? Math.PI / 2 : 0;
      group.add(fence);
    }
  } else if (kind === 'flowers') {
    // A round bed of red, yellow and purple flowers, swaying gently.
    const flowers = [SUMMER_MODELS.flowerRed, SUMMER_MODELS.flowerYellow, SUMMER_MODELS.flowerPurple];
    const settings = WORLD.life.sway.decor;
    FLOWER_BED.forEach(([x, z], i) => {
      const flower = models.create(flowers[i % flowers.length]!);
      flower.position.set(x, 0, z);
      flower.rotation.y = i * 1.7;
      group.add(flower);
      sways.push(new Sway(flower, settings.angle, settings.period.min + (i % 4) * 0.5));
    });
  } else if (kind === 'tent') {
    group.add(models.create(SUMMER_MODELS.tent));
  } else {
    for (const [x, z, turn] of LILIES) {
      const lily = models.create(SUMMER_MODELS.lily);
      lily.position.set(x, WATER_TOP, z);
      lily.rotation.y = turn;
      group.add(lily);
    }
  }
  return group;
}

const SIZE = new Vector3();
