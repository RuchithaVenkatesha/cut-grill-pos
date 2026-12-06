const restaurantItems = [
  { id: "r1", name: "Grilled paneer", category: "Mains", price: 1250, stock: 20 },
  { id: "r2", name: "Garden salad", category: "Sides", price: 750, stock: 16 },
  { id: "r3", name: "Veggie burger", category: "Mains", price: 1050, stock: 24 },
  { id: "r4", name: "Chocolate brownie", category: "Desserts", price: 550, stock: 12 },
  { id: "r5", name: "Lemonade", category: "Beverages", price: 350, stock: 30 },
  { id: "r6", name: "House cocktail", category: "Bar", price: 1100, stock: 18, bar: true },
  { id: "r7", name: "Craft beer", category: "Bar", price: 650, stock: 24, bar: true },
];
const storeItems = [
  { id: "s1", name: "Apples · bag", category: "Produce", price: 450, stock: 30 },
  { id: "s2", name: "Whole milk · 1 L", category: "Dairy", price: 325, stock: 24 },
  { id: "s3", name: "Sourdough loaf", category: "Bakery", price: 550, stock: 16 },
  { id: "s4", name: "Basmati rice · 1 kg", category: "Pantry", price: 600, stock: 35 },
  { id: "s5", name: "Free-range eggs · 6", category: "Dairy", price: 425, stock: 18 },
  { id: "s6", name: "Sparkling water", category: "Beverages", price: 175, stock: 40 },
];

export function createDemo(business, includeBar = false) {
  return {
    business, includeBar: business === "restaurant" && includeBar,
    name: business === "restaurant" ? "Your restaurant" : "Your grocery store",
    currency: "USD", items: (business === "restaurant" ? restaurantItems : storeItems).map((item) => ({ ...item })),
    tables: business === "restaurant" ? ["Table 1", "Table 2", "Table 3", "Table 4"] : [],
    current: business === "restaurant" ? "Table 1" : "Counter",
    orders: {}, tickets: [], nextTicket: 1, nextProduct: 1, receipts: 0, lastReceipt: null, error: "", notice: "",
  };
}

export function visibleItems(state) {
  return state.items.filter((item) => !item.bar || state.includeBar);
}

export function orderLines(state) {
  const order = state.orders[state.current];
  if (order?.ticketId) return state.tickets.find((ticket) => ticket.id === order.ticketId)?.lines || [];
  return Object.entries(order?.quantities || {}).map(([id, quantity]) => ({ ...state.items.find((item) => item.id === id), quantity }));
}

export function orderTotal(lines) {
  return lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
}

function validateStock(state, lines) {
  return lines.some((line) => !state.items.some((item) => item.id === line.id && item.stock >= line.quantity));
}

function deductStock(items, lines) {
  return items.map((item) => ({ ...item, stock: item.stock - (lines.find((line) => line.id === item.id)?.quantity || 0) }));
}

function validProduct(product) {
  return product.name?.trim() && product.category?.trim() && Number.isSafeInteger(product.price) && product.price >= 0 && product.price <= 100000000 && Number.isSafeInteger(product.stock) && product.stock >= 0 && product.stock <= 1000000;
}

export function demoReducer(previous, action) {
  const state = { ...previous, error: "", notice: "" };
  const fail = (error) => ({ ...previous, error, notice: "" });
  const currentOrder = state.orders[state.current];
  switch (action.type) {
    case "RESET": return createDemo(state.business, state.includeBar);
    case "SELECT_TABLE":
      return state.tables.includes(action.table) ? { ...state, current: action.table } : previous;
    case "ADD_TABLE": {
      const table = action.name.trim();
      if (!table || table.length > 40) return fail("Enter a table name of 1–40 characters.");
      if (state.tables.some((name) => name.toLowerCase() === table.toLowerCase())) return fail("That table name is already in use.");
      return { ...state, tables: [...state.tables, table], current: table, notice: `${table} added.` };
    }
    case "REMOVE_TABLE": {
      if (state.tables.length <= 1) return fail("Keep at least one table in the demo.");
      if (Object.values(currentOrder?.quantities || {}).some((quantity) => quantity > 0)) return fail("Complete or clear the table’s order before removing it.");
      const tables = state.tables.filter((table) => table !== state.current);
      return { ...state, tables, current: tables[0], notice: "Table removed." };
    }
    case "QUANTITY": {
      if (currentOrder?.ticketId) return fail("This order is already in the kitchen. Complete checkout to start a new order.");
      const item = visibleItems(state).find((product) => product.id === action.id);
      if (!item || ![1, -1].includes(action.delta)) return previous;
      const quantities = { ...currentOrder?.quantities };
      const quantity = (quantities[item.id] || 0) + action.delta;
      if (quantity > item.stock) return fail(`Only ${item.stock} ${item.name} available.`);
      if (quantity <= 0) delete quantities[item.id];
      else quantities[item.id] = quantity;
      return { ...state, orders: { ...state.orders, [state.current]: { quantities } }, lastReceipt: null };
    }
    case "CLEAR_ORDER": {
      if (currentOrder?.ticketId) return fail("A sent kitchen order cannot be cleared in this demo. Complete its checkout.");
      const orders = { ...state.orders };
      delete orders[state.current];
      return { ...state, orders };
    }
    case "SEND_KITCHEN": {
      if (state.business !== "restaurant" || currentOrder?.ticketId) return previous;
      const lines = orderLines(state);
      if (!lines.length) return fail("Add at least one item to the order.");
      if (validateStock(state, lines)) return fail("Stock has changed. Reduce the unavailable quantities before sending.");
      const ticket = { id: `ticket-${state.nextTicket}`, table: state.current, lines, total: orderTotal(lines), status: "New", paid: false };
      return { ...state, items: deductStock(state.items, lines), tickets: [...state.tickets, ticket], nextTicket: state.nextTicket + 1, orders: { ...state.orders, [state.current]: { ...currentOrder, ticketId: ticket.id } }, notice: `Order sent to the kitchen for ${state.current}.` };
    }
    case "ADVANCE_TICKET":
      return { ...state, tickets: state.tickets.map((ticket) => ticket.id === action.id ? { ...ticket, status: ticket.status === "New" ? "Preparing" : "Ready" } : ticket), notice: "Kitchen ticket updated." };
    case "CHECKOUT": {
      const lines = orderLines(state);
      if (!lines.length) return fail("Add at least one item before checkout.");
      if (!["Cash", "Card"].includes(action.method)) return fail("Select a payment method.");
      if (state.business === "restaurant" && !currentOrder?.ticketId) return fail("Send this order to the kitchen before checkout.");
      if (!currentOrder?.ticketId && validateStock(state, lines)) return fail("Stock has changed. Reduce the unavailable quantities before checkout.");
      const orders = { ...state.orders };
      delete orders[state.current];
      return { ...state, orders, items: currentOrder?.ticketId ? state.items : deductStock(state.items, lines), tickets: state.tickets.map((ticket) => ticket.id === currentOrder?.ticketId ? { ...ticket, paid: true } : ticket), receipts: state.receipts + 1, lastReceipt: { number: state.receipts + 1, lines, total: orderTotal(lines), method: action.method, table: state.current, currency: state.currency }, notice: "Sample checkout complete. No payment was charged." };
    }
    case "SAVE_PRODUCT": {
      if (!validProduct(action.product)) return fail("Use a name, category, a valid non-negative price, and a whole stock quantity.");
      const product = { ...action.product, name: action.product.name.trim(), category: action.product.category.trim() };
      return { ...state, items: state.items.map((item) => item.id === action.id ? { ...item, ...product } : item), notice: `${product.name} updated.` };
    }
    case "ADD_PRODUCT": {
      if (!validProduct(action.product)) return fail("Use a name, category, a valid non-negative price, and a whole stock quantity.");
      const product = { ...action.product, id: `custom-${state.nextProduct}`, name: action.product.name.trim(), category: action.product.category.trim() };
      return { ...state, items: [...state.items, product], nextProduct: state.nextProduct + 1, notice: `${product.name} added to your catalog.` };
    }
    case "CUSTOMIZE": {
      if (!action.name.trim() || action.name.trim().length > 60 || !["USD", "INR", "GBP", "EUR"].includes(action.currency)) return fail("Enter a business name and choose a currency.");
      return { ...state, name: action.name.trim(), currency: action.currency, notice: "Demo customization saved. Currency changes the display; sample amounts stay the same." };
    }
    case "TOGGLE_BAR": {
      const barIds = state.items.filter((item) => item.bar).map((item) => item.id);
      if (!action.enabled && Object.values(state.orders).some((order) => barIds.some((id) => order.quantities?.[id] > 0))) return fail("Complete or remove drinks from open orders before turning off the bar.");
      return { ...state, includeBar: state.business === "restaurant" && action.enabled };
    }
    default: return previous;
  }
}
