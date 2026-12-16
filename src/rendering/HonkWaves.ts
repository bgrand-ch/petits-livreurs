import { Group, Mesh, MeshBasicMaterial, TorusGeometry } from 'three';
import { PALETTE } from '../config/palette';
import type { Pose } from '../game/driving/pose';
import { curved } from './curvedWorld';

/**
 * Three little arcs leave the front of the vehicle when it honks (user request: a small horn
 * animation), growing and fading softly, like sound waves. They stand across the road, so the
 * follow camera behind sees them open up ahead. Calm: one short puff, never a flash (GDD §5.3).
 * `front`/`height`: where the waves start, ahead of the vehicle's centre (m).
 */
const WAVES = { count: 3, stagger: 0.14, life: 0.7, from: 0.25, to: 0.9, tube: 0.05, arc: (150 * Math.PI) / 180, front: 1.4, height: 1.1, travel: 0.8 };

export class HonkWaves {
  readonly root = new Group();
  private readonly geometry = new TorusGeometry(1, WAVES.tube, 6, 20, WAVES.arc);
  private readonly waves: Array<{ readonly mesh: Mesh; readonly material: MeshBasicMaterial }> = [];
  private time = Infinity;

  constructor() {
    for (let i = 0; i < WAVES.count; i++) {
      // Each arc fades on its own: one small material each.
      const material = curved(new MeshBasicMaterial({ color: PALETTE.honkWave, transparent: true, depthWrite: false }));
      const mesh = new Mesh(this.geometry, material);
      // Upright across the road, its middle at the top (an arch over the front of the vehicle).
      mesh.rotation.set(0, 0, Math.PI / 2 - WAVES.arc / 2);
      mesh.visible = false;
      this.waves.push({ mesh, material });
      this.root.add(mesh);
    }
    this.root.visible = false;
  }

  /** Starts a puff of waves. */
  start(): void {
    this.time = 0;
    this.root.visible = true;
  }

  /** Follows the vehicle (`pose`) and moves the waves. */
  update(dt: number, pose: Pose): void {
    if (this.time > WAVES.life + WAVES.stagger * WAVES.count) {
      this.root.visible = false;
      return;
    }
    this.time += dt;
    this.root.position.set(pose.position.x + Math.sin(pose.heading) * WAVES.front, WAVES.height, pose.position.z + Math.cos(pose.heading) * WAVES.front);
    this.root.rotation.y = pose.heading;
    this.waves.forEach(({ mesh, material }, i) => {
      const t = (this.time - i * WAVES.stagger) / WAVES.life;
      mesh.visible = t > 0 && t < 1;
      if (!mesh.visible) return;
      const eased = 1 - (1 - t) * (1 - t);
      mesh.scale.setScalar(WAVES.from + (WAVES.to - WAVES.from) * eased);
      mesh.position.z = WAVES.travel * eased;
      material.opacity = 1 - t;
    });
  }

  dispose(): void {
    this.geometry.dispose();
    for (const { material } of this.waves) material.dispose();
    this.root.removeFromParent();
  }
}
