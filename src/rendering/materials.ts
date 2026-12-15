import { Color, MeshLambertMaterial } from 'three';
import { curved } from './curvedWorld';

/**
 * Shared matte materials (GDD §4.4 painted wood / matte plastic, §19.3 material reuse).
 * Lambert shading is cheap enough for a Raspberry Pi and avoids shiny reflections.
 * They all draw on the round world (`curvedWorld.ts`).
 */
export class MaterialLibrary {
  private readonly cache = new Map<string, MeshLambertMaterial>();

  get(color: string): MeshLambertMaterial {
    let material = this.cache.get(color);
    if (!material) {
      material = curved(new MeshLambertMaterial({ color: new Color(color) }));
      this.cache.set(color, material);
    }
    return material;
  }

  dispose(): void {
    for (const material of this.cache.values()) material.dispose();
    this.cache.clear();
  }
}
