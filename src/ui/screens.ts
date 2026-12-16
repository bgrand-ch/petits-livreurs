import {
  ARROW_KEYS_ICON,
  ARROW_LEFT_ICON,
  ARROW_RIGHT_ICON,
  CHECK_ICON,
  colourSwatchIcon,
  diceIcon,
  friendIcon,
  FRIENDS_ICON,
  COLOUR_TAB_ICON,
  MASCOT_TAB_ICON,
  MORE_TO_COME_ICON,
  NO_MASCOT_ICON,
  GAMEPAD_ICON,
  GAMEPAD_LOST_ICON,
  keyIcon,
  TRAINING_ICON,
  glyphIcon,
  iconUrl,
  KEEPER_ICONS,
  levelDotsIcon,
  MAP_ICON,
  MUSIC_OFF_ICON,
  MUSIC_ON_ICON,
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
import { GAMEPLAY } from '../config/gameplay';
import { LEVELS, type LevelConfig } from '../config/levels';
import type { Device } from '../config/input';
import { PALETTE } from '../config/palette';
import { SHOPS } from '../game/catalog/catalog';
import type { MissionDef } from '../game/mission/Mission';
import type { OrderLine } from '../game/inventory/Inventory';
import { FRIEND_IDS } from '../game/progression/friends';
import type { GarageTab } from '../game/progression/Garage';
import type { Sticker } from '../game/progression/stickers';
import type { TrainingAction } from '../game/training/training';
import type { Button } from '../input/InputActions';
import { icon, Screen, type UiContext } from './Screen';
import { stripStart } from './strip';

/** Player-facing texts (French). Kept to a strict minimum: the game must work without reading. */
const TEXT = {
  oops: 'Oups ! On recommence ?',
  credits: 'Crédits',
  pause: 'Pause',
} as const;

/**
 * The credits, for the parents: what the licences ask to name, and a thank you to Kenney.
 * Same content as docs/CREDITS.md, where the details are.
 */
const CREDITS: ReadonlyArray<{ readonly what: string; readonly lines: readonly string[] }> = [
  { what: 'Petits Livreurs', lines: ['Benjamin Grand. Jeu gratuit, utilisation commerciale interdite : licence PolyForm Noncommercial 1.0.0 (polyformproject.org/licenses/noncommercial/1.0.0).'] },
  { what: 'Modèles 3D, icônes et sons d’interface', lines: ['Kenney (kenney.nl), licence CC0 1.0. Merci !'] },
  { what: 'Moteur 3D', lines: ['three.js, © 2010-2026 three.js authors, licence MIT. Texte complet fourni avec le jeu : licenses/three.txt.'] },
];

/** A key of the device in use, drawn in relief; it sinks while the child holds it (`held-…` on the UI root). */
const keyCap = (device: Device, button: Button, size = ''): string => icon(keyIcon(device, button), `icon key key-${button} ${size}`);

/**
 * A button prompt, the one pattern of the UI design system: a pill with the key to press (of the device in use), then
 * the picture of what it does. Both prompts (A and B) share one size; a prompt
 * without a picture is a round pill (`solo`).
 */
const button = (device: Device, key: Button, label: string, extra = '', attributes = ''): string =>
  `<div class="choice ${label === '' ? 'solo' : ''} ${extra}" ${attributes}>${keyCap(device, key)}${label}</div>`;

/** The row of prompts: the main action (A, the call to action) on the left, the secondary one (B) on its right. */
const choices = (primary: string, secondary = ''): string => `<div class="choices">${primary}${secondary}</div>`;

const keeperIcon = (mission: MissionDef): string => KEEPER_ICONS[SHOPS[mission.shop].keeper];

/** The mission's vehicle, wearing the colour chosen in the journal. */
const vehicleIcon = (mission: MissionDef, colour: string): string => (mission.vehicle === 'truck' ? truckIcon(colour) : trainIcon(colour));

/**
 * A sign face as markup: big picture, or from level 5 the letter with its picture beside it (never
 * on top), as big as the letter while it is new, small once the letter is well known.
 */
const signFaceMarkup = (face: SignFace, size: 'icon' | 'icon big'): string => {
  const classes = ['icon', 'companion'];
  if (size === 'icon big') classes.push('big-companion');
  if (face.smallCompanion) classes.push('small-companion');
  return `<div class="sign-face">${icon(face.main, face.companion ? `${size} letter` : size)}${face.companion ? icon(face.companion, classes.join(' ')) : ''}</div>`;
};

/**
 * An order as the level shows it (GDD §3.4, one notion at a time): one picture per item; or dice
 * dots, then a digit, next to one picture.
 */
const orderMarkup = (lines: readonly OrderLine[], style: LevelConfig['orderStyle'], quantitySize: string, pictureSize: string): string =>
  style === 'pictures'
    ? lines.flatMap((line) => Array.from({ length: line.quantity }, () => icon(PRODUCT_ICONS[line.productId], pictureSize))).join('')
    : lines
        .map((line) => {
          const quantity = style === 'dots' ? diceIcon(line.quantity) : glyphIcon(String(line.quantity));
          return `<div class="order-line" data-testid="order-${style === 'dots' ? 'dots' : 'digit'}">${icon(quantity, quantitySize)}${icon(PRODUCT_ICONS[line.productId], pictureSize)}</div>`;
        })
        .join('');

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
    // While paused, only the pause screen shows (no screen underneath it).
    if (c.state === 'PAUSED' || c.creditsOpen) return false;
    return c.playState === 'MISSION_MAP';
  }
  protected key(c: UiContext): string {
    return [c.mapSelection.index, c.mapSelection.idleHint, c.vehicleColour, c.journal.trained].join('|');
  }
  protected render(c: UiContext): void {
    const index = c.mapSelection.index;
    // Before the training is done, it is the only card (user request); then the missions, and the training last.
    const trained = c.journal.trained;
    const count = trained ? c.missions.length + 1 : 1;
    const mission = trained ? c.missions[index] : undefined;
    const arrow = (side: 'left' | 'right', visible: boolean): string => `<div class="carousel-arrow${visible ? '' : ' hidden'}">${keyCap(c.device, side)}</div>`;
    const pulse = c.mapSelection.idleHint ? ' pulse' : '';
    const dots = count > 1 ? Array.from({ length: count }, (_, i) => `<span class="dot${i === index ? ' current' : ''}"></span>`).join('') : '';
    // A mission: its keeper, shop and vehicle. The training: a traffic cone, then the train and the van.
    const card = mission
      ? `<div class="tile press-a carousel-card selected" data-testid="mission-card" data-mission="${mission.id}">
          ${icon(keeperIcon(mission), 'icon portrait')}
          <div class="row">${icon(SHOP_ICONS[mission.shop], 'icon')}${icon(vehicleIcon(mission, c.vehicleColour), 'icon')}</div>
        </div>`
      : `<div class="tile press-a carousel-card selected" data-testid="training-card">
          ${icon(TRAINING_ICON, 'icon portrait')}
          <div class="row">${icon(trainIcon(c.vehicleColour), 'icon')}${icon(truckIcon(c.vehicleColour), 'icon')}</div>
        </div>`;
    this.element.innerHTML = `
      <div class="carousel">
        ${arrow('left', index > 0)}
        ${card}
        ${arrow('right', index < count - 1)}
      </div>
      <div class="carousel-dots">${dots}</div>
      ${choices(button(c.device, 'a', icon(PLAY_ICON, 'icon ink'), pulse), trained ? button(c.device, 'b', icon(COLOUR_TAB_ICON, 'icon ink'), 'secondary', 'data-testid="journal-button"') : '')}`;
  }
}

/**
 * For the parents, small in the bottom left corner of the map: the key that shows or hides the
 * credits (Y), and the one that pauses the game. On purpose small and in words: nothing there calls the child.
 */
export class CreditsScreen extends Screen {
  constructor() {
    super('credits');
  }
  protected isVisible(c: UiContext): boolean {
    return c.state === 'MISSION_MAP';
  }
  protected key(c: UiContext): string {
    return String(c.creditsOpen);
  }
  protected render(c: UiContext): void {
    const entries = CREDITS.map(({ what, lines }) => `<dt>${what}</dt>${lines.map((line) => `<dd>${line}</dd>`).join('')}`).join('');
    this.element.innerHTML = `
      ${c.creditsOpen ? `<div class="panel credits-panel" data-testid="credits"><dl>${entries}</dl>${keyCap(c.device, 'b', 'tiny close-key')}</div>` : ''}
      <div class="parent-marks">
        <div class="corner-pill" data-testid="credits-mark">${keyCap(c.device, 'y', 'tiny')}${TEXT.credits}</div>
        <div class="corner-pill" data-testid="pause-mark">${keyCap(c.device, 'start', 'tiny')}${TEXT.pause}</div>
      </div>`;
  }
}

export class LevelScreen extends Screen {
  constructor() {
    super('level');
  }
  protected isVisible(c: UiContext): boolean {
    // While paused, only the pause screen shows (no screen underneath it).
    if (c.state === 'PAUSED') return false;
    return c.playState === 'LEVEL_SELECT';
  }
  protected key(c: UiContext): string {
    return [c.levelSelection.index, c.levelSelection.idleHint, c.mapSelection.index, c.levelOptions.join(',')].join('|');
  }
  protected render(c: UiContext): void {
    const mission = c.missions[c.mapSelection.index] ?? c.mission;
    // Only the levels open so far: the ladder grows with the child, never a lock (GDD §3.5).
    const cards = c.levelOptions.map((level, i) => {
      const classes = ['tile', 'press-a', 'level-card'];
      if (i === c.levelSelection.index) classes.push('selected');
      if (i === c.levelSelection.index && c.levelSelection.idleHint) classes.push('pulse');
      return `<div class="${classes.join(' ')}" data-testid="level-card" data-level="${level}">
          ${icon(levelDotsIcon(level), 'icon big')}${icon(glyphIcon(String(level)), 'icon')}
        </div>`;
    }).join('');
    this.element.innerHTML = `
      <div class="info level-mission">${icon(SHOP_ICONS[mission.shop], 'icon')}${icon(keeperIcon(mission), 'icon')}</div>
      <div class="level-cards${c.levelOptions.length > 3 ? ' many' : ''}">${cards}</div>
      ${choices(button(c.device, 'a', icon(PLAY_ICON, 'icon ink')), button(c.device, 'b', icon(MAP_ICON, 'icon ink'), 'secondary'))}`;
  }
}

/** The shopkeeper presents the order with big pictures, or digits at level 3 (GDD §3.4, §10.1). */
export class OrderScreen extends Screen {
  constructor() {
    super('order');
  }
  protected isVisible(c: UiContext): boolean {
    // While paused, only the pause screen shows (no screen underneath it).
    if (c.state === 'PAUSED') return false;
    return c.playState === 'ORDER_PRESENTATION' && c.runner !== null;
  }
  protected key(c: UiContext): string {
    return [c.mission.id, c.level, c.vehicleColour, c.runner!.levelOrder.order.map((line) => `${line.productId}${line.quantity}`).join()].join('|');
  }
  protected render(c: UiContext): void {
    const r = c.runner!;
    const style = LEVELS[c.level].orderStyle;
    // A tour: one card per client, each with what they asked for (who gets what).
    const cards = r.stops
      .map(
        (stop, i) => `<div class="info order-card${r.isTour ? ' tour' : ''}" data-testid="order-card">
          ${icon(keeperIcon(stop), 'icon portrait')}
          <div class="bubble">${orderMarkup(r.levelOrder.stops[i]!, style, 'icon big', 'icon huge')}</div>
        </div>`,
      )
      .join('');
    this.element.innerHTML = `
      <div class="order-cards">${cards}</div>
      ${choices(button(c.device, 'a', icon(PLAY_ICON, 'icon ink'), 'pulse'), button(c.device, 'b', icon(MAP_ICON, 'icon ink'), 'secondary'))}`;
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
    // While paused, only the pause screen shows (no screen underneath it).
    if (c.state === 'PAUSED') return false;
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

    const slots = (lines: readonly OrderLine[]): string =>
      lines
        .flatMap((line) =>
          Array.from({ length: line.quantity }, (_, i) => {
            const filled = i < inventory.loadedCount(line.productId);
            // Loaded: ticked with a green check, like a list the child crosses off.
            return `<div class="slot ${filled ? 'filled' : ''}">${icon(PRODUCT_ICONS[line.productId], 'icon')}${filled ? icon(CHECK_ICON, 'icon check') : ''}</div>`;
          }),
        )
        .join('');
    // A tour: each client's list beside its portrait, and each its half of the cargo bed.
    const orderList = r.isTour
      ? r.stops.map((stop, i) => `<div class="order-group" data-testid="order-group">${icon(keeperIcon(stop), 'icon')}<div class="order-list">${slots(r.levelOrder.stops[i]!)}</div></div>`).join('')
      : `${icon(keeperIcon(c.mission), 'icon big')}<div class="order-list">${slots(order)}</div>`;

    const shelf = r.levelOrder.shelf
      .map((productId, i) => {
        const classes = ['tile', 'press-a', 'product'];
        if (i === r.loadingCursor && !complete) classes.push('selected');
        if (feedback && feedback.productId === productId && i === r.loadingCursor) {
          classes.push(feedback.result === 'loaded' ? 'hop' : 'wiggle');
        }
        const stillNeeded = order.some((line) => line.productId === productId && inventory.loadedCount(productId) < line.quantity);
        if (r.idleHint && !complete && stillNeeded) classes.push('pulse');
        return `<div class="${classes.join(' ')}" data-product="${productId}">${icon(PRODUCT_ICONS[productId], 'icon big')}</div>`;
      })
      .join('');

    const cargoItems = (products: readonly string[]): string =>
      inventory
        .loadedProducts()
        .filter((productId) => products.includes(productId))
        .map((productId) => icon(PRODUCT_ICONS[productId], `icon small cargo-${productId}`))
        .join('');
    const cargo = r.isTour
      ? r.levelOrder.stops.map((lines) => `<div class="cargo-half">${cargoItems(lines.map((line) => line.productId))}</div>`).join('')
      : cargoItems(order.map((line) => line.productId));

    // Fully loaded: soft confetti around the vehicle, which then leaves on its own (no button).
    const confetti = r.departing
      ? `<div class="confetti" data-testid="loaded-celebration">${CONFETTI.map(([x, delay, colour]) => `<span style="--x:${x}vh;--delay:${delay}ms;--colour:var(${colour})"></span>`).join('')}</div>`
      : '';
    const vehicleClasses = ['info', 'column', 'truck-column'];
    if (r.departing) vehicleClasses.push('ready');

    this.element.innerHTML = `
      <div class="info order-bubble${r.isTour ? ' tour' : ''}">${orderList}</div>
      <div class="column shelf-column"><div class="shelf">${shelf}</div><div class="shelf-plank"></div></div>
      <div class="${vehicleClasses.join(' ')}"><div class="cargo${r.isTour ? ' tour' : ''}">${cargo}</div>${icon(vehicleIcon(c.mission, c.vehicleColour), 'icon huge vehicle')}<div class="vehicle-ground"></div>${confetti}</div>`;

    if (feedback?.result === 'loaded' && feedback.at !== this.flownAt) {
      this.flownAt = feedback.at;
      this.flyToVehicle(feedback.productId);
    }
  }

  /** The loaded product flies from its shelf card into the vehicle, then appears in the cargo. */
  private flyToVehicle(productId: keyof typeof PRODUCT_ICONS): void {
    const picture = PRODUCT_ICONS[productId];
    const from = this.element.querySelector('.product.hop');
    const target = [...this.element.querySelectorAll(`.cargo .cargo-${productId}`)].at(-1);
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

/**
 * Choices shown at once in a journal tab: the strip scrolls with the selection. Six keep the row
 * and its two arrows inside the card on a 16:9 screen (seven overflowed: user feedback).
 */
const STRIP_SIZE = 6;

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
    // While paused, only the pause screen shows (no screen underneath it).
    if (c.state === 'PAUSED') return false;
    // The training's star card is shown alone (no fork cards under it).
    if (c.training && (c.training.phase === 'done' || c.training.phase === 'over')) return false;
    return c.runner !== null && ['DRIVING', 'ROUTE_DECISION', 'ARRIVAL', 'DELIVERY'].includes(c.playState);
  }
  protected key(c: UiContext): string {
    const r = c.runner!;
    return [c.playState, r.chosenBranch, r.idleHint, r.isUnloading, r.segmentId, r.stopIndex, c.level, c.vehicleColour].join('|');
  }
  protected render(c: UiContext): void {
    const r = c.runner!;
    const stop = r.currentStop;
    // Where to go: the client being driven to; on a tour before the choice, both clients.
    const destination = (stop ? [stop] : r.stops).map((client) => signFaceMarkup(signFace(client.destinationSign, c.letters), 'icon')).join('');
    let centre = '';

    if (c.playState === 'ROUTE_DECISION') {
      const end = r.network.segment(r.segmentId).end;
      if (end.kind === 'junction') {
        // One card per road, in the same order as on the panel by the road.
        const cards = end.branches.map(({ side, sign }) => {
          const classes = ['tile', 'direction', side];
          if (r.chosenBranch === side) classes.push('selected');
          // At a tour's choice both clients are good roads: both pulse when the child hesitates.
          const good = stop === null ? r.stops.some((client) => client.destinationSign === sign) : r.correctSide === side;
          if (r.chosenBranch === null && r.idleHint && good) classes.push('pulse');
          const arrow = icon(SIDE_ARROW_ICONS[side], 'icon ink');
          const picture = signFaceMarkup(signFace(sign, c.letters), 'icon big');
          const content = side === 'left' ? arrow + picture : side === 'right' ? picture + arrow : arrow + picture;
          return `<div class="${classes.join(' ')}" data-side="${side}">${content}</div>`;
        });
        centre = `<div class="directions">${cards.join('')}</div>`;
      }
    } else if (c.playState === 'DELIVERY' && !r.isUnloading) {
      centre = choices(button(c.device, 'a', icon(PRODUCT_ICONS[(stop ?? c.mission).destinationSign], 'icon'), `deliver${r.idleHint ? ' pulse' : ''}`));
    }

    // An information badge, not a button: no shadow, no border; the pack's arrow, small, links the pictures.
    // The training has no destination: no badge.
    const badge = c.mission.free ? '' : `<div class="info destination">${icon(vehicleIcon(c.mission, c.vehicleColour), 'icon')}${icon(ARROW_RIGHT_ICON, 'icon ink link')}${destination}</div>`;
    this.element.innerHTML = `${badge}${centre}`;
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
    // While paused, only the pause screen shows (no screen underneath it).
    if (c.state === 'PAUSED') return false;
    // The star card waits until the keeper has enjoyed the delivery (the scene stays visible).
    return c.playState === 'MISSION_COMPLETE' && c.runner !== null && c.runner.starVisible;
  }
  protected key(c: UiContext): string {
    return [c.runner!.choicesVisible, c.journal.starsFor(c.mission.id)].join('|');
  }
  protected render(c: UiContext): void {
    const prompts = c.runner!.choicesVisible
      ? `<div class="appear">${choices(button(c.device, 'a', icon(REPLAY_ICON, 'icon ink')), button(c.device, 'b', icon(MAP_ICON, 'icon ink'), 'secondary'))}</div>`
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
      <div class="info celebrate">${c.runner!.stops.map((stop) => icon(keeperIcon(stop), 'icon portrait')).join('')}${icon(STAR_ICON, 'icon huge star-pop')}${rewards}</div>
      ${prompts}`;
  }
}

/**
 * The garage (GDD §15.3, §15.4; user feedback: one thing at a time, understandable at 3): the
 * child's vehicle shown big, with three tabs stacked on the left (↑ ↓): its colour, the little
 * mascot on its roof, the album of friends met on the road. The tab's choices sit in one row
 * (← →) and apply at once to the big vehicle. Only what is earned is shown, plus one "?" when
 * there is more to discover.
 */
export class JournalScreen extends Screen {
  /** Tab and choice shown last time: only the tile just selected rises, the other stays still. */
  private shown: { readonly tab: GarageTab; readonly selected: number } | null = null;
  /** First choice shown in each tab's row: it scrolls only when the highlight reaches an edge. */
  private readonly firstShown: Record<GarageTab, number> = { colour: 0, mascot: 0, friends: 0, letters: 0 };

  constructor() {
    super('journal');
  }
  protected isVisible(c: UiContext): boolean {
    // While paused, only the pause screen shows (no screen underneath it).
    if (c.state === 'PAUSED') return false;
    return c.playState === 'JOURNAL';
  }
  protected key(c: UiContext): string {
    return [c.garage.tab, c.garage.stickers.index, c.garage.colours.index, c.garage.friends.index, c.garage.letters.index, c.vehicleColour, c.roofSticker?.id, c.journal.totalStars, c.journal.friends.length].join('|');
  }
  protected render(c: UiContext): void {
    const g = c.garage;
    const more = `<div class="choice-dot more">${icon(MORE_TO_COME_ICON, 'icon')}</div>`;
    const tabs: Record<GarageTab, string> = {
      colour: icon(COLOUR_TAB_ICON, 'icon ink'),
      mascot: icon(MASCOT_TAB_ICON, 'icon ink'),
      friends: icon(FRIENDS_ICON, 'icon ink'),
      letters: icon(glyphIcon('A'), 'icon'),
    };
    const tabBar = g.tabs.map((tab) => `<div class="tile garage-tab${g.tab === tab ? ' selected' : ''}" data-testid="garage-tab" data-tab="${tab}">${tabs[tab]}</div>`).join('');

    // Every tab is one row: a carousel strip of a few choices, scrolled from its edges (user
    // feedback: "quand il y a beaucoup, un carrousel"); one "?" at the end while more are to come.
    let items: string[];
    let selected: number;
    let complete: boolean;
    if (g.tab === 'colour') {
      items = g.colourOptions.map(
        (colour) => `<div class="tile choice-dot${colour === c.journal.colour ? ' selected' : ''}" data-testid="colour" data-colour="${colour}">${icon(colourSwatchIcon(PALETTE.vehicleColours[colour]!), 'icon')}</div>`,
      );
      selected = g.colours.index;
      complete = g.colourOptions.length >= PALETTE.vehicleColours.length;
    } else if (g.tab === 'mascot') {
      const roofId = c.roofSticker?.id ?? null;
      items = g.stickerOptions.map((id) => {
        const sticker = c.stickers.find((candidate) => candidate.id === id);
        const picture = sticker ? stickerIcon(sticker.picture) : NO_MASCOT_ICON;
        return `<div class="tile choice-dot${id === roofId ? ' selected' : ''}" data-testid="${sticker ? 'sticker' : 'no-sticker'}"${sticker ? ` data-sticker="${sticker.id}"` : ''}>${icon(picture, 'icon')}</div>`;
      });
      selected = g.stickers.index;
      complete = g.stickerOptions.length - 1 >= c.stickers.length;
    } else if (g.tab === 'letters') {
      // My letters: those already followed to a shop, in learning order.
      items = g.letterOptions.map(
        (shop, i) => `<div class="tile choice-dot${i === g.letters.index ? ' selected' : ''}" data-testid="letter" data-letter="${SHOPS[shop].letter}">${icon(glyphIcon(SHOPS[shop].letter), 'icon')}</div>`,
      );
      selected = g.letters.index;
      complete = g.letterOptions.length >= Object.keys(SHOPS).length;
    } else {
      // The album: the friends met so far.
      items = g.friendOptions.map(
        (id, i) => `<div class="tile choice-dot${i === g.friends.index ? ' selected' : ''}" data-testid="friend" data-friend="${id}">${icon(friendIcon(id), 'icon')}</div>`,
      );
      selected = g.friends.index;
      complete = g.friendOptions.length >= FRIEND_IDS.length;
    }
    if (!complete) items.push(more);
    const first = stripStart(this.firstShown[g.tab], selected, items.length, STRIP_SIZE, !complete);
    this.firstShown[g.tab] = first;
    const content = items.slice(first, first + STRIP_SIZE).join('');
    const canLeft = selected > 0;
    const canRight = selected < items.length - (complete ? 1 : 2);
    const roof = c.roofSticker ? `<div class="roof-sticker">${icon(stickerIcon(c.roofSticker.picture), 'icon')}</div>` : '';
    // The big picture: the vehicle as decorated; in the album, the friend picked, close up.
    const friend = g.tab === 'friends' ? g.friend : null;
    const letter = g.tab === 'letters' ? g.letter : null;
    // One animation per press (user feedback): the tab or the choice just selected rises, nothing else.
    const tabMoved = this.shown !== null && this.shown.tab !== g.tab;
    const choiceMoved = this.shown !== null && !tabMoved && this.shown.selected !== selected;
    this.shown = { tab: g.tab, selected };
    const settled = (moved: boolean): string => (moved ? '' : ' settled');
    const preview = friend
      ? icon(friendIcon(friend), 'icon portrait')
      : letter
        ? `<div class="sign-face">${icon(glyphIcon(SHOPS[letter].letter), 'icon portrait')}${icon(PRODUCT_ICONS[SHOPS[letter].symbol], 'icon portrait')}</div>`
        : `${icon(truckIcon(c.vehicleColour), 'icon portrait')}${roof}`;
    // The keys that move the selection: ↑ ↓ beside the tabs, ← → around the row; none where there is nothing more.
    const key = (button: 'up' | 'down' | 'left' | 'right', useful: boolean): string => keyCap(c.device, button, `tiny${useful ? '' : ' unseen'}`);
    const tabIndex = g.tabs.indexOf(g.tab);
    this.element.innerHTML = `
      <div class="panel garage">
        <div class="garage-tab-keys">${key('up', tabIndex > 0)}${key('down', tabIndex < g.tabs.length - 1)}</div>
        <div class="garage-tabs${settled(tabMoved)}">${tabBar}</div>
        <div class="garage-main">
          <div class="garage-preview">${preview}</div>
          <div class="garage-row">
            ${key('left', canLeft)}<div class="garage-choices${settled(choiceMoved)}">${content}</div>${key('right', canRight)}
          </div>
        </div>
      </div>
      ${choices(button(c.device, 'b', icon(MAP_ICON, 'icon ink'), 'secondary'))}`;
  }
}

/** The training's prompt for each gesture: the key itself (of the device in use), or the parcel. */
const TRAINING_PROMPTS: Readonly<Record<TrainingAction, (device: Device) => string>> = {
  accelerate: (device) => keyCap(device, 'up', 'big'),
  slowDown: (device) => keyCap(device, 'down', 'big'),
  horn: (device) => keyCap(device, 'a', 'big'),
  steer: (device) => `${keyCap(device, 'left', 'big')}${keyCap(device, 'right', 'big')}`,
  // Two boards like those of the road sign, each with its arrow at the bottom (user feedback: bare
  // arrows looked like the steering step just before; no middle arrow).
  fork: () =>
    `<div class="mini-sign">${[ARROW_LEFT_ICON, ARROW_RIGHT_ICON].map((arrow) => `<div class="sign-unit"><div class="sign-board">${icon(arrow, 'icon ink')}</div><div class="sign-post"></div></div>`).join('')}</div>`,
  pickUp: () => icon(PRODUCT_ICONS[GAMEPLAY.training.parcel], 'icon big'),
};

/**
 * The training (user request): one big prompt at the top, the gesture asked right now, and a
 * dot per step. A green tick after each success, a star at the end. It pulses gently when
 * nothing happens (help), never a timer.
 */
export class TrainingScreen extends Screen {
  constructor() {
    super('training');
  }
  protected isVisible(c: UiContext): boolean {
    if (c.state === 'PAUSED') return false;
    return c.training !== null && ['DRIVING', 'ROUTE_DECISION'].includes(c.playState);
  }
  protected key(c: UiContext): string {
    const t = c.training!;
    return [t.stepIndex, t.phase, t.hint, t.choicesVisible].join('|');
  }
  protected render(c: UiContext): void {
    const t = c.training!;
    if (t.phase === 'done' || t.phase === 'over') {
      // The end: the same star card as a mission's (user feedback: congratulate, no sudden jump to
      // the menu); its button appears after the same short celebration: the house goes with the back key, as
      // everywhere (A works too, so a child is never stuck).
      const prompt = t.choicesVisible ? `<div class="appear">${choices(button(c.device, 'b', icon(MAP_ICON, 'icon ink'), 'secondary'))}</div>` : '';
      this.element.innerHTML = `
        <div class="info celebrate" data-testid="training-complete">${icon(TRAINING_ICON, 'icon portrait')}${icon(STAR_ICON, 'icon huge star-pop')}</div>
        ${prompt}`;
      this.element.classList.add('training-end');
      return;
    }
    this.element.classList.remove('training-end');
    const step = t.step;
    const content =
      // A success: the tick appears growing, like every reward (the star's pop).
      t.phase === 'bravo' || !step ? icon(CHECK_ICON, 'icon big star-pop') : TRAINING_PROMPTS[step.action](c.device);
    const dots = Array.from({ length: t.stepCount }, (_, i) => {
      const done = i < t.stepIndex || (i === t.stepIndex && t.phase !== 'step');
      return `<span class="dot${done ? ' done' : i === t.stepIndex ? ' current' : ''}"></span>`;
    }).join('');
    this.element.innerHTML = `
      <div class="info training-prompt${t.hint ? ' pulse' : ''}" data-testid="training-prompt" data-action="${step?.action ?? 'done'}">${content}</div>
      <div class="carousel-dots training-dots">${dots}</div>`;
  }
}

export class PauseScreen extends Screen {
  /** Music setting shown last time: switching it with Y makes its icon hop. */
  private shownMusic: boolean | null = null;

  constructor() {
    super('pause');
  }
  protected isVisible(c: UiContext): boolean {
    return c.state === 'PAUSED';
  }
  protected key(c: UiContext): string {
    return [c.playState, c.music, c.mission.id].join('|');
  }
  protected render(c: UiContext): void {
    // During a mission, the pause recalls it: the keeper, the shop and the order (user request).
    const inMission = c.runner !== null && !c.mission.free && !['MISSION_MAP', 'LEVEL_SELECT', 'JOURNAL'].includes(c.playState);
    // The order as its level shows it: no digit before the digits level (one notion at a time).
    const order = inMission ? orderMarkup(c.runner!.levelOrder.order, LEVELS[c.level].orderStyle, 'icon', 'icon') : '';
    const reminder = inMission
      ? `<div class="info pause-mission" data-testid="pause-mission">${icon(keeperIcon(c.mission), 'icon big')}${icon(SHOP_ICONS[c.mission.shop], 'icon')}<div class="pause-order">${order}</div></div>`
      : '';
    const switched = this.shownMusic !== null && this.shownMusic !== c.music;
    this.shownMusic = c.music;
    this.element.innerHTML = `
      ${icon(PAUSE_ICON, 'icon ink pause-mark')}
      ${reminder}
      ${choices(button(c.device, 'a', icon(PLAY_ICON, 'icon ink')), c.playState === 'MISSION_MAP' ? '' : button(c.device, 'b', icon(MAP_ICON, 'icon ink'), 'secondary'))}
      ${choices(button(c.device, 'y', icon(c.music ? MUSIC_ON_ICON : MUSIC_OFF_ICON, `icon ink${switched ? ' hop' : ''}`), 'secondary', 'data-testid="music-toggle"'))}`;
  }
}

/**
 * Bottom right corner, in pictures: "a gamepad or the arrow keys". On the village map while no
 * gamepad is there (GDD §9.2); anywhere, with a crossed gamepad, when the one in use was unplugged.
 */
export class GamepadHint extends Screen {
  constructor() {
    super('gamepad-hint corner-pill');
    this.element.dataset['testid'] = 'gamepad-hint';
  }
  protected isVisible(c: UiContext): boolean {
    return c.gamepadLost || (!c.gamepadConnected && c.state === 'MISSION_MAP');
  }
  protected key(c: UiContext): string {
    return String(c.gamepadLost);
  }
  protected render(c: UiContext): void {
    this.element.dataset['lost'] = String(c.gamepadLost);
    this.element.innerHTML = `${icon(c.gamepadLost ? GAMEPAD_LOST_ICON : GAMEPAD_ICON, 'icon tiny ink')}<span class="separator">/</span>${icon(ARROW_KEYS_ICON, 'icon tiny ink')}`;
  }
}

/** Friendly full-screen message after an unexpected error: never a technical error page. */
export function errorScreenMarkup(device: Device): string {
  return `<div class="screen error visible">${icon(truckIcon(PALETTE.vehicleColours[0]), 'icon huge')}<p>${TEXT.oops}</p>${choices(button(device, 'a', ''))}</div>`;
}
