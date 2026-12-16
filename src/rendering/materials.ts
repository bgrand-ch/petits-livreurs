import { Color, DoubleSide, MeshLambertMaterial } from 'three';
import { curved } from './curvedWorld';

/**
 * Shared matte materials (GDD §4.4 painted wood / matte plastic, §19.3 material reuse).
 * Lambert shading is cheap and avoids shiny reflections.
 * They all draw on the round world (`curvedWorld.ts`).
 */
export class MaterialLibrary {
  private readonly cache = new Map<string, MeshLambertMaterial>();

  get(color: string): MeshLambertMaterial {
    return this.cached(color, false);
  }

  /** Same colour, drawn on both faces: for a thin shell seen from both sides (the tunnel's mountain). */
  getDoubleSided(color: string): MeshLambertMaterial {
    return this.cached(color, true);
  }

  /** A colour with a little light of its own: a shaded place that must never look dark (the tunnel). */
  getGlowing(color: string, glow: string): MeshLambertMaterial {
    const material = this.cached(color, false, `|${glow}`);
    material.emissive.set(glow);
    return material;
  }

  /** See-through panes (the car wash walls). */
  getGlass(color: string, opacity: number): MeshLambertMaterial {
    const material = this.cached(color, false, `|glass${opacity}`);
    material.transparent = true;
    material.opacity = opacity;
    material.depthWrite = false;
    return material;
  }

  private cached(color: string, doubleSided: boolean, suffix = ''): MeshLambertMaterial {
    const key = `${color}${doubleSided ? '|both' : ''}${suffix}`;
    let material = this.cache.get(key);
    if (!material) {
      material = curved(new MeshLambertMaterial(doubleSided ? { color: new Color(color), side: DoubleSide } : { color: new Color(color) }));
      this.cache.set(key, material);
    }
    return material;
  }

  dispose(): void {
    for (const material of this.cache.values()) material.dispose();
    this.cache.clear();
  }
}
