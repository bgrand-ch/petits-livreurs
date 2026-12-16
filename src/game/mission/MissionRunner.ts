import type { EffectId } from '../../config/audio';
import { VEHICLES, type DrivingConfig } from '../../config/driving';
import { GAMEPLAY } from '../../config/gameplay';
import { LEVELS, routeFor, type LevelConfig, type LevelId } from '../../config/levels';
import type { InputFrame } from '../../input/InputActions';
import { SHOPS, SHOP_IDS, type ProductId, type ShopId, type SymbolId } from '../catalog/catalog';
import { countLine, LINES, orderSentence, tourSentence, type LineId } from '../dialogue/lines';
import { initialDrive, stepDrive, type DriveCommand, type DriveState } from '../driving/AssistedSteering';
import { poseOnPath } from '../driving/pose';
import type { GameState } from '../GameState';
import { FallingCargo, type CargoEvent, type FallenItem } from '../inventory/FallingCargo';
import { Inventory, type LoadResult } from '../inventory/Inventory';
import type { RoadNetwork, SegmentDef, Side, Landmark } from '../navigation/RoadNetwork';
import { RouteGenerator } from '../route/RouteGenerator';
import { AnimalReactions, animalId, type AnimalSpot } from '../scenery/AnimalReactions';
import { hashString, seededRandom } from '../util/random';
import type { MissionDef, MissionLines } from './Mission';
import { missionSelling, tourPartner } from './missions';
import { drawOrder, type DrawnOrder } from './orders';
import { distance, type Vec2 } from '../driving/vec2';
import { friendOf, type FriendId } from '../progression/friends';

export type MissionEvent =
  | { readonly type: 'say'; readonly line: LineId; readonly priority?: boolean }
  /** A sentence put together during play (the drawn order), spoken by the voice synthesis. */
  | { readonly type: 'sayText'; readonly text: string }
  /** The horn (truck) or whistle (train). */
  | { readonly type: 'honk' }
  /** A friend met on the road (album): the vehicle passed close to it, or delivered to it. */
  /** `at`: where the friend stands (a roadside animal), for a little celebration there. */
  | { readonly type: 'friendMet'; readonly friend: FriendId; readonly at?: Vec2 }
  | { readonly type: 'effect'; readonly effect: EffectId }
  | { readonly type: 'missionComplete'; readonly missionId: string; readonly delivered: readonly ProductId[] };

export type MissionEventSink = (event: MissionEvent) => void;

/** Last loading attempt, for UI feedback (the item goes into the truck or gently back). */
export interface LoadFeedback {
  readonly productId: ProductId;
  readonly result: LoadResult;
  readonly at: number;
}

export type GameplayConfig = typeof GAMEPLAY;

/** What the runner may ask about the rest of the game (injected; sensible defaults for tests). */
export interface RunnerContext {
  /** Second client of a tour (level 6, van): by default the mission's `tourWith`. */
  readonly partner?: MissionDef | null;
  /** The mission whose shop sells a product: an intruder says where it belongs. */
  readonly sellerOf?: (productId: ProductId) => MissionDef | null;
  /** Letters the child knows (level 5+): the fork prompt then says the letter of the shop. */
  readonly knowsLetter?: (shop: ShopId) => boolean;
}

/**
 * Runs one mission from its data (GDD §16, §17): order, loading, driving, junctions,
 * arrival, delivery and celebration. Pure logic, no rendering: fully testable headless.
 * Guarantees: no dead end, no failure, every mission can be completed (GDD §27).
 */
/** Landmarks that put on a short show while the van waits. */
export type ShowKind = 'crossing' | 'wash';
const SHOW_KINDS: readonly string[] = ['crossing', 'wash'] satisfies readonly ShowKind[];

/** A landmark show in progress (level crossing, car wash): where it is and how far it has gone (s). */
export interface LandmarkShow {
  readonly kind: ShowKind;
  readonly segmentId: string;
  readonly from: number;
  readonly time: number;
}

export class MissionRunner {
  /** Builds the road while the vehicle drives (small planet world). */
  readonly route: RouteGenerator;
  /** This play's order and loading shelf, drawn at random within the level's bounds. */
  private drawn: DrawnOrder;
  readonly levelConfig: LevelConfig;
  private readonly animals: AnimalReactions;
  private readonly cargo: FallingCargo;
  private bumps = 0;
  private drops = 0;
  private catches = 0;
  private forks = 0;
  private lastDrop: ProductId | null = null;
  private splashes = 0;
  private honks = 0;
  private inventoryState: Inventory;
  private driveState: DriveState = initialDrive();
  private segment: string;
  private cursor = 0;
  private feedback: LoadFeedback | null = null;
  /** When the fully loaded vehicle leaves on its own (clock time), or null while loading. */
  private departAt: number | null = null;
  /** Friends met during this play (the journal keeps them for good). */
  private readonly met = new Set<FriendId>();
  /** The level crossing being shown, its clock, and the crossings already passed. */
  /** The clients of this trip: the mission's shop, and on a tour a second one. */
  readonly stops: readonly MissionDef[];
  /** Index of the client being driven to, or null on a tour until the child has chosen. */
  private stop: number | null = 0;
  /** Clients already delivered on this trip. */
  private readonly served = new Set<number>();
  private readonly sellerOf: (productId: ProductId) => MissionDef | null;
  private readonly knowsLetter: (shop: ShopId) => boolean;
  private showActive: { readonly kind: ShowKind; readonly segmentId: string; readonly from: number; readonly stopAt: number } | null = null;
  private showTime = 0;
  private readonly showsDone = new Set<string>();
  private chosen: Side | null = null;
  private detours = 0;
  private lastChoiceWrong = false;
  private plays = 0;
  private passes = 0;
  private passing = false;
  private idle = 0;
  private unloading = false;
  private unloadTimer = 0;
  private thanksTimer: number | null = null;
  private celebration = 0;
  private clock = 0;

  constructor(
    readonly mission: MissionDef,
    readonly level: LevelId,
    private readonly state: GameState,
    private readonly emit: MissionEventSink,
    private readonly driving: DrivingConfig = VEHICLES[mission.vehicle],
    private readonly gameplay: GameplayConfig = GAMEPLAY,
    context: RunnerContext = {},
  ) {
    this.levelConfig = LEVELS[level];
    const partner = this.levelConfig.tour && mission.vehicle === 'truck' && !mission.free ? (context.partner === undefined ? tourPartner(mission) : context.partner) : null;
    this.stops = partner ? [mission, partner] : [mission];
    this.sellerOf = context.sellerOf ?? ((productId) => missionSelling(productId));
    this.knowsLetter = context.knowsLetter ?? (() => true);
    this.drawn = this.drawOrder();
    this.inventoryState = new Inventory(this.drawn.order);
    this.animals = new AnimalReactions(gameplay);
    this.cargo = new FallingCargo(gameplay.cargo);
    this.route = new RouteGenerator({
      vehicle: mission.vehicle,
      recipe: routeFor(mission.vehicle, level),
      destinationSign: mission.destinationSign,
      endless: mission.free === true,
      ...(partner ? { tourWith: partner.destinationSign } : {}),
      otherSigns: SHOP_IDS.map((id) => SHOPS[id].symbol).filter((symbol) => !this.stops.some((stop) => stop.destinationSign === symbol)),
    });
    this.stop = this.isTour ? null : 0;
    this.route.reset(this.seed());
    this.segment = this.route.start;
  }

  /** The live road around the vehicle. */
  get network(): RoadNetwork {
    return this.route.network;
  }

  // ---- Read-only view for rendering and UI -------------------------------------------------

  /** Two clients in this trip (level 6). */
  get isTour(): boolean {
    return this.stops.length > 1;
  }
  /** Index of the client being driven to, or null on a tour before the choice. */
  get stopIndex(): number | null {
    return this.stop;
  }
  /** The client being driven to (or delivered), or null on a tour before the choice. */
  get currentStop(): MissionDef | null {
    return this.stop === null ? null : this.stops[this.stop]!;
  }
  /** Clients delivered so far on this trip. */
  get servedCount(): number {
    return this.served.size;
  }
  /** The voice lines of the client being driven to (the mission's own before a tour's choice). */
  private get lines(): MissionLines {
    return (this.currentStop ?? this.mission).lines;
  }
  /** The picture of the shop being driven to, or null on a tour before the choice. */
  private get targetSign(): SymbolId | null {
    return this.currentStop?.destinationSign ?? null;
  }

  get inventory(): Inventory {
    return this.inventoryState;
  }
  get drive(): DriveState {
    return this.driveState;
  }
  get segmentId(): string {
    return this.segment;
  }
  /** Selected shelf slot in the loading area. */
  get loadingCursor(): number {
    return this.cursor;
  }
  /** True while the fully loaded vehicle celebrates, just before it leaves on its own. */
  get departing(): boolean {
    return this.departAt !== null;
  }
  get lastLoad(): LoadFeedback | null {
    return this.feedback;
  }
  get time(): number {
    return this.clock;
  }
  get chosenBranch(): Side | null {
    return this.chosen;
  }
  get detourCount(): number {
    return this.detours;
  }
  /** Times the train went past its station and made another lap (GDD §8.4). */
  get stationPasses(): number {
    return this.passes;
  }
  get isUnloading(): boolean {
    return this.unloading;
  }
  /** True once the keeper has enjoyed the delivery: the star card can be shown. */
  get starVisible(): boolean {
    return this.state.playState === 'MISSION_COMPLETE' && this.celebration >= this.gameplay.keeperJoy;
  }
  /** True once the celebration is over and the replay / map choices can be shown. */
  get choicesVisible(): boolean {
    return this.state.playState === 'MISSION_COMPLETE' && this.celebration >= this.gameplay.keeperJoy + this.gameplay.celebrationDuration;
  }
  /**
   * True when the child has not acted for a while at a moment of choice (appendix A5),
   * or all the time at a level that shows the help from the start (GDD §3.2).
   */
  get idleHint(): boolean {
    return this.levelConfig.hintsFromStart || this.idle >= this.gameplay.idleHintDelay;
  }
  /** Wave progress of an animal (see `animalId`) in [0, 1], or null when still. */
  animalProgress(id: string): number | null {
    return this.animals.progress(id);
  }
  /** Items lying on the road after falling off the truck. */
  get fallenItems(): readonly FallenItem[] {
    return this.cargo.fallen;
  }
  /** Counts the puddles driven through: the view splashes a few drops on each new one. */
  get splashCount(): number {
    return this.splashes;
  }
  /** Counts the bumps (hole, bump) taken so far: the view bounces the truck on each new one. */
  get bumpCount(): number {
    return this.bumps;
  }
  /** Counts the items fallen off the truck: the view shows each new one tumbling off. */
  get dropCount(): number {
    return this.drops;
  }
  /** Fallen items picked up again so far. */
  get catchCount(): number {
    return this.catches;
  }
  /** Forks passed so far (whatever the road taken). */
  get forkCount(): number {
    return this.forks;
  }
  /** The last item fallen off the truck, if any. */
  get lastDropProduct(): ProductId | null {
    return this.lastDrop;
  }
  /** Ids of the animals waving right now. */
  get wavingAnimals(): string[] {
    return this.animals.waving;
  }
  /** Branches of the fork ahead (0 when the current piece does not end with a fork). */
  get branchCount(): number {
    const end = this.network.segment(this.segment).end;
    return end.kind === 'junction' ? end.branches.length : 0;
  }
  /**
   * Junction side leading to the destination, when the junction ahead is the current segment's end.
   * At a tour's choice both roads are good: the first one showing a client.
   */
  get correctSide(): Side | null {
    const end = this.network.segment(this.segment).end;
    if (end.kind !== 'junction') return null;
    const target = this.targetSign;
    if (target !== null) return this.network.branchShowing(end, target);
    return end.branches.find((branch) => this.stops.some((stop) => stop.destinationSign === branch.sign))?.side ?? null;
  }
  /** After two detours, the right sign gently pulses too (GDD §3.5). */
  get signHint(): boolean {
    if (this.mission.free || this.stop === null) return false; // every road is a good one: nothing to point at
    return this.detours >= 2 || this.idleHint;
  }

  // ---- Flow ---------------------------------------------------------------------------------

  /**
   * Starts a free drive (the training): straight on the road from the depot, no order, no
   * destination. Also used to swap vehicles in the middle of the training (already driving).
   */
  beginFree(): void {
    this.reset();
    if (this.state.current !== 'DRIVING') this.state.go('DRIVING');
    this.toot();
  }

  /** Puts a parcel on the road ahead, to be picked up by driving over it (training). */
  placeParcel(productId: ProductId, ahead?: number): void {
    this.cargo.add(productId, ahead);
  }

  /** At a fork, takes a road for the child (training: a fork never waits too long). */
  chooseAnyRoad(): void {
    const end = this.network.segment(this.segment).end;
    if (this.state.current !== 'ROUTE_DECISION' || this.chosen !== null || end.kind !== 'junction') return;
    this.chosen = end.branches[0]!.side;
    this.emit({ type: 'effect', effect: 'select' });
  }

  /** Starts (or restarts) the mission from the order presentation. */
  begin(): void {
    this.reset();
    this.state.go('ORDER_PRESENTATION');
    // The keeper's hello, then this play's order, put together in words; on a tour, who gets what.
    const order = this.isTour
      ? `${LINES.tourHello} ${tourSentence(this.stops.map((stop, i) => ({ shop: stop.shop, order: this.drawn.stops[i]! })))}`
      : orderSentence(this.drawn.order);
    this.emit({ type: 'sayText', text: `${LINES[this.mission.lines.greeting]} ${order}` });
  }

  /** This play's order and loading shelf. */
  get levelOrder(): DrawnOrder {
    return this.drawn;
  }

  update(dt: number, frame: InputFrame): void {
    this.clock += dt;
    this.animals.update(dt);
    this.idle = anyPressed(frame) ? 0 : this.idle + dt;

    switch (this.state.current) {
      case 'ORDER_PRESENTATION':
        return this.updateOrder(frame);
      case 'LOADING':
        return this.updateLoading(frame);
      case 'DRIVING':
      case 'ROUTE_DECISION':
      case 'ARRIVAL':
        return this.updateDriving(dt, frame);
      case 'DELIVERY':
        return this.updateDelivery(dt, frame);
      case 'MISSION_COMPLETE':
        return this.updateComplete(dt, frame);
      default:
        return;
    }
  }

  private updateOrder(frame: InputFrame): void {
    if (frame.pressed.a) {
      this.emit({ type: 'effect', effect: 'select' });
      this.state.go('LOADING');
    } else if (frame.pressed.b) {
      this.state.go('MISSION_MAP');
    }
  }

  private updateLoading(frame: InputFrame): void {
    const shelf = this.drawn.shelf;
    // Fully loaded: a short celebration, then the vehicle leaves on its own (A leaves at once).
    if (this.departAt !== null) {
      if (this.clock >= this.departAt || frame.pressed.a) this.startDriving();
      return;
    }
    const lastSlot = shelf.length - 1;

    if (frame.pressed.left || frame.pressed.right) {
      const delta = frame.pressed.right ? 1 : -1;
      const next = Math.min(lastSlot, Math.max(0, this.cursor + delta));
      if (next !== this.cursor) this.emit({ type: 'effect', effect: 'select' });
      this.cursor = next;
    }

    if (!frame.pressed.a) return;

    const productId = shelf[this.cursor]!;
    const result = this.inventoryState.load(productId);
    this.feedback = { productId, result, at: this.clock };

    if (result === 'loaded') {
      this.emit({ type: 'effect', effect: 'load' });
      if (this.inventoryState.isOrderComplete()) {
        this.emit({ type: 'say', line: this.mission.lines.orderReady });
        this.emit({ type: 'effect', effect: 'validate' });
        this.departAt = this.clock + this.gameplay.departDelay;
      }
    } else if (result === 'notNeeded') {
      this.emit({ type: 'effect', effect: 'return' });
      // Another shop's goods say where they belong: sorting, not a mistake (GDD §12.2).
      const seller = this.sellerOf(productId);
      const elsewhere = seller !== null && !this.stops.some((stop) => stop.shop === seller.shop);
      this.emit({ type: 'say', line: elsewhere ? seller.lines.belongsHere : this.mission.lines.notNeeded });
    }
  }

  private startDriving(): void {
    this.departAt = null;
    // A happy toot as the vehicle leaves (the camera shows it from its side meanwhile).
    this.toot();
    this.emit({ type: 'say', line: this.mission.lines.letsGo });
    this.segment = this.route.start;
    this.driveState = initialDrive(0, this.driving.cruiseSpeed);
    this.state.go('DRIVING');
  }

  private updateDriving(dt: number, frame: InputFrame): void {
    if (frame.pressed.a) this.honk();

    const def = this.network.segment(this.segment);
    const path = this.network.path(this.segment);
    const end = def.end;
    let stopAt: number | null = null;
    let steer = frame.steer;

    if (end.kind === 'junction') {
      const decisionStart = path.length - this.gameplay.junctionStopMargin - this.gameplay.decisionZoneLength;
      if (this.state.current === 'DRIVING' && this.driveState.s >= decisionStart && this.chosen === null) {
        this.state.go('ROUTE_DECISION');
        this.idle = 0;
        // On a free ride nothing is asked: the child just picks a road.
        if (!this.mission.free) this.emit({ type: 'say', line: this.junctionLine() });
      }
      if (this.state.current === 'ROUTE_DECISION') {
        steer = 0; // Left / right choose the branch here, they do not steer.
        // The choice stays open until the truck reaches the fork: the child can change their mind.
        const wanted: Side | null = frame.pressed.left ? 'left' : frame.pressed.right ? 'right' : frame.pressed.up ? 'middle' : null;
        const side = wanted !== null && end.branches.some((branch) => branch.side === wanted) ? wanted : null;
        if (side !== null && side !== this.chosen) {
          this.chosen = side;
          this.emit({ type: 'effect', effect: 'select' });
        }
        if (this.chosen === null) stopAt = path.length - this.gameplay.junctionStopMargin;
      }
    } else if (end.kind === 'destination' && end.sign === this.targetSign && !this.served.has(this.stop!)) {
      if (this.state.current === 'DRIVING' && !this.passing && this.driveState.s >= path.length - this.gameplay.arrivalZoneLength) {
        // Holding ↑ into the station passes it once: a gentle extra lap, never a failure (GDD §8.4).
        if (end.passNext && frame.held.up && this.passes < this.gameplay.maxStationPasses) {
          this.passing = true;
        } else {
          this.state.go('ARRIVAL');
          this.emit({ type: 'say', line: this.lines.arriving });
        }
      }
      if (this.state.current === 'ARRIVAL') {
        stopAt = path.length - this.gameplay.arrivalStopMargin;
        steer = 0;
      }
    }

    // A show ahead (level crossing, car wash): the van waits while it plays, then goes on by
    // itself (never longer than the show).
    const showStop = this.updateShow(dt, def.landmarks ?? []);
    if (showStop !== null) stopAt = stopAt === null ? showStop : Math.min(stopAt, showStop);

    const assisted = this.state.current === 'ARRIVAL';
    const command: DriveCommand = {
      steer,
      // The arrows (or the stick) drive: ↑ faster, ↓ slower. At a fork ↑ means "straight on" until a road is chosen.
      accelerate: !assisted && frame.held.up && (this.state.current !== 'ROUTE_DECISION' || this.chosen !== null),
      brake: !assisted && frame.held.down,
      stopAt,
      verge: this.vergeOpen(def, path.length),
    };
    const previousS = this.driveState.s;
    this.driveState = stepDrive(this.driveState, command, path, this.drivingFor(def.cruiseBoost), dt);
    const reachable = def.end.kind === 'destination' ? path.length - this.gameplay.arrivalZoneLength : path.length - 1;
    const cargoStep = { segmentId: this.segment, pathLength: path.length, reachable, previousS, drive: this.driveState, hazards: def.hazards ?? [] };
    for (const event of this.cargo.update(dt, cargoStep, this.inventoryState)) this.onCargo(event);

    if (this.state.current === 'ARRIVAL' && stopAt !== null && this.driveState.speed === 0 && this.driveState.s >= stopAt - 1e-6) {
      this.state.go('DELIVERY');
      this.idle = 0;
      this.emit({ type: 'say', line: this.lines.deliverPrompt });
      return;
    }

    if (this.driveState.s >= path.length - 1e-6) this.leaveSegment(path.length);
    this.route.advance(this.segment, this.driveState.s);
  }

  /**
   * What the voice says as a fork comes: at a tour's choice "who first?"; after a detour, the
   * picture again; from level 5, the letter when the child knows it; otherwise the picture.
   */
  private junctionLine(): LineId {
    const stop = this.currentStop;
    if (stop === null) return 'tourChoose';
    const lines = stop.lines.navigation;
    if (this.lastChoiceWrong) return lines.detourReminder;
    return this.levelConfig.signStyle === 'letter' && this.knowsLetter(stop.shop) ? lines.letterPrompt : lines.junctionPrompt;
  }

  /**
   * The grass verge is open on ordinary road only: closed near a bridge or a tunnel, before a
   * fork and on the way into the shop, so the truck is always on the road where it matters.
   */
  private vergeOpen(def: SegmentDef, length: number): boolean {
    if (this.state.current !== 'DRIVING') return false;
    const s = this.driveState.s;
    const margin = this.gameplay.cargo.vergeClosedNear;
    if ((def.landmarks ?? []).some((l) => s > l.from - margin && s < l.to + margin)) return false;
    if (def.end.kind === 'junction' && s > length - this.gameplay.junctionStopMargin - this.gameplay.decisionZoneLength - margin) return false;
    return !(def.end.kind === 'destination' && s > length - this.gameplay.arrivalZoneLength - margin);
  }

  private onCargo(event: CargoEvent): void {
    switch (event.type) {
      case 'bump':
        // A hole or a bump bounces the truck; a puddle splashes it.
        if (event.kind === 'puddle') this.splashes += 1;
        else this.bumps += 1;
        this.emit({ type: 'effect', effect: event.kind === 'puddle' ? 'splash' : 'bump' });
        return;
      case 'fell':
        this.drops += 1;
        this.lastDrop = event.item.productId;
        this.emit({ type: 'effect', effect: 'fall' });
        this.emit({ type: 'say', line: 'cargoFell', priority: true });
        return;
      case 'caught':
        this.catches += 1;
        this.emit({ type: 'effect', effect: 'load' });
        this.emit({ type: 'say', line: 'cargoCaught', priority: true });
        return;
      case 'missed':
        return; // Nothing to say: it shows up again farther on, the child is never told off.
      case 'reappeared':
        this.emit({ type: 'effect', effect: 'pop' });
        return;
    }
  }

  /**
   * The friendly animals around the vehicle (the training's horn step): metres to the nearest one
   * still ahead, if any, and whether one is close enough to answer the horn.
   */
  get animalsAround(): { readonly ahead: number | null; readonly inReach: boolean } {
    const path = this.network.path(this.segment);
    const pose = poseOnPath(path, Math.min(this.driveState.s, path.length), this.driveState.lateral);
    const forward = { x: Math.sin(pose.heading), z: Math.cos(pose.heading) };
    let ahead: number | null = null;
    let inReach = false;
    for (const animal of this.liveAnimals()) {
      const d = distance(animal.at, pose.position);
      if (d <= this.gameplay.hornReactionRadius) inReach = true;
      const inFront = (animal.at.x - pose.position.x) * forward.x + (animal.at.z - pose.position.z) * forward.z >= 0;
      if (inFront && (ahead === null || d < ahead)) ahead = d;
    }
    return { ahead, inReach };
  }

  /** Counts the horn (or whistle) sounds: the view sends little sound waves from the vehicle on each new one. */
  get honkCount(): number {
    return this.honks;
  }

  /** The horn sounds (the child's X, a happy toot on leaving). */
  private toot(): void {
    this.honks += 1;
    this.emit({ type: 'honk' });
  }

  /** Horn or whistle: a nearby animal may wave back (appendix A4). */
  private honk(): void {
    this.toot();
    const path = this.network.path(this.segment);
    const at = poseOnPath(path, Math.min(this.driveState.s, path.length), this.driveState.lateral).position;
    this.animals.honk(at, this.liveAnimals());
    this.meetFriends(at);
  }

  /** The landmark show in progress (level crossing or car wash), if any. */
  get show(): LandmarkShow | null {
    const active = this.showActive;
    return active ? { kind: active.kind, segmentId: active.segmentId, from: active.from, time: this.showTime } : null;
  }

  /** The level crossing being shown, if any. */
  get crossing(): LandmarkShow | null {
    return this.showActive?.kind === 'crossing' ? this.show : null;
  }

  /**
   * Starts a landmark's show as the van comes near, plays its cues (sound, short sentence) and
   * holds the van at the landmark meanwhile. Returns where to stop, or null.
   */
  private updateShow(dt: number, landmarks: readonly Landmark[]): number | null {
    if (!this.showActive) {
      for (const landmark of landmarks) {
        if (!SHOW_KINDS.includes(landmark.kind) || this.showsDone.has(`${this.segment}@${landmark.from}`)) continue;
        const kind = landmark.kind as ShowKind;
        const config = this.gameplay[kind];
        const anchor = config.anchor === 'middle' ? (landmark.from + landmark.to) / 2 : landmark.from;
        const stopAt = anchor - config.stopBefore;
        if (this.driveState.s >= stopAt || this.driveState.s < anchor - config.approach) continue;
        this.showActive = { kind, segmentId: this.segment, from: landmark.from, stopAt };
        this.showTime = -dt; // The first frame plays the cues at 0.
        break;
      }
      if (!this.showActive) return null;
    }
    const active = this.showActive;
    const config = this.gameplay[active.kind];
    const before = this.showTime;
    this.showTime = Math.max(0, this.showTime + dt);
    for (const cue of config.cues) {
      if (before < cue.at && this.showTime >= cue.at) {
        if (cue.effect) this.emit({ type: 'effect', effect: cue.effect });
        // The training speaks its own steps: there the show keeps to its sounds.
        if (cue.line && !this.mission.free) this.emit({ type: 'say', line: cue.line });
      }
    }
    if (this.showTime >= config.duration || active.segmentId !== this.segment) {
      this.showsDone.add(`${active.segmentId}@${active.from}`);
      this.showActive = null;
      return null;
    }
    // Released before the end: the van goes on while the little train still rolls away.
    return this.showTime < config.release ? active.stopAt : null;
  }

  /**
   * Friends honked at from close by join the album (each once per play; the journal keeps them).
   * Only a honk counts: passing by is not enough (user request: the little challenge).
   */
  private meetFriends(at: Vec2): void {
    for (const id of this.network.segmentIds) {
      for (const item of this.network.segment(id).scenery ?? []) {
        const friend = friendOf(item);
        if (!friend || this.met.has(friend) || distance(item.at, at) > this.gameplay.hornReactionRadius) continue;
        this.met.add(friend);
        this.emit({ type: 'friendMet', friend, at: item.at });
      }
    }
  }

  private liveAnimals(): AnimalSpot[] {
    return this.network.segmentIds.flatMap((id) =>
      (this.network.segment(id).scenery ?? []).flatMap((item, i) => (item.kind === 'animal' ? [{ id: animalId(id, i), at: item.at }] : [])),
    );
  }

  /** Each play of the same mission and level drives a new road; the same play is reproducible. */
  /** Drawn from this play's seed (same as the road): a replay gives a new order, with other goods first. */
  private drawOrder(previous?: DrawnOrder): DrawnOrder {
    return drawOrder(
      this.stops.map((stop) => stop.goods),
      this.levelConfig,
      seededRandom(hashString(`order:${this.seed()}`)),
      previous?.order.map((line) => line.productId) ?? [],
    );
  }

  private seed(): number {
    return hashString(`${this.mission.id}:${this.level}:${this.plays}`);
  }

  private drivingFor(cruiseBoost: number | undefined): DrivingConfig {
    if (cruiseBoost === undefined) return this.driving;
    return { ...this.driving, speedBoost: cruiseBoost };
  }

  /** Moves the truck onto the next segment, keeping its lateral offset and speed (no jolt). */
  private leaveSegment(length: number): void {
    const end = this.network.segment(this.segment).end;
    const overflow = Math.max(0, this.driveState.s - length);

    if (end.kind === 'continue') {
      this.segment = end.next;
    } else if (end.kind === 'junction' && this.chosen !== null) {
      const side = this.chosen;
      const branch = end.branches.find((candidate) => candidate.side === side)!;
      this.segment = branch.segment;
      this.chosen = null;
      this.forks += 1;
      if (this.stop === null) {
        // A tour's choice: the client on the road taken comes first (no right or wrong here).
        this.stop = Math.max(0, this.stops.findIndex((stop) => stop.destinationSign === branch.sign));
        this.lastChoiceWrong = false;
      } else {
        this.lastChoiceWrong = !this.mission.free && branch.sign !== this.targetSign;
        if (this.lastChoiceWrong) this.detours += 1;
        else if (!this.mission.free) this.emit({ type: 'say', line: this.lines.navigation.rightWay });
      }
      if (this.state.current === 'ROUTE_DECISION') this.state.go('DRIVING');
    } else if (end.kind === 'destination' && end.passNext && this.passing) {
      this.segment = end.passNext;
      this.passing = false;
      this.passes += 1;
      if (this.mission.lines.anotherLap) this.emit({ type: 'say', line: this.mission.lines.anotherLap });
    } else if (end.kind === 'destination' && end.onward && end.sign !== this.targetSign) {
      // A tour's first shop is served: the road goes on to the next client.
      this.segment = end.onward;
    } else {
      return;
    }
    this.driveState = { ...this.driveState, s: overflow };
  }

  private updateDelivery(dt: number, frame: InputFrame): void {
    if (!this.unloading) {
      if (frame.pressed.a) {
        this.unloading = true;
        this.unloadTimer = 0;
      }
      return;
    }

    if (this.thanksTimer !== null) {
      this.thanksTimer -= dt;
      if (this.thanksTimer <= 0) this.serve();
      return;
    }

    this.unloadTimer -= dt;
    if (this.unloadTimer > 0) return;

    // Only this client's part of the order (a tour has two): counted from one at each shop.
    const lines = this.drawn.stops[this.stop!]!;
    if (this.inventoryState.deliverNext(lines) !== null) {
      this.emit({ type: 'effect', effect: 'unload' });
      const line = countLine(lines.reduce((n, l) => n + this.inventoryState.deliveredCount(l.productId), 0));
      if (line) this.emit({ type: 'say', line, priority: true });
      this.unloadTimer = this.gameplay.unloadInterval;
    }
    if (this.inventoryState.isDelivered(lines)) this.thanksTimer = this.gameplay.thanksDelay + this.gameplay.unloadInterval;
  }

  /** This client is delivered: thanks, then on to the next client of a tour, or the celebration. */
  private serve(): void {
    this.thanksTimer = null;
    const stop = this.currentStop!;
    this.served.add(this.stop!);
    const next = this.stops.findIndex((_, i) => !this.served.has(i));
    if (next < 0) return this.complete(stop);
    this.emit({ type: 'say', line: stop.lines.thanks, priority: true });
    this.emit({ type: 'friendMet', friend: SHOPS[stop.shop].keeper });
    this.emit({ type: 'say', line: 'tourNext' });
    this.stop = next;
    this.unloading = false;
    this.lastChoiceWrong = false;
    this.state.go('DRIVING');
  }

  private complete(stop: MissionDef): void {
    this.state.go('MISSION_COMPLETE');
    this.celebration = 0;
    this.emit({ type: 'say', line: stop.lines.thanks, priority: true });
    this.emit({ type: 'friendMet', friend: SHOPS[stop.shop].keeper });
    this.emit({ type: 'missionComplete', missionId: this.mission.id, delivered: this.inventoryState.deliveredProducts() });
  }

  private updateComplete(dt: number, frame: InputFrame): void {
    const starBefore = this.starVisible;
    this.celebration += dt;
    if (!starBefore && this.starVisible) this.emit({ type: 'effect', effect: 'star' });
    if (!this.choicesVisible) return;
    if (frame.pressed.a) this.begin();
    else if (frame.pressed.b) this.state.go('MISSION_MAP');
  }

  /**
   * The village map shows this world behind its menu: always a green one (user request: the snow was too
   * pale there). The next play draws its own season, snow included.
   */
  showVillage(): void {
    if (this.route.currentAmbiance !== 'winter') return;
    this.route.reset(this.seed(), { snow: false });
    this.driveState = initialDrive(0, this.driving.cruiseSpeed);
    this.segment = this.route.start;
    this.showActive = null;
    this.chosen = null;
    this.cargo.reset();
  }

  private reset(): void {
    this.drawn = this.drawOrder(this.drawn);
    this.inventoryState = new Inventory(this.drawn.order);
    this.animals.reset();
    this.cargo.reset();
    this.bumps = 0;
    this.drops = 0;
    this.catches = 0;
    this.forks = 0;
    this.lastDrop = null;
    this.splashes = 0;
    this.driveState = initialDrive(0, this.driving.cruiseSpeed);
    this.route.reset(this.seed());
    this.plays += 1;
    this.segment = this.route.start;
    this.lastChoiceWrong = false;
    this.stop = this.isTour ? null : 0;
    this.served.clear();
    this.cursor = 0;
    this.feedback = null;
    this.departAt = null;
    this.met.clear();
    this.showActive = null;
    this.showTime = 0;
    this.showsDone.clear();
    this.chosen = null;
    this.detours = 0;
    this.passes = 0;
    this.passing = false;
    this.idle = 0;
    this.unloading = false;
    this.unloadTimer = 0;
    this.thanksTimer = null;
    this.celebration = 0;
  }
}

function anyPressed(frame: InputFrame): boolean {
  return Object.values(frame.pressed).some(Boolean) || frame.steer !== 0;
}
