import { Group, Vector3 } from 'three';
import type { ModelSpec } from '../config/models';
import type { Vec2 } from '../game/driving/vec2';
import type { ModelSource } from './ModelLibrary';

/** Slow breathing: a tiny squash every few seconds (≥ 2 s period, GDD §31). */
const BREATH_PERIOD = 3.2;
const BREATH_AMOUNT = 0.025;
/** Turning towards the vehicle: slow and calm, never a full turn. */
const TURN_RATE = 1.1; // rad/s
const MAX_TURN = 0.9;
/**
 * A wave (honk reaction): two happy hops with a little nod, clearly visible but soft (no arms on
 * the cube pets). No walk cycle: legs moving fast catch the child's eye too much (user feedback).
 */
const WAVE_DURATION = 2.4;
const HOP_HEIGHT = 0.35;
const NOD = 0.12;
/**
 * The head wanders gently as if looking at the landscape (a slow sway of a few degrees, with a
 * slight tilt): always on, too slow to catch the eye.
 */
const WANDER = { yaw: 0.22, pitch: 0.05, period: { min: 7, max: 11 } };
/** An idle move: a slow look to one side, then back. */
const IDLE_DURATION = 4;
const IDLE_LOOK = 0.45;

/**
 * A cube pet of the Kenney pack: a shopkeeper or a friendly roadside animal (GDD §7.3, §13,
 * appendix A4). It breathes slowly, turns its head-body towards the vehicle when it is near,
 * waves when the game says so and, when the world allows it, makes one small idle move.
 * Only calm, slow animations (GDD §5.3, §31).
 */
export class CreatureView {
  readonly root = new Group();
  private readonly body: Group;
  private readonly phase = Math.random() * BREATH_PERIOD;
  private time = 0;
  private yaw = 0;
  private waveTime = Infinity;
  private idleTime = Infinity;
  private readonly wanderPeriod = between(WANDER.period.min, WANDER.period.max);

  constructor(spec: ModelSpec, models: ModelSource) {
    this.body = models.create(spec);
    this.root.add(this.body);
  }

  /** True while a wave or an idle move plays. */
  get busy(): boolean {
    return this.waveTime < WAVE_DURATION || this.idleTime < IDLE_DURATION;
  }

  /** Starts one slow wave (ignored if one is already playing). */
  wave(): void {
    if (this.waveTime < WAVE_DURATION) return;
    this.waveTime = 0;
    this.idleTime = Infinity;
  }

  /** Starts one small idle move, unless something already plays. */
  idle(): void {
    if (this.busy) return;
    this.idleTime = 0;
  }

  /**
   * `lookAt`: the vehicle when it is near, else null. `waveProgress`: in [0, 1] while the game
   * says this animal waves (honk reaction), null otherwise.
   */
  update(dt: number, lookAt: Vec2 | null, waveProgress: number | null = null): void {
    this.time += dt;
    let hop = 0;
    let look = 0;
    if (waveProgress !== null) {
      if (this.waveTime >= WAVE_DURATION) this.wave();
      this.waveTime = waveProgress * WAVE_DURATION;
    } else if (this.waveTime < WAVE_DURATION) {
      this.waveTime += dt;
    }
    if (this.waveTime < WAVE_DURATION) {
      const t = this.waveTime / WAVE_DURATION;
      hop = Math.abs(Math.sin(t * Math.PI * 2)) * Math.sin(t * Math.PI); // Two soft hops.
    } else if (this.idleTime < IDLE_DURATION) {
      this.idleTime += dt;
      look = IDLE_LOOK * Math.sin((this.idleTime / IDLE_DURATION) * Math.PI * 2);
    }

    // Looking around at the landscape when nothing else draws the eye.
    const wander = (this.time + this.phase) / this.wanderPeriod;
    if (!lookAt) look += WANDER.yaw * Math.sin(wander * Math.PI * 2);
    this.turnTowards(dt, lookAt, look);
    const breath = Math.sin(((this.time + this.phase) / BREATH_PERIOD) * Math.PI * 2);
    this.body.scale.set(1 - breath * BREATH_AMOUNT * 0.5, 1 + breath * BREATH_AMOUNT, 1 - breath * BREATH_AMOUNT * 0.5);
    this.body.position.y = HOP_HEIGHT * hop;
    this.body.rotation.x = NOD * hop + WANDER.pitch * Math.sin(wander * Math.PI * 2 * 0.63 + 1);
  }

  dispose(): void {
    this.root.removeFromParent();
  }

  private turnTowards(dt: number, lookAt: Vec2 | null, extra: number): void {
    let target = extra;
    if (lookAt) {
      this.root.updateMatrixWorld();
      const local = this.root.worldToLocal(TARGET.set(lookAt.x, 0, lookAt.z));
      target = Math.max(-MAX_TURN, Math.min(MAX_TURN, Math.atan2(local.x, local.z)));
    }
    const step = TURN_RATE * dt;
    this.yaw += Math.max(-step, Math.min(step, target - this.yaw));
    this.body.rotation.y = this.yaw;
  }
}

const TARGET = new Vector3();

const between = (min: number, max: number): number => min + Math.random() * (max - min);
