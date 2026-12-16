/**
 * Graphics quality profiles (GDD §19.4). Plain data: automatic selection comes in phase 8,
 * after measurements on an ordinary laptop. Manual choice: `?quality=low|standard|high`.
 */
export interface QualityProfile {
  readonly maxPixelRatio: number;
  readonly antialias: boolean;
  readonly shadows: boolean;
  readonly shadowMapSize: number;
  /** Share of the scenery (trees, houses) that is displayed. 1 = everything. */
  readonly sceneryDensity: number;
}

export const QUALITY_PROFILES = {
  high: { maxPixelRatio: 2, antialias: true, shadows: true, shadowMapSize: 2048, sceneryDensity: 1 },
  standard: { maxPixelRatio: 1.5, antialias: true, shadows: true, shadowMapSize: 1024, sceneryDensity: 1 },
  low: { maxPixelRatio: 1, antialias: false, shadows: false, shadowMapSize: 512, sceneryDensity: 0.5 },
} as const satisfies Record<string, QualityProfile>;

export type QualityLevel = keyof typeof QUALITY_PROFILES;

export const DEFAULT_QUALITY: QualityLevel = 'standard';

export function resolveQuality(requested: string | null): QualityProfile {
  const level = requested !== null && requested in QUALITY_PROFILES ? (requested as QualityLevel) : DEFAULT_QUALITY;
  return QUALITY_PROFILES[level];
}
