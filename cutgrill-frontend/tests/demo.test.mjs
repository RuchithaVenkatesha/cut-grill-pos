import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createDemo, demoReducer, orderLines, orderTotal, visibleItems } from "../src/lib/demo.js";
import { catalogPhotos } from "../src/lib/catalog.js";
import { presetThemes, contrastRatio, validatePersonalTheme, themeVariables, readThemePreferences } from "../src/lib/themes.js";
import { PICKUP_CART, tableStatus, pendingPickups } from "../src/lib/dining.js";

const seatedRestaurant = () => demoReducer(createDemo("restaurant"), { type: "SELECT_TABLE", table: "Table 1" });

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
  let state = seatedRestaurant();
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
  let state = seatedRestaurant();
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
  let state = seatedRestaurant();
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
  let state = seatedRestaurant();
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
  let state = seatedRestaurant();
  state = demoReducer(state, { type: "ADD_TABLE", name: "Patio 1" });
  assert.equal(state.current, "Patio 1");
  state = demoReducer(state, { type: "ADD_TABLE", name: "patio 1" });
  assert.equal(state.tables.length, 9);
  state = demoReducer(state, { type: "QUANTITY", id: "r1", delta: 1 });
  state = demoReducer(state, { type: "REMOVE_TABLE" });
  assert.equal(state.tables.length, 9);
  state = demoReducer(state, { type: "CLEAR_ORDER" });
  state = demoReducer(state, { type: "REMOVE_TABLE" });
  assert.equal(state.tables.length, 8);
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

test("card is the default and a tip is requested only after successful payment", () => {
  let state = createDemo("store");
  assert.equal(state.paymentMethod, "Card");
  assert.equal(state.lastReceipt, null);
  state = demoReducer(state, { type: "CHECKOUT" });
  assert.equal(state.lastReceipt, null);
  state = demoReducer(state, { type: "QUANTITY", id: "s2", delta: 1 });
  state = demoReducer(state, { type: "CHECKOUT" });
  assert.equal(state.lastReceipt.method, "Card");
  assert.equal(state.lastReceipt.tipStatus, "pending");
  assert.equal(state.lastReceipt.total, 325);
  const waiting = demoReducer(state, { type: "QUANTITY", id: "s1", delta: 1 });
  assert.equal(orderLines(waiting).length, 0);
  assert.equal(waiting.lastReceipt.number, 1);
});

test("tip confirmation adds cents once without changing stock or allowing repeated tips", () => {
  let state = createDemo("store");
  state = demoReducer(state, { type: "QUANTITY", id: "s1", delta: 1 });
  state = demoReducer(state, { type: "CHECKOUT" });
  const stockAfterPayment = state.items.find((item) => item.id === "s1").stock;
  state = demoReducer(state, { type: "SAVE_TIP", receiptNumber: 1, amount: -20 });
  assert.equal(state.lastReceipt.tipStatus, "pending");
  state = demoReducer(state, { type: "SAVE_TIP", receiptNumber: 1, amount: 68 });
  assert.equal(state.lastReceipt.total, 518);
  assert.equal(state.lastReceipt.tip, 68);
  assert.equal(state.lastReceipt.tipStatus, "complete");
  state = demoReducer(state, { type: "SAVE_TIP", receiptNumber: 1, amount: 100 });
  assert.equal(state.lastReceipt.total, 518);
  assert.equal(state.items.find((item) => item.id === "s1").stock, stockAfterPayment);
});

test("no-tip checkout keeps the paid amount and permits the next sale", () => {
  let state = createDemo("store");
  state = demoReducer(state, { type: "PAYMENT_METHOD", method: "Cash" });
  state = demoReducer(state, { type: "QUANTITY", id: "s1", delta: 1 });
  state = demoReducer(state, { type: "CHECKOUT" });
  state = demoReducer(state, { type: "SAVE_TIP", receiptNumber: 1, amount: 0 });
  assert.equal(state.lastReceipt.method, "Cash");
  assert.equal(state.lastReceipt.total, 450);
  state = demoReducer(state, { type: "QUANTITY", id: "s2", delta: 1 });
  assert.equal(orderLines(state).length, 1);
});

test("catalog removal is reversible and cannot orphan an open order", () => {
  let state = createDemo("store");
  state = demoReducer(state, { type: "QUANTITY", id: "s1", delta: 1 });
  state = demoReducer(state, { type: "REMOVE_PRODUCT", id: "s1" });
  assert.ok(visibleItems(state).some((item) => item.id === "s1"));
  state = demoReducer(state, { type: "CLEAR_ORDER" });
  state = demoReducer(state, { type: "REMOVE_PRODUCT", id: "s1" });
  assert.ok(!visibleItems(state).some((item) => item.id === "s1"));
  state = demoReducer(state, { type: "QUANTITY", id: "s1", delta: 1 });
  assert.equal(orderLines(state).length, 0);
  state = demoReducer(state, { type: "RESTORE_PRODUCT", id: "s1" });
  assert.equal(visibleItems(state).length, 36);
});

test("saved prices update draft totals and picture selections reflect saved catalog data", () => {
  let state = createDemo("store");
  state = demoReducer(state, { type: "QUANTITY", id: "s1", delta: 1 });
  assert.equal(orderTotal(orderLines(state)), 450);
  state = demoReducer(state, { type: "SAVE_PRODUCT", id: "s1", product: { name: "Green apples", category: "Produce", price: 525, stock: 30, photo: "s1" } });
  assert.equal(orderTotal(orderLines(state)), 525);
  assert.equal(orderLines(state)[0].name, "Green apples");
  assert.equal(visibleItems(state)[0].photo, "s1");
});

test("both seeded catalogs have mapped sample pictures and grocery has thirty-six ordinary items", () => {
  const store = createDemo("store");
  assert.equal(visibleItems(store).length, 36);
  for (const business of ["store", "restaurant"]) {
    for (const item of visibleItems(createDemo(business, true))) {
      assert.equal(catalogPhotos[item.photo].business, business);
      assert.ok(existsSync(new URL("../public" + catalogPhotos[item.photo].atlas, import.meta.url)), item.name + " photo file exists");
    }
  }
});

test("all five themes have readable surfaces and buttons, including dark mode", () => {
  assert.equal(presetThemes.length, 5);
  for (const theme of presetThemes) {
    assert.equal(validatePersonalTheme(theme), "");
    const variables = themeVariables(theme);
    assert.ok(contrastRatio(theme.colors.accent, variables["--demo-accent-text"]) >= 4.5);
    assert.ok(contrastRatio(theme.colors.surface, variables["--demo-muted"]) >= 4.5);
  }
  assert.ok(validatePersonalTheme({ name: "Invisible", colors: { background: "#ffffff", surface: "#ffffff", text: "#eeeeee", accent: "#888888" } }));
});

test("personal themes restore from storage and malformed preferences fall back safely", () => {
  const personal = { ...presetThemes[1], id: "personal", name: "My shop" };
  assert.deepEqual(readThemePreferences({ getItem: () => JSON.stringify({ selected: "personal", personal }) }), { selected: "personal", personal });
  assert.deepEqual(readThemePreferences({ getItem: () => "broken JSON" }), { selected: "classic", personal: null });
  assert.deepEqual(readThemePreferences(null), { selected: "classic", personal: null });
});

test("dining room requires a table choice and status follows the kitchen and payment", () => {
  let state = createDemo("restaurant");
  assert.equal(state.current, null);
  state = demoReducer(state, { type: "QUANTITY", id: "r1", delta: 1 });
  assert.match(state.error, /Choose a dining table/);
  state = demoReducer(state, { type: "SELECT_TABLE", table: "Table 1" });
  assert.equal(tableStatus(state, "Table 1"), "available");
  state = demoReducer(state, { type: "QUANTITY", id: "r1", delta: 1 });
  assert.equal(tableStatus(state, "Table 1"), "ordering");
  state = demoReducer(state, { type: "SEND_KITCHEN" });
  assert.equal(tableStatus(state, "Table 1"), "kitchen");
  state = demoReducer(state, { type: "ADVANCE_TICKET", id: "ticket-1" });
  state = demoReducer(state, { type: "ADVANCE_TICKET", id: "ticket-1" });
  assert.equal(tableStatus(state, "Table 1"), "ready");
  state = demoReducer(state, { type: "CHECKOUT" });
  state = demoReducer(state, { type: "SAVE_TIP", receiptNumber: 1, amount: 0 });
  assert.equal(tableStatus(state, "Table 1"), "available");
});

test("floor layout edits keep the table order and reject reserved pickup names", () => {
  let state = seatedRestaurant();
  state = demoReducer(state, { type: "QUANTITY", id: "r1", delta: 1 });
  state = demoReducer(state, { type: "UPDATE_TABLE", table: "Table 1", shape: "rectangle", seats: 8 });
  state = demoReducer(state, { type: "MOVE_TABLE", table: "Table 1", offset: 1 });
  assert.equal(state.tables[1], "Table 1");
  assert.deepEqual(state.tableDetails["Table 1"], { shape: "rectangle", seats: 8 });
  assert.equal(orderTotal(orderLines(state)), 1250);
  state = demoReducer(state, { type: "ADD_TABLE", name: "Pickup cart" });
  assert.match(state.error, /does not begin with Pickup/);
  state = demoReducer(state, { type: "UPDATE_TABLE", table: "Table 1", shape: "triangle", seats: 0 });
  assert.equal(state.tableDetails["Table 1"].seats, 8);
});

test("restaurant has six items in each category, including kids and optional bar; store has six categories", () => {
  const restaurant = visibleItems(createDemo("restaurant", true));
  const categories = [...new Set(restaurant.map((item) => item.category))];
  assert.equal(categories.length, 6);
  assert.ok(categories.includes("Kids’ Menu"));
  for (const category of categories) assert.equal(restaurant.filter((item) => item.category === category).length, 6);
  assert.equal(visibleItems(createDemo("restaurant")).length, 30);
  const groceries = visibleItems(createDemo("store"));
  assert.equal(new Set(groceries.map((item) => item.category)).size, 6);
});

test("online pickup remains separate from dine-in and reserves stock only once through collection", () => {
  let state = seatedRestaurant();
  state = demoReducer(state, { type: "QUANTITY", id: "r1", delta: 1 });
  state = demoReducer(state, { type: "QUANTITY", orderKey: PICKUP_CART, id: "r23", delta: 1 });
  assert.equal(orderLines(state)[0].id, "r1");
  assert.equal(orderLines(state, PICKUP_CART)[0].id, "r23");
  state = demoReducer(state, { type: "SUBMIT_PICKUP", name: "Alex", phone: "", minutes: 30 });
  assert.equal(state.current, "Table 1");
  assert.equal(state.lastPickup.reference, "Pickup #001");
  assert.equal(state.tickets[0].kind, "pickup");
  assert.equal(pendingPickups(state).length, 1);
  assert.equal(state.items.find((item) => item.id === "r23").stock, 19);
  state = demoReducer(state, { type: "SELECT_PICKUP", key: "Pickup #001" });
  state = demoReducer(state, { type: "CHECKOUT" });
  assert.equal(state.lastReceipt.method, "Card");
  assert.equal(state.lastReceipt.total, 650);
  assert.equal(pendingPickups(state).length, 0);
  assert.equal(state.items.find((item) => item.id === "r23").stock, 19);
  assert.equal(state.orders["Table 1"].quantities.r1, 1);
});

test("pickup validation keeps the basket intact and repeated submissions do not duplicate orders", () => {
  let state = createDemo("restaurant");
  state = demoReducer(state, { type: "QUANTITY", orderKey: PICKUP_CART, id: "r10", delta: 1 });
  state = demoReducer(state, { type: "SUBMIT_PICKUP", name: "", phone: "", minutes: 30 });
  assert.equal(state.tickets.length, 0);
  state = demoReducer(state, { type: "SUBMIT_PICKUP", name: "Alex", phone: "invalid", minutes: 30 });
  assert.equal(orderLines(state, PICKUP_CART).length, 1);
  state = demoReducer(state, { type: "SUBMIT_PICKUP", name: "Alex", phone: "", minutes: 30 });
  state = demoReducer(state, { type: "SUBMIT_PICKUP", name: "Alex", phone: "", minutes: 30 });
  assert.equal(state.tickets.length, 1);
  assert.equal(state.nextPickup, 2);
  assert.equal(state.items.find((item) => item.id === "r10").stock, 19);
  state = demoReducer(state, { type: "QUANTITY", orderKey: PICKUP_CART, id: "r18", delta: 1 });
  state = demoReducer(state, { type: "SUBMIT_PICKUP", name: "Taylor", phone: "", minutes: 45 });
  assert.equal(state.lastPickup.reference, "Pickup #002");
  assert.equal(pendingPickups(state).length, 2);
});

test("online pickup and dining tables share availability without overselling", () => {
  let state = seatedRestaurant();
  state = demoReducer(state, { type: "SAVE_PRODUCT", id: "r1", product: { name: "Last dish", category: "Main Course", price: 1000, stock: 1 } });
  state = demoReducer(state, { type: "QUANTITY", id: "r1", delta: 1 });
  state = demoReducer(state, { type: "QUANTITY", orderKey: PICKUP_CART, id: "r1", delta: 1 });
  state = demoReducer(state, { type: "SUBMIT_PICKUP", name: "Alex", minutes: 15 });
  state = demoReducer(state, { type: "SEND_KITCHEN" });
  assert.match(state.error, /Stock has changed/);
  assert.equal(state.tickets.length, 1);
  assert.equal(state.items.find((item) => item.id === "r1").stock, 0);
});

test("bar setup changes the room configuration and guards drinks in pickup orders", () => {
  let state = createDemo("restaurant");
  state = demoReducer(state, { type: "SAVE_BAR_SETUP", enabled: true, name: "Patio Bar", seats: 8 });
  assert.equal(state.barSettings.name, "Patio Bar");
  assert.equal(visibleItems(state).filter((item) => item.bar).length, 6);
  state = demoReducer(state, { type: "QUANTITY", orderKey: PICKUP_CART, id: "r6", delta: 1 });
  state = demoReducer(state, { type: "SUBMIT_PICKUP", name: "Alex", minutes: 30 });
  state = demoReducer(state, { type: "SAVE_BAR_SETUP", enabled: false, name: "Patio Bar", seats: 8 });
  assert.equal(state.includeBar, true);
  assert.match(state.error, /open orders/);
});
