import { useEffect, useReducer, useRef } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { businessTypes } from "../lib/exploration";
import { createDemo, demoReducer, orderLines, orderTotal, visibleItems } from "../lib/demo";
import CatalogBrowser from "../components/CatalogBrowser";
import CatalogPhoto from "../components/CatalogPhoto";
import InventoryEditor from "../components/InventoryEditor";
import DiningRoom from "../components/DiningRoom";
import OnlineMenu from "../components/OnlineMenu";
import BarSetup from "../components/BarSetup";
import { pendingPickups } from "../lib/dining";
import ThemePicker from "../components/ThemePicker";
import { useDemoTheme } from "../lib/useDemoTheme";
import TipPrompt from "../components/TipPrompt";
import "./ExplorePage.css";
import "./DemoEnhancements.css";
import "./RestaurantExperience.css";

const money = (cents, currency) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);

function KitchenPreview({ state, dispatch }) {
  return (
    <section className="demo-panel" aria-labelledby="demo-kitchen-title">
      <div className="demo-panel-heading"><div><h2 id="demo-kitchen-title">Kitchen tickets</h2><p>Dining room and online pickup orders arrive here. Move each ticket from new to ready.</p></div></div>
      {!state.tickets.length ? <div className="demo-empty"><strong>Your kitchen is ready.</strong><p>Choose a dining table or place a pickup order from Menu View to create your first ticket.</p></div> : (
        <div className="demo-ticket-grid">{state.tickets.map((ticket, index) => <article className="demo-ticket" key={ticket.id}>
          <div className="demo-ticket-heading"><h3>{ticket.table}</h3><span className={`demo-status status-${ticket.status.toLowerCase()}`}>{ticket.status}</span></div>
          <p className="demo-ticket-id">Ticket {String(index + 1).padStart(3, "0")} · {ticket.paid ? "Sample payment complete" : "Awaiting checkout"}</p>
          {ticket.kind === "pickup" && <p className="kitchen-pickup-customer"><strong>Online pickup · {ticket.customer.name}</strong><span>Collection in about {ticket.customer.minutes} min{ticket.customer.phone ? ` · ${ticket.customer.phone}` : ""}</span></p>}
          <ul>{ticket.lines.map((line) => <li key={line.id}><strong>{line.quantity}×</strong> {line.name}</li>)}</ul>
          <button type="button" className="demo-secondary" disabled={ticket.status === "Ready"} aria-label={`${ticket.table}: ${ticket.status === "New" ? "Start preparing" : "Mark ready"}`} onClick={() => dispatch({ type: "ADVANCE_TICKET", id: ticket.id })}>{ticket.status === "New" ? "Start preparing" : ticket.status === "Preparing" ? "Mark ready" : "Ready to serve"}</button>
        </article>)}</div>
      )}
    </section>
  );
}

function OrderPreview({ state, dispatch, navigateTo }) {
  const basketRef = useRef(null);
  const items = visibleItems(state);
  const lines = orderLines(state);
  const submitted = Boolean(state.orders[state.current]?.ticketId);
  const pickup = pendingPickups(state).find((order) => order.key === state.current);
  const quantity = lines.reduce((sum, line) => sum + line.quantity, 0);

  return (
    <div className="demo-order-layout">
      <section className="demo-panel" aria-labelledby="demo-catalog-title">
        {state.business === "restaurant" && <div className="table-order-context"><button type="button" className="demo-text-button" onClick={() => navigateTo("room")}>← Dining room</button><div><span>{pickup ? "PICKUP COLLECTION" : "DINE-IN ORDER"}</span><h2>{state.current}</h2><p>{pickup ? `${pickup.customer.name} · Payment on collection` : "Add dishes, send them to the kitchen, then settle the bill."}</p></div><button type="button" className="demo-secondary" onClick={() => navigateTo("room")}>{pickup ? "Back to dining room" : "Choose another table"}</button></div>}
        <div className="demo-panel-heading"><div><h2 id="demo-catalog-title">{pickup ? "Pickup details" : state.business === "restaurant" ? "Your menu" : "Your products"}</h2><p>{pickup ? "Review the prepared items, then complete checkout on collection." : `Select an item to add it to ${state.business === "restaurant" ? state.current : "the basket"}.`}</p></div></div>
        {pickup ? <div className="pickup-collection-summary"><p><strong>{pickup.customer.name}</strong><span>{pickup.status} · Collection in about {pickup.customer.minutes} min</span></p><ul>{lines.map((line) => <li key={line.id}><CatalogPhoto photo={line.photo} name={line.name} /><span>{line.quantity}× {line.name}</span><strong>{money(line.price * line.quantity, state.currency)}</strong></li>)}</ul><button type="button" className="demo-secondary" onClick={() => navigateTo("kitchen")}>View kitchen tickets</button></div> : <CatalogBrowser items={items} currency={state.currency} onAdd={(id) => dispatch({ type: "QUANTITY", id, delta: 1 })} disabled={submitted} label={state.business === "restaurant" ? "Search dishes and drinks" : "Search products"} />}
      </section>
      <aside ref={basketRef} className="demo-panel demo-cart" id="staff-order-basket" tabIndex={-1} aria-labelledby="demo-cart-title">
        <div className="demo-panel-heading"><h2 id="demo-cart-title">{state.business === "restaurant" ? state.current : "Shopping basket"}</h2>{lines.length > 0 && !submitted && <button type="button" className="demo-text-button" onClick={() => dispatch({ type: "CLEAR_ORDER" })}>Clear</button>}</div>
        {submitted && <p className="demo-sent-note">Sent to kitchen · Ready for sample checkout</p>}
        {!lines.length ? <p className="demo-empty-cart">Your order starts here. Add a few items to try it out.</p> : <ul className="demo-cart-lines">{lines.map((line) => <li key={line.id}><div><strong>{line.name}</strong><span>{money(line.price * line.quantity, state.currency)}</span></div><div className="demo-quantity"><button type="button" disabled={submitted} aria-label={`Decrease ${line.name}`} onClick={() => dispatch({ type: "QUANTITY", id: line.id, delta: -1 })}>−</button><span>{line.quantity}</span><button type="button" disabled={submitted} aria-label={`Increase ${line.name}`} onClick={() => dispatch({ type: "QUANTITY", id: line.id, delta: 1 })}>+</button></div></li>)}</ul>}
        <div className="demo-total"><span>Total</span><strong>{money(orderTotal(lines), state.currency)}</strong></div>
        <p className="demo-tax-note">Sample prices include any applicable tax.</p>
        {state.business === "restaurant" && <button type="button" className="demo-secondary demo-full" disabled={!lines.length || submitted} onClick={() => dispatch({ type: "SEND_KITCHEN" })}>{submitted ? "Sent to kitchen" : "Send to kitchen"}</button>}
        <label className="demo-payment-method">Sample payment method<select value={state.paymentMethod} onChange={(event) => dispatch({ type: "PAYMENT_METHOD", method: event.target.value })}><option>Card</option><option>Cash</option></select></label>
        <button type="button" className="demo-primary demo-full" disabled={!lines.length} onClick={() => dispatch({ type: "CHECKOUT" })}>Complete sample checkout</button>
        <p className="demo-charge-note">No real payment is collected.</p>
        {state.lastReceipt && <div className="demo-receipt" role="status"><strong>Sample receipt #{state.lastReceipt.number}</strong><p>{state.lastReceipt.table} · {state.lastReceipt.method}</p><dl><div><dt>Order</dt><dd>{money(state.lastReceipt.subtotal, state.lastReceipt.currency)}</dd></div><div><dt>Tip</dt><dd>{money(state.lastReceipt.tip, state.lastReceipt.currency)}</dd></div><div><dt>Total paid in demo</dt><dd>{money(state.lastReceipt.total, state.lastReceipt.currency)}</dd></div></dl></div>}
      </aside>
      {quantity > 0 && <button type="button" className="mobile-order-shortcut" aria-controls="staff-order-basket" onClick={() => { basketRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); basketRef.current?.focus({ preventScroll: true }); }}><span>{state.business === "restaurant" ? state.current : "Basket"} · {quantity} {quantity === 1 ? "item" : "items"}</span><strong>{money(orderTotal(lines), state.currency)}</strong></button>}
    </div>
  );
}

function InteractiveDemo({ business }) {
  const [params, setParams] = useSearchParams();
  const themeController = useDemoTheme();
  const [state, dispatch] = useReducer(demoReducer, null, () => createDemo(business, params.get("bar") === "1"));
  const tabs = business === "restaurant" ? [{ id: "room", label: "Dining room" }, { id: "menu", label: "Menu View" }, { id: "inventory", label: "Inventory & pricing" }, { id: "kitchen", label: "Kitchen tickets" }] : [{ id: "orders", label: "Store checkout" }, { id: "inventory", label: "Inventory & pricing" }];
  const requestedTab = params.get("tab");
  const validOrder = state.tables.includes(state.current) || pendingPickups(state).some((pickup) => pickup.key === state.current);
  const tab = business === "restaurant" && requestedTab === "orders" ? validOrder ? "orders" : "room" : tabs.some((entry) => entry.id === requestedTab) ? requestedTab : tabs[0].id;
  const navigateTo = (nextTab) => { setParams((previous) => { const next = new URLSearchParams(previous); next.set("tab", nextTab); return next; }); window.scrollTo(0, 0); };
  useEffect(() => { window.scrollTo(0, 0); }, [business]);

  return (
    <main className="explore-page demo-page" style={themeController.variables} data-theme={themeController.theme.id}>
      <header className="explore-header"><Link className="explore-brand" to="/login"><img src="/brand/cut-grill-cg.png" width="80" height="80" alt="Cut Grill" /><span>A product of <strong>CodeVirt</strong></span></Link><Link className="explore-back" to={`/explore/${business}`}>← Back to features</Link></header>
      <div className="demo-body">
        <div className="demo-banner"><span>INTERACTIVE DEMO</span><p>Sample data for you to customize and try. Changes last while this demo is open.</p><button type="button" onClick={() => dispatch({ type: "RESET" })}>Reset sample data</button></div>
        <div className="demo-title"><div><p className="explore-kicker">{businessTypes[business].name.toUpperCase()} POS</p><h1>{state.name}</h1></div><div className="demo-title-actions"><span className="demo-currency">{state.currency}</span><ThemePicker controller={themeController} /></div></div>
        {business === "restaurant" && <BarSetup state={state} dispatch={dispatch} navigateTo={navigateTo} />}
        <details className="demo-customize business-settings"><summary>{business === "restaurant" ? "Restaurant settings" : "Store settings"}</summary><div>
          <form key={`${state.name}-${state.currency}`} onSubmit={(event) => { event.preventDefault(); const values = new FormData(event.currentTarget); dispatch({ type: "CUSTOMIZE", name: String(values.get("businessName") || ""), currency: values.get("currency") }); }}><label>Business name<input name="businessName" maxLength={60} required defaultValue={state.name} /></label><label>Currency display<select name="currency" defaultValue={state.currency}>{["USD", "INR", "GBP", "EUR"].map((currency) => <option key={currency}>{currency}</option>)}</select></label><button type="submit" className="demo-secondary">Save customization</button></form>
        </div></details>
        <nav className="demo-tabs" aria-label="Demo workflow">{tabs.map((entry) => <button key={entry.id} type="button" aria-current={tab === entry.id || (entry.id === "room" && tab === "orders") ? "page" : undefined} onClick={() => navigateTo(entry.id)}>{entry.label}</button>)}</nav>
        {state.lastReceipt?.tipStatus === "pending" ? <TipPrompt receipt={state.lastReceipt} dispatch={dispatch} /> : <>
          {state.error && <p className="demo-feedback demo-error" role="alert">{state.error}</p>}
          {state.notice && <p className="demo-feedback" role="status">{state.notice}</p>}
          {tab === "room" && state.lastReceipt?.tipStatus === "complete" && <div className="service-receipt-banner" role="status"><strong>{state.lastReceipt.table} · Checkout complete</strong><span>{state.lastReceipt.method} · {money(state.lastReceipt.total, state.lastReceipt.currency)} including {money(state.lastReceipt.tip, state.lastReceipt.currency)} tip</span></div>}
          {tab === "room" && <DiningRoom state={state} dispatch={dispatch} navigateTo={navigateTo} />}
          {tab === "menu" && <OnlineMenu state={state} dispatch={dispatch} />}
          {tab === "orders" && <OrderPreview state={state} dispatch={dispatch} navigateTo={navigateTo} />}
          {tab === "inventory" && <InventoryEditor state={state} dispatch={dispatch} />}
          {tab === "kitchen" && <KitchenPreview state={state} dispatch={dispatch} />}
        </>}
        <footer className="explore-contact">Want to make it yours? <a href="mailto:contact@codevirt.com">Contact CodeVirt for customization & pricing →</a></footer>
      </div>
    </main>
  );
}

export default function DemoPage() {
  const { business } = useParams();
  if (!businessTypes[business]) return <Navigate to="/login" replace />;
  return <InteractiveDemo key={business} business={business} />;
}
