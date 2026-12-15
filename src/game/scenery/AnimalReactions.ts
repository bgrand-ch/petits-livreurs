import { distance, type Vec2 } from '../driving/vec2';

export interface AnimalReactionConfig {
  readonly hornReactionRadius: number;
  readonly animalReactionDuration: number;
  readonly animalReactionCooldown: number;
}

/** A friendly animal standing by the road, identified across frames. */
export interface AnimalSpot {
  readonly id: string;
  readonly at: Vec2;
}

/** Stable id of the `index`-th scenery item of a road piece. */
export const animalId = (segmentId: string, index: number): string => `${segmentId}#${index}`;

/**
 * Friendly animals by the road that wave when the vehicle honks nearby (appendix A4): a simple,
 * rewarding cause and effect. Only the nearest resting animal reacts, once and slowly, then it
 * rests for a while: never a frantic loop. The animals come and go with the generated road, so
 * they are known by id. Pure logic; the 3D view only reads `progress`.
 */
export class AnimalReactions {
  /** Time since each recently reacting animal started its wave; absent = resting. */
  private readonly sinceStart = new Map<string, number>();

  constructor(private readonly config: AnimalReactionConfig) {}

  /**
   * The vehicle honked at `from`: the nearest resting animal in range starts to wave, unless one
   * is already waving (one decorative animation at a time, GDD §5.3).
   */
  honk(from: Vec2, animals: readonly AnimalSpot[]): string | null {
    if (this.waving.length > 0) return null;
    let best: string | null = null;
    let bestDistance = this.config.hornReactionRadius;
    for (const animal of animals) {
      const d = distance(animal.at, from);
      if (d <= bestDistance && !this.sinceStart.has(animal.id)) {
        best = animal.id;
        bestDistance = d;
      }
    }
    if (best !== null) this.sinceStart.set(best, 0);
    return best;
  }

  update(dt: number): void {
    for (const [id, t] of this.sinceStart) {
      if (t + dt >= this.config.animalReactionCooldown) this.sinceStart.delete(id);
      else this.sinceStart.set(id, t + dt);
    }
  }

  /** Progress of an animal's wave in [0, 1], or null when it is still. */
  progress(id: string): number | null {
    const t = this.sinceStart.get(id);
    return t !== undefined && t < this.config.animalReactionDuration ? t / this.config.animalReactionDuration : null;
  }

  /** Ids of the animals waving right now. */
  get waving(): string[] {
    return [...this.sinceStart.keys()].filter((id) => this.progress(id) !== null);
  }

  reset(): void {
    this.sinceStart.clear();
  }
}
