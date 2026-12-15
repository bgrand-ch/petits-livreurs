import { iconUrl } from '../art/icons';
import type { LevelId } from '../config/levels';
import type { GameStateId } from '../game/GameState';
import type { MissionDef } from '../game/mission/Mission';
import type { MissionRunner } from '../game/mission/MissionRunner';
import type { DeliveryJournal } from '../game/progression/DeliveryJournal';
import type { Garage } from '../game/progression/Garage';
import type { MenuSelection } from '../game/progression/MenuSelection';
import type { Sticker } from '../game/progression/stickers';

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
  /** Every mission shown on the village map; the map's last card is the journal. */
  readonly missions: readonly MissionDef[];
  readonly mapSelection: MenuSelection;
  /** Level cards (index 0 = level 1). */
  readonly levelSelection: MenuSelection;
  /** Decoration choices of the journal (roof sticker, colour). */
  readonly garage: Garage;
  /** Sticker on the vehicle roof, if any. */
  readonly roofSticker: Sticker | null;
  readonly journal: DeliveryJournal;
  readonly stickers: readonly Sticker[];
  /** Colour currently painted on the vehicle. */
  readonly vehicleColour: string;
  readonly gamepadConnected: boolean;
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
    const key = this.key(context);
    if (key === this.renderedKey) return;
    this.renderedKey = key;
    this.render(context);
  }

  protected abstract isVisible(context: UiContext): boolean;
  /** Everything the screen displays, as a string: rendering happens only when it changes. */
  protected abstract key(context: UiContext): string;
  protected abstract render(context: UiContext): void;
}
