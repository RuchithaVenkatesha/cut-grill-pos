export const PICKUP_CART = "Pickup cart";
export const starterTables = Array.from({ length: 8 }, (_, index) => `Table ${index + 1}`);
export const starterTableDetails = Object.fromEntries(starterTables.map((name, index) => [name, { seats: [2, 4, 2, 4, 4, 6, 2, 6][index], shape: ["round", "square", "round", "square", "square", "rectangle", "round", "rectangle"][index] }]));
export const tableStatusLabels = { available: "Available", ordering: "Order open", kitchen: "In kitchen", ready: "Ready to serve" };

export function tableStatus(state, table) {
  const order = state.orders[table];
  if (!order || !Object.values(order.quantities || {}).some((quantity) => quantity > 0)) return "available";
  if (!order.ticketId) return "ordering";
  const ticket = state.tickets.find((entry) => entry.id === order.ticketId);
  return ticket?.status === "Ready" ? "ready" : "kitchen";
}

export function pendingPickups(state) {
  return Object.entries(state.orders).flatMap(([key, order]) => {
    const ticket = state.tickets.find((entry) => entry.id === order.ticketId && entry.kind === "pickup");
    return ticket ? [{ key, ...ticket }] : [];
  });
}
