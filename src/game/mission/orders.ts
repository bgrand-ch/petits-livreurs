import type { LevelConfig } from '../../config/levels';
import { SHELF } from '../../config/levels';
import { PRODUCT_IDS, type ProductId } from '../catalog/catalog';
import type { OrderLine } from '../inventory/Inventory';
import { between, shuffled, type Random } from '../util/random';

/**
 * Orders and shelves drawn at random for each play (user request: randomness in the goods), from
 * the shop's goods and within the level's bounds. Pure and seeded: the same play gives the same
 * order, every new play another one.
 */
export interface DrawnOrder {
  /** Every item to load, all clients together. */
  readonly order: readonly OrderLine[];
  /** Each client's part of the order, in the trip's stop order (one client, or two on a tour). */
  readonly stops: readonly (readonly OrderLine[])[];
  /** What the loading shelf offers: every product of the order, more goods and a friendly intruder. */
  readonly shelf: readonly ProductId[];
}

const randomInt = (random: Random, min: number, max: number): number => Math.min(max, Math.floor(between(random, min, max + 1)));

/**
 * One client's order, within the level's bounds: never more than `maxSame` of one product, and
 * the goods of the previous play (`recent`) come last, so a replay brings other goods (user feedback).
 */
function drawLines(goods: readonly ProductId[], level: LevelConfig, random: Random, recent: readonly ProductId[]): OrderLine[] {
  const total = randomInt(random, level.orderSize.min, level.orderSize.max);
  const wanted = Math.max(randomInt(random, level.kinds.min, level.kinds.max), Math.ceil(total / level.maxSame));
  const kinds = Math.max(1, Math.min(wanted, goods.length, total));
  const fresh = shuffled(random, goods.filter((id) => !recent.includes(id)));
  const again = shuffled(random, goods.filter((id) => recent.includes(id)));
  const products = [...fresh, ...again].slice(0, kinds);
  // Each kind gets one item, the rest goes one by one to a random kind that still has room.
  const quantities = products.map(() => 1);
  for (let left = total - kinds; left > 0; left--) {
    const open = quantities.map((q, i) => (q < level.maxSame ? i : -1)).filter((i) => i >= 0);
    if (open.length === 0) break;
    quantities[open[randomInt(random, 0, open.length - 1)]!]! += 1;
  }
  return products.map((productId, i) => ({ productId, quantity: quantities[i]! }));
}

/**
 * The order of each client (the shops' goods, in stop order), and one shelf for all: every
 * product ordered, more of the clients' goods, and a friendly intruder from another shop.
 */
export function drawOrder(goodsByStop: readonly (readonly ProductId[])[], level: LevelConfig, random: Random, recent: readonly ProductId[] = []): DrawnOrder {
  const stops = goodsByStop.map((goods) => drawLines(goods, level, random, recent));
  const order = stops.flat();
  const products = order.map((line) => line.productId);
  const goods = goodsByStop.flat();
  // More of the clients' goods, then intruders from other shops (more of them if the shops have few goods).
  const fill = shuffled(random, goods.filter((id) => !products.includes(id))).slice(0, Math.max(0, SHELF.size - products.length - SHELF.intruders));
  const intruderCount = Math.max(SHELF.intruders, SHELF.size - products.length - fill.length);
  const intruders = shuffled(random, PRODUCT_IDS.filter((id) => !goods.includes(id))).slice(0, intruderCount);
  return { order, stops, shelf: shuffled(random, [...products, ...fill, ...intruders]) };
}
