import type { ButtonStates } from '../input/InputActions';
import { iconUrl } from '../art/icons';
import type { Device } from '../config/input';
import type { LevelId } from '../config/levels';
import type { GameStateId } from '../game/GameState';
import type { MissionDef } from '../game/mission/Mission';
import type { MissionRunner } from '../game/mission/MissionRunner';
import type { DeliveryJournal } from '../game/progression/DeliveryJournal';
import type { LetterProgress } from '../game/progression/learning';
import type { Garage } from '../game/progression/Garage';
import type { MenuSelection } from '../game/progression/MenuSelection';
import type { Sticker } from '../game/progression/stickers';
import type { TrainingRunner } from '../game/training/TrainingRunner';

/** Read-only view of the game given to every UI screen each frame. */
export interface UiContext {
  /** Current state (may be PAUSED). */
  readonly state: GameStateId;
  /** State underneath a pause. */
  readonly playState: GameStateId;
  readonly runner: MissionRunner | null;
  /** Mission currently loaded (being played, or last played), and its level. */
  readonly mission: MissionDef;
  readonly level: LevelId;
  /** Every mission of the village map (shown once the training is done); the last card is the training. */
  readonly missions: readonly MissionDef[];
  readonly mapSelection: MenuSelection;
  /** The credits (for the parents) are open over the village map. */
  readonly creditsOpen: boolean;
  /** The training being played, if any (its button prompt shows while driving). */
  readonly training: TrainingRunner | null;
  /** Level cards: the levels open for the mission picked, and the selected card. */
  readonly levelSelection: MenuSelection;
  readonly levelOptions: readonly LevelId[];
  /** Letters on the signs of the mission being played (level 5+), or null for pictures. */
  readonly letters: LetterProgress | null;
  /** The garage: colour, roof mascot, album of animals, letters. */
  readonly garage: Garage;
  /** Sticker on the vehicle roof, if any. */
  readonly roofSticker: Sticker | null;
  readonly journal: DeliveryJournal;
  readonly stickers: readonly Sticker[];
  /** Colour currently painted on the vehicle. */
  readonly vehicleColour: string;
  /** What the child plays with: every key shown is one of its keys. */
  readonly device: Device;
  /** Buttons held right now: their keys sink on screen. */
  readonly held: ButtonStates;
  readonly gamepadConnected: boolean;
  /** The gamepad in use was unplugged, and nothing has replaced it yet. */
  readonly gamepadLost: boolean;
  /** The optional little tune is on. */
  readonly music: boolean;
}

/** `<img>` markup for an inline SVG icon. Icons are our own constants: safe to inject. */
export const icon = (svg: string, className = 'icon'): string =>
  `<img class="${className}" src="${iconUrl(svg)}" alt="" draggable="false">`;

/**
 * Base class of a UI screen: shows / hides itself (soft fade, GDD §31) and re-renders only
 * when what it displays changes (no DOM work at every frame).
 */
export abstract class Screen {
  readonly element: HTMLElement;
  private renderedKey: string | null = null;

  constructor(className: string) {
    this.element = document.createElement('div');
    this.element.className = `screen ${className}`;
    this.element.setAttribute('aria-hidden', 'true');
  }

  update(context: UiContext): void {
    const visible = this.isVisible(context);
    this.element.classList.toggle('visible', visible);
    this.element.setAttribute('aria-hidden', String(!visible));
    if (!visible) {
      this.renderedKey = null;
      return;
    }
    const key = `${context.device}|${this.key(context)}`; // Another device: other keys to show.
    if (key === this.renderedKey) return;
    this.renderedKey = key;
    this.render(context);
  }

  protected abstract isVisible(context: UiContext): boolean;
  /** Everything the screen displays, as a string: rendering happens only when it changes. */
  protected abstract key(context: UiContext): string;
  protected abstract render(context: UiContext): void;
}
