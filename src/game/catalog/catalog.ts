/**
 * Declarative catalogue of products, shops and shopkeepers (GDD §7.3, §10).
 * Every product has its own picture; a shop's symbol is one of its products' pictures, shared by
 * the order, the road signs and the shop front (appendix A1).
 * Display names are player-facing, hence in French.
 */
export const PRODUCTS = {
  // Glacier
  iceCream: { id: 'iceCream', name: 'Glace' },
  popsicle: { id: 'popsicle', name: 'Bâtonnet glacé' },
  // Confiserie
  donut: { id: 'donut', name: 'Donut' },
  lollipop: { id: 'lollipop', name: 'Sucette' },
  chocolate: { id: 'chocolate', name: 'Chocolat' },
  // Boulangerie
  bread: { id: 'bread', name: 'Pain' },
  croissant: { id: 'croissant', name: 'Croissant' },
  brioche: { id: 'brioche', name: 'Brioche' },
  cake: { id: 'cake', name: 'Gâteau' },
  // Fleuriste: the colours are part of the lesson
  redFlower: { id: 'redFlower', name: 'Fleur rouge' },
  yellowFlower: { id: 'yellowFlower', name: 'Fleur jaune' },
  purpleFlower: { id: 'purpleFlower', name: 'Fleur violette' },
  // Magasin de jouets: small toy vehicles
  taxi: { id: 'taxi', name: 'Petit taxi' },
  policeCar: { id: 'policeCar', name: 'Petite voiture de police' },
  fireTruck: { id: 'fireTruck', name: 'Petit camion de pompiers' },
  tractor: { id: 'tractor', name: 'Petit tracteur' },
  // Marché
  apple: { id: 'apple', name: 'Pomme' },
  banana: { id: 'banana', name: 'Banane' },
  pear: { id: 'pear', name: 'Poire' },
  carrot: { id: 'carrot', name: 'Carotte' },
  strawberry: { id: 'strawberry', name: 'Fraise' },
} as const satisfies Record<string, { id: string; name: string }>;

export type ProductId = keyof typeof PRODUCTS;
export const PRODUCT_IDS = Object.keys(PRODUCTS) as ProductId[];

/** A symbol is the picture of a product, used on signs and shop fronts. */
export type SymbolId = ProductId;

export interface Product {
  readonly id: ProductId;
  /** French display name (UI / parents only: children rely on the picture). */
  readonly name: string;
}

/**
 * Shopkeepers (GDD §7.3), cast from the Kenney Cube Pets pack (packs first, 15/12/2026: no mouse
 * or turtle there, so the market has a giraffe, a cheerful one, and the florist a bee). French names: parents / docs.
 */
export const KEEPERS = {
  bear: { name: 'Monsieur Ours' },
  giraffe: { name: 'Madame Girafe' },
  rabbit: { name: 'Madame Lapine' },
  fox: { name: 'Monsieur Renard' },
  bee: { name: 'Madame Abeille' },
  panda: { name: 'Monsieur Panda' },
} as const;
export type KeeperId = keyof typeof KEEPERS;

export interface Shop {
  readonly id: ShopId;
  readonly name: string;
  readonly keeper: KeeperId;
  readonly symbol: SymbolId;
  /** First letter of the shop's name, shown on signs at level 3 (GDD §3.4, §11.4). */
  readonly letter: string;
}

export const SHOPS = {
  glacier: { id: 'glacier', name: 'Le glacier', keeper: 'bear', symbol: 'iceCream', letter: 'G' },
  market: { id: 'market', name: 'Le marché', keeper: 'giraffe', symbol: 'apple', letter: 'M' },
  confiserie: { id: 'confiserie', name: 'La confiserie', keeper: 'rabbit', symbol: 'lollipop', letter: 'C' },
  bakery: { id: 'bakery', name: 'La boulangerie', keeper: 'fox', symbol: 'cake', letter: 'B' },
  florist: { id: 'florist', name: 'Le fleuriste', keeper: 'bee', symbol: 'redFlower', letter: 'F' },
  toyShop: { id: 'toyShop', name: 'Le magasin de jouets', keeper: 'panda', symbol: 'fireTruck', letter: 'J' },
} as const satisfies Record<string, { id: string; name: string; keeper: KeeperId; symbol: SymbolId; letter: string }>;

export type ShopId = keyof typeof SHOPS;
export const SHOP_IDS = Object.keys(SHOPS) as ShopId[];

export const productById = (id: ProductId): Product => PRODUCTS[id];

/** The shop whose sign shows `symbol`, if any (used to letter a road sign at level 3). */
export const shopWithSymbol = (symbol: SymbolId): Shop | null =>
  Object.values(SHOPS).find((shop) => shop.symbol === symbol) ?? null;
