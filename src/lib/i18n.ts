import type { I18nText, Locale } from "./types";

export const LOCALE_LABELS: Record<Locale, string> = {
  es: "Español",
  en: "English",
  fr: "Français",
  de: "Deutsch",
  pt: "Português",
};

export const LOCALE_FLAGS: Record<Locale, string> = {
  es: "🇲🇽",
  en: "🇺🇸",
  fr: "🇫🇷",
  de: "🇩🇪",
  pt: "🇧🇷",
};

/** Resolve a translatable field for a locale, falling back to Spanish base. */
export function t(text: I18nText | undefined, locale: Locale): string {
  if (!text) return "";
  return text[locale] ?? text.es ?? "";
}

type UIKey =
  | "menu"
  | "search"
  | "searchPlaceholder"
  | "filters"
  | "allFilters"
  | "vegetarian"
  | "vegan"
  | "glutenFree"
  | "nutFree"
  | "spicy"
  | "allergens"
  | "contains"
  | "includes"
  | "addToCart"
  | "added"
  | "cart"
  | "emptyCart"
  | "yourOrder"
  | "subtotal"
  | "tip"
  | "deliveryFee"
  | "total"
  | "orderType"
  | "dineIn"
  | "pickup"
  | "delivery"
  | "tableNumber"
  | "pickupTime"
  | "address"
  | "name"
  | "phone"
  | "notes"
  | "notesPlaceholder"
  | "paymentMethod"
  | "card"
  | "transfer"
  | "cash"
  | "cod"
  | "payNow"
  | "placeOrder"
  | "soldOut"
  | "favorites"
  | "addFavorite"
  | "chefRec"
  | "bestSeller"
  | "new"
  | "askAI"
  | "aiGreeting"
  | "aiPlaceholder"
  | "send"
  | "currency"
  | "language"
  | "priceReference"
  | "orderReceived"
  | "orderStatus"
  | "statusReceived"
  | "statusPreparing"
  | "statusReady"
  | "statusDelivered"
  | "backToMenu"
  | "accessibleMode"
  | "categories"
  | "close"
  | "qty"
  | "remove"
  | "confirmPay"
  | "poweredBy"
  | "tableOrder"
  | "thanks";

export const UI: Record<Locale, Record<UIKey, string>> = {
  es: {
    menu: "Menú", search: "Buscar", searchPlaceholder: "Buscar platillos…",
    filters: "Filtros", allFilters: "Todos", vegetarian: "Vegetariano", vegan: "Vegano",
    glutenFree: "Sin gluten", nutFree: "Sin frutos secos", spicy: "Picante",
    allergens: "Alérgenos", contains: "Contiene", includes: "Incluye",
    addToCart: "Agregar", added: "Agregado", cart: "Carrito", emptyCart: "Tu carrito está vacío",
    yourOrder: "Tu pedido", subtotal: "Subtotal", tip: "Propina", deliveryFee: "Envío",
    total: "Total", orderType: "Tipo de pedido", dineIn: "En mesa", pickup: "Para llevar",
    delivery: "A domicilio", tableNumber: "Mesa", pickupTime: "Hora de recogida",
    address: "Dirección", name: "Nombre", phone: "Teléfono", notes: "Notas",
    notesPlaceholder: "Ej. sin cebolla", paymentMethod: "Método de pago", card: "Tarjeta",
    transfer: "Transferencia", cash: "Efectivo", cod: "Pago contra entrega",
    payNow: "Pagar ahora", placeOrder: "Enviar pedido", soldOut: "Agotado",
    favorites: "Favoritos", addFavorite: "Favorito", chefRec: "Recomendado del chef",
    bestSeller: "Más vendido", new: "Nuevo", askAI: "Pregúntale a la IA",
    aiGreeting: "¡Hola! Soy tu asistente. Pregúntame por ingredientes, opciones veggie o qué pedir.",
    aiPlaceholder: "Escribe tu pregunta…", send: "Enviar", currency: "Moneda", language: "Idioma",
    priceReference: "Precio de referencia; el cobro es en",
    orderReceived: "¡Pedido recibido!", orderStatus: "Estado del pedido",
    statusReceived: "Recibido", statusPreparing: "En preparación", statusReady: "Listo",
    statusDelivered: "Entregado", backToMenu: "Volver al menú", accessibleMode: "Modo accesible",
    categories: "Categorías", close: "Cerrar", qty: "Cantidad", remove: "Quitar",
    confirmPay: "Confirmar y pagar", poweredBy: "Hecho con", tableOrder: "Pedido en mesa",
    thanks: "¡Gracias por tu pedido!",
  },
  en: {
    menu: "Menu", search: "Search", searchPlaceholder: "Search dishes…",
    filters: "Filters", allFilters: "All", vegetarian: "Vegetarian", vegan: "Vegan",
    glutenFree: "Gluten free", nutFree: "Nut free", spicy: "Spicy",
    allergens: "Allergens", contains: "Contains", includes: "Includes",
    addToCart: "Add", added: "Added", cart: "Cart", emptyCart: "Your cart is empty",
    yourOrder: "Your order", subtotal: "Subtotal", tip: "Tip", deliveryFee: "Delivery",
    total: "Total", orderType: "Order type", dineIn: "Dine-in", pickup: "Pickup",
    delivery: "Delivery", tableNumber: "Table", pickupTime: "Pickup time",
    address: "Address", name: "Name", phone: "Phone", notes: "Notes",
    notesPlaceholder: "e.g. no onion", paymentMethod: "Payment method", card: "Card",
    transfer: "Transfer", cash: "Cash", cod: "Pay on delivery",
    payNow: "Pay now", placeOrder: "Place order", soldOut: "Sold out",
    favorites: "Favorites", addFavorite: "Favorite", chefRec: "Chef's pick",
    bestSeller: "Best seller", new: "New", askAI: "Ask the AI",
    aiGreeting: "Hi! I'm your assistant. Ask me about ingredients, veggie options or what to order.",
    aiPlaceholder: "Type your question…", send: "Send", currency: "Currency", language: "Language",
    priceReference: "Reference price; charged in",
    orderReceived: "Order received!", orderStatus: "Order status",
    statusReceived: "Received", statusPreparing: "Preparing", statusReady: "Ready",
    statusDelivered: "Delivered", backToMenu: "Back to menu", accessibleMode: "Accessible mode",
    categories: "Categories", close: "Close", qty: "Qty", remove: "Remove",
    confirmPay: "Confirm & pay", poweredBy: "Made with", tableOrder: "Table order",
    thanks: "Thanks for your order!",
  },
  fr: {
    menu: "Menu", search: "Rechercher", searchPlaceholder: "Rechercher des plats…",
    filters: "Filtres", allFilters: "Tous", vegetarian: "Végétarien", vegan: "Végane",
    glutenFree: "Sans gluten", nutFree: "Sans fruits à coque", spicy: "Épicé",
    allergens: "Allergènes", contains: "Contient", includes: "Comprend",
    addToCart: "Ajouter", added: "Ajouté", cart: "Panier", emptyCart: "Votre panier est vide",
    yourOrder: "Votre commande", subtotal: "Sous-total", tip: "Pourboire", deliveryFee: "Livraison",
    total: "Total", orderType: "Type de commande", dineIn: "Sur place", pickup: "À emporter",
    delivery: "Livraison", tableNumber: "Table", pickupTime: "Heure de retrait",
    address: "Adresse", name: "Nom", phone: "Téléphone", notes: "Notes",
    notesPlaceholder: "ex. sans oignon", paymentMethod: "Paiement", card: "Carte",
    transfer: "Virement", cash: "Espèces", cod: "Paiement à la livraison",
    payNow: "Payer", placeOrder: "Commander", soldOut: "Épuisé",
    favorites: "Favoris", addFavorite: "Favori", chefRec: "Choix du chef",
    bestSeller: "Meilleure vente", new: "Nouveau", askAI: "Demander à l'IA",
    aiGreeting: "Bonjour ! Je suis votre assistant. Posez vos questions sur les ingrédients ou quoi commander.",
    aiPlaceholder: "Votre question…", send: "Envoyer", currency: "Devise", language: "Langue",
    priceReference: "Prix de référence ; facturé en",
    orderReceived: "Commande reçue !", orderStatus: "Statut de la commande",
    statusReceived: "Reçue", statusPreparing: "En préparation", statusReady: "Prête",
    statusDelivered: "Livrée", backToMenu: "Retour au menu", accessibleMode: "Mode accessible",
    categories: "Catégories", close: "Fermer", qty: "Qté", remove: "Retirer",
    confirmPay: "Confirmer et payer", poweredBy: "Fait avec", tableOrder: "Commande à table",
    thanks: "Merci pour votre commande !",
  },
  de: {
    menu: "Menü", search: "Suchen", searchPlaceholder: "Gerichte suchen…",
    filters: "Filter", allFilters: "Alle", vegetarian: "Vegetarisch", vegan: "Vegan",
    glutenFree: "Glutenfrei", nutFree: "Ohne Nüsse", spicy: "Scharf",
    allergens: "Allergene", contains: "Enthält", includes: "Beinhaltet",
    addToCart: "Hinzufügen", added: "Hinzugefügt", cart: "Warenkorb", emptyCart: "Dein Warenkorb ist leer",
    yourOrder: "Deine Bestellung", subtotal: "Zwischensumme", tip: "Trinkgeld", deliveryFee: "Lieferung",
    total: "Gesamt", orderType: "Bestellart", dineIn: "Vor Ort", pickup: "Abholung",
    delivery: "Lieferung", tableNumber: "Tisch", pickupTime: "Abholzeit",
    address: "Adresse", name: "Name", phone: "Telefon", notes: "Notizen",
    notesPlaceholder: "z. B. ohne Zwiebeln", paymentMethod: "Zahlungsart", card: "Karte",
    transfer: "Überweisung", cash: "Bar", cod: "Zahlung bei Lieferung",
    payNow: "Jetzt zahlen", placeOrder: "Bestellen", soldOut: "Ausverkauft",
    favorites: "Favoriten", addFavorite: "Favorit", chefRec: "Empfehlung des Küchenchefs",
    bestSeller: "Bestseller", new: "Neu", askAI: "Frag die KI",
    aiGreeting: "Hallo! Ich bin dein Assistent. Frag mich nach Zutaten, veggie-Optionen oder Empfehlungen.",
    aiPlaceholder: "Deine Frage…", send: "Senden", currency: "Währung", language: "Sprache",
    priceReference: "Referenzpreis; berechnet in",
    orderReceived: "Bestellung erhalten!", orderStatus: "Bestellstatus",
    statusReceived: "Erhalten", statusPreparing: "In Zubereitung", statusReady: "Fertig",
    statusDelivered: "Geliefert", backToMenu: "Zurück zum Menü", accessibleMode: "Barrierefrei",
    categories: "Kategorien", close: "Schließen", qty: "Anz.", remove: "Entfernen",
    confirmPay: "Bestätigen & zahlen", poweredBy: "Gemacht mit", tableOrder: "Tischbestellung",
    thanks: "Danke für deine Bestellung!",
  },
  pt: {
    menu: "Menu", search: "Buscar", searchPlaceholder: "Buscar pratos…",
    filters: "Filtros", allFilters: "Todos", vegetarian: "Vegetariano", vegan: "Vegano",
    glutenFree: "Sem glúten", nutFree: "Sem oleaginosas", spicy: "Picante",
    allergens: "Alérgenos", contains: "Contém", includes: "Inclui",
    addToCart: "Adicionar", added: "Adicionado", cart: "Carrinho", emptyCart: "Seu carrinho está vazio",
    yourOrder: "Seu pedido", subtotal: "Subtotal", tip: "Gorjeta", deliveryFee: "Entrega",
    total: "Total", orderType: "Tipo de pedido", dineIn: "No local", pickup: "Para retirar",
    delivery: "Entrega", tableNumber: "Mesa", pickupTime: "Hora de retirada",
    address: "Endereço", name: "Nome", phone: "Telefone", notes: "Observações",
    notesPlaceholder: "ex. sem cebola", paymentMethod: "Pagamento", card: "Cartão",
    transfer: "Transferência", cash: "Dinheiro", cod: "Pagar na entrega",
    payNow: "Pagar agora", placeOrder: "Fazer pedido", soldOut: "Esgotado",
    favorites: "Favoritos", addFavorite: "Favorito", chefRec: "Escolha do chef",
    bestSeller: "Mais vendido", new: "Novo", askAI: "Pergunte à IA",
    aiGreeting: "Olá! Sou seu assistente. Pergunte sobre ingredientes, opções veggie ou o que pedir.",
    aiPlaceholder: "Digite sua pergunta…", send: "Enviar", currency: "Moeda", language: "Idioma",
    priceReference: "Preço de referência; cobrado em",
    orderReceived: "Pedido recebido!", orderStatus: "Status do pedido",
    statusReceived: "Recebido", statusPreparing: "Em preparo", statusReady: "Pronto",
    statusDelivered: "Entregue", backToMenu: "Voltar ao menu", accessibleMode: "Modo acessível",
    categories: "Categorias", close: "Fechar", qty: "Qtd", remove: "Remover",
    confirmPay: "Confirmar e pagar", poweredBy: "Feito com", tableOrder: "Pedido na mesa",
    thanks: "Obrigado pelo seu pedido!",
  },
};

export function ui(locale: Locale) {
  return UI[locale] ?? UI.es;
}
