import { VEHICLE_SOUNDS, type EffectId } from '../../config/audio';
import { VEHICLES, type DrivingConfig } from '../../config/driving';
import { GAMEPLAY } from '../../config/gameplay';
import { LEVELS, ROUTES, type LevelConfig, type LevelId } from '../../config/levels';
import type { InputFrame } from '../../input/InputActions';
import { SHOPS, SHOP_IDS, type ProductId } from '../catalog/catalog';
import { countLine, type LineId } from '../dialogue/lines';
import { initialDrive, stepDrive, type DriveCommand, type DriveState } from '../driving/AssistedSteering';
import { poseOnPath } from '../driving/pose';
import type { GameState } from '../GameState';
import { FallingCargo, type CargoEvent, type FallenItem } from '../inventory/FallingCargo';
import { Inventory, type LoadResult } from '../inventory/Inventory';
import type { RoadNetwork, SegmentDef, Side } from '../navigation/RoadNetwork';
import { RouteGenerator } from '../route/RouteGenerator';
import { AnimalReactions, animalId, type AnimalSpot } from '../scenery/AnimalReactions';
import { hashString } from '../util/random';
import type { LevelOrder, MissionDef } from './Mission';

export type MissionEvent =
  | { readonly type: 'say'; readonly line: LineId; readonly priority?: boolean }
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

/**
 * Runs one mission from its data (GDD §16, §17): order, loading, driving, junctions,
 * arrival, delivery and celebration. Pure logic, no rendering: fully testable headless.
 * Guarantees: no dead end, no failure, every mission can be completed (GDD §27).
 */
export class MissionRunner {
  /** Builds the road while the vehicle drives (small planet world). */
  readonly route: RouteGenerator;
  /** The order asked for at the chosen level. */
  readonly levelOrder: LevelOrder;
  readonly levelConfig: LevelConfig;
  private readonly animals: AnimalReactions;
  private readonly cargo: FallingCargo;
  private bumps = 0;
  private inventoryState: Inventory;
  private driveState: DriveState = initialDrive();
  private segment: string;
  private cursor = 0;
  private feedback: LoadFeedback | null = null;
  /** When the fully loaded vehicle leaves on its own (clock time), or null while loading. */
  private departAt: number | null = null;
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
  ) {
    this.levelOrder = mission.levels[level];
    this.levelConfig = LEVELS[level];
    this.inventoryState = new Inventory(this.levelOrder.order);
    this.animals = new AnimalReactions(gameplay);
    this.cargo = new FallingCargo(gameplay.cargo);
    this.route = new RouteGenerator({
      vehicle: mission.vehicle,
      recipe: ROUTES[mission.vehicle][level],
      destinationSign: mission.destinationSign,
      otherSigns: SHOP_IDS.map((id) => SHOPS[id].symbol).filter((symbol) => symbol !== mission.destinationSign),
    });
    this.route.reset(this.seed());
    this.segment = this.route.start;
  }

  /** The live road around the vehicle. */
  get network(): RoadNetwork {
    return this.route.network;
  }

  // ---- Read-only view for rendering and UI -------------------------------------------------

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
  /** True once the celebration is over and the replay / map choices can be shown. */
  get choicesVisible(): boolean {
    return this.state.playState === 'MISSION_COMPLETE' && this.celebration >= this.gameplay.celebrationDuration;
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
  /** Counts the bumps (hole, bump, puddle) taken so far: the view bounces the truck on each new one. */
  get bumpCount(): number {
    return this.bumps;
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
  /** Junction side leading to the destination, when the junction ahead is the current segment's end. */
  get correctSide(): Side | null {
    const end = this.network.segment(this.segment).end;
    return end.kind === 'junction' ? this.network.branchShowing(end, this.mission.destinationSign) : null;
  }
  /** After two detours, the right sign gently pulses too (GDD §3.5). */
  get signHint(): boolean {
    return this.detours >= 2 || this.idleHint;
  }

  // ---- Flow ---------------------------------------------------------------------------------

  /** Starts (or restarts) the mission from the order presentation. */
  begin(): void {
    this.reset();
    this.state.go('ORDER_PRESENTATION');
    this.emit({ type: 'say', line: this.levelOrder.say });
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
    const shelf = this.mission.shelf;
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
      this.emit({ type: 'say', line: this.mission.lines.notNeeded });
    }
  }

  private startDriving(): void {
    this.departAt = null;
    this.emit({ type: 'say', line: this.mission.lines.letsGo });
    this.segment = this.route.start;
    this.driveState = initialDrive();
    this.state.go('DRIVING');
  }

  private updateDriving(dt: number, frame: InputFrame): void {
    if (frame.pressed.x) this.honk();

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
        const lines = this.mission.lines.navigation;
        this.emit({ type: 'say', line: this.lastChoiceWrong ? lines.detourReminder : lines.junctionPrompt });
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
    } else if (end.kind === 'destination') {
      if (this.state.current === 'DRIVING' && !this.passing && this.driveState.s >= path.length - this.gameplay.arrivalZoneLength) {
        // Holding A into the station passes it once: a gentle extra lap, never a failure (GDD §8.4).
        if (end.passNext && frame.held.a && this.passes < this.gameplay.maxStationPasses) {
          this.passing = true;
        } else {
          this.state.go('ARRIVAL');
          this.emit({ type: 'say', line: this.mission.lines.arriving });
        }
      }
      if (this.state.current === 'ARRIVAL') {
        stopAt = path.length - this.gameplay.arrivalStopMargin;
        steer = 0;
      }
    }

    const assisted = this.state.current === 'ARRIVAL';
    const command: DriveCommand = {
      steer,
      accelerate: !assisted && frame.held.a,
      brake: !assisted && (frame.held.b || frame.held.down),
      stopAt,
      verge: this.vergeOpen(def, path.length),
    };
    const previousS = this.driveState.s;
    this.driveState = stepDrive(this.driveState, command, path, this.drivingFor(def.cruiseBoost), dt);
    const cargoStep = { segmentId: this.segment, pathLength: path.length, previousS, drive: this.driveState, hazards: def.hazards ?? [] };
    for (const event of this.cargo.update(dt, cargoStep, this.inventoryState)) this.onCargo(event);

    if (this.state.current === 'ARRIVAL' && stopAt !== null && this.driveState.speed === 0 && this.driveState.s >= stopAt - 1e-6) {
      this.state.go('DELIVERY');
      this.idle = 0;
      this.emit({ type: 'say', line: this.mission.lines.deliverPrompt });
      return;
    }

    if (this.driveState.s >= path.length - 1e-6) this.leaveSegment(path.length);
    this.route.advance(this.segment, this.driveState.s);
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
        this.bumps += 1;
        this.emit({ type: 'effect', effect: event.kind === 'puddle' ? 'splash' : 'bump' });
        return;
      case 'fell':
        this.emit({ type: 'effect', effect: 'fall' });
        this.emit({ type: 'say', line: 'cargoFell', priority: true });
        return;
      case 'caught':
        this.emit({ type: 'effect', effect: 'load' });
        this.emit({ type: 'say', line: 'cargoCaught', priority: true });
        return;
      case 'missed':
        return; // Nothing to say: the reserve covers it, the child is never told off.
    }
  }

  /** Horn or whistle: a nearby animal may wave back (appendix A4). */
  private honk(): void {
    this.emit({ type: 'effect', effect: VEHICLE_SOUNDS[this.mission.vehicle] });
    const path = this.network.path(this.segment);
    this.animals.honk(poseOnPath(path, Math.min(this.driveState.s, path.length), this.driveState.lateral).position, this.liveAnimals());
  }

  private liveAnimals(): AnimalSpot[] {
    return this.network.segmentIds.flatMap((id) =>
      (this.network.segment(id).scenery ?? []).flatMap((item, i) => (item.kind === 'animal' ? [{ id: animalId(id, i), at: item.at }] : [])),
    );
  }

  /** Each play of the same mission and level drives a new road; the same play is reproducible. */
  private seed(): number {
    return hashString(`${this.mission.id}:${this.level}:${this.plays}`);
  }

  private drivingFor(cruiseBoost: number | undefined): DrivingConfig {
    if (cruiseBoost === undefined) return this.driving;
    const cruiseSpeed = Math.min(this.driving.maxSpeed, this.driving.cruiseSpeed * cruiseBoost);
    return { ...this.driving, cruiseSpeed };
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
      this.lastChoiceWrong = branch.sign !== this.mission.destinationSign;
      if (this.lastChoiceWrong) this.detours += 1;
      else this.emit({ type: 'say', line: this.mission.lines.navigation.rightWay });
      if (this.state.current === 'ROUTE_DECISION') this.state.go('DRIVING');
    } else if (end.kind === 'destination' && end.passNext && this.passing) {
      this.segment = end.passNext;
      this.passing = false;
      this.passes += 1;
      if (this.mission.lines.anotherLap) this.emit({ type: 'say', line: this.mission.lines.anotherLap });
    } else {
      return;
    }
    this.driveState = { ...this.driveState, s: overflow };
  }

  private updateDelivery(dt: number, frame: InputFrame): void {
    if (!this.unloading) {
      if (frame.pressed.a || frame.pressed.up) {
        this.unloading = true;
        this.unloadTimer = 0;
      }
      return;
    }

    if (this.thanksTimer !== null) {
      this.thanksTimer -= dt;
      if (this.thanksTimer <= 0) this.complete();
      return;
    }

    this.unloadTimer -= dt;
    if (this.unloadTimer > 0) return;

    if (this.inventoryState.deliverNext() !== null) {
      this.emit({ type: 'effect', effect: 'unload' });
      const line = countLine(this.inventoryState.deliveredCount());
      if (line) this.emit({ type: 'say', line, priority: true });
      this.unloadTimer = this.gameplay.unloadInterval;
    }
    if (this.inventoryState.isDelivered()) this.thanksTimer = this.gameplay.thanksDelay + this.gameplay.unloadInterval;
  }

  private complete(): void {
    this.thanksTimer = null;
    this.state.go('MISSION_COMPLETE');
    this.celebration = 0;
    this.emit({ type: 'effect', effect: 'star' });
    this.emit({ type: 'say', line: this.mission.lines.thanks, priority: true });
    this.emit({ type: 'missionComplete', missionId: this.mission.id, delivered: this.inventoryState.deliveredProducts() });
  }

  private updateComplete(dt: number, frame: InputFrame): void {
    this.celebration += dt;
    if (!this.choicesVisible) return;
    if (frame.pressed.a) this.begin();
    else if (frame.pressed.b) this.state.go('MISSION_MAP');
  }

  private reset(): void {
    this.inventoryState = new Inventory(this.levelOrder.order);
    this.animals.reset();
    this.cargo.reset();
    this.bumps = 0;
    this.driveState = initialDrive();
    this.route.reset(this.seed());
    this.plays += 1;
    this.segment = this.route.start;
    this.lastChoiceWrong = false;
    this.cursor = 0;
    this.feedback = null;
    this.departAt = null;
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
