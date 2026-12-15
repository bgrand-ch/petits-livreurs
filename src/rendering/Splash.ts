import { Group, Mesh, SphereGeometry, type Material } from 'three';
import type { Pose } from '../game/driving/pose';

/** A handful of drops (never a shower of particles, GDD §5.6), thrown up and out, falling back. */
const DROPS = { count: 8, radius: 0.07, speed: { up: 2.4, out: 1.6 }, gravity: 7, life: 0.8, height: 0.15 };

/**
 * Drops of water that splash around the wheels when the truck drives through a puddle (user
 * request: "une flaque qui éclabousse"). A small reusable pool: nothing is created while playing.
 */
export class Splash {
  readonly root = new Group();
  private readonly geometry = new SphereGeometry(DROPS.radius, 8, 6);
  private readonly drops: Array<{ readonly mesh: Mesh; vx: number; vy: number; vz: number }> = [];
  private time = Infinity;

  constructor(material: Material) {
    for (let i = 0; i < DROPS.count; i++) {
      const mesh = new Mesh(this.geometry, material);
      mesh.visible = false;
      this.drops.push({ mesh, vx: 0, vy: 0, vz: 0 });
      this.root.add(mesh);
    }
  }

  /** Splashes around `pose` (the truck's position and heading). */
  start(pose: Pose): void {
    this.time = 0;
    this.drops.forEach((drop, i) => {
      // Fanned out on both sides of the truck, a little forward.
      const side = i % 2 === 0 ? 1 : -1;
      const spread = (Math.floor(i / 2) / (DROPS.count / 2)) * 1.2 - 0.3;
      const angle = pose.heading + side * (Math.PI / 2 - spread);
      drop.vx = Math.sin(angle) * DROPS.speed.out;
      drop.vz = Math.cos(angle) * DROPS.speed.out;
      drop.vy = DROPS.speed.up * (0.75 + (i % 3) * 0.15);
      drop.mesh.position.set(pose.position.x, DROPS.height, pose.position.z);
      drop.mesh.visible = true;
    });
  }

  update(dt: number): void {
    if (this.time > DROPS.life) return;
    this.time += dt;
    const done = this.time > DROPS.life;
    for (const drop of this.drops) {
      drop.vy -= DROPS.gravity * dt;
      drop.mesh.position.x += drop.vx * dt;
      drop.mesh.position.y = Math.max(0, drop.mesh.position.y + drop.vy * dt);
      drop.mesh.position.z += drop.vz * dt;
      drop.mesh.visible = !done && drop.mesh.position.y > 0;
    }
  }

  dispose(): void {
    this.geometry.dispose();
    this.root.removeFromParent();
  }
}
