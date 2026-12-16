import { BackSide, BufferAttribute, Color, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, SphereGeometry, type BufferGeometry } from 'three';
import { PALETTE } from '../config/palette';
import { WORLD } from '../config/world';

const SKY_RADIUS = 400;
const CLOUDS = WORLD.clouds;
const SKY = WORLD.sky;
/** One cloud: soft white puffs on top, a flatter blue-grey base underneath (x, y, z, radius). */
const PUFFS = [
  [0, 0.8, 0, 5.5],
  [4.8, 0.2, 0.6, 4],
  [-4.6, 0, -0.4, 3.8],
  [1.8, 2.2, -0.8, 3.6],
  [-1.8, 1.6, 0.9, 3.2],
] as const;
const BASE = [
  [0, -1.2, 0, 6.2],
  [-3.6, -1.3, 0.2, 4.2],
  [3.8, -1.2, -0.2, 4.4],
] as const;

/** The colour of the sky at the horizon: the fog takes it, so the far world melts into the sky. */
export function horizonColour(): Color {
  return new Color(PALETTE.skyHorizon).lerp(new Color(PALETTE.cloud), SKY.haze);
}

/**
 * A sky gradient (pale at the horizon, bluer above) and a few slow clouds. It follows the
 * vehicle, so the sky always looks the same: calm and stable (GDD §5.1).
 */
export class Sky {
  readonly root = new Group();
  private readonly geometries: BufferGeometry[] = [];
  private readonly skyMaterial = new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false });
  private readonly cloudMaterial = new MeshLambertMaterial({ color: PALETTE.cloud, fog: false, emissive: PALETTE.cloud, emissiveIntensity: 0.35 });
  private readonly shadeMaterial = new MeshLambertMaterial({ color: PALETTE.cloudShade, fog: false, emissive: PALETTE.cloudShade, emissiveIntensity: 0.3 });
  private readonly arms: Array<{ readonly arm: Group; readonly speed: number }> = [];

  constructor() {
    // A richer sky (user feedback): the blue deepens upwards, a soft warm glow on the sun's side,
    // a bright haze along the horizon, and faint variations all round. Calm, fixed, never moving.
    const dome = new SphereGeometry(SKY_RADIUS, 64, 32);
    const position = dome.attributes.position!;
    const colours = new Float32Array(position.count * 3);
    const horizon = new Color(PALETTE.skyHorizon);
    const zenith = new Color(PALETTE.skyZenith);
    const glow = new Color(PALETTE.skyGlow);
    const haze = new Color(PALETTE.cloud);
    const colour = new Color();
    const sun = { x: Math.cos(SKY.sunElevation) * Math.sin(SKY.sunAzimuth), y: Math.sin(SKY.sunElevation), z: Math.cos(SKY.sunElevation) * Math.cos(SKY.sunAzimuth) };
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i) / SKY_RADIUS;
      const y = position.getY(i) / SKY_RADIUS;
      const z = position.getZ(i) / SKY_RADIUS;
      // Flat horizon band in the fog colour, then the blue deepens upwards.
      const t = Math.max(0, (y - SKY.band) / (1 - SKY.band));
      const azimuth = Math.atan2(x, z);
      const ripple = SKY.ripple * (Math.sin(azimuth * 3 + 0.7) * 0.6 + Math.sin(azimuth * 7 + 2.1) * 0.4);
      colour.lerpColors(horizon, zenith, Math.min(1, Math.max(0, Math.pow(t, 0.6) + ripple * t * (1 - t))));
      colour.lerp(haze, SKY.haze * Math.max(0, 1 - t / 0.12));
      const towardsSun = Math.max(0, x * sun.x + y * sun.y + z * sun.z);
      colour.lerp(glow, SKY.glow * Math.pow(towardsSun, 8));
      colour.toArray(colours, i * 3);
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
      for (const [puffs, material, squash] of [
        [PUFFS, this.cloudMaterial, 0.75],
        [BASE, this.shadeMaterial, 0.35],
      ] as const) {
        for (const [x, y, z, r] of puffs) {
          const mesh = new Mesh(puff, material);
          mesh.position.set(x, y, z);
          mesh.scale.set(r, r * squash, r);
          cloud.add(mesh);
        }
      }
      // Spread evenly round the ring, at varied distances, heights and sizes (deterministic).
      const share = (k: number): number => ((i * k) % 17) / 17;
      const distance = CLOUDS.distance.min + share(7) * (CLOUDS.distance.max - CLOUDS.distance.min);
      cloud.position.set(0, CLOUDS.height.min + share(5) * (CLOUDS.height.max - CLOUDS.height.min), -distance);
      cloud.scale.setScalar(CLOUDS.size.min + share(3) * (CLOUDS.size.max - CLOUDS.size.min));
      cloud.rotation.y = share(11) * Math.PI;
      // Each cloud turns round the vehicle on its own arm, at its own slow pace (m/s along the ring).
      const arm = new Group();
      arm.rotation.y = (i / CLOUDS.count) * Math.PI * 2;
      arm.add(cloud);
      this.arms.push({ arm, speed: (CLOUDS.drift.min + share(13) * (CLOUDS.drift.max - CLOUDS.drift.min)) / distance });
      this.root.add(arm);
    }
  }

  /** Keeps the sky around `point` and lets the clouds drift. */
  update(dt: number, point: { x: number; z: number }): void {
    this.root.position.set(point.x, 0, point.z);
    for (const { arm, speed } of this.arms) arm.rotation.y += speed * dt;
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    this.skyMaterial.dispose();
    this.cloudMaterial.dispose();
    this.shadeMaterial.dispose();
  }
}
