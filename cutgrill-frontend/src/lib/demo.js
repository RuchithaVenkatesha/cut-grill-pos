import { restaurantItems, storeItems, catalogPhotos } from "./catalog.js";
import { PICKUP_CART, starterTables, starterTableDetails } from "./dining.js";

export function createDemo(business, includeBar = false) {
  return {
    business, includeBar: business === "restaurant" && includeBar,
    name: business === "restaurant" ? "Your restaurant" : "Your grocery store",
    currency: "USD", paymentMethod: "Card", items: (business === "restaurant" ? restaurantItems : storeItems).map((item) => ({ ...item, photo: item.id, active: true })),
    tables: business === "restaurant" ? [...starterTables] : [],
    tableDetails: business === "restaurant" ? structuredClone(starterTableDetails) : {},
    barSettings: { name: "The Bar", seats: 6 },
    current: business === "restaurant" ? null : "Counter",
    orders: {}, tickets: [], nextTicket: 1, nextProduct: 1, nextPickup: 1, lastPickup: null, receipts: 0, lastReceipt: null, error: "", notice: "",
  };
}

export function visibleItems(state) {
  return state.items.filter((item) => item.active !== false && (!item.bar || state.includeBar));
}

export function orderLines(state, orderKey = state.current) {
  const order = state.orders[orderKey];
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
  const orderKey = action.orderKey || state.current;
  const currentOrder = state.orders[orderKey];
  switch (action.type) {
    case "RESET": return createDemo(state.business, state.includeBar);
    case "PAYMENT_METHOD":
      return ["Cash", "Card"].includes(action.method) ? { ...state, paymentMethod: action.method } : previous;
    case "SELECT_TABLE":
      return state.tables.includes(action.table) ? { ...state, current: action.table } : previous;
    case "SELECT_PICKUP":
      return state.orders[action.key]?.ticketId && state.tickets.some((ticket) => ticket.id === state.orders[action.key].ticketId && ticket.kind === "pickup") ? { ...state, current: action.key } : previous;
    case "ADD_TABLE": {
      const table = action.name.trim();
      if (!table || table.length > 40) return fail("Enter a table name of 1–40 characters.");
      if (/^pickup\b/i.test(table)) return fail("Choose a dining table name that does not begin with Pickup.");
      if (state.tables.some((name) => name.toLowerCase() === table.toLowerCase())) return fail("That table name is already in use.");
      const seats = action.seats ?? 4, shape = action.shape || "square";
      if (![2, 4, 6, 8].includes(seats) || !["round", "square", "rectangle"].includes(shape)) return fail("Choose a valid table shape and seat count.");
      return { ...state, tables: [...state.tables, table], tableDetails: { ...state.tableDetails, [table]: { seats, shape } }, current: table, notice: `${table} added.` };
    }
    case "REMOVE_TABLE": {
      if (state.tables.length <= 1) return fail("Keep at least one table in the demo.");
      const target = action.table || state.current;
      if (!state.tables.includes(target)) return fail("Select a dining table first.");
      if (Object.values(state.orders[target]?.quantities || {}).some((quantity) => quantity > 0)) return fail("Complete or clear the table’s order before removing it.");
      const tables = state.tables.filter((table) => table !== target);
      const details = { ...state.tableDetails }; delete details[target];
      return { ...state, tables, tableDetails: details, current: state.current === target ? null : state.current, notice: "Table removed." };
    }
    case "UPDATE_TABLE": {
      if (!state.tables.includes(action.table) || ![2, 4, 6, 8].includes(action.seats) || !["round", "square", "rectangle"].includes(action.shape)) return fail("Select a valid table shape and seat count.");
      return { ...state, tableDetails: { ...state.tableDetails, [action.table]: { seats: action.seats, shape: action.shape } }, notice: "Dining room layout saved." };
    }
    case "MOVE_TABLE": {
      const index = state.tables.indexOf(action.table);
      if (index < 0 || ![-1, 1].includes(action.offset)) return previous;
      const target = index + action.offset;
      if (target < 0 || target >= state.tables.length) return previous;
      const tables = [...state.tables]; [tables[index], tables[target]] = [tables[target], tables[index]];
      return { ...state, tables, notice: "Table position updated." };
    }
    case "QUANTITY": {
      if (state.lastReceipt?.tipStatus === "pending") return fail("Choose a tip or No tip to finish the previous checkout.");
      if (state.business === "restaurant" && !state.tables.includes(orderKey) && orderKey !== PICKUP_CART) return fail("Choose a dining table before adding dishes.");
      if (currentOrder?.ticketId) return fail("This order is already in the kitchen. Complete checkout to start a new order.");
      const item = visibleItems(state).find((product) => product.id === action.id);
      if (!item || ![1, -1].includes(action.delta)) return previous;
      const quantities = { ...currentOrder?.quantities };
      const quantity = (quantities[item.id] || 0) + action.delta;
      if (quantity > item.stock) return fail(`Only ${item.stock} ${item.name} available.`);
      if (quantity <= 0) delete quantities[item.id];
      else quantities[item.id] = quantity;
      return { ...state, orders: { ...state.orders, [orderKey]: { quantities } }, lastReceipt: orderKey === PICKUP_CART ? state.lastReceipt : null, lastPickup: orderKey === PICKUP_CART ? null : state.lastPickup };
    }
    case "CLEAR_ORDER": {
      if (currentOrder?.ticketId) return fail("A sent kitchen order cannot be cleared in this demo. Complete its checkout.");
      const orders = { ...state.orders };
      delete orders[orderKey];
      return { ...state, orders };
    }
    case "SEND_KITCHEN": {
      if (state.business !== "restaurant" || !state.tables.includes(orderKey) || currentOrder?.ticketId) return previous;
      const lines = orderLines(state, orderKey);
      if (!lines.length) return fail("Add at least one item to the order.");
      if (validateStock(state, lines)) return fail("Stock has changed. Reduce the unavailable quantities before sending.");
      const ticket = { id: `ticket-${state.nextTicket}`, table: orderKey, kind: "dine-in", lines, total: orderTotal(lines), status: "New", paid: false };
      return { ...state, items: deductStock(state.items, lines), tickets: [...state.tickets, ticket], nextTicket: state.nextTicket + 1, orders: { ...state.orders, [orderKey]: { ...currentOrder, ticketId: ticket.id } }, notice: `Order sent to the kitchen for ${orderKey}.` };
    }
    case "SUBMIT_PICKUP": {
      if (state.business !== "restaurant") return previous;
      if (state.lastReceipt?.tipStatus === "pending") return fail("Finish the current checkout first.");
      const name = String(action.name || "").trim(), phone = String(action.phone || "").trim();
      if (!name || name.length > 60) return fail("Enter a pickup name of 1–60 characters.");
      if (phone && (phone.replace(/\D/g, "").length < 7 || phone.length > 30 || !/^[+\d()\s.-]+$/.test(phone))) return fail("Enter a valid phone number or leave it blank in the demo.");
      if (![15, 30, 45, 60].includes(action.minutes)) return fail("Choose a pickup time.");
      const lines = orderLines(state, PICKUP_CART);
      if (!lines.length) return fail("Add a dish to your pickup order first.");
      if (validateStock(state, lines)) return fail("Availability changed. Adjust unavailable quantities before placing the order.");
      const reference = `Pickup #${String(state.nextPickup).padStart(3, "0")}`;
      const customer = { name, phone, minutes: action.minutes };
      const ticket = { id: `ticket-${state.nextTicket}`, table: reference, kind: "pickup", customer, lines, total: orderTotal(lines), status: "New", paid: false };
      const orders = { ...state.orders, [reference]: { ...state.orders[PICKUP_CART], ticketId: ticket.id } }; delete orders[PICKUP_CART];
      return { ...state, orders, items: deductStock(state.items, lines), tickets: [...state.tickets, ticket], nextTicket: state.nextTicket + 1, nextPickup: state.nextPickup + 1, lastPickup: { reference, customer, lines, total: ticket.total, currency: state.currency }, notice: "Pickup order placed and sent to the kitchen." };
    }
    case "CLEAR_PICKUP_CONFIRMATION": return { ...state, lastPickup: null };
    case "ADVANCE_TICKET":
      return { ...state, tickets: state.tickets.map((ticket) => ticket.id === action.id ? { ...ticket, status: ticket.status === "New" ? "Preparing" : "Ready" } : ticket), notice: "Kitchen ticket updated." };
    case "CHECKOUT": {
      if (state.lastReceipt?.tipStatus === "pending") return fail("Finish the previous tip choice first.");
      const lines = orderLines(state, orderKey);
      if (!lines.length) return fail("Add at least one item before checkout.");
      const method = action.method || state.paymentMethod;
      if (!["Cash", "Card"].includes(method)) return fail("Select a payment method.");
      if (state.business === "restaurant" && !currentOrder?.ticketId) return fail("Send this order to the kitchen before checkout.");
      if (!currentOrder?.ticketId && validateStock(state, lines)) return fail("Stock has changed. Reduce the unavailable quantities before checkout.");
      const orders = { ...state.orders };
      delete orders[orderKey];
      const subtotal = orderTotal(lines);
      return { ...state, orders, items: currentOrder?.ticketId ? state.items : deductStock(state.items, lines), tickets: state.tickets.map((ticket) => ticket.id === currentOrder?.ticketId ? { ...ticket, paid: true } : ticket), receipts: state.receipts + 1, lastReceipt: { number: state.receipts + 1, lines, subtotal, total: subtotal, tip: 0, tipStatus: "pending", method, table: orderKey, currency: state.currency }, notice: "Sample payment complete. Choose an optional tip to finish." };
    }
    case "SAVE_TIP": {
      const receipt = state.lastReceipt;
      if (!receipt || receipt.number !== action.receiptNumber || receipt.tipStatus !== "pending") return fail("This receipt’s tip choice is already complete.");
      if (!Number.isSafeInteger(action.amount) || action.amount < 0 || action.amount > 100000000) return fail("Enter a valid non-negative tip amount.");
      return { ...state, lastReceipt: { ...receipt, tip: action.amount, total: receipt.subtotal + action.amount, tipStatus: "complete" }, notice: action.amount ? "Thank you! Your sample receipt includes the tip. No real payment was charged." : "Checkout complete without a tip. No real payment was charged." };
    }
    case "SAVE_PRODUCT": {
      if (!validProduct(action.product)) return fail("Use a name, category, a valid non-negative price, and a whole stock quantity.");
      const product = { ...action.product, name: action.product.name.trim(), category: action.product.category.trim() };
      if (product.photo && !catalogPhotos[product.photo]) return fail("Choose a picture from the sample catalog.");
      return { ...state, items: state.items.map((item) => item.id === action.id ? { ...item, ...product } : item), notice: `${product.name} updated.` };
    }
    case "ADD_PRODUCT": {
      if (!validProduct(action.product)) return fail("Use a name, category, a valid non-negative price, and a whole stock quantity.");
      if (action.product.photo && !catalogPhotos[action.product.photo]) return fail("Choose a picture from the sample catalog.");
      const product = { ...action.product, id: `custom-${state.nextProduct}`, name: action.product.name.trim(), category: action.product.category.trim(), active: true, photo: action.product.photo || (state.business === "restaurant" ? "r1" : "s1") };
      return { ...state, items: [...state.items, product], nextProduct: state.nextProduct + 1, notice: `${product.name} added to your catalog.` };
    }
    case "REMOVE_PRODUCT": {
      const item = state.items.find((product) => product.id === action.id);
      if (!item) return previous;
      if (Object.values(state.orders).some((order) => order.quantities?.[item.id] > 0)) return fail("Complete or clear open orders containing this item before removing it.");
      return { ...state, items: state.items.map((product) => product.id === item.id ? { ...product, active: false } : product), notice: `${item.name} removed. You can restore it from Removed items.` };
    }
    case "RESTORE_PRODUCT":
      return { ...state, items: state.items.map((product) => product.id === action.id ? { ...product, active: true } : product), notice: "Item restored to the catalog." };
    case "CUSTOMIZE": {
      if (!action.name.trim() || action.name.trim().length > 60 || !["USD", "INR", "GBP", "EUR"].includes(action.currency)) return fail("Enter a business name and choose a currency.");
      return { ...state, name: action.name.trim(), currency: action.currency, notice: "Demo customization saved. Currency changes the display; sample amounts stay the same." };
    }
    case "TOGGLE_BAR": {
      const barIds = state.items.filter((item) => item.bar).map((item) => item.id);
      if (!action.enabled && Object.values(state.orders).some((order) => barIds.some((id) => order.quantities?.[id] > 0))) return fail("Complete or remove drinks from open orders before turning off the bar.");
      return { ...state, includeBar: state.business === "restaurant" && action.enabled };
    }
    case "SAVE_BAR_SETUP": {
      const name = String(action.name || "").trim();
      if (!name || name.length > 40 || !Number.isInteger(action.seats) || action.seats < 2 || action.seats > 16) return fail("Use a bar name of 1–40 characters and 2–16 seats.");
      const updated = demoReducer(previous, { type: "TOGGLE_BAR", enabled: action.enabled });
      if (updated.error) return updated;
      return { ...updated, barSettings: { name, seats: action.seats }, notice: action.enabled ? "Bar setup saved. Drinks are now in the menu and inventory." : "Bar service turned off." };
    }
    default: return previous;
  }
}
