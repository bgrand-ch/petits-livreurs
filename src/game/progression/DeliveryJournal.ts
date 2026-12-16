import { DEFAULT_LEVEL, isLevelId, type LevelId } from '../../config/levels';
import type { VehicleId } from '../../config/driving';
import { PRODUCT_IDS, SHOP_IDS, type ProductId, type ShopId } from '../catalog/catalog';
import { FRIEND_IDS, isFriendId, type FriendId } from './friends';

/**
 * Local delivery journal (GDD §15.4, §23): stars per mission, products delivered, the vehicle
 * colour and roof sticker picked by the child, and the last level chosen. No personal data.
 * Missing or corrupted saves fall back to an empty, playable journal; version 1 saves keep their stars.
 */
export type JournalStorage = Pick<Storage, 'getItem' | 'setItem'>;

const STORAGE_KEY = 'petits-livreurs.journal';
const SCHEMA_VERSION = 2;

interface JournalData {
  readonly version: typeof SCHEMA_VERSION;
  readonly stars: Readonly<Record<string, number>>;
  readonly delivered: Readonly<Partial<Record<ProductId, number>>>;
  /** Index into the vehicle colours (0 = starting colour). */
  readonly colour: number;
  readonly level: LevelId;
  /** Sticker stuck on the vehicle roof (sticker id), or none. Added later in version 2: optional. */
  readonly roofSticker?: string | null;
  /** Friends met on the road (album). Added later in version 2: optional. */
  readonly friends?: readonly FriendId[];
  /** The optional little tune, on or off (off by default). Added later in version 2: optional. */
  readonly music?: boolean;
  /** The training was done once: the missions are open. Added later in version 2: optional. */
  readonly trained?: boolean;
  /** Missions won per vehicle and level (`truck:4`): the next levels open. Added later: optional. */
  readonly wins?: Readonly<Record<string, number>>;
  /** Times each shop's letter was followed to the shop (level 5+). Added later: optional. */
  readonly letters?: Readonly<Partial<Record<ShopId, number>>>;
}

const EMPTY: JournalData = { version: SCHEMA_VERSION, stars: {}, delivered: {}, colour: 0, level: DEFAULT_LEVEL, roofSticker: null };

export class DeliveryJournal {
  private data: JournalData;

  /** `missionIds` gives each mission its reward colour: colour `i + 1` for mission `i`. */
  constructor(
    private readonly storage: JournalStorage | null,
    private readonly missionIds: readonly string[] = [],
  ) {
    this.data = this.load();
  }

  starsFor(missionId: string): number {
    return this.data.stars[missionId] ?? 0;
  }

  get totalStars(): number {
    return Object.values(this.data.stars).reduce((total, n) => total + n, 0);
  }

  deliveredCount(productId: ProductId): number {
    return this.data.delivered[productId] ?? 0;
  }

  /** Products delivered at least once, in catalogue order. */
  get deliveredProducts(): ProductId[] {
    return PRODUCT_IDS.filter((id) => this.deliveredCount(id) > 0);
  }

  get level(): LevelId {
    return this.data.level;
  }

  /** The chosen colour, or the starting one if the save names a colour that is not earned. */
  get colour(): number {
    return this.unlockedColours.includes(this.data.colour) ? this.data.colour : 0;
  }

  /** Id of the sticker chosen for the vehicle roof (the caller checks that it is earned). */
  get roofSticker(): string | null {
    return this.data.roofSticker ?? null;
  }

  /** Colour indices the child may pick: the starting one, plus one per mission completed once. */
  get unlockedColours(): number[] {
    return [0, ...this.missionIds.flatMap((id, i) => (this.starsFor(id) > 0 ? [i + 1] : []))];
  }

  /** Reward colour earned by completing `missionId` for the first time, if any. */
  rewardColourOf(missionId: string): number | null {
    const index = this.missionIds.indexOf(missionId);
    return index < 0 ? null : index + 1;
  }

  /** A completed delivery: one more star, and the delivered products go into the journal. */
  recordDelivery(missionId: string, products: readonly ProductId[]): void {
    const delivered = { ...this.data.delivered };
    for (const id of products) delivered[id] = (delivered[id] ?? 0) + 1;
    this.save({ ...this.data, stars: { ...this.data.stars, [missionId]: this.starsFor(missionId) + 1 }, delivered });
  }

  /** Missions won with this vehicle at this level (the level ladder, `learning.ts`). */
  winsAt(vehicle: VehicleId, level: LevelId): number {
    return this.data.wins?.[`${vehicle}:${level}`] ?? 0;
  }

  recordWin(vehicle: VehicleId, level: LevelId): void {
    const key = `${vehicle}:${level}`;
    this.save({ ...this.data, wins: { ...this.data.wins, [key]: this.winsAt(vehicle, level) + 1 } });
  }

  /** Times this shop's letter was followed to the shop. */
  letterFollowed(shop: ShopId): number {
    return this.data.letters?.[shop] ?? 0;
  }

  /** The child followed these shops' letters to the shops (a delivery at a letter level). */
  followLetters(shops: readonly ShopId[]): void {
    if (shops.length === 0) return;
    const letters = { ...this.data.letters };
    for (const shop of shops) letters[shop] = (letters[shop] ?? 0) + 1;
    this.save({ ...this.data, letters });
  }

  chooseLevel(level: LevelId): void {
    if (level !== this.data.level) this.save({ ...this.data, level });
  }

  /** Picks a vehicle colour; ignored unless it has been earned. */
  chooseColour(colour: number): void {
    if (colour !== this.data.colour && this.unlockedColours.includes(colour)) this.save({ ...this.data, colour });
  }

  /**
   * True once the training has been done (user request): until then the menu offers only the
   * training. A journal with stars (saved before the training existed) counts as trained.
   */
  get trained(): boolean {
    return this.data.trained === true || this.totalStars > 0;
  }

  markTrained(): void {
    if (this.data.trained !== true) this.save({ ...this.data, trained: true });
  }

  get music(): boolean {
    return this.data.music === true;
  }

  setMusic(on: boolean): void {
    if (on !== this.music) this.save({ ...this.data, music: on });
  }

  /** Friends already met, in album order. */
  get friends(): FriendId[] {
    const met = this.data.friends ?? [];
    return FRIEND_IDS.filter((id) => met.includes(id));
  }

  /** A friend met on the road joins the album (once, for good). True when it is new. */
  meetFriend(id: FriendId): boolean {
    const met = this.data.friends ?? [];
    if (met.includes(id)) return false;
    this.save({ ...this.data, friends: [...met, id] });
    return true;
  }

  chooseRoofSticker(id: string | null): void {
    if (id !== this.roofSticker) this.save({ ...this.data, roofSticker: id });
  }

  private save(data: JournalData): void {
    this.data = data;
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Storage full or unavailable: progress stays in memory, the game goes on.
    }
  }

  private load(): JournalData {
    try {
      const raw = this.storage?.getItem(STORAGE_KEY);
      if (!raw) return EMPTY;
      return parse(JSON.parse(raw));
    } catch {
      return EMPTY;
    }
  }
}

/** Reads a saved journal of any known version; anything unexpected gives the empty journal. */
function parse(value: unknown): JournalData {
  if (typeof value !== 'object' || value === null) return EMPTY;
  const candidate = value as Record<string, unknown>;
  if (!isCountRecord(candidate['stars'])) return EMPTY;
  const stars = candidate['stars'];
  if (candidate['version'] === 1) return { ...EMPTY, stars };
  if (candidate['version'] !== SCHEMA_VERSION) return EMPTY;
  const delivered = candidate['delivered'];
  const colour = candidate['colour'];
  const level = candidate['level'];
  if (!isCountRecord(delivered) || !Object.keys(delivered).every((id) => (PRODUCT_IDS as string[]).includes(id))) return EMPTY;
  if (!Number.isInteger(colour) || (colour as number) < 0 || !isLevelId(level)) return EMPTY;
  // An unreadable roof sticker only loses the decoration, never the progress.
  const roofSticker = typeof candidate['roofSticker'] === 'string' ? candidate['roofSticker'] : null;
  // Unknown friends are skipped: the album keeps what it can read.
  const friends = Array.isArray(candidate['friends']) ? candidate['friends'].filter(isFriendId) : [];
  const music = candidate['music'] === true;
  const trained = candidate['trained'] === true;
  // Unreadable learning counts only start the ladder again, never lose the stars.
  const wins = isCountRecord(candidate['wins']) ? candidate['wins'] : {};
  const letters = isCountRecord(candidate['letters']) ? Object.fromEntries(Object.entries(candidate['letters']).filter(([id]) => (SHOP_IDS as string[]).includes(id))) : {};
  return { version: SCHEMA_VERSION, stars, delivered, colour: colour as number, level, roofSticker, friends, music, trained, wins, letters };
}

function isCountRecord(value: unknown): value is Record<string, number> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  return Object.values(value).every((n) => Number.isInteger(n) && (n as number) >= 0);
}
