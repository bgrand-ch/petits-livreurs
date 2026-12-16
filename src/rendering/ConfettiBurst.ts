import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, DoubleSide } from 'three';
import { PALETTE } from '../config/palette';
import type { Vec2 } from '../game/driving/vec2';
import { curved } from './curvedWorld';

/**
 * The confetti of every success or addition in the 3D world (user request: the same celebration
 * as the UI's, same colours): a small burst of paper bits that rise, flutter down and fade.
 * A small reusable pool: nothing is created while playing. `height`: where they start (m).
 */
const BURST = { count: 14, size: 0.16, height: 1.2, up: 3, out: 1.6, gravity: 5, drag: 1.4, spin: 6, life: 1.6 };

export class ConfettiBurst {
  readonly root = new Group();
  private readonly geometry = new PlaneGeometry(BURST.size, BURST.size * 0.6);
  private readonly materials = PALETTE.confetti.map((colour) => curved(new MeshBasicMaterial({ color: colour, side: DoubleSide, transparent: true })));
  private readonly bits: Array<{ readonly mesh: Mesh; vx: number; vy: number; vz: number; readonly spin: number }> = [];
  private time = Infinity;

  constructor() {
    for (let i = 0; i < BURST.count; i++) {
      const mesh = new Mesh(this.geometry, this.materials[i % this.materials.length]!);
      mesh.visible = false;
      this.bits.push({ mesh, vx: 0, vy: 0, vz: 0, spin: (i % 2 === 0 ? 1 : -1) * BURST.spin * (0.6 + (i % 3) * 0.2) });
      this.root.add(mesh);
    }
  }

  /** A burst at `at` on the ground. */
  start(at: Vec2): void {
    this.time = 0;
    this.bits.forEach((bit, i) => {
      // Spread evenly all round, at a few speeds (deterministic: calm, never random flashes).
      const angle = (i / BURST.count) * Math.PI * 2;
      const speed = BURST.out * (0.6 + (i % 3) * 0.2);
      bit.vx = Math.sin(angle) * speed;
      bit.vz = Math.cos(angle) * speed;
      bit.vy = BURST.up * (0.8 + (i % 4) * 0.1);
      bit.mesh.position.set(at.x, BURST.height, at.z);
      bit.mesh.rotation.set(angle, angle * 2, 0);
      bit.mesh.visible = true;
    });
  }

  update(dt: number): void {
    if (this.time > BURST.life) return;
    this.time += dt;
    const done = this.time > BURST.life;
    const fade = Math.max(0, 1 - Math.max(0, this.time - BURST.life * 0.6) / (BURST.life * 0.4));
    for (const material of this.materials) material.opacity = fade;
    for (const bit of this.bits) {
      // Paper: it slows down in the air and flutters down gently.
      bit.vy -= BURST.gravity * dt;
      const drag = Math.max(0, 1 - BURST.drag * dt);
      bit.vx *= drag;
      bit.vz *= drag;
      bit.vy = Math.max(bit.vy, -1.2);
      bit.mesh.position.x += bit.vx * dt;
      bit.mesh.position.y = Math.max(0.05, bit.mesh.position.y + bit.vy * dt);
      bit.mesh.position.z += bit.vz * dt;
      bit.mesh.rotation.x += bit.spin * dt;
      bit.mesh.rotation.z += bit.spin * 0.5 * dt;
      bit.mesh.visible = !done;
    }
  }

  dispose(): void {
    this.geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.root.removeFromParent();
  }
}
