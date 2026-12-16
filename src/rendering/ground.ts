import { MeshLambertMaterial } from 'three';
import { WORLD } from '../config/world';
import { curved } from './curvedWorld';

const MEADOW = WORLD.meadow;

/** The meadow's shading: wide gentle patches and a very fine grain. */
const MEADOW_FRAGMENT = /* glsl */ `
#include <color_fragment>
float patches = meadowNoise( vGroundXZ * ${MEADOW.patchScale.toFixed(3)} ) * 0.6 + meadowNoise( vGroundXZ * ${(MEADOW.patchScale * 2.8).toFixed(3)} ) * 0.4;
float grain = meadowNoise( vGroundXZ * ${MEADOW.grainScale.toFixed(3)} );
diffuseColor.rgb *= ${(1 - MEADOW.patches / 2).toFixed(3)} + ${MEADOW.patches.toFixed(3)} * patches + ${MEADOW.grain.toFixed(3)} * ( grain - 0.5 );
`;

/** Soft value noise (0–1). */
const NOISE = /* glsl */ `
varying vec2 vGroundXZ;
float meadowHash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float meadowNoise( vec2 p ) {
  vec2 i = floor( p );
  vec2 f = fract( p );
  vec2 u = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( meadowHash( i ), meadowHash( i + vec2( 1.0, 0.0 ) ), u.x ), mix( meadowHash( i + vec2( 0.0, 1.0 ) ), meadowHash( i + vec2( 1.0, 1.0 ) ), u.x ), u.y );
}
`;

/**
 * The meadow (user feedback: "pas une simple couleur lisse sans vie"): the ground colour with wide,
 * soft lighter and darker patches and a very fine grain, faint enough to stay calm (GDD §5), drawn
 * on the round world. One material per world (its colour turns white in winter).
 */
export function meadowMaterial(colour: string): MeshLambertMaterial {
  const material = curved(new MeshLambertMaterial({ color: colour }));
  const bend = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    bend.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGroundXZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGroundXZ = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}`).replace('#include <color_fragment>', MEADOW_FRAGMENT);
  };
  material.customProgramCacheKey = () => 'curved-meadow';
  return material;
}
