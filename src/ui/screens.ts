import {
  ARROW_LEFT_ICON,
  ARROW_RIGHT_ICON,
  GARAGE_ICON,
  BUTTON_A_ICON,
  BUTTON_B_ICON,
  colourSwatchIcon,
  GAMEPAD_ICON,
  KEY_ICONS,
  glyphIcon,
  iconUrl,
  KEEPER_ICONS,
  levelDotsIcon,
  MAP_ICON,
  PAUSE_ICON,
  PLAY_ICON,
  PRODUCT_ICONS,
  REPLAY_ICON,
  SHOP_ICONS,
  SIDE_ARROW_ICONS,
  stickerIcon,
  signFace,
  STAR_ICON,
  trainIcon,
  truckIcon,
  type SignFace,
} from '../art/icons';
import { LEVEL_IDS, LEVELS } from '../config/levels';
import { PALETTE } from '../config/palette';
import { SHOPS } from '../game/catalog/catalog';
import type { MissionDef } from '../game/mission/Mission';
import { isEarned, type Sticker } from '../game/progression/stickers';
import { icon, Screen, type UiContext } from './Screen';

/** Player-facing texts (French). Kept to a strict minimum: the game must work without reading. */
const TEXT = {
  oops: 'Oups ! On recommence ?',
} as const;

/** "A gamepad or the keyboard": both pictures, no words (user feedback: the game works without reading). */
const inputChoiceMarkup = (): string =>
  `${icon(GAMEPAD_ICON, 'icon ink')}<span class="separator">/</span><span class="keys">${KEY_ICONS.map((key) => icon(key, 'icon ink small')).join('')}</span>`;

/**
 * A button prompt, the one pattern of the UI design system: a pill with the gamepad button, then
 * the picture of what it does. Both prompts (A and B) share one size; a prompt
 * without a picture is a round pill (`solo`).
 */
const button = (svg: string, label: string, extra = '', attributes = ''): string =>
  `<div class="choice ${label === '' ? 'solo' : ''} ${extra}" ${attributes}>${icon(svg, 'icon button')}${label}</div>`;

/** The row of prompts: the main action (A, the call to action) on the left, the secondary one (B) on its right. */
const choices = (primary: string, secondary = ''): string => `<div class="choices">${primary}${secondary}</div>`;

const keeperIcon = (mission: MissionDef): string => KEEPER_ICONS[SHOPS[mission.shop].keeper];

/** The mission's vehicle, wearing the colour chosen in the journal. */
const vehicleIcon = (mission: MissionDef, colour: string): string => (mission.vehicle === 'truck' ? truckIcon(colour) : trainIcon(colour));

/** A sign face as markup: big picture, or at level 3 the letter with its picture beside it (never on top). */
const signFaceMarkup = (face: SignFace, size: 'icon' | 'icon big'): string =>
  `<div class="sign-face">${icon(face.main, size)}${face.companion ? icon(face.companion, `icon companion${size === 'icon big' ? ' big-companion' : ''}`) : ''}</div>`;

const stickerMarkup = (sticker: Sticker, earned: boolean, extra = ''): string =>
  earned
    ? `<div class="sticker ${extra}" data-testid="sticker" data-sticker="${sticker.id}">${icon(stickerIcon(sticker.picture), 'icon')}</div>`
    : `<div class="sticker empty" data-testid="sticker-slot"></div>`;

/**
 * Village menu as a carousel (user feedback 15/12/2026): one big character with their shop and
 * vehicle, ← → to meet the next one. Only missions: A picks the one shown, B opens the journal.
 * No stars here: the journal keeps them.
 */
export class MissionMapScreen extends Screen {
  constructor() {
    super('mission-map');
  }
  protected isVisible(c: UiContext): boolean {
    return c.playState === 'MISSION_MAP';
  }
  protected key(c: UiContext): string {
    return [c.mapSelection.index, c.mapSelection.idleHint, c.vehicleColour].join('|');
  }
  protected render(c: UiContext): void {
    const index = c.mapSelection.index;
    const count = c.missions.length;
    const mission = c.missions[index] ?? c.mission;
    const pulse = c.mapSelection.idleHint ? ' pulse' : '';
    const arrow = (svg: string, visible: boolean): string => `<div class="carousel-arrow${visible ? '' : ' hidden'}">${icon(svg, 'icon ink')}</div>`;
    const dots = Array.from({ length: count }, (_, i) => `<span class="dot${i === index ? ' current' : ''}"></span>`).join('');
    this.element.innerHTML = `
      <div class="carousel">
        ${arrow(ARROW_LEFT_ICON, index > 0)}
        <div class="card carousel-card selected" data-testid="mission-card" data-mission="${mission.id}">
          ${icon(keeperIcon(mission), 'icon portrait')}
          <div class="row">${icon(SHOP_ICONS[mission.shop], 'icon')}${icon(vehicleIcon(mission, c.vehicleColour), 'icon')}</div>
        </div>
        ${arrow(ARROW_RIGHT_ICON, index < count - 1)}
      </div>
      <div class="carousel-dots">${dots}</div>
      ${choices(button(BUTTON_A_ICON, icon(PLAY_ICON, 'icon ink'), pulse), button(BUTTON_B_ICON, icon(GARAGE_ICON, 'icon ink'), 'secondary', 'data-testid="journal-button"'))}`;
  }
}

export class LevelScreen extends Screen {
  constructor() {
    super('level');
  }
  protected isVisible(c: UiContext): boolean {
    return c.playState === 'LEVEL_SELECT';
  }
  protected key(c: UiContext): string {
    return [c.levelSelection.index, c.levelSelection.idleHint, c.mapSelection.index].join('|');
  }
  protected render(c: UiContext): void {
    const mission = c.missions[c.mapSelection.index] ?? c.mission;
    const cards = LEVEL_IDS.map((level, i) => {
      const classes = ['card', 'level-card'];
      if (i === c.levelSelection.index) classes.push('selected');
      if (i === c.levelSelection.index && c.levelSelection.idleHint) classes.push('pulse');
      return `<div class="${classes.join(' ')}" data-testid="level-card" data-level="${level}">
          ${icon(levelDotsIcon(level), 'icon big')}${icon(glyphIcon(String(level)), 'icon')}
        </div>`;
    }).join('');
    this.element.innerHTML = `
      <div class="card level-mission">${icon(SHOP_ICONS[mission.shop], 'icon')}${icon(keeperIcon(mission), 'icon')}</div>
      <div class="level-cards">${cards}</div>
      ${choices(button(BUTTON_A_ICON, icon(PLAY_ICON, 'icon ink')), button(BUTTON_B_ICON, icon(MAP_ICON, 'icon ink'), 'secondary'))}`;
  }
}

/** The shopkeeper presents the order with big pictures, or digits at level 3 (GDD §3.4, §10.1). */
export class OrderScreen extends Screen {
  constructor() {
    super('order');
  }
  protected isVisible(c: UiContext): boolean {
    return c.playState === 'ORDER_PRESENTATION' && c.runner !== null;
  }
  protected key(c: UiContext): string {
    return [c.mission.id, c.level, c.vehicleColour].join('|');
  }
  protected render(c: UiContext): void {
    const order = c.runner!.levelOrder.order;
    const items =
      LEVELS[c.level].orderStyle === 'digits'
        ? order
            .map(
              (line) =>
                `<div class="order-line" data-testid="order-digit">${icon(glyphIcon(String(line.quantity)), 'icon big')}${icon(PRODUCT_ICONS[line.productId], 'icon huge')}</div>`,
            )
            .join('')
        : order.flatMap((line) => Array.from({ length: line.quantity }, () => icon(PRODUCT_ICONS[line.productId], 'icon huge'))).join('');
    this.element.innerHTML = `
      <div class="card order-card">
        ${icon(keeperIcon(c.mission), 'icon portrait')}
        <div class="bubble">${items}</div>
      </div>
      ${choices(button(BUTTON_A_ICON, icon(PLAY_ICON, 'icon ink'), 'pulse'), button(BUTTON_B_ICON, icon(MAP_ICON, 'icon ink'), 'secondary'))}`;
  }
}

/** Loading area: order on the left, shelf in the centre, vehicle on the right (GDD §10.3). */
export class LoadingScreen extends Screen {
  /** Time of the last load already shown flying to the vehicle (each load flies once). */
  private flownAt: number | null = null;

  constructor() {
    super('loading');
  }
  protected isVisible(c: UiContext): boolean {
    return c.playState === 'LOADING' && c.runner !== null;
  }
  protected key(c: UiContext): string {
    const r = c.runner!;
    return [r.loadingCursor, r.inventory.totalLoaded, r.lastLoad?.at ?? '', r.idleHint, r.departing, c.vehicleColour].join('|');
  }
  protected render(c: UiContext): void {
    const r = c.runner!;
    const inventory = r.inventory;
    const complete = inventory.isOrderComplete();
    const feedback = r.lastLoad;
    const order = r.levelOrder.order;

    const slots = order
      .flatMap((line) =>
        Array.from({ length: line.quantity }, (_, i) => {
          const filled = i < inventory.loadedCount(line.productId);
          return `<div class="slot ${filled ? 'filled' : ''}">${icon(PRODUCT_ICONS[line.productId], 'icon')}</div>`;
        }),
      )
      .join('');

    const shelf = c.mission.shelf
      .map((productId, i) => {
        const classes = ['card', 'product'];
        if (i === r.loadingCursor && !complete) classes.push('selected');
        if (feedback && feedback.productId === productId && i === r.loadingCursor) {
          classes.push(feedback.result === 'loaded' ? 'hop' : 'wiggle');
        }
        const stillNeeded = order.some((line) => line.productId === productId && inventory.loadedCount(productId) < line.quantity);
        if (r.idleHint && !complete && stillNeeded) classes.push('pulse');
        return `<div class="${classes.join(' ')}" data-product="${productId}">${icon(PRODUCT_ICONS[productId], 'icon big')}</div>`;
      })
      .join('');

    const cargo = inventory
      .loadedProducts()
      .map((productId) => icon(PRODUCT_ICONS[productId], 'icon small'))
      .join('');

    // Fully loaded: soft confetti around the vehicle, which then leaves on its own (no button).
    const confetti = r.departing
      ? `<div class="confetti" data-testid="loaded-celebration">${CONFETTI.map(([x, delay, colour]) => `<span style="--x:${x}vh;--delay:${delay}ms;--colour:var(${colour})"></span>`).join('')}</div>`
      : '';
    const vehicleClasses = ['column', 'truck-column', 'card'];
    if (r.departing) vehicleClasses.push('ready');

    this.element.innerHTML = `
      <div class="column order-column card">${slots}</div>
      <div class="column shelf-column"><div class="shelf">${shelf}</div></div>
      <div class="${vehicleClasses.join(' ')}"><div class="cargo">${cargo}</div>${icon(vehicleIcon(c.mission, c.vehicleColour), 'icon huge vehicle')}${confetti}</div>`;

    if (feedback?.result === 'loaded' && feedback.at !== this.flownAt) {
      this.flownAt = feedback.at;
      this.flyToVehicle(PRODUCT_ICONS[feedback.productId]);
    }
  }

  /** The loaded product flies from its shelf card into the vehicle, then appears in the cargo. */
  private flyToVehicle(picture: string): void {
    const from = this.element.querySelector('.product.hop');
    const target = this.element.querySelector('.cargo .icon:last-child');
    if (!(from instanceof HTMLElement) || !(target instanceof HTMLElement)) return;
    const a = from.getBoundingClientRect();
    const b = target.getBoundingClientRect();
    target.classList.add('arriving');
    const flyer = document.createElement('img');
    flyer.className = 'flyer';
    flyer.src = iconUrl(picture);
    flyer.alt = '';
    flyer.style.left = `${a.left + a.width / 2}px`;
    flyer.style.top = `${a.top + a.height / 2}px`;
    flyer.style.setProperty('--dx', `${b.left + b.width / 2 - (a.left + a.width / 2)}px`);
    flyer.style.setProperty('--dy', `${b.top + b.height / 2 - (a.top + a.height / 2)}px`);
    flyer.addEventListener('animationend', () => {
      flyer.remove();
      target.classList.remove('arriving');
    });
    this.element.appendChild(flyer);
  }
}

/** Confetti pieces: horizontal offset (vh), start delay (ms) and colour (a CSS variable of the palette). */
const CONFETTI: ReadonlyArray<readonly [number, number, string]> = [
  [-14, 0, '--accent'],
  [-9, 180, '--star'],
  [-4, 60, '--pink'],
  [1, 240, '--success'],
  [6, 120, '--coral'],
  [11, 300, '--accent'],
  [15, 40, '--star'],
  [-12, 420, '--success'],
  [-2, 360, '--coral'],
  [9, 480, '--pink'],
];

/** Driving HUD: destination reminder, junction choice, delivery prompt (≤ 3 informations, GDD §31). */
export class DrivingHud extends Screen {
  constructor() {
    super('driving-hud');
  }
  protected isVisible(c: UiContext): boolean {
    return c.runner !== null && ['DRIVING', 'ROUTE_DECISION', 'ARRIVAL', 'DELIVERY'].includes(c.playState);
  }
  protected key(c: UiContext): string {
    const r = c.runner!;
    return [c.playState, r.chosenBranch, r.idleHint, r.isUnloading, r.segmentId, c.level, c.vehicleColour].join('|');
  }
  protected render(c: UiContext): void {
    const r = c.runner!;
    const style = LEVELS[c.level].signStyle;
    const destination = signFaceMarkup(signFace(SHOPS[c.mission.shop].symbol, style), 'icon');
    let centre = '';

    if (c.playState === 'ROUTE_DECISION') {
      const end = r.network.segment(r.segmentId).end;
      if (end.kind === 'junction') {
        // One card per road, in the same order as on the panel by the road.
        const cards = end.branches.map(({ side, sign }) => {
          const classes = ['card', 'direction', side];
          if (r.chosenBranch === side) classes.push('selected');
          if (r.chosenBranch === null && r.idleHint && r.correctSide === side) classes.push('pulse');
          const arrow = icon(SIDE_ARROW_ICONS[side], 'icon ink');
          const picture = signFaceMarkup(signFace(sign, style), 'icon big');
          const content = side === 'left' ? arrow + picture : side === 'right' ? picture + arrow : arrow + picture;
          return `<div class="${classes.join(' ')}" data-side="${side}">${content}</div>`;
        });
        centre = `<div class="directions">${cards.join('')}</div>`;
      }
    } else if (c.playState === 'DELIVERY' && !r.isUnloading) {
      centre = choices(button(BUTTON_A_ICON, icon(PRODUCT_ICONS[SHOPS[c.mission.shop].symbol], 'icon'), `deliver${r.idleHint ? ' pulse' : ''}`));
    }

    // An information badge, not a button: no shadow, no border; the pack's arrow, small, links the pictures.
    this.element.innerHTML = `<div class="info destination">${icon(vehicleIcon(c.mission, c.vehicleColour), 'icon')}${icon(ARROW_RIGHT_ICON, 'icon ink link')}${destination}</div>${centre}`;
  }
}

/**
 * Gentle celebration, then replay or back to the map (GDD §15.3: decorative rewards only).
 * The first success of a mission also shows its new sticker and the new vehicle colour.
 */
export class CompleteScreen extends Screen {
  constructor() {
    super('complete');
  }
  protected isVisible(c: UiContext): boolean {
    return c.playState === 'MISSION_COMPLETE' && c.runner !== null;
  }
  protected key(c: UiContext): string {
    return [c.runner!.choicesVisible, c.journal.starsFor(c.mission.id)].join('|');
  }
  protected render(c: UiContext): void {
    const prompts = c.runner!.choicesVisible
      ? `<div class="appear">${choices(button(BUTTON_A_ICON, icon(REPLAY_ICON, 'icon ink')), button(BUTTON_B_ICON, icon(MAP_ICON, 'icon ink'), 'secondary'))}</div>`
      : '';
    let rewards = '';
    if (c.journal.starsFor(c.mission.id) === 1) {
      const sticker = c.stickers.find((s) => s.condition.kind === 'missionComplete' && s.condition.missionId === c.mission.id);
      const colour = c.journal.rewardColourOf(c.mission.id);
      const colourValue = colour === null ? undefined : PALETTE.vehicleColours[colour];
      rewards = `<div class="rewards appear" data-testid="new-rewards">
          ${sticker ? stickerMarkup(sticker, true, 'star-pop') : ''}
          ${colourValue ? icon(truckIcon(colourValue), 'icon big star-pop') : ''}
        </div>`;
    }
    this.element.innerHTML = `
      <div class="card celebrate">${icon(keeperIcon(c.mission), 'icon portrait')}${icon(STAR_ICON, 'icon huge star-pop')}${rewards}</div>
      ${prompts}`;
  }
}

/**
 * The journal (GDD §15.4): the stickers earned and the decorations of the vehicle. Nothing else:
 * a delivery count tells a young child nothing here (user feedback 15/12/2026). ↑ ↓ choose the row (roof sticker or colour), ← → the choice, applied at once.
 */
export class JournalScreen extends Screen {
  constructor() {
    super('journal');
  }
  protected isVisible(c: UiContext): boolean {
    return c.playState === 'JOURNAL';
  }
  protected key(c: UiContext): string {
    return [c.garage.row, c.garage.stickers.index, c.garage.colours.index, c.vehicleColour, c.roofSticker?.id, c.journal.totalStars].join('|');
  }
  protected render(c: UiContext): void {
    const g = c.garage;
    const roofId = c.roofSticker?.id ?? null;
    const none = `<div class="sticker none${roofId === null ? ' selected' : ''}" data-testid="no-sticker">${icon(truckIcon(c.vehicleColour), 'icon')}</div>`;
    const stickers = c.stickers
      .map((sticker) => stickerMarkup(sticker, isEarned(sticker, c.journal), sticker.id === roofId ? 'selected' : ''))
      .join('');
    const unlocked = c.journal.unlockedColours;
    const swatches = PALETTE.vehicleColours
      .map((colour, i) => {
        const earned = unlocked.includes(i);
        const classes = ['swatch'];
        if (i === c.journal.colour) classes.push('selected');
        return `<div class="${classes.join(' ')}" data-testid="colour" data-colour="${i}" data-earned="${earned}">${icon(colourSwatchIcon(earned ? colour : null), 'icon')}</div>`;
      })
      .join('');
    const roof = c.roofSticker ? `<div class="roof-sticker">${icon(stickerIcon(c.roofSticker.picture), 'icon')}</div>` : '';
    const row = (name: typeof g.row, content: string): string =>
      `<div class="garage-row${g.row === name ? ' focus' : ''}" data-row="${name}">${icon(ARROW_LEFT_ICON, 'icon tiny ink')}${content}${icon(ARROW_RIGHT_ICON, 'icon tiny ink')}</div>`;
    this.element.innerHTML = `
      <div class="card journal-page">
        ${row('sticker', `<div class="stickers">${none}${stickers}</div>`)}
        ${row('colour', `<div class="preview">${icon(truckIcon(c.vehicleColour), 'icon big')}${roof}</div><div class="swatches">${swatches}</div>`)}
      </div>
      ${choices(button(BUTTON_B_ICON, icon(MAP_ICON, 'icon ink'), 'secondary'))}`;
  }
}

export class PauseScreen extends Screen {
  constructor() {
    super('pause');
  }
  protected isVisible(c: UiContext): boolean {
    return c.state === 'PAUSED';
  }
  protected key(c: UiContext): string {
    return String(c.gamepadConnected);
  }
  protected render(c: UiContext): void {
    this.element.innerHTML = `
      ${icon(PAUSE_ICON, 'icon huge ink')}
      ${c.gamepadConnected ? choices(button(BUTTON_A_ICON, '')) : `<div class="input-choice">${inputChoiceMarkup()}</div>`}`;
  }
}

/** Small corner hint when no gamepad is detected (GDD §9.2): a gamepad or the arrow keys, in pictures. */
export class GamepadHint extends Screen {
  constructor() {
    super('gamepad-hint');
  }
  protected isVisible(c: UiContext): boolean {
    return !c.gamepadConnected;
  }
  protected key(): string {
    return 'static';
  }
  protected render(): void {
    this.element.innerHTML = inputChoiceMarkup();
    this.element.dataset['testid'] = 'gamepad-hint';
  }
}

/** Friendly full-screen message after an unexpected error: never a technical error page. */
export function errorScreenMarkup(): string {
  return `<div class="screen error visible">${icon(truckIcon(PALETTE.vehicleColours[0]), 'icon huge')}<p>${TEXT.oops}</p>${choices(button(BUTTON_A_ICON, ''))}</div>`;
}
