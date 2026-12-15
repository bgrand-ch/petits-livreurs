import type { StickerPicture } from '../game/progression/stickers';
import { PALETTE } from '../config/palette';
import type { LevelConfig } from '../config/levels';
import { iconPath, vectorIconPath } from '../config/icons';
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
 * (`ink` class). Objects (products, characters, vehicles) are 3D renders; actions never are.
 */
export const PLAY_ICON = iconPath('actions/play');
export const REPLAY_ICON = iconPath('actions/return');
export const MAP_ICON = iconPath('actions/home');
/** The garage: decorate the vehicle (stickers and colours). */
export const GARAGE_ICON = iconPath('actions/garage');
export const PAUSE_ICON = iconPath('actions/pause');
/** Directions (carousel, forks, garage rows, road signs): the same flat pictograms. */
export const ARROW_LEFT_ICON = iconPath('actions/arrow-left');
export const ARROW_RIGHT_ICON = iconPath('actions/arrow-right');
export const ARROW_UP_ICON = iconPath('actions/arrow-up');


/** Arrow of a fork branch, as seen by the driver (DRY: HUD cards and 3D signs). */
export const SIDE_ARROW_ICONS: Readonly<Record<'left' | 'middle' | 'right', string>> = {
  left: ARROW_LEFT_ICON,
  middle: ARROW_UP_ICON,
  right: ARROW_RIGHT_ICON,
};

/** Gamepad buttons, from Kenney's Input Prompts pack (Xbox layout: the standard gamepad mapping). */
export const BUTTON_A_ICON = vectorIconPath('buttons/a');
export const BUTTON_B_ICON = vectorIconPath('buttons/b');

/** Gamepad and keyboard arrow keys, from the Input Prompts pack (white: drawn with the `ink` class). */
export const GAMEPAD_ICON = iconPath('actions/gamepad');
export const KEY_ICONS = [vectorIconPath('input/key-left'), vectorIconPath('input/key-up'), vectorIconPath('input/key-right')] as const;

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

/** Picture of a sticker (journal, rewards, vehicle roof). */
export const stickerIcon = (picture: StickerPicture): string => KEEPER_ICONS[picture.keeper];

/** A level card: 1, 2 or 3 big dots (no reading needed). */
export const levelDotsIcon = (count: number): string => {
  const dots = Array.from({ length: count }, (_, i) => {
    const x = 50 + (i - (count - 1) / 2) * 28;
    return `<circle cx="${x}" cy="50" r="12" fill="${PALETTE.uiAccent}"/>`;
  }).join('');
  return svg(dots);
};

/**
 * A big digit or letter (level 3: numbers on the order, letters on the signs, GDD §3.4).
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


/** What a sign shows: a big picture, or at level 3 the shop's letter with its picture beside it. */
export interface SignFace {
  readonly main: string;
  readonly companion: string | null;
}

/**
 * One source for every sign face (road signs, shop fronts, HUD reminder, appendix A1): the letter
 * always comes with its picture, so the child learns the letter by association (GDD §12.3).
 */
export function signFace(symbol: SymbolId, style: LevelConfig['signStyle']): SignFace {
  const shop = style === 'letter' ? shopWithSymbol(symbol) : null;
  return shop ? { main: glyphIcon(shop.letter), companion: PRODUCT_ICONS[symbol] } : { main: PRODUCT_ICONS[symbol], companion: null };
}

/**
 * URL usable as an <img> source or texture image (fully offline): inline SVG markup becomes a
 * `data:` URL, a picture file path is used as is.
 */
export const iconUrl = (icon: string): string =>
  icon.startsWith('<') ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(icon)}` : icon;
