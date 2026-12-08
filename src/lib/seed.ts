import type {
  Restaurant, Category, Product, Table, StaffUser, Subscription, Order,
} from "./types";

// ---------------------------------------------------------------------------
// Demo seed: one fully configured tenant. Used when Supabase env vars are not
// set, so the whole app runs locally with zero configuration.
// Images from Unsplash (royalty-free) for realistic demo media.
// ---------------------------------------------------------------------------

const RID = "r_terraza";

export const DEMO_RESTAURANT: Restaurant = {
  id: RID,
  slug: "la-terraza",
  name: "La Terraza · Cocina Mexicana",
  brand: {
    logoUrl: undefined,
    bannerUrl:
      "https://images.unsplash.com/photo-1552566626-52f8b828add9?w=1200&q=70",
    primaryColor: "#E8552A",
    accentColor: "#1F6F54",
    description: {
      es: "Sabores de casa, ingredientes frescos y la mejor terraza de la ciudad.",
      en: "Homemade flavors, fresh ingredients and the best terrace in town.",
      fr: "Saveurs maison, ingrédients frais et la plus belle terrasse de la ville.",
      de: "Hausgemachte Aromen, frische Zutaten und die beste Terrasse der Stadt.",
      pt: "Sabores caseiros, ingredientes frescos e o melhor terraço da cidade.",
    },
  },
  baseCurrency: "MXN",
  plan: "premium",
  processor: "stripe",
  address: "Av. Juárez 123, Centro, CDMX",
  phone: "+52 55 1234 5678",
  socials: { instagram: "laterraza.mx", whatsapp: "+525512345678" },
  hours: "Lun–Dom 13:00–23:00",
  tipPresets: [0, 10, 15, 20],
  taxIncluded: true,
  deliveryFee: 35,
  deliveryEtaMin: 40,
  active: true,
};

export const DEMO_CATEGORIES: Category[] = [
  { id: "c_share", restaurantId: RID, order: 1,
    name: { es: "Para compartir", en: "To share", fr: "À partager", de: "Zum Teilen", pt: "Para compartilhar" } },
  { id: "c_main", restaurantId: RID, order: 2,
    name: { es: "Platos fuertes", en: "Main dishes", fr: "Plats principaux", de: "Hauptgerichte", pt: "Pratos principais" } },
  { id: "c_drink", restaurantId: RID, order: 3,
    name: { es: "Bebidas", en: "Drinks", fr: "Boissons", de: "Getränke", pt: "Bebidas" } },
  { id: "c_dessert", restaurantId: RID, order: 4,
    name: { es: "Postres", en: "Desserts", fr: "Desserts", de: "Desserts", pt: "Sobremesas" } },
];

export const DEMO_PRODUCTS: Product[] = [
  {
    id: "p_guac", restaurantId: RID, categoryId: "c_share", order: 1, price: 145,
    name: { es: "Guacamole de la casa", en: "House guacamole", fr: "Guacamole maison", de: "Hausgemachte Guacamole", pt: "Guacamole da casa" },
    description: {
      es: "Aguacate recién molido en molcajete con tomate, cilantro y totopos.",
      en: "Freshly mashed avocado in a molcajete with tomato, cilantro and tortilla chips.",
      fr: "Avocat fraîchement écrasé au molcajete avec tomate, coriandre et chips de maïs.",
      de: "Frisch zerstoßene Avocado im Molcajete mit Tomate, Koriander und Tortillachips.",
      pt: "Abacate amassado na hora no molcajete com tomate, coentro e tortilhas.",
    },
    ingredients: { es: "Aguacate, tomate, cebolla, cilantro, limón, chile serrano, totopos", en: "Avocado, tomato, onion, cilantro, lime, serrano chili, tortilla chips" },
    imageUrl: "https://images.unsplash.com/photo-1600891964092-4316c288032e?w=800&q=70",
    allergens: [], dietTags: ["vegetarian", "vegan", "gluten_free"], badges: ["best_seller"], spiceLevel: 1, available: true,
  },
  {
    id: "p_queso", restaurantId: RID, categoryId: "c_share", order: 2, price: 120,
    name: { es: "Queso fundido", en: "Melted cheese", fr: "Fromage fondu", de: "Geschmolzener Käse", pt: "Queijo derretido" },
    description: {
      es: "Queso Oaxaca fundido con chorizo, servido con tortillas de maíz.",
      en: "Melted Oaxaca cheese with chorizo, served with corn tortillas.",
      fr: "Fromage Oaxaca fondu au chorizo, servi avec des tortillas de maïs.",
      de: "Geschmolzener Oaxaca-Käse mit Chorizo, serviert mit Maistortillas.",
      pt: "Queijo Oaxaca derretido com chouriço, servido com tortilhas de milho.",
    },
    ingredients: { es: "Queso Oaxaca, chorizo, tortillas de maíz", en: "Oaxaca cheese, chorizo, corn tortillas" },
    imageUrl: "https://images.unsplash.com/photo-1618040996337-56904b7850b9?w=800&q=70",
    allergens: ["dairy"], dietTags: [], badges: [], spiceLevel: 0, available: true,
  },
  {
    id: "p_tacos", restaurantId: RID, categoryId: "c_main", order: 1, price: 185,
    name: { es: "Tacos al pastor", en: "Al pastor tacos", fr: "Tacos al pastor", de: "Al-Pastor-Tacos", pt: "Tacos al pastor" },
    description: {
      es: "Cuatro tacos de cerdo marinado con piña, cebolla y cilantro.",
      en: "Four marinated pork tacos with pineapple, onion and cilantro.",
      fr: "Quatre tacos de porc mariné à l'ananas, oignon et coriandre.",
      de: "Vier marinierte Schweinefleisch-Tacos mit Ananas, Zwiebel und Koriander.",
      pt: "Quatro tacos de porco marinado com abacaxi, cebola e coentro.",
    },
    ingredients: { es: "Tortilla de maíz, cerdo al pastor, piña, cebolla, cilantro, salsa roja", en: "Corn tortilla, al pastor pork, pineapple, onion, cilantro, red salsa" },
    imageUrl: "https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=800&q=70",
    allergens: [], dietTags: ["gluten_free"], badges: ["best_seller", "chef_recommended"], spiceLevel: 2, available: true,
  },
  {
    id: "p_enchi", restaurantId: RID, categoryId: "c_main", order: 2, price: 165,
    name: { es: "Enchiladas verdes", en: "Green enchiladas", fr: "Enchiladas vertes", de: "Grüne Enchiladas", pt: "Enchiladas verdes" },
    description: {
      es: "Tortillas rellenas de pollo bañadas en salsa verde, crema y queso.",
      en: "Chicken-filled tortillas in green salsa with cream and cheese.",
      fr: "Tortillas au poulet nappées de salsa verte, crème et fromage.",
      de: "Mit Hähnchen gefüllte Tortillas in grüner Salsa mit Sahne und Käse.",
      pt: "Tortilhas recheadas de frango com salsa verde, creme e queijo.",
    },
    ingredients: { es: "Tortilla, pollo, salsa verde, crema, queso fresco, cebolla", en: "Tortilla, chicken, green salsa, cream, fresh cheese, onion" },
    imageUrl: "https://images.unsplash.com/photo-1534352956036-cd81e27dd615?w=800&q=70",
    allergens: ["dairy"], dietTags: [], badges: [], spiceLevel: 1, available: true,
  },
  {
    id: "p_veggie", restaurantId: RID, categoryId: "c_main", order: 3, price: 155,
    name: { es: "Bowl de la huerta", en: "Garden bowl", fr: "Bol du potager", de: "Garten-Bowl", pt: "Bowl da horta" },
    description: {
      es: "Arroz, frijol, nopales, aguacate, maíz y pico de gallo. 100% vegano.",
      en: "Rice, beans, cactus, avocado, corn and pico de gallo. 100% vegan.",
      fr: "Riz, haricots, nopal, avocat, maïs et pico de gallo. 100% végane.",
      de: "Reis, Bohnen, Kaktus, Avocado, Mais und Pico de Gallo. 100% vegan.",
      pt: "Arroz, feijão, nopal, abacate, milho e pico de gallo. 100% vegano.",
    },
    ingredients: { es: "Arroz, frijol negro, nopal, aguacate, elote, jitomate, cebolla", en: "Rice, black beans, cactus, avocado, corn, tomato, onion" },
    imageUrl: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=800&q=70",
    allergens: [], dietTags: ["vegetarian", "vegan", "gluten_free", "nut_free"], badges: ["new"], spiceLevel: 0, available: true,
  },
  {
    id: "p_mole", restaurantId: RID, categoryId: "c_main", order: 4, price: 210,
    name: { es: "Mole poblano", en: "Mole poblano", fr: "Mole poblano", de: "Mole Poblano", pt: "Mole poblano" },
    description: {
      es: "Pechuga de pollo en mole con ajonjolí y arroz. Contiene frutos secos.",
      en: "Chicken breast in mole with sesame and rice. Contains nuts.",
      fr: "Blanc de poulet au mole, sésame et riz. Contient des fruits à coque.",
      de: "Hähnchenbrust in Mole mit Sesam und Reis. Enthält Nüsse.",
      pt: "Peito de frango no mole com gergelim e arroz. Contém oleaginosas.",
    },
    ingredients: { es: "Pollo, chiles, chocolate, cacahuate, almendra, ajonjolí, arroz", en: "Chicken, chilies, chocolate, peanut, almond, sesame, rice" },
    imageUrl: "https://images.unsplash.com/photo-1583953650461-e8a6e98be2c1?w=800&q=70",
    allergens: ["nuts", "soy"], dietTags: ["gluten_free"], badges: ["chef_recommended"], spiceLevel: 2, available: false,
  },
  {
    id: "p_marg", restaurantId: RID, categoryId: "c_drink", order: 1, price: 110,
    name: { es: "Margarita clásica", en: "Classic margarita", fr: "Margarita classique", de: "Klassische Margarita", pt: "Margarita clássica" },
    description: {
      es: "Tequila, triple sec y limón con escarchado de sal.",
      en: "Tequila, triple sec and lime with a salt rim.",
      fr: "Tequila, triple sec et citron vert, bord givré au sel.",
      de: "Tequila, Triple Sec und Limette mit Salzrand.",
      pt: "Tequila, triple sec e limão com borda de sal.",
    },
    ingredients: { es: "Tequila, triple sec, limón, sal", en: "Tequila, triple sec, lime, salt" },
    imageUrl: "https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=800&q=70",
    allergens: [], dietTags: ["vegan", "gluten_free"], badges: ["best_seller"], spiceLevel: 0, available: true,
  },
  {
    id: "p_agua", restaurantId: RID, categoryId: "c_drink", order: 2, price: 55,
    name: { es: "Agua de horchata", en: "Horchata", fr: "Horchata", de: "Horchata", pt: "Horchata" },
    description: {
      es: "Bebida refrescante de arroz con canela.",
      en: "Refreshing rice drink with cinnamon.",
      fr: "Boisson rafraîchissante de riz à la cannelle.",
      de: "Erfrischendes Reisgetränk mit Zimt.",
      pt: "Bebida refrescante de arroz com canela.",
    },
    ingredients: { es: "Arroz, canela, azúcar, leche", en: "Rice, cinnamon, sugar, milk" },
    imageUrl: "https://images.unsplash.com/photo-1497534446932-c925b458314a?w=800&q=70",
    allergens: ["dairy"], dietTags: ["vegetarian"], badges: [], spiceLevel: 0, available: true,
  },
  {
    id: "p_flan", restaurantId: RID, categoryId: "c_dessert", order: 1, price: 85,
    name: { es: "Flan napolitano", en: "Flan", fr: "Flan", de: "Flan", pt: "Flã" },
    description: {
      es: "Flan casero de vainilla con caramelo.",
      en: "Homemade vanilla flan with caramel.",
      fr: "Flan maison à la vanille et caramel.",
      de: "Hausgemachter Vanilleflan mit Karamell.",
      pt: "Flã caseiro de baunilha com caramelo.",
    },
    ingredients: { es: "Huevo, leche, vainilla, azúcar", en: "Egg, milk, vanilla, sugar" },
    imageUrl: "https://images.unsplash.com/photo-1624353365286-3f8d62daad51?w=800&q=70",
    allergens: ["dairy", "egg"], dietTags: ["vegetarian", "gluten_free"], badges: [], spiceLevel: 0, available: true,
  },
  {
    id: "p_churro", restaurantId: RID, categoryId: "c_dessert", order: 2, price: 95,
    name: { es: "Churros con chocolate", en: "Churros with chocolate", fr: "Churros au chocolat", de: "Churros mit Schokolade", pt: "Churros com chocolate" },
    description: {
      es: "Churros recién hechos con salsa de chocolate caliente.",
      en: "Freshly made churros with warm chocolate sauce.",
      fr: "Churros frais avec sauce chocolat chaud.",
      de: "Frisch gemachte Churros mit warmer Schokoladensauce.",
      pt: "Churros fresquinhos com calda de chocolate quente.",
    },
    ingredients: { es: "Harina de trigo, azúcar, canela, chocolate", en: "Wheat flour, sugar, cinnamon, chocolate" },
    imageUrl: "https://images.unsplash.com/photo-1624471339379-2f0b72a4f8f0?w=800&q=70",
    allergens: ["gluten", "dairy"], dietTags: ["vegetarian"], badges: ["new"], spiceLevel: 0, available: true,
  },
];

export const DEMO_TABLES: Table[] = Array.from({ length: 12 }, (_, i) => ({
  id: `t_${i + 1}`, restaurantId: RID, label: `Mesa ${i + 1}`, code: `T${i + 1}`,
  room: "Principal", shape: "square" as const, capacity: 4,
  posX: i % 4, posY: Math.floor(i / 4),
}));

export const DEMO_STAFF: StaffUser[] = [
  { id: "u_admin", restaurantId: RID, email: "admin@laterraza.mx", name: "Dueño", role: "RESTAURANT_ADMIN", permissions: [] },
  { id: "u_staff", restaurantId: RID, email: "mesero@laterraza.mx", name: "Mesero", role: "STAFF", permissions: ["summary", "orders", "menu", "preview", "qr"] },
];

export const DEMO_SUBSCRIPTION: Subscription = {
  restaurantId: RID, plan: "premium", period: "monthly", status: "active",
  trialStart: "2026-10-01", trialEnd: "2026-10-11", nextBilling: "2026-12-01",
};

export const DEMO_ORDERS: Order[] = [
  {
    id: "o_1001", restaurantId: RID, type: "dine_in", status: "preparing",
    items: [
      { productId: "p_tacos", name: "Tacos al pastor", qty: 2, unitPrice: 185 },
      { productId: "p_marg", name: "Margarita clásica", qty: 2, unitPrice: 110 },
    ],
    subtotal: 590, tip: 88, deliveryFee: 0, total: 678, currency: "MXN",
    tableLabel: "Mesa 5", paymentMethod: "card", paymentStatus: "paid", processor: "stripe",
    createdAt: new Date(Date.now() - 1000 * 60 * 8).toISOString(),
  },
  {
    id: "o_1002", restaurantId: RID, type: "delivery", status: "received",
    items: [{ productId: "p_enchi", name: "Enchiladas verdes", qty: 1, unitPrice: 165 }],
    subtotal: 165, tip: 0, deliveryFee: 35, total: 200, currency: "MXN",
    deliveryAddress: "Calle Flores 44", customerName: "Ana", customerPhone: "555-111-2222",
    paymentMethod: "cod", paymentStatus: "pending", processor: "manual",
    createdAt: new Date(Date.now() - 1000 * 60 * 3).toISOString(),
  },
];

export const DEMO_RESTAURANTS: Restaurant[] = [DEMO_RESTAURANT];
