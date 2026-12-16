import { ConeGeometry, CylinderGeometry, Group, Mesh, MeshLambertMaterial, SphereGeometry, Vector3, type BufferGeometry, type Object3D } from 'three';
import type { EffectId } from '../config/audio';
import { ANIMAL_MODELS, GARDEN_MODELS, SURPRISE_MODELS } from '../config/models';
import { PALETTE } from '../config/palette';
import { curved } from './curvedWorld';
import type { Vec2 } from '../game/driving/vec2';
import type { AnimalSpecies, SurpriseKind } from '../game/mission/Mission';
import { CreatureView } from './CreatureView';
import type { ModelSource } from './ModelLibrary';

/** The surprise plays once, when the vehicle comes this close (m). */
const TRIGGER_RADIUS = 13;
/** Peekaboo: the animal rises out of the bush, looks at the vehicle, then hides again. */
const PEEKABOO = { hidden: -0.9, shown: 0.15, rise: 0.5, stay: 2.2, sink: 0.6, height: 0.9 };
/**
 * Parrot: turns towards the countryside, takes off and flies up and away, higher and higher,
 * like a balloon slipping away, until it leaves the screen; then it is removed (user feedback).
 */
const PARROT = { rest: 0.5, turn: 0.5, away: 16, climb: 22, duration: 4, flap: 0.18, flapRate: 6 };
/** Fish: one jump out of the stream along it, a slow somersault, then a soft plop. */
const FISH = { depth: -0.5, length: 2.4, arc: 1.6, duration: 1.3 };
/**
 * Balloon: tied to a planter, it bobs gently; as the vehicle passes it slips free and floats up
 * with a soft sway, like a balloon escaping, until it leaves the screen; then it is removed.
 */
const BALLOON = { radius: 0.38, stretch: 1.2, string: 1.3, rest: 1.9, bob: 0.08, bobPeriod: 2.6, climb: 26, sway: 0.8, duration: 6 };
/**
 * Ducklings: three in a row by the stream, facing the road; they turn and waddle a few steps along
 * it, then turn back to face the road. A child recognises an animal by its face, never by its back.
 */
const DUCKS = { count: 3, height: 0.45, gap: 0.6, walk: 2.2, turn: 0.6, duration: 3.2, waddle: 0.06, waddleRate: 9 };

/**
 * A little surprise by the road (user request), played once when the vehicle comes near: an
 * animal popping out of a bush, a parrot flying off, a balloon slipping away, a fish jumping out
 * of the stream, ducklings waddling by. Slow and short, with a soft sound: a treat, never a show.
 * Faces the road (local +Z towards it).
 */
export class SurpriseView {
  readonly root = new Group();
  private readonly actor: Object3D;
  private readonly creature: CreatureView | null = null;
  private time = -1;
  /** Always running (the balloon bobs before it flies). */
  private clock = 0;
  private readonly geometries: BufferGeometry[] = [];
  private readonly material: MeshLambertMaterial | null = null;
  /** True once the actor has left for good (the parrot or the balloon flown away) and been removed. */
  private gone = false;

  constructor(
    private readonly kind: SurpriseKind,
    species: AnimalSpecies,
    models: ModelSource,
    private readonly playEffect: (effect: EffectId) => void,
  ) {
    if (kind === 'peekaboo') {
      this.creature = new CreatureView(ANIMAL_MODELS[species], models);
      this.creature.root.scale.setScalar(PEEKABOO.height / ANIMAL_MODELS[species].size);
      this.actor = this.creature.root;
      // The bush stands in front of the animal, between it and the road.
      const bush = models.create(SURPRISE_MODELS.bush);
      bush.position.z = 0.55;
      this.root.add(bush);
    } else if (kind === 'parrot') {
      this.creature = new CreatureView(SURPRISE_MODELS.parrot, models);
      this.actor = this.creature.root;
      this.root.add(models.create(SURPRISE_MODELS.stump));
    } else if (kind === 'balloon') {
      this.root.add(models.create(GARDEN_MODELS.planter));
      // A colour of the vehicles' pastels, picked from the species so it varies along the road.
      const colours = PALETTE.vehicleColours;
      this.material = curved(new MeshLambertMaterial({ color: colours[species.length % colours.length] }));
      const ball = new SphereGeometry(BALLOON.radius, 16, 12).scale(1, BALLOON.stretch, 1);
      const knot = new ConeGeometry(0.06, 0.1, 8).translate(0, -BALLOON.radius * BALLOON.stretch - 0.03, 0);
      const string = new CylinderGeometry(0.008, 0.008, BALLOON.string, 4).translate(0, -BALLOON.radius * BALLOON.stretch - BALLOON.string / 2, 0);
      this.geometries.push(ball, knot, string);
      this.actor = new Group();
      this.actor.add(new Mesh(ball, this.material), new Mesh(knot, this.material), new Mesh(string, this.material));
    } else if (kind === 'ducks') {
      this.actor = new Group();
      for (let i = 0; i < DUCKS.count; i++) {
        const duck = models.create(ANIMAL_MODELS.chick);
        duck.scale.multiplyScalar(DUCKS.height / ANIMAL_MODELS.chick.size);
        // In a row along the stream, side by side as seen from the road.
        duck.position.z = -i * DUCKS.gap;
        duck.rotation.y = Math.PI;
        this.actor.add(duck);
      }
    } else {
      this.actor = models.create(SURPRISE_MODELS.fish);
      this.actor.visible = false;
    }
    this.root.add(this.actor);
    this.pose(0);
  }

  /** Plays the surprise once when the vehicle comes near. */
  update(dt: number, vehicle: Vec2): void {
    this.clock += dt;
    if (this.time < 0) {
      const at = this.root.getWorldPosition(WORLD_POSITION);
      if (Math.hypot(at.x - vehicle.x, at.z - vehicle.z) < TRIGGER_RADIUS) {
        this.time = 0;
        this.playEffect(SOUNDS[this.kind]);
      }
    } else {
      const before = this.time;
      this.time += dt;
      if (this.kind === 'fish' && before < FISH.duration && this.time >= FISH.duration) this.playEffect('plop');
    }
    if (this.gone) return;
    this.pose(Math.max(0, this.time));
    this.creature?.update(dt, this.time >= 0 && this.kind === 'peekaboo' ? vehicle : null);
    // Flown out of sight: removed, nothing left to draw or to update.
    const flight = this.kind === 'parrot' ? PARROT.duration : this.kind === 'balloon' ? BALLOON.duration : Infinity;
    if (this.time >= flight) {
      this.gone = true;
      this.creature?.dispose();
      this.actor.removeFromParent();
    }
  }

  dispose(): void {
    this.creature?.dispose();
    for (const geometry of this.geometries) geometry.dispose();
    this.material?.dispose();
  }

  private pose(t: number): void {
    if (this.kind === 'peekaboo') {
      const { rise, stay, sink } = PEEKABOO;
      let shown = 0;
      if (this.time >= 0) {
        if (t < rise) shown = t / rise;
        else if (t < rise + stay) shown = 1;
        else shown = Math.max(0, 1 - (t - rise - stay) / sink);
      }
      const eased = shown * shown * (3 - 2 * shown);
      this.actor.position.y = PEEKABOO.hidden + (PEEKABOO.shown - PEEKABOO.hidden) * eased;
      this.actor.visible = shown > 0;
    } else if (this.kind === 'parrot') {
      // First it turns to face the countryside (local −Z), then flies up and away, ever faster.
      const turn = this.time < 0 ? 0 : Math.min(1, t / PARROT.turn);
      const k = this.time < 0 ? 0 : Math.max(0, Math.min(1, (t - PARROT.turn) / (PARROT.duration - PARROT.turn)));
      this.actor.rotation.y = Math.PI * turn * turn * (3 - 2 * turn);
      // Up first (clear of the trees around), then away: never through a tree or a house.
      this.actor.position.set(0, PARROT.rest + PARROT.climb * k ** 1.3, -PARROT.away * k ** 3);
      // Nose up while climbing, a soft wing-like rocking while it flies.
      this.actor.rotation.x = k > 0 ? -0.3 : 0;
      this.actor.rotation.z = k > 0 ? PARROT.flap * Math.sin(t * PARROT.flapRate) : 0;
    } else if (this.kind === 'balloon') {
      // Bobs on its string, then floats up and away with a soft sway.
      const k = this.time < 0 ? 0 : Math.min(1, t / BALLOON.duration);
      const bob = BALLOON.bob * Math.sin((this.clock / BALLOON.bobPeriod) * Math.PI * 2);
      this.actor.position.set(BALLOON.sway * Math.sin(t * 1.3) * k, BALLOON.rest + bob + BALLOON.climb * k * k, 0);
      this.actor.rotation.z = 0.12 * Math.sin(this.clock * 0.9);
    } else if (this.kind === 'ducks') {
      // Face the road (local −Z), turn to walk along the stream, waddle, then face the road again.
      const k = this.time < 0 ? 0 : Math.min(1, t / DUCKS.duration);
      const walking = this.time >= 0 && k < 1;
      const turnIn = this.time < 0 ? 0 : Math.min(1, t / DUCKS.turn);
      const turnBack = this.time < 0 ? 0 : Math.min(1, Math.max(0, (t - DUCKS.duration) / DUCKS.turn));
      // Facing the road is π; walking along the stream they face +Z, seen side-on from the road.
      const ease = (x: number): number => x * x * (3 - 2 * x);
      const facing = Math.PI * (ease(turnIn) - ease(turnBack));
      this.actor.children.forEach((duck) => (duck.rotation.y = Math.PI - facing));
      this.actor.position.set(0, walking ? DUCKS.waddle * Math.abs(Math.sin(t * DUCKS.waddleRate)) : 0, DUCKS.walk * k * k * (3 - 2 * k));
      this.actor.rotation.z = walking ? 0.05 * Math.sin(t * DUCKS.waddleRate) : 0;
    } else {
      const k = this.time < 0 ? 0 : Math.min(1, t / FISH.duration);
      this.actor.visible = this.time >= 0 && k < 1;
      this.actor.position.set(0, FISH.depth + FISH.arc * Math.sin(k * Math.PI), FISH.length * (k - 0.5));
      this.actor.rotation.x = k * Math.PI;
    }
  }
}

const WORLD_POSITION = new Vector3();

/** The soft sound each surprise starts with. */
const SOUNDS: Readonly<Record<SurpriseKind, EffectId>> = { peekaboo: 'pop', parrot: 'bird', balloon: 'pop', fish: 'splash', ducks: 'cheep' };
