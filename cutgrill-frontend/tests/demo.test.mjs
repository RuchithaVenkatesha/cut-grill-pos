import test from "node:test";
import assert from "node:assert/strict";
import { createDemo, demoReducer, orderLines, orderTotal, visibleItems } from "../src/lib/demo.js";

test("store checkout totals cents accurately, reduces stock once, and keeps a receipt", () => {
  let state = createDemo("store");
  state = demoReducer(state, { type: "QUANTITY", id: "s2", delta: 1 });
  state = demoReducer(state, { type: "QUANTITY", id: "s2", delta: 1 });
  state = demoReducer(state, { type: "QUANTITY", id: "s6", delta: 1 });
  assert.equal(orderTotal(orderLines(state)), 825);
  state = demoReducer(state, { type: "CHECKOUT", method: "Cash" });
  assert.equal(state.lastReceipt.total, 825);
  assert.equal(state.items.find((item) => item.id === "s2").stock, 22);
  const repeated = demoReducer(state, { type: "CHECKOUT", method: "Cash" });
  assert.equal(repeated.receipts, 1);
  assert.deepEqual(repeated.items, state.items);
});

test("restaurant reserves stock on send and checkout does not deduct it again", () => {
  let state = createDemo("restaurant");
  state = demoReducer(state, { type: "QUANTITY", id: "r1", delta: 1 });
  state = demoReducer(state, { type: "SEND_KITCHEN" });
  assert.equal(state.items.find((item) => item.id === "r1").stock, 19);
  assert.equal(state.tickets[0].status, "New");
  state = demoReducer(state, { type: "ADVANCE_TICKET", id: "ticket-1" });
  state = demoReducer(state, { type: "ADVANCE_TICKET", id: "ticket-1" });
  assert.equal(state.tickets[0].status, "Ready");
  state = demoReducer(state, { type: "CHECKOUT", method: "Card" });
  assert.equal(state.items.find((item) => item.id === "r1").stock, 19);
  assert.equal(state.tickets[0].paid, true);
});

test("a competing table cannot send stock reserved by another table", () => {
  let state = createDemo("restaurant");
  state = demoReducer(state, { type: "SAVE_PRODUCT", id: "r1", product: { name: "Last dish", category: "Mains", price: 1000, stock: 1 } });
  state = demoReducer(state, { type: "QUANTITY", id: "r1", delta: 1 });
  state = demoReducer(state, { type: "SELECT_TABLE", table: "Table 2" });
  state = demoReducer(state, { type: "QUANTITY", id: "r1", delta: 1 });
  state = demoReducer(state, { type: "SEND_KITCHEN" });
  state = demoReducer(state, { type: "SELECT_TABLE", table: "Table 1" });
  state = demoReducer(state, { type: "SEND_KITCHEN" });
  assert.match(state.error, /Stock has changed/);
  assert.equal(state.tickets.length, 1);
  assert.equal(state.items.find((item) => item.id === "r1").stock, 0);
});

test("sent orders retain their price after catalog edits and cannot be changed or cleared", () => {
  let state = createDemo("restaurant");
  state = demoReducer(state, { type: "QUANTITY", id: "r1", delta: 1 });
  state = demoReducer(state, { type: "SEND_KITCHEN" });
  state = demoReducer(state, { type: "SAVE_PRODUCT", id: "r1", product: { name: "Renamed dish", category: "Mains", price: 5000, stock: 19 } });
  state = demoReducer(state, { type: "QUANTITY", id: "r1", delta: 1 });
  assert.equal(orderTotal(orderLines(state)), 1250);
  assert.equal(orderLines(state)[0].name, "Grilled paneer");
  state = demoReducer(state, { type: "CLEAR_ORDER" });
  assert.equal(orderLines(state).length, 1);
  state = demoReducer(state, { type: "CHECKOUT", method: "Cash" });
  assert.equal(state.lastReceipt.total, 1250);
});

test("bar is optional and cannot be hidden while drinks are in an open order", () => {
  let state = createDemo("restaurant");
  assert.ok(visibleItems(state).every((item) => !item.bar));
  state = demoReducer(state, { type: "TOGGLE_BAR", enabled: true });
  state = demoReducer(state, { type: "QUANTITY", id: "r6", delta: 1 });
  state = demoReducer(state, { type: "TOGGLE_BAR", enabled: false });
  assert.equal(state.includeBar, true);
  assert.match(state.error, /open orders/);
  state = demoReducer(state, { type: "CLEAR_ORDER" });
  state = demoReducer(state, { type: "TOGGLE_BAR", enabled: false });
  assert.equal(state.includeBar, false);
});

test("table customization rejects duplicates and protects tables with orders", () => {
  let state = createDemo("restaurant");
  state = demoReducer(state, { type: "ADD_TABLE", name: "Patio 1" });
  assert.equal(state.current, "Patio 1");
  state = demoReducer(state, { type: "ADD_TABLE", name: "patio 1" });
  assert.equal(state.tables.length, 5);
  state = demoReducer(state, { type: "QUANTITY", id: "r1", delta: 1 });
  state = demoReducer(state, { type: "REMOVE_TABLE" });
  assert.equal(state.tables.length, 5);
  state = demoReducer(state, { type: "CLEAR_ORDER" });
  state = demoReducer(state, { type: "REMOVE_TABLE" });
  assert.equal(state.tables.length, 4);
});

test("invalid catalog edits cannot introduce negative prices or fractional stock", () => {
  let state = createDemo("store");
  const original = structuredClone(state.items);
  for (const product of [{ name: "Bad", category: "Test", price: -1, stock: 4 }, { name: "Bad", category: "Test", price: 100, stock: 0.5 }]) {
    state = demoReducer(state, { type: "SAVE_PRODUCT", id: "s1", product });
    assert.deepEqual(state.items, original);
    assert.ok(state.error);
  }
  state = demoReducer(state, { type: "ADD_PRODUCT", product: { name: "Spice jar", category: "Spices", price: 299, stock: 8 } });
  assert.equal(visibleItems(state).at(-1).name, "Spice jar");
});

test("reset restores sample stock and removes demo orders and receipts", () => {
  let state = createDemo("store");
  state = demoReducer(state, { type: "QUANTITY", id: "s1", delta: 1 });
  state = demoReducer(state, { type: "CHECKOUT", method: "Card" });
  state = demoReducer(state, { type: "CUSTOMIZE", name: "Corner shop", currency: "INR" });
  state = demoReducer(state, { type: "RESET" });
  assert.deepEqual(state, createDemo("store"));
});
