import {
  Box3,
  Color,
  Group,
  Mesh,
  MeshLambertMaterial,
  SRGBColorSpace,
  CanvasTexture,
  Vector3,
  type AnimationClip,
  type Material,
  type Object3D,
  type Texture,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BUILDING_REPAINTS, isBuilding, MATERIAL_COLOURS, MODEL_MATERIAL_COLOURS, modelUrl, type ModelSpec } from '../config/models';
import { curved } from './curvedWorld';

interface LoadedModel {
  readonly scene: Object3D;
  readonly animations: AnimationClip[];
  /** Size of the untouched model (metres in the pack's own unit). */
  readonly size: Vector3;
  readonly centre: Vector3;
  readonly bottom: number;
}

/** What views need from the model library (tests pass a stand-in that makes empty groups). */
export interface ModelSource {
  create(spec: ModelSpec): Group;
  animations(spec: ModelSpec): readonly AnimationClip[];
  /** Repaints the `swatches` largest colour areas of a vehicle (default 1). */
  paint(root: Object3D, colour: string, swatches?: number): void;
}

/**
 * The Kenney models (config/models.ts), loaded once before the game starts and then cloned.
 * Clones share geometries and materials (GDD §19.3); every material is turned into a matte,
 * curved-world Lambert material (GDD §4.4: matte toy look, no shiny reflections).
 */
export class ModelLibrary implements ModelSource {
  private readonly models = new Map<string, LoadedModel>();
  private readonly materials = new Map<Material, MeshLambertMaterial>();
  private readonly tinted = new Map<string, MeshLambertMaterial>();
  private readonly ownTextures: Texture[] = [];
  /** Repainted atlas of each building pack, shared by all its buildings. */
  private readonly buildingAtlases = new Map<string, CanvasTexture>();

  /** Loads every model of `specs` (each file once). Rejects if a file is missing. */
  static async load(specs: readonly ModelSpec[]): Promise<ModelLibrary> {
    const library = new ModelLibrary();
    const loader = new GLTFLoader();
    const files = [...new Set(specs.map((spec) => spec.model))];
    await Promise.all(
      files.map(async (model) => {
        const gltf = await loader.loadAsync(modelUrl(model));
        library.adopt(model, gltf.scene, gltf.animations);
      }),
    );
    return library;
  }

  /** A new instance of `spec`: centred on X/Z, standing on y = 0, scaled to its size. */
  create(spec: ModelSpec): Group {
    const model = this.get(spec.model);
    const scale = spec.size / measure(model.size, spec.fit);
    const instance = model.scene.clone(true);
    instance.scale.setScalar(scale);
    instance.position.set(-model.centre.x * scale, -model.bottom * scale, -model.centre.z * scale);
    const wrapper = new Group();
    wrapper.add(instance);
    return wrapper;
  }

  animations(spec: ModelSpec): readonly AnimationClip[] {
    return this.get(spec.model).animations;
  }

  /**
   * Repaints the main colour of `root` (a vehicle) in `colour`. Kenney models paint with one
   * shared colour atlas: the texel covering most of the body is the paint, and a copy of the
   * atlas with that texel colour replaced gives the new paint (cached per colour).
   */
  paint(root: Object3D, colour: string, swatches = 1): void {
    root.traverse((child) => {
      if (!(child instanceof Mesh) || !(child.material instanceof MeshLambertMaterial)) return;
      const base = (child.userData.baseMaterial as MeshLambertMaterial | undefined) ?? child.material;
      child.userData.baseMaterial = base;
      child.material = this.tintedMaterial(base, paintTexels(root, base, swatches), colour);
    });
  }

  dispose(): void {
    for (const material of [...this.materials.values(), ...this.tinted.values()]) {
      material.map?.dispose();
      material.dispose();
    }
    for (const texture of this.ownTextures) texture.dispose();
    for (const model of this.models.values()) {
      model.scene.traverse((child) => {
        if (child instanceof Mesh) child.geometry.dispose();
      });
    }
    this.models.clear();
    this.materials.clear();
    this.tinted.clear();
  }

  private get(model: string): LoadedModel {
    const loaded = this.models.get(model);
    if (!loaded) throw new Error(`Model not loaded: ${model}`);
    return loaded;
  }

  private adopt(model: string, scene: Object3D, animations: AnimationClip[]): void {
    scene.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      child.material = Array.isArray(child.material) ? child.material.map((m) => this.matte(m, model)) : this.matte(child.material, model);
      child.castShadow = true;
      child.receiveShadow = true;
    });
    scene.updateMatrixWorld(true);
    const box = new Box3().setFromObject(scene);
    this.models.set(model, { scene, animations, size: box.getSize(new Vector3()), centre: box.getCenter(new Vector3()), bottom: box.min.y });
  }

  private matte(source: Material, model: string): MeshLambertMaterial {
    let material = this.materials.get(source);
    if (!material) {
      const { map, color } = source as Material & { map?: Texture | null; color?: Color };
      const tint = MODEL_MATERIAL_COLOURS[model]?.[source.name] ?? MATERIAL_COLOURS[source.name];
      const base = tint ? new Color(tint) : (color?.clone() ?? new Color('#ffffff'));
      // Kenney's untextured (unlit) kits store sRGB colours where glTF expects linear ones.
      if (!tint && !map && source.type === 'MeshBasicMaterial') base.convertSRGBToLinear();
      material = curved(new MeshLambertMaterial({ map: map && isBuilding(model) ? this.buildingAtlas(model, map) : (map ?? null), color: base }));
      this.materials.set(source, material);
      source.dispose();
    }
    return material;
  }

  private buildingAtlas(model: string, source: Texture): CanvasTexture {
    const pack = model.slice(0, model.indexOf('/'));
    let atlas = this.buildingAtlases.get(pack);
    if (!atlas) {
      const { width, height } = source.image as { width: number; height: number };
      atlas = recolouredAtlas(
        source,
        BUILDING_REPAINTS.map(({ u, v, colour }) => ({ texel: { x: Math.floor(u * width), y: Math.floor(v * height) }, colour })),
      );
      this.buildingAtlases.set(pack, atlas);
      this.ownTextures.push(atlas);
    }
    source.dispose();
    return atlas;
  }

  private tintedMaterial(base: MeshLambertMaterial, texels: readonly Texel[], colour: string): MeshLambertMaterial {
    if (!base.map || texels.length === 0) return base;
    const key = `${base.uuid}:${texels.map((t) => `${t.x},${t.y}`).join(';')}:${colour}`;
    let material = this.tinted.get(key);
    if (!material) {
      const map = recolouredAtlas(base.map, texels.map((texel) => ({ texel, colour })));
      this.ownTextures.push(map);
      material = curved(new MeshLambertMaterial({ map, color: base.color.clone() }));
      this.tinted.set(key, material);
    }
    return material;
  }
}

function measure(size: Vector3, fit: ModelSpec['fit']): number {
  if (fit === 'height') return size.y || 1;
  if (fit === 'length') return size.z || 1;
  return Math.max(size.x, size.y, size.z) || 1;
}

interface Texel {
  readonly x: number;
  readonly y: number;
}

/** The atlas texels used by the largest areas of `root`'s meshes drawn with `material`. */
function paintTexels(root: Object3D, material: MeshLambertMaterial, count: number): Texel[] {
  const image = material.map?.image as { width: number; height: number } | undefined;
  if (!image) return [];
  const areas = new Map<string, number>();
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  root.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    const base = (child.userData.baseMaterial as Material | undefined) ?? child.material;
    if (base !== material) return;
    const position = child.geometry.getAttribute('position');
    const uv = child.geometry.getAttribute('uv');
    if (!position || !uv) return;
    const index = child.geometry.getIndex();
    const count = index ? index.count : position.count;
    const vertex = (i: number) => (index ? index.getX(i) : i);
    for (let i = 0; i < count; i += 3) {
      const [i0, i1, i2] = [vertex(i), vertex(i + 1), vertex(i + 2)];
      a.fromBufferAttribute(position, i0);
      b.fromBufferAttribute(position, i1);
      c.fromBufferAttribute(position, i2);
      const area = b.sub(a).cross(c.sub(a)).length();
      const u = (uv.getX(i0) + uv.getX(i1) + uv.getX(i2)) / 3;
      const v = (uv.getY(i0) + uv.getY(i1) + uv.getY(i2)) / 3;
      const key = `${Math.floor(u * image.width)},${Math.floor(v * image.height)}`;
      areas.set(key, (areas.get(key) ?? 0) + area);
    }
  });
  return [...areas.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, count)
    .map(([key]) => {
      const [x, y] = key.split(',').map(Number) as [number, number];
      return { x, y };
    });
}

/** Neighbouring pixels closer than this (per channel) belong to the same colour swatch. */
const SWATCH_STEP = 12;

/**
 * A copy of the atlas where the swatch of each texel becomes its `colour`. Kenney atlases are made of
 * shaded swatches (gradients), so the swatch is grown from the paint texel through gently
 * changing neighbours, and each pixel keeps its shading relative to the texel.
 */
function recolouredAtlas(atlas: Texture, repaints: ReadonlyArray<{ readonly texel: Texel; readonly colour: string }>): CanvasTexture {
  const image = atlas.image as CanvasImageSource & { width: number; height: number };
  const canvas = document.createElement('canvas');
  const width = (canvas.width = image.width);
  const height = (canvas.height = image.height);
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, width, height);
  const data = pixels.data;
  const luma = (i: number): number => 0.3 * data[i * 4]! + 0.59 * data[i * 4 + 1]! + 0.11 * data[i * 4 + 2]!;
  const shades = new Float32Array(width * height).fill(-1);
  const colours = new Uint32Array(width * height);
  for (const { texel, colour } of repaints) {
    const hex = new Color(colour).getHex(); // sRGB bytes, like the atlas pixels
    // UV v runs upwards with flipY, downwards in the image otherwise (glTF textures are not flipped).
    const seed = (atlas.flipY ? height - 1 - texel.y : texel.y) * width + texel.x;
    const reference = Math.max(1, luma(seed));
    const stack = [seed];
    shades[seed] = luma(seed) / reference;
    colours[seed] = hex;
    while (stack.length > 0) {
      const i = stack.pop()!;
      const x = i % width;
      for (const n of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
        if (n < 0 || n >= width * height || shades[n]! >= 0) continue;
        if (Math.max(Math.abs(data[n * 4]! - data[i * 4]!), Math.abs(data[n * 4 + 1]! - data[i * 4 + 1]!), Math.abs(data[n * 4 + 2]! - data[i * 4 + 2]!)) > SWATCH_STEP) continue;
        shades[n] = luma(n) / reference;
        colours[n] = hex;
        stack.push(n);
      }
    }
  }
  for (let i = 0; i < shades.length; i++) {
    const shade = shades[i]!;
    if (shade < 0) continue;
    for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.min(255, Math.round(((colours[i]! >> (16 - 8 * c)) & 255) * shade));
  }
  context.putImageData(pixels, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.flipY = atlas.flipY;
  texture.magFilter = atlas.magFilter;
  texture.minFilter = atlas.minFilter;
  return texture;
}
