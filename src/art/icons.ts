import type { StickerPicture } from '../game/progression/stickers';
import type { FriendId } from '../game/progression/friends';
import { PALETTE } from '../config/palette';
import type { LetterProgress } from '../game/progression/learning';
import { iconPath, vectorIconPath } from '../config/icons';
import type { Device } from '../config/input';
import type { Button } from '../input/InputActions';
import { KEEPERS, PRODUCT_IDS, SHOP_IDS, shopWithSymbol, type KeeperId, type ProductId, type ShopId, type SymbolId } from '../game/catalog/catalog';

/**
 * Every UI picture, shared by the UI and the 3D signs (appendix A1: the same picture on the order,
 * the sign and the shop front). Pack pictures first (models rendered by `npm run icons`, UI Pack
 * and Input Prompts vectors); only the few generated shapes below (level dots, colour swatches,
 * letters and digits) are drawn in code (SVG, 100×100 view box).
 */
const svg = (body: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}</svg>`;

/** One picture per product, rendered from its pack model (`npm run icons`), shared by the UI, the road signs and the shop fronts (appendix A1). */
export const PRODUCT_ICONS: Readonly<Record<ProductId, string>> = Object.fromEntries(
  PRODUCT_IDS.map((id) => [id, iconPath(`products/${id}`)]),
) as Record<ProductId, string>;

/** The reward star: Kenney's UI Pack (vector), in the game's yellow. */
export const STAR_ICON = vectorIconPath('ui/star');

/**
 * Actions on buttons: flat 2D pictograms of one style (Kenney Game Icons), drawn in the UI ink
 * (`PALETTE.uiInk`, in the files themselves; the `ink` class only sizes them). Objects (products, characters, vehicles) are 3D renders; actions never are.
 */
export const PLAY_ICON = iconPath('actions/play');
export const REPLAY_ICON = iconPath('actions/return');
export const MAP_ICON = iconPath('actions/home');
export const PAUSE_ICON = iconPath('actions/pause');
/** A loaded item of the order is ticked: a green disc with a white check. */
export const CHECK_ICON = svg(`
  <circle cx="50" cy="50" r="44" fill="${PALETTE.uiCheck}"/>
  <path d="M30 52 L44 66 L71 36" stroke="#ffffff" stroke-width="11" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`);
/** The album of friends (garage tab): two little silhouettes. */
export const FRIENDS_ICON = iconPath('actions/friends');
/** The optional little tune, on or off (pause screen, button Y). */
export const MUSIC_ON_ICON = iconPath('actions/music-on');
export const MUSIC_OFF_ICON = iconPath('actions/music-off');
/** Directions of the roads (forks, road signs), not keys: flat pictograms, the same on both. */
export const ARROW_LEFT_ICON = iconPath('actions/arrow-left');
export const ARROW_RIGHT_ICON = iconPath('actions/arrow-right');
export const ARROW_UP_ICON = iconPath('actions/arrow-up');


/** Arrow of a fork branch, as seen by the driver (DRY: HUD cards and 3D signs). */
export const SIDE_ARROW_ICONS: Readonly<Record<'left' | 'middle' | 'right', string>> = {
  left: ARROW_LEFT_ICON,
  middle: ARROW_UP_ICON,
  right: ARROW_RIGHT_ICON,
};

/**
 * The key to press for a button, as printed on the device in use (Kenney's Input Prompts pack):
 * round on a gamepad, square on the keyboard, always in relief (an action's picture is flat). Every gamepad shares the same four arrows.
 */
export const keyIcon = (device: Device, button: Button): string =>
  vectorIconPath(`keys/${device !== 'keyboard' && ARROW_BUTTONS.includes(button) ? 'pad' : device}/${button}`);
const ARROW_BUTTONS: readonly Button[] = ['up', 'down', 'left', 'right'];

/** "A gamepad or the keyboard" (corner hint), from the Input Prompts pack. */
export const GAMEPAD_ICON = vectorIconPath('input/gamepad');
/** The gamepad in use was unplugged: a gamepad with a cross. */
export const GAMEPAD_LOST_ICON = vectorIconPath('input/gamepad-lost');
export const ARROW_KEYS_ICON = vectorIconPath('input/arrow-keys');
/** The training's carousel card: a 3D traffic cone, like the keepers' portraits. */
export const TRAINING_ICON = iconPath('actions/training');

/** The vehicle pictures, in each colour of the journal (rendered from the pack models). */
const vehicleIcon = (vehicle: 'truck' | 'train', colour: string): string =>
  iconPath(`vehicles/${vehicle}-${Math.max(0, PALETTE.vehicleColours.indexOf(colour as (typeof PALETTE.vehicleColours)[number]))}`);
export const truckIcon = (colour: string): string => vehicleIcon('truck', colour);
export const trainIcon = (colour: string): string => vehicleIcon('train', colour);

/** Each shop's display: the shop shows what it sells (rendered from the pack models). */
export const SHOP_ICONS: Readonly<Record<ShopId, string>> = Object.fromEntries(SHOP_IDS.map((id) => [id, iconPath(`shops/${id}`)])) as Record<ShopId, string>;

/** Shopkeepers, from the Cube Pets pack. */
export const KEEPER_ICONS: Readonly<Record<KeeperId, string>> = Object.fromEntries(
  (Object.keys(KEEPERS) as KeeperId[]).map((id) => [id, iconPath(`keepers/${id}`)]),
) as Record<KeeperId, string>;

/** Picture of a friend in the album: keepers by their portrait, animals by theirs. */
export const friendIcon = (id: FriendId): string => (id in KEEPER_ICONS ? KEEPER_ICONS[id as KeeperId] : iconPath(`animals/${id}`));

/** Picture of a sticker (journal, rewards, vehicle roof). */
export const stickerIcon = (picture: StickerPicture): string => KEEPER_ICONS[picture.keeper];

/**
 * Dice dots for a quantity (level 3: the quantity seen at a glance, before the digits, GDD §3.4).
 * The usual dice faces, so the pattern is the same each time.
 */
export const diceIcon = (count: number): string => {
  const at: Readonly<Record<number, readonly (readonly [number, number])[]>> = {
    1: [[50, 50]],
    2: [[28, 28], [72, 72]],
    3: [[26, 26], [50, 50], [74, 74]],
    4: [[28, 28], [72, 28], [28, 72], [72, 72]],
    5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
    6: [[28, 22], [72, 22], [28, 50], [72, 50], [28, 78], [72, 78]],
  };
  const dots = (at[count] ?? []).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10" fill="${PALETTE.uiInk}"/>`).join('');
  return svg(`<rect x="6" y="6" width="88" height="88" rx="18" fill="#ffffff" stroke="${PALETTE.uiInk}" stroke-width="5"/>${dots}`);
};

/** A level card: as many big dots as the level (no reading needed). Up to six, on two rows. */
export const levelDotsIcon = (count: number): string => {
  const rows = count > 3 ? [Math.ceil(count / 2), Math.floor(count / 2)] : [count];
  const dots = rows
    .flatMap((inRow, row) =>
      Array.from({ length: inRow }, (_, i) => {
        const x = 50 + (i - (inRow - 1) / 2) * 28;
        const y = rows.length === 1 ? 50 : 34 + row * 32;
        return `<circle cx="${x}" cy="${y}" r="12" fill="${PALETTE.uiAccent}"/>`;
      }),
    )
    .join('');
  return svg(dots);
};

/**
 * A big digit or letter (numbers on the order from level 4, letters on the signs from level 5, GDD §3.4).
 * Drawn with the system's sans-serif font: no external font, fully offline.
 */
export const glyphIcon = (glyph: string, colour: string = PALETTE.uiInk): string =>
  svg(`<text x="50" y="80" text-anchor="middle" font-family="system-ui, sans-serif" font-size="88"
        font-weight="800" fill="${colour}">${glyph}</text>`);

/** A colour swatch of the journal: filled when earned, a dashed empty ring otherwise (no padlock). */
export const colourSwatchIcon = (colour: string | null): string =>
  colour
    ? svg(`<circle cx="50" cy="50" r="40" fill="${colour}" stroke="#ffffff" stroke-width="6"/>`)
    : svg(`<circle cx="50" cy="50" r="38" fill="none" stroke="#d9d2c3" stroke-width="5" stroke-dasharray="10 8"/>`);


/**
 * The garage button (decorate the vehicle) shows the palette of its first tab.
 * Garage tabs as flat 2D silhouettes in the Game Icons style (solid dark shapes, rounded): the
 * same family as the friends tab and every action pictogram (user feedback: tabs are menu
 * buttons, never 3D pictures). The pack has no palette nor animal head, so these two are drawn.
 */
export const COLOUR_TAB_ICON = svg(`
  <path fill="${PALETTE.uiInk}" fill-rule="evenodd" d="M50 10 C26 10 8 27 8 48 C8 69 24 86 44 86 C52 86 54 80 51 75 C48 70 51 64 58 64 L68 64 C82 64 92 55 92 42 C92 23 73 10 50 10 Z
    M30 52 A7 7 0 1 0 30.1 52 Z M34 32 A7 7 0 1 0 34.1 32 Z M53 24 A7 7 0 1 0 53.1 24 Z M71 35 A7 7 0 1 0 71.1 35 Z"/>`);
export const MASCOT_TAB_ICON = svg(`
  <path fill="${PALETTE.uiInk}" fill-rule="evenodd" d="M24 14 A12 12 0 1 1 23.9 14 Z M76 14 A12 12 0 1 1 75.9 14 Z
    M50 26 C28 26 14 42 14 60 C14 78 30 90 50 90 C70 90 86 78 86 60 C86 42 72 26 50 26 Z
    M37 52 A6 6 0 1 0 37.1 52 Z M63 52 A6 6 0 1 0 63.1 52 Z M50 64 C45 64 42 67 42 70 C42 74 46 77 50 77 C54 77 58 74 58 70 C58 67 55 64 50 64 Z"/>`);

/** "No mascot on the roof": an empty circle crossed out (never a vehicle, which meant nothing). */
export const NO_MASCOT_ICON = svg(`
  <circle cx="50" cy="50" r="34" fill="none" stroke="${PALETTE.uiInk}" stroke-width="8" opacity="0.7"/>
  <path d="M27 73 L73 27" stroke="${PALETTE.uiInk}" stroke-width="8" stroke-linecap="round" opacity="0.7"/>`);

/** "More to discover": a soft dashed circle with a question mark. */
export const MORE_TO_COME_ICON = svg(`
  <circle cx="50" cy="50" r="38" fill="none" stroke="#d9d2c3" stroke-width="5" stroke-dasharray="10 8"/>
  <text x="50" y="64" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="40" fill="#cfc6b4">?</text>`);

/** What a sign shows: a big picture, or from level 5 the shop's letter with its picture beside it. */
export interface SignFace {
  readonly main: string;
  readonly companion: string | null;
  /** The letter is well known: its picture beside it is small (a helper, no longer the clue). */
  readonly smallCompanion: boolean;
}

/**
 * One source for every sign face (road signs, shop fronts, HUD reminder, appendix A1): the letter
 * always comes with its picture, so the child learns the letter by association (GDD §12.3).
 */
export function signFace(symbol: SymbolId, letters: LetterProgress | null): SignFace {
  const shop = letters ? shopWithSymbol(symbol) : null;
  // Only the letters the child has met so far (an order, never all at once): the others stay pictures.
  if (!shop || !letters!.known.includes(shop.id)) return { main: PRODUCT_ICONS[symbol], companion: null, smallCompanion: false };
  return { main: glyphIcon(shop.letter), companion: PRODUCT_ICONS[symbol], smallCompanion: letters!.small.includes(shop.id) };
}

/**
 * URL usable as an <img> source or texture image (fully offline): inline SVG markup becomes a
 * `data:` URL, a picture file path is used as is.
 */
export const iconUrl = (icon: string): string =>
  icon.startsWith('<') ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(icon)}` : icon;
