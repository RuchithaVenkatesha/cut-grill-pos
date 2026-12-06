import { useEffect, useReducer, useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { businessTypes } from "../lib/exploration";
import { createDemo, demoReducer, orderLines, orderTotal, visibleItems } from "../lib/demo";
import "./ExplorePage.css";

const money = (cents, currency) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);

function productFromForm(form) {
  const data = new FormData(form);
  return { name: String(data.get("name") || ""), category: String(data.get("category") || ""), price: Math.round(Number(data.get("price")) * 100), stock: Number(data.get("stock")), bar: data.get("bar") === "on" };
}

function InventoryEditor({ state, dispatch }) {
  return (
    <section className="demo-panel" aria-labelledby="inventory-title">
      <div className="demo-panel-heading"><div><h2 id="inventory-title">{state.business === "restaurant" ? "Menu & inventory" : "Product inventory"}</h2><p>Edit your sample catalog. Stock shows the quantity available for new orders.</p></div></div>
      <div className="demo-inventory">
        {visibleItems(state).map((item) => (
          <form className="demo-product-form" key={`${item.id}-${item.name}-${item.category}-${item.price}-${item.stock}`} onSubmit={(event) => { event.preventDefault(); dispatch({ type: "SAVE_PRODUCT", id: item.id, product: { ...productFromForm(event.currentTarget), bar: item.bar || false } }); }}>
            <label>Item name<input aria-label={`${item.name} name`} name="name" defaultValue={item.name} required maxLength={80} /></label>
            <label>Category<input aria-label={`${item.name} category`} name="category" defaultValue={item.category} required maxLength={40} /></label>
            <label>Price ({state.currency})<input aria-label={`${item.name} price`} name="price" type="number" min="0" max="1000000" step="0.01" defaultValue={(item.price / 100).toFixed(2)} required /></label>
            <label>In stock<input aria-label={`${item.name} stock`} name="stock" type="number" min="0" max="1000000" step="1" defaultValue={item.stock} required /></label>
            <button type="submit" className="demo-secondary" aria-label={`Save ${item.name}`}>Save</button>
          </form>
        ))}
      </div>
      <details className="demo-add-product"><summary>Add a {state.business === "restaurant" ? "dish or drink" : "product"}</summary>
        <form className="demo-product-form" onSubmit={(event) => { event.preventDefault(); dispatch({ type: "ADD_PRODUCT", product: productFromForm(event.currentTarget) }); event.currentTarget.reset(); }}>
          <label>Name<input name="name" required maxLength={80} placeholder="New sample item" /></label>
          <label>Category<input name="category" required maxLength={40} placeholder="Choose a category" /></label>
          <label>Price ({state.currency})<input name="price" type="number" min="0" max="1000000" step="0.01" required defaultValue="5.00" /></label>
          <label>In stock<input name="stock" type="number" min="0" max="1000000" step="1" required defaultValue="10" /></label>
          <button type="submit" className="demo-primary">Add item</button>
          {state.business === "restaurant" && state.includeBar && <label className="demo-check"><input type="checkbox" name="bar" /> Bar item</label>}
        </form>
      </details>
    </section>
  );
}

function KitchenPreview({ state, dispatch }) {
  return (
    <section className="demo-panel" aria-labelledby="demo-kitchen-title">
      <div className="demo-panel-heading"><div><h2 id="demo-kitchen-title">Kitchen tickets</h2><p>Send a table order from Take orders, then advance its ticket here.</p></div></div>
      {!state.tickets.length ? <div className="demo-empty"><strong>Your kitchen is ready.</strong><p>Take a table order and choose Send to kitchen to create your first ticket.</p></div> : (
        <div className="demo-ticket-grid">{state.tickets.map((ticket, index) => <article className="demo-ticket" key={ticket.id}>
          <div className="demo-ticket-heading"><h3>{ticket.table}</h3><span className={`demo-status status-${ticket.status.toLowerCase()}`}>{ticket.status}</span></div>
          <p className="demo-ticket-id">Ticket {String(index + 1).padStart(3, "0")} · {ticket.paid ? "Sample payment complete" : "Awaiting checkout"}</p>
          <ul>{ticket.lines.map((line) => <li key={line.id}><strong>{line.quantity}×</strong> {line.name}</li>)}</ul>
          <button type="button" className="demo-secondary" disabled={ticket.status === "Ready"} aria-label={`${ticket.table}: ${ticket.status === "New" ? "Start preparing" : "Mark ready"}`} onClick={() => dispatch({ type: "ADVANCE_TICKET", id: ticket.id })}>{ticket.status === "New" ? "Start preparing" : ticket.status === "Preparing" ? "Mark ready" : "Ready to serve"}</button>
        </article>)}</div>
      )}
    </section>
  );
}

function OrderPreview({ state, dispatch }) {
  const [category, setCategory] = useState("All");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const items = visibleItems(state);
  const categories = ["All", ...new Set(items.map((item) => item.category))];
  const activeCategory = categories.includes(category) ? category : "All";
  const lines = orderLines(state);
  const submitted = Boolean(state.orders[state.current]?.ticketId);

  return (
    <div className="demo-order-layout">
      <section className="demo-panel" aria-labelledby="demo-catalog-title">
        {state.business === "restaurant" && <div className="demo-tables">
          <div className="demo-panel-heading"><h2>Dining tables</h2><button className="demo-text-button" type="button" onClick={() => dispatch({ type: "REMOVE_TABLE" })}>Remove selected table</button></div>
          <div className="demo-table-buttons" aria-label="Dining tables">{state.tables.map((table) => <button key={table} type="button" className={state.current === table ? "is-active" : ""} aria-pressed={state.current === table} onClick={() => dispatch({ type: "SELECT_TABLE", table })}>{table}{Object.keys(state.orders[table]?.quantities || {}).length > 0 && <span aria-label="has an open order"> •</span>}</button>)}</div>
          <form className="demo-table-add" onSubmit={(event) => { event.preventDefault(); dispatch({ type: "ADD_TABLE", name: new FormData(event.currentTarget).get("table") || "" }); event.currentTarget.reset(); }}><label className="demo-sr-only" htmlFor="new-demo-table">New table name</label><input id="new-demo-table" name="table" placeholder="e.g. Patio 1" required maxLength={40} /><button className="demo-secondary" type="submit">Add table</button></form>
        </div>}
        <div className="demo-panel-heading"><div><h2 id="demo-catalog-title">{state.business === "restaurant" ? "Your menu" : "Your products"}</h2><p>Select an item to add it to {state.business === "restaurant" ? state.current : "the basket"}.</p></div></div>
        <div className="demo-categories" aria-label="Product category">{categories.map((name) => <button key={name} type="button" aria-pressed={activeCategory === name} className={activeCategory === name ? "is-active" : ""} onClick={() => setCategory(name)}>{name}</button>)}</div>
        <div className="demo-catalog-grid">{items.filter((item) => activeCategory === "All" || item.category === activeCategory).map((item) => <article key={item.id} className="demo-item">
          <span className="demo-item-category">{item.category}</span><h3>{item.name}</h3><p>{money(item.price, state.currency)} <span>· {item.stock} available</span></p><button type="button" className="demo-secondary" aria-label={`Add ${item.name}`} disabled={submitted || item.stock === 0} onClick={() => dispatch({ type: "QUANTITY", id: item.id, delta: 1 })}>{item.stock === 0 ? "Out of stock" : "Add to order +"}</button>
        </article>)}</div>
      </section>
      <aside className="demo-panel demo-cart" aria-labelledby="demo-cart-title">
        <div className="demo-panel-heading"><h2 id="demo-cart-title">{state.business === "restaurant" ? state.current : "Shopping basket"}</h2>{lines.length > 0 && !submitted && <button type="button" className="demo-text-button" onClick={() => dispatch({ type: "CLEAR_ORDER" })}>Clear</button>}</div>
        {submitted && <p className="demo-sent-note">Sent to kitchen · Ready for sample checkout</p>}
        {!lines.length ? <p className="demo-empty-cart">Your order starts here. Add a few items to try it out.</p> : <ul className="demo-cart-lines">{lines.map((line) => <li key={line.id}><div><strong>{line.name}</strong><span>{money(line.price * line.quantity, state.currency)}</span></div><div className="demo-quantity"><button type="button" disabled={submitted} aria-label={`Decrease ${line.name}`} onClick={() => dispatch({ type: "QUANTITY", id: line.id, delta: -1 })}>−</button><span>{line.quantity}</span><button type="button" disabled={submitted} aria-label={`Increase ${line.name}`} onClick={() => dispatch({ type: "QUANTITY", id: line.id, delta: 1 })}>+</button></div></li>)}</ul>}
        <div className="demo-total"><span>Total</span><strong>{money(orderTotal(lines), state.currency)}</strong></div>
        <p className="demo-tax-note">Sample prices include any applicable tax.</p>
        {state.business === "restaurant" && <button type="button" className="demo-secondary demo-full" disabled={!lines.length || submitted} onClick={() => dispatch({ type: "SEND_KITCHEN" })}>{submitted ? "Sent to kitchen" : "Send to kitchen"}</button>}
        <label className="demo-payment-method">Sample payment method<select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}><option>Cash</option><option>Card</option></select></label>
        <button type="button" className="demo-primary demo-full" disabled={!lines.length} onClick={() => dispatch({ type: "CHECKOUT", method: paymentMethod })}>Complete sample checkout</button>
        <p className="demo-charge-note">No real payment is collected.</p>
        {state.lastReceipt && <div className="demo-receipt" role="status"><strong>Sample receipt #{state.lastReceipt.number}</strong><p>{state.lastReceipt.table} · {state.lastReceipt.method}</p><span>{money(state.lastReceipt.total, state.lastReceipt.currency)} paid in demo</span></div>}
      </aside>
    </div>
  );
}

function InteractiveDemo({ business }) {
  const [params, setParams] = useSearchParams();
  const [state, dispatch] = useReducer(demoReducer, null, () => createDemo(business, params.get("bar") === "1"));
  const availableTabs = business === "restaurant" ? ["orders", "inventory", "kitchen"] : ["orders", "inventory"];
  const tab = availableTabs.includes(params.get("tab")) ? params.get("tab") : "orders";
  useEffect(() => { window.scrollTo(0, 0); }, [business]);

  return (
    <main className="explore-page demo-page">
      <header className="explore-header"><Link className="explore-brand" to="/login"><img src="/brand/cut-grill-cg.png" width="80" height="80" alt="Cut Grill" /><span>A product of <strong>CodeVirt</strong></span></Link><Link className="explore-back" to={`/explore/${business}`}>← Back to features</Link></header>
      <div className="demo-body">
        <div className="demo-banner"><span>INTERACTIVE DEMO</span><p>Sample data for you to customize and try. Changes last while this demo is open.</p><button type="button" onClick={() => dispatch({ type: "RESET" })}>Reset sample data</button></div>
        <div className="demo-title"><div><p className="explore-kicker">{businessTypes[business].name.toUpperCase()} POS</p><h1>{state.name}</h1></div><span className="demo-currency">{state.currency}</span></div>
        <details className="demo-customize"><summary>Customize your demo</summary><div>
          <form key={`${state.name}-${state.currency}`} onSubmit={(event) => { event.preventDefault(); const values = new FormData(event.currentTarget); dispatch({ type: "CUSTOMIZE", name: String(values.get("businessName") || ""), currency: values.get("currency") }); }}><label>Business name<input name="businessName" maxLength={60} required defaultValue={state.name} /></label><label>Currency display<select name="currency" defaultValue={state.currency}>{["USD", "INR", "GBP", "EUR"].map((currency) => <option key={currency}>{currency}</option>)}</select></label><button type="submit" className="demo-secondary">Save customization</button></form>
          {business === "restaurant" && <label className="demo-check"><input type="checkbox" checked={state.includeBar} onChange={(event) => dispatch({ type: "TOGGLE_BAR", enabled: event.target.checked })} />Add bar · Include drinks and bar inventory</label>}
        </div></details>
        <nav className="demo-tabs" aria-label="Demo workflow">{availableTabs.map((key) => <button key={key} type="button" aria-current={tab === key ? "page" : undefined} onClick={() => setParams((previous) => { const next = new URLSearchParams(previous); next.set("tab", key); return next; })}>{key === "orders" ? business === "restaurant" ? "Take orders" : "Store checkout" : key === "inventory" ? "Inventory & pricing" : "Kitchen tickets"}</button>)}</nav>
        {state.error && <p className="demo-feedback demo-error" role="alert">{state.error}</p>}
        {state.notice && <p className="demo-feedback" role="status">{state.notice}</p>}
        {tab === "orders" && <OrderPreview state={state} dispatch={dispatch} />}
        {tab === "inventory" && <InventoryEditor state={state} dispatch={dispatch} />}
        {tab === "kitchen" && <KitchenPreview state={state} dispatch={dispatch} />}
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
