/**
 * Declarative catalogue of products, shops and shopkeepers (GDD §7.3, §10).
 * Every product has its own picture; a shop's symbol is one of its products' pictures, shared by
 * the order, the road signs and the shop front (appendix A1).
 * Display names are player-facing, hence in French.
 */
export const PRODUCTS = {
  // Glacier
  iceCream: { id: 'iceCream', name: 'Glace', one: 'une glace', many: 'glaces' },
  popsicle: { id: 'popsicle', name: 'Bâtonnet glacé', one: 'un bâtonnet glacé', many: 'bâtonnets glacés' },
  chocolatePopsicle: { id: 'chocolatePopsicle', name: 'Bâtonnet au chocolat', one: 'un bâtonnet au chocolat', many: 'bâtonnets au chocolat' },
  // Confiserie
  donut: { id: 'donut', name: 'Donut', one: 'un donut', many: 'donuts' },
  lollipop: { id: 'lollipop', name: 'Sucette', one: 'une sucette', many: 'sucettes' },
  chocolate: { id: 'chocolate', name: 'Chocolat', one: 'un chocolat', many: 'chocolats' },
  cupcake: { id: 'cupcake', name: 'Cupcake', one: 'un cupcake', many: 'cupcakes' },
  cookie: { id: 'cookie', name: 'Cookie', one: 'un cookie', many: 'cookies' },
  candyBar: { id: 'candyBar', name: 'Barre chocolatée', one: 'une barre chocolatée', many: 'barres chocolatées' },
  // Boulangerie
  bread: { id: 'bread', name: 'Pain', one: 'un pain', many: 'pains' },
  croissant: { id: 'croissant', name: 'Croissant', one: 'un croissant', many: 'croissants' },
  brioche: { id: 'brioche', name: 'Brioche', one: 'une brioche', many: 'brioches' },
  cake: { id: 'cake', name: 'Gâteau', one: 'un gâteau', many: 'gâteaux' },
  muffin: { id: 'muffin', name: 'Muffin', one: 'un muffin', many: 'muffins' },
  pie: { id: 'pie', name: 'Tarte', one: 'une tarte', many: 'tartes' },
  // Fleuriste: the colours are part of the lesson
  redFlower: { id: 'redFlower', name: 'Fleur rouge', one: 'une fleur rouge', many: 'fleurs rouges' },
  yellowFlower: { id: 'yellowFlower', name: 'Fleur jaune', one: 'une fleur jaune', many: 'fleurs jaunes' },
  purpleFlower: { id: 'purpleFlower', name: 'Fleur violette', one: 'une fleur violette', many: 'fleurs violettes' },
  // Magasin de jouets: small toy vehicles
  taxi: { id: 'taxi', name: 'Petit taxi', one: 'un petit taxi', many: 'petits taxis' },
  policeCar: { id: 'policeCar', name: 'Petite voiture de police', one: 'une petite voiture de police', many: 'petites voitures de police' },
  fireTruck: { id: 'fireTruck', name: 'Petit camion de pompiers', one: 'un petit camion de pompiers', many: 'petits camions de pompiers' },
  racer: { id: 'racer', name: 'Petite voiture de course', one: 'une petite voiture de course', many: 'petites voitures de course' },
  monsterTruck: { id: 'monsterTruck', name: 'Petit monster truck', one: 'un petit monster truck', many: 'petits monster trucks' },
  vintageRacer: { id: 'vintageRacer', name: 'Petite voiture ancienne', one: 'une petite voiture ancienne', many: 'petites voitures anciennes' },
  tractor: { id: 'tractor', name: 'Petit tracteur', one: 'un petit tracteur', many: 'petits tracteurs' },
  // Marché
  apple: { id: 'apple', name: 'Pomme', one: 'une pomme', many: 'pommes' },
  banana: { id: 'banana', name: 'Banane', one: 'une banane', many: 'bananes' },
  pear: { id: 'pear', name: 'Poire', one: 'une poire', many: 'poires' },
  carrot: { id: 'carrot', name: 'Carotte', one: 'une carotte', many: 'carottes' },
  strawberry: { id: 'strawberry', name: 'Fraise', one: 'une fraise', many: 'fraises' },
  grapes: { id: 'grapes', name: 'Raisin', one: 'une grappe de raisin', many: 'grappes de raisin' },
  cherries: { id: 'cherries', name: 'Cerises', one: 'une paire de cerises', many: 'paires de cerises' },
  orange: { id: 'orange', name: 'Orange', one: 'une orange', many: 'oranges' },
  pineapple: { id: 'pineapple', name: 'Ananas', one: 'un ananas', many: 'ananas' },
  // Marchand de légumes
  corn: { id: 'corn', name: 'Maïs', one: 'un épi de maïs', many: 'épis de maïs' },
  tomato: { id: 'tomato', name: 'Tomate', one: 'une tomate', many: 'tomates' },
  broccoli: { id: 'broccoli', name: 'Brocoli', one: 'un brocoli', many: 'brocolis' },
  pumpkin: { id: 'pumpkin', name: 'Citrouille', one: 'une citrouille', many: 'citrouilles' },
  mushroom: { id: 'mushroom', name: 'Champignon', one: 'un champignon', many: 'champignons' },
} as const satisfies Record<string, { id: string; name: string; one: string; many: string }>;

export type ProductId = keyof typeof PRODUCTS;
export const PRODUCT_IDS = Object.keys(PRODUCTS) as ProductId[];

/** A symbol is the picture of a product, used on signs and shop fronts. */
export type SymbolId = ProductId;

export interface Product {
  readonly id: ProductId;
  /** French display name (UI / parents only: children rely on the picture). */
  readonly name: string;
  /** Spoken in an order (French): one item with its article ("une glace"), several ("glaces"). */
  readonly one: string;
  readonly many: string;
}

/**
 * Shopkeepers (GDD §7.3), cast from the Kenney Cube Pets pack (packs first, 15/12/2026: no mouse
 * or turtle there, so the market has a giraffe, a cheerful one, and the florist a bee). French names: parents / docs.
 */
export const KEEPERS = {
  lion: { name: 'Monsieur Lion' },
  giraffe: { name: 'Madame Girafe' },
  rabbit: { name: 'Madame Lapine' },
  fox: { name: 'Monsieur Renard' },
  bee: { name: 'Madame Abeille' },
  panda: { name: 'Monsieur Panda' },
  monkey: { name: 'Monsieur Singe' },
  caterpillar: { name: 'Madame Chenille' },
} as const;
export type KeeperId = keyof typeof KEEPERS;

export interface Shop {
  readonly id: ShopId;
  readonly name: string;
  readonly keeper: KeeperId;
  readonly symbol: SymbolId;
  /**
   * Letter shown on the signs from level 5 (GDD §3.4, §11.4): the first sound of the word the
   * child sees on the sign (user request: "G comme glace", not the shop's name), and that word.
   */
  readonly letter: string;
  readonly letterWord: string;
  /** How the keeper enjoys the delivery (user request "livraison vivante"): eats it, puts the flowers in a vase or plays with it. */
  readonly delight: Delight;
}

export type Delight = 'eat' | 'arrange' | 'play';

export const SHOPS = {
  glacier: { id: 'glacier', name: 'Le glacier', keeper: 'lion', symbol: 'iceCream', letter: 'G', letterWord: 'glace', delight: 'eat' },
  market: { id: 'market', name: 'Le marché', keeper: 'giraffe', symbol: 'apple', letter: 'P', letterWord: 'pomme', delight: 'eat' },
  confiserie: { id: 'confiserie', name: 'La confiserie', keeper: 'rabbit', symbol: 'lollipop', letter: 'S', letterWord: 'sucette', delight: 'eat' },
  bakery: { id: 'bakery', name: 'La boulangerie', keeper: 'fox', symbol: 'croissant', letter: 'C', letterWord: 'croissant', delight: 'eat' },
  florist: { id: 'florist', name: 'Le fleuriste', keeper: 'bee', symbol: 'redFlower', letter: 'F', letterWord: 'fleur', delight: 'arrange' },
  toyShop: { id: 'toyShop', name: 'Le magasin de jouets', keeper: 'panda', symbol: 'tractor', letter: 'T', letterWord: 'tracteur', delight: 'play' },
  fruitStand: { id: 'fruitStand', name: 'Le marchand de fruits', keeper: 'monkey', symbol: 'banana', letter: 'B', letterWord: 'banane', delight: 'eat' },
  greengrocer: { id: 'greengrocer', name: 'Le marchand de légumes', keeper: 'caterpillar', symbol: 'corn', letter: 'M', letterWord: 'maïs', delight: 'eat' },
} as const satisfies Record<string, { id: string; name: string; keeper: KeeperId; symbol: SymbolId; letter: string; letterWord: string; delight: Delight }>;

export type ShopId = keyof typeof SHOPS;
export const SHOP_IDS = Object.keys(SHOPS) as ShopId[];

export const productById = (id: ProductId): Product => PRODUCTS[id];

/** The shop whose sign shows `symbol`, if any (used to letter a road sign). */
export const shopWithSymbol = (symbol: SymbolId): Shop | null =>
  Object.values(SHOPS).find((shop) => shop.symbol === symbol) ?? null;
