import { BackSide, BufferAttribute, Color, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, SphereGeometry, type BufferGeometry } from 'three';
import { PALETTE } from '../config/palette';

const SKY_RADIUS = 400;
/** Soft clouds far around the vehicle, drifting very slowly (GDD §5.3: rare, slow background motion). */
const CLOUDS = { count: 7, distance: { min: 70, max: 120 }, height: { min: 28, max: 42 }, drift: 0.35, wrap: 130 };
const PUFFS = [
  [0, 0, 0, 5],
  [4.5, -0.8, 0.6, 3.6],
  [-4.2, -1, -0.4, 3.4],
  [1.6, 1.4, -0.8, 3.2],
] as const;

/**
 * A sky gradient (pale at the horizon, bluer above) and a few slow clouds. It follows the
 * vehicle, so the sky always looks the same: calm and stable (GDD §5.1).
 */
export class Sky {
  readonly root = new Group();
  private readonly geometries: BufferGeometry[] = [];
  private readonly skyMaterial = new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false });
  private readonly cloudMaterial = new MeshLambertMaterial({ color: PALETTE.cloud, fog: false, emissive: PALETTE.cloud, emissiveIntensity: 0.35 });
  private readonly clouds: Group[] = [];

  constructor() {
    const dome = new SphereGeometry(SKY_RADIUS, 32, 16);
    const position = dome.attributes.position!;
    const colours = new Float32Array(position.count * 3);
    const horizon = new Color(PALETTE.skyHorizon);
    const zenith = new Color(PALETTE.skyZenith);
    const colour = new Color();
    for (let i = 0; i < position.count; i++) {
      const t = Math.max(0, position.getY(i) / SKY_RADIUS);
      colour.lerpColors(horizon, zenith, Math.pow(t, 0.6)).toArray(colours, i * 3);
    }
    dome.setAttribute('color', new BufferAttribute(colours, 3));
    this.geometries.push(dome);
    const sky = new Mesh(dome, this.skyMaterial);
    sky.renderOrder = -1;
    this.root.add(sky);

    const puff = new IcosahedronGeometry(1, 2);
    this.geometries.push(puff);
    for (let i = 0; i < CLOUDS.count; i++) {
      const cloud = new Group();
      for (const [x, y, z, r] of PUFFS) {
        const mesh = new Mesh(puff, this.cloudMaterial);
        mesh.position.set(x, y, z);
        mesh.scale.set(r, r * 0.7, r);
        cloud.add(mesh);
      }
      const angle = (i / CLOUDS.count) * Math.PI * 2 + i * 0.7;
      const distance = CLOUDS.distance.min + ((i * 37) % 50) / 50 * (CLOUDS.distance.max - CLOUDS.distance.min);
      cloud.position.set(Math.cos(angle) * distance, CLOUDS.height.min + ((i * 13) % 10) / 10 * (CLOUDS.height.max - CLOUDS.height.min), Math.sin(angle) * distance);
      cloud.scale.setScalar(0.8 + (i % 3) * 0.25);
      this.clouds.push(cloud);
      this.root.add(cloud);
    }
  }

  /** Keeps the sky around `point` and lets the clouds drift. */
  update(dt: number, point: { x: number; z: number }): void {
    this.root.position.set(point.x, 0, point.z);
    for (const cloud of this.clouds) {
      cloud.position.x += CLOUDS.drift * dt;
      if (cloud.position.x > CLOUDS.wrap) cloud.position.x -= 2 * CLOUDS.wrap;
    }
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    this.skyMaterial.dispose();
    this.cloudMaterial.dispose();
  }
}
