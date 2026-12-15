import { Sky } from './Sky';
import { Color, DirectionalLight, Fog, HemisphereLight, PCFShadowMap, Scene, WebGLRenderer, type Camera } from 'three';
import type { QualityProfile } from '../config/quality';
import { PALETTE } from '../config/palette';
import { WORLD } from '../config/world';

const WORLD_FOG = WORLD.fog;

/** True if the browser can create a WebGL 2 context (GDD §18.4). */
export function supportsWebGL2(): boolean {
  try {
    return document.createElement('canvas').getContext('webgl2') !== null;
  } catch {
    return false;
  }
}

/**
 * Owns the WebGL renderer, the scene and the lighting. Soft, fixed daylight
 * (no day/night cycle, appendix A11), one directional light with optional soft shadow.
 */
/** Sun offset from the point it lights (the vehicle), and the half size of its shadow area. */
const SUN_OFFSET = { x: -32, y: 60, z: -32 };
const SHADOW_EXTENT = 45;

export class Renderer {
  readonly scene = new Scene();
  readonly webgl: WebGLRenderer;
  private readonly sun = new DirectionalLight('#fff4e0', 2.1);
  private readonly sky = new Sky();

  constructor(
    private readonly container: HTMLElement,
    private readonly quality: QualityProfile,
  ) {
    this.webgl = new WebGLRenderer({ antialias: quality.antialias, powerPreference: 'high-performance' });
    this.webgl.setPixelRatio(Math.min(window.devicePixelRatio, quality.maxPixelRatio));
    this.webgl.shadowMap.enabled = quality.shadows;
    this.webgl.shadowMap.type = PCFShadowMap;
    this.webgl.domElement.classList.add('game-canvas');
    container.appendChild(this.webgl.domElement);

    this.scene.background = new Color(PALETTE.skyHorizon);
    // The fog melts the far world into the horizon colour of the sky dome.
    this.scene.fog = new Fog(PALETTE.skyHorizon, WORLD_FOG.near, WORLD_FOG.far);
    this.scene.add(this.sky.root);
    this.addLights();
    this.resize();
  }

  /** Size of the drawing area in CSS pixels. */
  get size(): { width: number; height: number } {
    return { width: this.container.clientWidth || window.innerWidth, height: this.container.clientHeight || window.innerHeight };
  }

  resize(): void {
    const { width, height } = this.size;
    this.webgl.setSize(width, height);
  }

  /**
   * Keeps the sun and its shadow area above `point` (the world is generated around the vehicle).
   * The point snaps to shadow texels so that shadow edges do not shimmer while driving.
   */
  follow(point: { x: number; z: number }, dt = 0): void {
    this.sky.update(dt, point);
    const texel = (2 * SHADOW_EXTENT) / this.quality.shadowMapSize;
    const x = Math.round(point.x / texel) * texel;
    const z = Math.round(point.z / texel) * texel;
    this.sun.position.set(x + SUN_OFFSET.x, SUN_OFFSET.y, z + SUN_OFFSET.z);
    this.sun.target.position.set(x, 0, z);
  }

  render(camera: Camera): void {
    this.webgl.render(this.scene, camera);
  }

  /** Development statistics (GDD §19.5). */
  get stats(): { calls: number; triangles: number; textures: number; geometries: number } {
    const { render, memory } = this.webgl.info;
    return { calls: render.calls, triangles: render.triangles, textures: memory.textures, geometries: memory.geometries };
  }

  dispose(): void {
    this.sky.dispose();
    this.webgl.dispose();
    this.webgl.domElement.remove();
  }

  private addLights(): void {
    this.scene.add(new HemisphereLight('#fdf8ee', PALETTE.ground, 2.2));

    const sun = this.sun;
    this.follow({ x: 0, z: 0 });
    sun.castShadow = this.quality.shadows;
    sun.shadow.mapSize.set(this.quality.shadowMapSize, this.quality.shadowMapSize);
    const extent = SHADOW_EXTENT;
    Object.assign(sun.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent, near: 1, far: 160 });
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 3;
    this.scene.add(sun, sun.target);
  }
}
