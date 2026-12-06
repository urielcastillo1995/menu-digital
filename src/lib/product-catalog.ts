// Catálogo de productos comunes para autocompletar al crear un platillo.
// No es exhaustivo: sirve para que el administrador escriba "coca" y elija
// rápido en vez de teclear todo. Puedes editar/ampliar esta lista libremente.

export interface CatalogItem {
  name: string;
  group: string;
  emoji?: string;
}

export const PRODUCT_CATALOG: CatalogItem[] = [
  // Refrescos y aguas
  { name: "Coca-Cola", group: "Refrescos", emoji: "🥤" },
  { name: "Coca-Cola Sin Azúcar", group: "Refrescos", emoji: "🥤" },
  { name: "Coca-Cola Light", group: "Refrescos", emoji: "🥤" },
  { name: "Sprite", group: "Refrescos", emoji: "🥤" },
  { name: "Fanta", group: "Refrescos", emoji: "🥤" },
  { name: "Fresca", group: "Refrescos", emoji: "🥤" },
  { name: "Manzanita Sol", group: "Refrescos", emoji: "🥤" },
  { name: "Sidral Mundet", group: "Refrescos", emoji: "🥤" },
  { name: "Boing de Mango", group: "Refrescos", emoji: "🧃" },
  { name: "Jarritos de Tamarindo", group: "Refrescos", emoji: "🥤" },
  { name: "Jarritos de Mandarina", group: "Refrescos", emoji: "🥤" },
  { name: "Agua Mineral", group: "Refrescos", emoji: "💧" },
  { name: "Agua Natural", group: "Aguas", emoji: "💧" },
  { name: "Agua de Horchata", group: "Aguas", emoji: "🥛" },
  { name: "Agua de Jamaica", group: "Aguas", emoji: "🧃" },
  { name: "Agua de Limón", group: "Aguas", emoji: "🍋" },
  { name: "Agua de Tamarindo", group: "Aguas", emoji: "🧃" },
  { name: "Limonada", group: "Aguas", emoji: "🍋" },
  { name: "Naranjada", group: "Aguas", emoji: "🍊" },

  // Jugos y café
  { name: "Jugo de Naranja", group: "Jugos", emoji: "🍊" },
  { name: "Jugo Verde", group: "Jugos", emoji: "🥬" },
  { name: "Café Americano", group: "Café", emoji: "☕" },
  { name: "Café de Olla", group: "Café", emoji: "☕" },
  { name: "Capuchino", group: "Café", emoji: "☕" },
  { name: "Latte", group: "Café", emoji: "☕" },
  { name: "Espresso", group: "Café", emoji: "☕" },
  { name: "Chocolate Caliente", group: "Café", emoji: "🍫" },
  { name: "Té", group: "Café", emoji: "🍵" },

  // Cervezas y bebidas
  { name: "Cerveza Corona", group: "Cervezas", emoji: "🍺" },
  { name: "Cerveza Modelo", group: "Cervezas", emoji: "🍺" },
  { name: "Cerveza Victoria", group: "Cervezas", emoji: "🍺" },
  { name: "Cerveza Pacífico", group: "Cervezas", emoji: "🍺" },
  { name: "Cerveza Tecate", group: "Cervezas", emoji: "🍺" },
  { name: "Michelada", group: "Cervezas", emoji: "🍺" },
  { name: "Margarita", group: "Cócteles", emoji: "🍹" },
  { name: "Mojito", group: "Cócteles", emoji: "🍹" },
  { name: "Paloma", group: "Cócteles", emoji: "🍹" },
  { name: "Tequila", group: "Licores", emoji: "🥃" },
  { name: "Mezcal", group: "Licores", emoji: "🥃" },

  // Tacos y antojitos
  { name: "Tacos al Pastor", group: "Antojitos", emoji: "🌮" },
  { name: "Tacos de Bistec", group: "Antojitos", emoji: "🌮" },
  { name: "Tacos de Suadero", group: "Antojitos", emoji: "🌮" },
  { name: "Tacos de Carnitas", group: "Antojitos", emoji: "🌮" },
  { name: "Tacos de Pollo", group: "Antojitos", emoji: "🌮" },
  { name: "Tacos Dorados", group: "Antojitos", emoji: "🌮" },
  { name: "Quesadilla", group: "Antojitos", emoji: "🫓" },
  { name: "Gringa", group: "Antojitos", emoji: "🌯" },
  { name: "Volcán", group: "Antojitos", emoji: "🌋" },
  { name: "Sope", group: "Antojitos", emoji: "🫓" },
  { name: "Huarache", group: "Antojitos", emoji: "🫓" },
  { name: "Tlacoyo", group: "Antojitos", emoji: "🫓" },
  { name: "Tostada", group: "Antojitos", emoji: "🫓" },
  { name: "Flauta", group: "Antojitos", emoji: "🌯" },
  { name: "Enchiladas", group: "Antojitos", emoji: "🌶️" },
  { name: "Chilaquiles", group: "Antojitos", emoji: "🍳" },
  { name: "Molletes", group: "Antojitos", emoji: "🥖" },
  { name: "Elote", group: "Antojitos", emoji: "🌽" },
  { name: "Esquites", group: "Antojitos", emoji: "🌽" },

  // Platos fuertes
  { name: "Pozole", group: "Platos fuertes", emoji: "🍲" },
  { name: "Birria", group: "Platos fuertes", emoji: "🍜" },
  { name: "Mole Poblano", group: "Platos fuertes", emoji: "🍗" },
  { name: "Carne Asada", group: "Platos fuertes", emoji: "🥩" },
  { name: "Milanesa", group: "Platos fuertes", emoji: "🍖" },
  { name: "Enmoladas", group: "Platos fuertes", emoji: "🍗" },
  { name: "Chile Relleno", group: "Platos fuertes", emoji: "🌶️" },
  { name: "Fajitas", group: "Platos fuertes", emoji: "🥘" },
  { name: "Hamburguesa", group: "Platos fuertes", emoji: "🍔" },
  { name: "Hamburguesa con Queso", group: "Platos fuertes", emoji: "🍔" },
  { name: "Alitas", group: "Platos fuertes", emoji: "🍗" },
  { name: "Boneless", group: "Platos fuertes", emoji: "🍗" },
  { name: "Pizza", group: "Platos fuertes", emoji: "🍕" },
  { name: "Pasta", group: "Platos fuertes", emoji: "🍝" },
  { name: "Ensalada César", group: "Platos fuertes", emoji: "🥗" },
  { name: "Sopa Azteca", group: "Platos fuertes", emoji: "🍲" },
  { name: "Caldo de Res", group: "Platos fuertes", emoji: "🍲" },

  // Desayunos
  { name: "Huevos al Gusto", group: "Desayunos", emoji: "🍳" },
  { name: "Huevos a la Mexicana", group: "Desayunos", emoji: "🍳" },
  { name: "Huevos con Jamón", group: "Desayunos", emoji: "🍳" },
  { name: "Hot Cakes", group: "Desayunos", emoji: "🥞" },
  { name: "Omelette", group: "Desayunos", emoji: "🍳" },

  // Guarniciones
  { name: "Papas a la Francesa", group: "Guarniciones", emoji: "🍟" },
  { name: "Arroz", group: "Guarniciones", emoji: "🍚" },
  { name: "Frijoles Refritos", group: "Guarniciones", emoji: "🫘" },
  { name: "Guacamole", group: "Guarniciones", emoji: "🥑" },
  { name: "Totopos", group: "Guarniciones", emoji: "🧀" },
  { name: "Nachos", group: "Guarniciones", emoji: "🧀" },

  // Postres
  { name: "Flan", group: "Postres", emoji: "🍮" },
  { name: "Pastel de Chocolate", group: "Postres", emoji: "🍰" },
  { name: "Churros", group: "Postres", emoji: "🥨" },
  { name: "Helado", group: "Postres", emoji: "🍨" },
  { name: "Pay de Limón", group: "Postres", emoji: "🥧" },
  { name: "Gelatina", group: "Postres", emoji: "🍮" },
  { name: "Arroz con Leche", group: "Postres", emoji: "🍚" },
];

const normalize = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export function searchCatalog(query: string, limit = 8): CatalogItem[] {
  const q = normalize(query.trim());
  if (!q) return [];
  const starts: CatalogItem[] = [];
  const contains: CatalogItem[] = [];
  for (const item of PRODUCT_CATALOG) {
    const n = normalize(item.name);
    if (n.startsWith(q)) starts.push(item);
    else if (n.includes(q)) contains.push(item);
  }
  return [...starts, ...contains].slice(0, limit);
}
