import type { ProductId } from '../catalog/catalog';

export interface OrderLine {
  readonly productId: ProductId;
  readonly quantity: number;
}

export type LoadResult = 'loaded' | 'notNeeded' | 'alreadyComplete';

/**
 * Logical cargo, independent from any 3D object (GDD §10.5).
 * Delivery is guaranteed: a reserve stock covers anything missing from the truck,
 * so an order can always be fully delivered (GDD §10.4, §27.3).
 */
export class Inventory {
  private readonly loaded = new Map<ProductId, number>();
  private readonly deliveredByProduct = new Map<ProductId, number>();

  constructor(readonly order: readonly OrderLine[]) {}

  load(productId: ProductId): LoadResult {
    if (this.isOrderComplete()) return 'alreadyComplete';
    if (this.missingFor(productId) <= 0) return 'notNeeded';
    this.loaded.set(productId, this.loadedCount(productId) + 1);
    return 'loaded';
  }

  loadedCount(productId: ProductId): number {
    return this.loaded.get(productId) ?? 0;
  }

  get totalLoaded(): number {
    return sum(this.loaded.values());
  }

  get totalRequired(): number {
    return this.order.reduce((total, line) => total + line.quantity, 0);
  }

  isOrderComplete(): boolean {
    return this.order.every((line) => this.loadedCount(line.productId) >= line.quantity);
  }

  /**
   * Delivers one item of the order, or only of `lines` (one client's part on a tour). Returns null
   * once everything asked has been delivered.
   */
  deliverNext(lines: readonly OrderLine[] = this.order): ProductId | null {
    const line = lines.find((l) => this.deliveredCount(l.productId) < l.quantity);
    if (!line) return null;
    const onTruck = this.loadedCount(line.productId);
    if (onTruck > 0) this.loaded.set(line.productId, onTruck - 1);
    // When nothing is left on the truck, the reserve stock supplies the item.
    this.deliveredByProduct.set(line.productId, this.deliveredCount(line.productId) + 1);
    return line.productId;
  }

  /**
   * One item tumbles off the truck (a hole taken too fast, a trip on the verge). Returns it, or
   * null if the truck is empty. Nothing is ever really lost: it can be picked up again, and the
   * reserve stock covers it at delivery.
   */
  drop(): ProductId | null {
    const line = [...this.order].reverse().find((l) => this.loadedCount(l.productId) > 0);
    if (!line) return null;
    this.loaded.set(line.productId, this.loadedCount(line.productId) - 1);
    return line.productId;
  }

  /** A fallen item is picked up again. */
  recover(productId: ProductId): void {
    const required = this.order.find((line) => line.productId === productId)?.quantity ?? 0;
    this.loaded.set(productId, Math.min(required, this.loadedCount(productId) + 1));
  }

  deliveredCount(productId?: ProductId): number {
    return productId ? (this.deliveredByProduct.get(productId) ?? 0) : sum(this.deliveredByProduct.values());
  }

  /** One entry per item currently on the truck, in order-line order. */
  loadedProducts(): ProductId[] {
    return this.order.flatMap((line) => Array<ProductId>(this.loadedCount(line.productId)).fill(line.productId));
  }

  /** One entry per delivered item, in order-line order. */
  deliveredProducts(): ProductId[] {
    return this.order.flatMap((line) => Array<ProductId>(this.deliveredCount(line.productId)).fill(line.productId));
  }

  /** True once the whole order, or only `lines`, has been delivered. */
  isDelivered(lines: readonly OrderLine[] = this.order): boolean {
    return lines.every((line) => this.deliveredCount(line.productId) >= line.quantity);
  }

  private missingFor(productId: ProductId): number {
    const required = this.order.find((line) => line.productId === productId)?.quantity ?? 0;
    return required - this.loadedCount(productId);
  }
}

function sum(values: Iterable<number>): number {
  let total = 0;
  for (const v of values) total += v;
  return total;
}
