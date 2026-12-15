import { Vector2, type Material } from 'three';
import { WORLD } from '../config/world';

/**
 * "Small planet" look (GDD §5, user feedback 15/12/2026): every vertex is drawn lower the farther
 * it is from the vehicle (y −= curvature · d²), so the ground bends away like a little round world
 * and the horizon hides what is far. Only the drawn position changes: picking, shadows and game
 * logic stay flat and simple. One shared uniform set, moved with the vehicle every frame.
 */
const uniforms = {
  uCurveCentre: { value: new Vector2() },
  uCurvature: { value: WORLD.curvature },
};

/** Moves the top of the round world under the vehicle. */
export function setCurveCentre(x: number, z: number): void {
  uniforms.uCurveCentre.value.set(x, z);
}

const CURVED_PROJECT_VERTEX = /* glsl */ `
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
  mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
vec4 curvedPosition = modelMatrix * mvPosition;
vec2 curveOffset = curvedPosition.xz - uCurveCentre;
curvedPosition.y -= uCurvature * dot( curveOffset, curveOffset );
mvPosition = viewMatrix * curvedPosition;
gl_Position = projectionMatrix * mvPosition;
`;

/** Makes `material` draw on the round world. Returns it, for chaining. */
export function curved<T extends Material>(material: T): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCurveCentre = uniforms.uCurveCentre;
    shader.uniforms.uCurvature = uniforms.uCurvature;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uCurveCentre;\nuniform float uCurvature;')
      .replace('#include <project_vertex>', CURVED_PROJECT_VERTEX);
  };
  material.customProgramCacheKey = () => 'curved-world';
  return material;
}
