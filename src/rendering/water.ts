import { MeshLambertMaterial } from 'three';
import { PALETTE } from '../config/palette';
import { WORLD } from '../config/world';
import { curved } from './curvedWorld';

const WAVES = WORLD.water;
const uniforms = { uWaterTime: { value: 0 } };

/** Lets the little waves move (call once per frame). */
export function updateWater(dt: number): void {
  uniforms.uWaterTime.value += dt;
}

const RIPPLE_FRAGMENT = /* glsl */ `
#include <color_fragment>
float waveA = sin( vWaterXZ.x * ${WAVES.scale.toFixed(3)} + uWaterTime * ${WAVES.speed.toFixed(3)} );
float waveB = sin( vWaterXZ.y * ${(WAVES.scale * 0.8).toFixed(3)} - uWaterTime * ${(WAVES.speed * 0.75).toFixed(3)} );
float ripple = smoothstep( 0.55, 0.95, waveA * waveB );
diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 1.0 ), ripple * ${WAVES.lightness.toFixed(3)} );
`;

let shared: MeshLambertMaterial | null = null;

/**
 * Water of the streams and puddles (user request: "mini-vagues"): soft light bands that ripple
 * slowly over the surface, faint and never flickering (a micro-animation, GDD §5.8). Drawn on the
 * round world like everything else. One shared material, created once, never freed.
 */
export function waterMaterial(): MeshLambertMaterial {
  if (shared) return shared;
  const material = curved(new MeshLambertMaterial({ color: PALETTE.water }));
  const bend = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    bend.call(material, shader, renderer);
    shader.uniforms.uWaterTime = uniforms.uWaterTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWaterXZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWaterXZ = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uWaterTime;\nvarying vec2 vWaterXZ;')
      .replace('#include <color_fragment>', RIPPLE_FRAGMENT);
  };
  material.customProgramCacheKey = () => 'curved-water';
  shared = material;
  return material;
}
