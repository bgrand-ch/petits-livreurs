import { GAMEPLAY } from '../config/gameplay';
import { FRIEND_VOICES, VEHICLE_SOUNDS } from '../config/audio';
import { AudioManager } from '../audio/AudioManager';
import { BrowserVoicePlayer } from '../audio/BrowserVoicePlayer';
import { DialogueManager } from '../audio/DialogueManager';
import { VEHICLES, type VehicleId } from '../config/driving';
import { DEFAULT_LEVEL, LEVELS, type LevelId } from '../config/levels';
import { PALETTE } from '../config/palette';
import type { QualityProfile } from '../config/quality';
import { GameLoop } from '../core/GameLoop';
import { GameState } from '../game/GameState';
import type { ModelSource } from '../rendering/ModelLibrary';
import type { MissionDef } from '../game/mission/Mission';
import { MissionRunner, type MissionEvent } from '../game/mission/MissionRunner';
import { missionSelling, rewardOrder, tourPartner } from '../game/mission/missions';
import { letterProgress, openLevels, type LetterProgress } from '../game/progression/learning';
import { DeliveryJournal, type JournalStorage } from '../game/progression/DeliveryJournal';
import { KEEPERS, type KeeperId } from '../game/catalog/catalog';
import { Garage, roofStickerOf } from '../game/progression/Garage';
import { villageDecorations } from '../game/progression/village';
import { MenuSelection } from '../game/progression/MenuSelection';
import { keeperStickers, type Sticker } from '../game/progression/stickers';
import { TrainingRunner, type TrainingEvent } from '../game/training/TrainingRunner';
import { GamepadManager } from '../input/GamepadManager';
import { keepPresses, NEUTRAL_FRAME, withoutPresses, type InputFrame } from '../input/InputActions';
import { InputMapper } from '../input/InputMapper';
import { KeyboardSource } from '../input/KeyboardSource';
import { Renderer } from '../rendering/Renderer';
import { WorldView, type VehicleState, type WorldModel } from '../rendering/WorldView';
import { Ui } from '../ui/Ui';
import type { UiContext } from '../ui/Screen';

export interface AppOptions {
  /** Missions shown on the village map, in order. */
  readonly missions: readonly MissionDef[];
  /** The training's two free drives (train, then van): the carousel's training card. */
  readonly training: Readonly<Record<VehicleId, MissionDef>>;
  readonly quality: QualityProfile;
  /** Development / test speed-up of the simulation. */
  readonly timeScale: number;
  /** Exposes a read-only snapshot on `window.__PETITS_LIVREURS__` (development only). */
  readonly debug: boolean;
  /** Requests full screen on the first key press or click (production). */
  readonly fullscreenOnInput: boolean;
  /** The pack models, loaded before the app starts. */
  readonly models: ModelSource;
}

/**
 * Composition root: creates every module, injects dependencies and runs the frame.
 * It holds no game rule: rules live in `game/`, drawing in `rendering/` and `ui/`.
 */
export class App {
  private readonly state = new GameState();
  private readonly gamepads = new GamepadManager();
  private readonly keyboard = new KeyboardSource(window);
  private readonly input = new InputMapper([this.gamepads, this.keyboard]);
  private readonly journal: DeliveryJournal;
  private readonly stickers: readonly Sticker[];
  private readonly audio = new AudioManager();
  private readonly dialogue = new DialogueManager(new BrowserVoicePlayer(), () => performance.now() / 1000);
  /** Village map: one card per mission, then the training card (only the training before it is done). */
  private mapSelection: MenuSelection;
  /** The training being played, if any. */
  private training: TrainingRunner | null = null;
  /** The levels open for the mission picked (the ladder grows with the child), and the one selected. */
  private levelOptions: readonly LevelId[] = [DEFAULT_LEVEL];
  private levelSelection = new MenuSelection(1);
  /** Letters on the signs of the mission being played (level 5+), fixed for its world. */
  private letters: LetterProgress | null = null;
  private garage: Garage;
  private readonly renderer: Renderer;
  private mission: MissionDef;
  private level: LevelId;
  private runner: MissionRunner;
  private world: WorldView;
  private readonly ui: Ui;
  private readonly loop: GameLoop;
  private frame: InputFrame = NEUTRAL_FRAME;
  /** Vehicle state before the latest simulation step, for interpolated rendering. */
  private previousVehicle: VehicleState | null = null;
  private alpha = 0;
  private hadGamepad = false;
  private failed = false;

  constructor(
    private readonly container: HTMLElement,
    private readonly options: AppOptions,
  ) {
    const first = options.missions[0];
    if (!first) throw new Error('App needs at least one mission');
    this.journal = new DeliveryJournal(browserStorage(), rewardOrder(options.missions));
    this.stickers = keeperStickers(options.missions);
    this.garage = new Garage(this.journal, this.stickers);
    this.mapSelection = this.createMapSelection();
    this.renderer = new Renderer(container, options.quality);
    this.mission = first;
    this.level = this.journal.level;
    this.runner = this.createRunner();
    this.world = this.createWorld();
    this.ui = new Ui(container);
    this.loop = new GameLoop(
      {
        beginFrame: () => this.beginFrame(),
        update: (dt) => this.update(dt),
        render: (dt, alpha) => this.render(dt, alpha),
      },
      { timeScale: options.timeScale, maxSteps: 5 * Math.max(1, options.timeScale) },
    );

    this.installErrorHandling();
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onUserGesture);
    window.addEventListener('pointerdown', this.onUserGesture);
    if (options.debug) this.exposeDebugSnapshot();
    this.state.go('MISSION_MAP');
  }

  start(): void {
    this.loop.start();
  }

  // ---- Frame ---------------------------------------------------------------------------------

  private beginFrame(): void {
    // Presses polled on a frame without any simulation step are kept for the next step.
    this.frame = keepPresses(this.input.poll(), this.frame);
    const hasGamepad = this.gamepads.connectedCount > 0;
    // A gamepad unplugged during play pauses the game: nothing happens until it is back (GDD §24.2).
    if (this.hadGamepad && !hasGamepad) this.pause();
    this.hadGamepad = hasGamepad;
  }

  private update(dt: number): void {
    this.previousVehicle = this.vehicleState();
    const frame = this.frame;
    this.frame = withoutPresses(frame); // Each press is consumed by exactly one step.
    if (Object.values(frame.pressed).some(Boolean)) this.audio.unlock();

    if (this.state.isPaused) {
      if (frame.pressed.start || frame.pressed.a) this.state.resume();
      else if (frame.pressed.y) this.journal.setMusic(!this.journal.music); // the optional little tune
      else if (frame.pressed.b && this.state.playState !== 'MISSION_MAP') {
        // Home: back to the village menu, from anywhere (a training left halfway is not done).
        this.state.quitToMap();
        this.dialogue.stop();
        this.training = null;
        this.mapSelection.resetIdle();
      }
      return;
    }
    if (frame.pressed.start) {
      this.pause();
      return;
    }

    switch (this.state.current) {
      case 'MISSION_MAP':
        return this.updateMap(dt, frame);
      case 'LEVEL_SELECT':
        return this.updateLevelChoice(dt, frame);
      case 'JOURNAL':
        return this.updateJournal(dt, frame);
      default:
        this.runner.update(dt, frame);
        if (this.training) this.updateTraining(dt, frame);
        if (this.onMap()) this.mapSelection.resetIdle(); // Just came back to the map.
    }
  }

  private onMap(): boolean {
    return this.state.current === 'MISSION_MAP';
  }

  // ---- Menus (map, level choice, journal) ------------------------------------------------------

  /** The carousel: the missions then the training, or only the training until it is done (user request). */
  private createMapSelection(): MenuSelection {
    return new MenuSelection(this.journal.trained ? this.options.missions.length + 1 : 1);
  }

  /** Index of the training card in the carousel (its last card). */
  private get trainingCard(): number {
    return this.journal.trained ? this.options.missions.length : 0;
  }

  private updateMap(dt: number, frame: InputFrame): void {
    // A picks the card shown, B opens the journal (not before the training: only one thing to do).
    const action = this.mapSelection.update(dt, frame);
    if (action === 'moved') this.audio.play('select');
    if (action === 'confirm' && this.mapSelection.index === this.trainingCard) {
      this.audio.play('select');
      this.startTraining();
    } else if (action === 'confirm') {
      this.audio.play('select');
      // The levels open for this vehicle; the selection starts from the last level chosen.
      const vehicle = this.options.missions[this.mapSelection.index]!.vehicle;
      this.levelOptions = openLevels(vehicle, (level) => this.journal.winsAt(vehicle, level));
      const last = this.levelOptions.indexOf(this.journal.level);
      this.levelSelection = new MenuSelection(this.levelOptions.length, this.levelOptions.length, last < 0 ? this.levelOptions.length - 1 : last);
      this.state.go('LEVEL_SELECT');
    } else if (action === 'back' && this.journal.trained) {
      this.audio.play('select');
      this.garage = new Garage(this.journal, this.stickers);
      this.state.go('JOURNAL');
    }
  }

  // ---- Training --------------------------------------------------------------------------------

  /** The training sets off at once with the train: no level, no order. */
  private startTraining(): void {
    this.training = new TrainingRunner(GAMEPLAY.training);
    this.loadMission(this.options.training.train, DEFAULT_LEVEL);
    this.runner.beginFree();
    this.playTraining(this.training.start());
  }

  private updateTraining(dt: number, frame: InputFrame): void {
    const r = this.runner;
    const seen = { deciding: this.state.current === 'ROUTE_DECISION' && r.chosenBranch === null, forks: r.forkCount, catches: r.catchCount };
    this.playTraining(this.training!.update(dt, frame, seen));
  }

  private playTraining(events: readonly TrainingEvent[]): void {
    for (const event of events) {
      switch (event.type) {
        case 'say':
          this.dialogue.say(event.line);
          break;
        case 'effect':
          this.audio.play(event.effect);
          break;
        case 'switchVehicle':
          // Same calm start as the first part: the new vehicle sets off from the depot.
          this.loadMission(this.options.training[event.vehicle], DEFAULT_LEVEL);
          this.runner.beginFree();
          break;
        case 'placeParcel':
          this.runner.placeParcel(GAMEPLAY.training.parcel);
          break;
        case 'chooseRoad':
          this.runner.chooseAnyRoad();
          break;
        case 'finished':
          // "You are ready!": the missions open, the carousel shows the first one.
          this.journal.markTrained();
          this.training = null;
          this.state.go('MISSION_MAP');
          this.mapSelection = this.createMapSelection();
          break;
      }
    }
  }

  private updateLevelChoice(dt: number, frame: InputFrame): void {
    const action = this.levelSelection.update(dt, frame);
    if (action === 'moved') this.audio.play('select');
    if (action === 'back') {
      this.state.go('MISSION_MAP');
      this.mapSelection.resetIdle();
    } else if (action === 'confirm') {
      this.audio.play('select');
      const level = this.levelOptions[this.levelSelection.index]!;
      this.journal.chooseLevel(level);
      this.loadMission(this.options.missions[this.mapSelection.index]!, level);
      this.runner.begin();
    }
  }

  private updateJournal(dt: number, frame: InputFrame): void {
    const action = this.garage.update(dt, frame);
    if (action === 'moved') {
      // In the album, the friend picked says hello in its own voice.
      const friend = this.garage.tab === 'friends' ? this.garage.friend : null;
      this.audio.play(friend ? FRIEND_VOICES[friend] : 'select');
      // In "my letters", the letter picked is said with its word ("G, comme glace").
      const letter = this.garage.tab === 'letters' ? this.garage.letter : null;
      const teller = letter ? this.options.missions.find((mission) => mission.shop === letter) : undefined;
      if (teller) this.dialogue.say(teller.lines.navigation.letterPrompt, true);
    } else if (action === 'back' || action === 'confirm') {
      this.state.go('MISSION_MAP');
      this.mapSelection.resetIdle();
    }
  }

  // ---- Missions -------------------------------------------------------------------------------

  /** Swaps the runner and the 3D world when another mission or level is chosen; keeps them otherwise. */
  private loadMission(mission: MissionDef, level: LevelId): void {
    if (mission === this.mission && level === this.level) return;
    this.world.dispose();
    this.mission = mission;
    this.level = level;
    this.runner = this.createRunner();
    this.world = this.createWorld();
  }

  private createRunner(): MissionRunner {
    // Letters on the signs from level 5, as far as the child has learnt them (fixed for this world).
    this.letters = LEVELS[this.level].signStyle === 'letter' ? letterProgress((shop) => this.journal.letterFollowed(shop)) : null;
    const letters = this.letters;
    const missions = this.options.missions;
    return new MissionRunner(this.mission, this.level, this.state, (event) => this.onMissionEvent(event), undefined, undefined, {
      partner: tourPartner(this.mission, missions),
      sellerOf: (productId) => missionSelling(productId, missions),
      knowsLetter: (shop) => letters?.known.includes(shop) ?? false,
    });
  }

  private createWorld(): WorldView {
    const { width, height } = this.renderer.size;
    return new WorldView(this.renderer.scene, this.runner.stops, this.letters, this.runner.network, this.options.quality, width / height, this.options.models, (effect) => this.audio.play(effect));
  }

  private get roofMascot(): KeeperId | null {
    return roofStickerOf(this.journal, this.stickers)?.picture.keeper ?? null;
  }

  private get vehicleColour(): string {
    return PALETTE.vehicleColours[this.journal.colour] ?? PALETTE.vehicleColours[0];
  }

  private render(frameDt: number, alpha: number): void {
    this.alpha = alpha;
    const dt = this.state.isPaused ? 0 : frameDt;
    this.world.update(dt, this.worldModel());
    const playState = this.state.playState;
    const driving = !this.state.isPaused && (playState === 'DRIVING' || playState === 'ROUTE_DECISION' || playState === 'ARRIVAL');
    this.audio.updateDriving(dt, this.mission.vehicle, driving ? this.runner.drive.speed : null);
    this.audio.setMusic(this.journal.music);
    this.audio.updateMusic();
    this.ui.update(this.uiContext());
    this.dialogue.update();
    this.renderer.follow(this.world.focus, dt);
    this.renderer.render(this.world.camera.camera);
  }

  private pause(): void {
    this.state.pause();
    this.dialogue.stop();
  }

  // ---- Views of the game state ----------------------------------------------------------------

  private worldModel(): WorldModel {
    const r = this.runner;
    const playState = this.state.playState;
    const deciding = playState === 'ROUTE_DECISION' && r.chosenBranch === null;
    const vehicle = this.vehicleState();
    return {
      state: playState,
      cameraMode: playState === 'MISSION_MAP' ? 'overview' : 'follow',
      ...vehicle,
      previous: this.previousVehicle ?? vehicle,
      alpha: this.alpha,
      cargo: r.inventory.loadedProducts(),
      delivered: r.inventory.deliveredProducts(),
      signHint: deciding && r.signHint ? r.correctSide : null,
      vehicleColour: this.vehicleColour,
      roofMascot: this.roofMascot,
      village: villageDecorations(this.options.missions, this.journal),
      ambiance: this.runner.route.currentAmbiance,
      show: r.show,
      stop: r.stopIndex,
      animalProgress: (id) => r.animalProgress(id),
      fallen: r.fallenItems,
      bumpCount: r.bumpCount,
      dropCount: r.dropCount,
      lastDrop: r.lastDropProduct,
      offRoadWarning: r.drive.offRoad / GAMEPLAY.cargo.offRoadDropAfter,
      splashCount: r.splashCount,
    };
  }

  private uiContext(): UiContext {
    return {
      state: this.state.current,
      playState: this.state.playState,
      runner: this.runner,
      mission: this.mission,
      level: this.level,
      missions: this.options.missions,
      mapSelection: this.mapSelection,
      training: this.training,
      levelSelection: this.levelSelection,
      levelOptions: this.levelOptions,
      letters: this.letters,
      garage: this.garage,
      roofSticker: roofStickerOf(this.journal, this.stickers),
      journal: this.journal,
      stickers: this.stickers,
      vehicleColour: this.vehicleColour,
      gamepadConnected: this.gamepads.connectedCount > 0,
      music: this.journal.music,
    };
  }

  private vehicleState(): VehicleState {
    return { segmentId: this.runner.segmentId, drive: this.runner.drive };
  }

  private onMissionEvent(event: MissionEvent): void {
    switch (event.type) {
      case 'say':
        this.dialogue.say(event.line, event.priority);
        break;
      case 'sayText':
        this.dialogue.sayText(event.text);
        break;
      case 'honk':
        this.audio.play(VEHICLE_SOUNDS[this.mission.vehicle]);
        break;
      case 'friendMet':
        // A new animal in the album: a little twinkle and a few words (a keeper has its mascot tab).
        if (this.journal.meetFriend(event.friend) && !(event.friend in KEEPERS)) {
          this.audio.play('sparkle');
          this.dialogue.say('newFriend');
        }
        break;
      case 'effect':
        this.audio.play(event.effect);
        break;
      case 'missionComplete': {
        this.journal.recordDelivery(event.missionId, event.delivered);
        // The level ladder and the letters grow with each success (never with a failure: there is none).
        this.journal.recordWin(this.mission.vehicle, this.level);
        const letters = this.letters;
        if (letters) this.journal.followLetters(this.runner.stops.map((stop) => stop.shop).filter((shop) => letters.known.includes(shop)));
        break;
      }
    }
  }

  // ---- Browser integration ---------------------------------------------------------------------

  private readonly onResize = (): void => {
    this.renderer.resize();
    const { width, height } = this.renderer.size;
    this.world.camera.setAspect(width / height);
  };

  /** Audio and full screen need a real user gesture (keyboard or pointer). */
  private readonly onUserGesture = (): void => {
    this.audio.unlock();
    if (this.options.fullscreenOnInput && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {
        // Full screen refused (e.g. kiosk mode already full screen): nothing to do.
      });
    }
  };

  private installErrorHandling(): void {
    const fail = (error: unknown): void => {
      console.error('[Les Petits Livreurs] unexpected error', error);
      if (this.failed) return;
      this.failed = true;
      this.loop.stop();
      this.ui.showError();
      // Any key, click or gamepad A restarts the game calmly.
      const restart = (): void => window.location.reload();
      window.addEventListener('keydown', restart, { once: true });
      window.addEventListener('pointerdown', restart, { once: true });
      window.setInterval(() => {
        if (this.gamepads.read().buttons.a) restart();
      }, 200);
    };
    window.addEventListener('error', (event) => fail(event.error ?? event.message));
    window.addEventListener('unhandledrejection', (event) => fail(event.reason));
    this.container.dataset['ready'] = 'true';
  }

  private exposeDebugSnapshot(): void {
    const app = this;
    Object.defineProperty(window, '__PETITS_LIVREURS__', {
      configurable: true,
      get: () => ({
        state: app.state.current,
        playState: app.state.playState,
        missionId: app.mission.id,
        vehicle: app.mission.vehicle,
        level: app.level,
        selectedMission: app.mapSelection.index,
        trained: app.journal.trained,
        trainingStep: app.training?.stepIndex ?? null,
        trainingAction: app.training?.step?.action ?? null,
        trainingPhase: app.training?.phase ?? null,
        selectedLevel: app.levelOptions[app.levelSelection.index] ?? null,
        levelOptions: app.levelOptions,
        knownLetters: app.letters?.known ?? [],
        tour: app.runner.isTour,
        stops: app.runner.stops.map((stop) => stop.id),
        stopIndex: app.runner.stopIndex,
        servedCount: app.runner.servedCount,
        show: app.runner.show,
        orderByStop: app.runner.levelOrder.stops,
        colour: app.journal.colour,
        roofSticker: roofStickerOf(app.journal, app.stickers)?.id ?? null,
        garageTab: app.garage.tab,
        unlockedColours: app.journal.unlockedColours,
        deliveredInJournal: Object.fromEntries(app.journal.deliveredProducts.map((id) => [id, app.journal.deliveredCount(id)])),
        wavingAnimals: app.runner.wavingAnimals,
        correctSide: app.runner.correctSide,
        branchCount: app.runner.branchCount,
        stationPasses: app.runner.stationPasses,
        segmentId: app.runner.segmentId,
        drive: app.runner.drive,
        loaded: app.runner.inventory.totalLoaded,
        delivered: app.runner.inventory.deliveredCount(),
        loadingCursor: app.runner.loadingCursor,
        order: app.runner.levelOrder.order,
        shelf: app.runner.levelOrder.shelf,
        lastLoad: app.runner.lastLoad?.result ?? null,
        chosenBranch: app.runner.chosenBranch,
        detours: app.runner.detourCount,
        choicesVisible: app.runner.choicesVisible,
        stars: app.journal.starsFor(app.mission.id),
        starsByMission: Object.fromEntries(app.options.missions.map((m) => [m.id, app.journal.starsFor(m.id)])),
        gamepads: app.gamepads.connectedCount,
        maxLateral: VEHICLES[app.mission.vehicle].maxLateral,
        vergeLateral: VEHICLES[app.mission.vehicle].vergeLateral,
        roadHalfWidth: VEHICLES[app.mission.vehicle].roadWidth / 2,
        renderer: app.renderer.stats,
      }),
    });
  }
}

function browserStorage(): JournalStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null; // Storage disabled: the journal stays in memory.
  }
}
