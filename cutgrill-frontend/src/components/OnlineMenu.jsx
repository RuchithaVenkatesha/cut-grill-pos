import { useEffect, useRef, useState } from "react";
import CatalogBrowser from "./CatalogBrowser";
import { orderLines, orderTotal, visibleItems } from "../lib/demo";
import { PICKUP_CART } from "../lib/dining";

const money = (cents, currency) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);

export default function OnlineMenu({ state, dispatch }) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const basketRef = useRef(null);
  const confirmationRef = useRef(null);
  useEffect(() => { if (state.lastPickup) confirmationRef.current?.focus(); }, [state.lastPickup]);
  const lines = orderLines(state, PICKUP_CART);
  const total = orderTotal(lines);
  const quantity = lines.reduce((sum, line) => sum + line.quantity, 0);
  const changeQuantity = (id, delta) => dispatch({ type: "QUANTITY", orderKey: PICKUP_CART, id, delta });

  if (state.lastPickup) {
    const order = state.lastPickup;
    return <section className="pickup-confirmation demo-panel" aria-labelledby="pickup-confirmation-title"><span className="pickup-confirmation-icon" aria-hidden="true">✓</span><p className="room-eyebrow">ORDER RECEIVED</p><h2 id="pickup-confirmation-title" ref={confirmationRef} tabIndex={-1}>Thanks, {order.customer.name}.</h2><p>Your order is with the kitchen.</p><strong className="pickup-reference">{order.reference}</strong><div className="pickup-confirmation-details"><span>Estimated pickup<strong>In about {order.customer.minutes} minutes</strong></span><span>Payment<strong>On collection</strong></span></div><ul>{order.lines.map((line) => <li key={line.id}><span>{line.quantity}× {line.name}</span><strong>{money(line.price * line.quantity, order.currency)}</strong></li>)}</ul><div className="demo-total"><span>Order total</span><strong>{money(order.total, order.currency)}</strong></div><button type="button" className="demo-primary demo-full" onClick={() => { dispatch({ type: "CLEAR_PICKUP_CONFIRMATION" }); setDetailsOpen(false); }}>Back to menu</button><p className="pickup-sample-note">Sample pickup order. No real payment has been collected.</p></section>;
  }

  return <div className="online-menu-view">
    <section className="online-menu-welcome"><div><p className="room-eyebrow">MENU VIEW · ONLINE PICKUP</p><h2>Good food, ready for your pickup.</h2><p>Choose your favorites, tell us when you’ll collect, and pay at the counter.</p></div><span className="pickup-service-pill"><i />Accepting sample orders</span></section>
    <div className="demo-order-layout online-order-layout">
      <section className="demo-panel" aria-label="Online restaurant menu"><CatalogBrowser items={visibleItems(state)} currency={state.currency} onAdd={(id) => changeQuantity(id, 1)} availabilityOnly /></section>
      <aside ref={basketRef} className="demo-panel demo-cart pickup-basket" id="pickup-basket" aria-labelledby="pickup-basket-title" tabIndex={-1}>
        <div className="demo-panel-heading"><h2 id="pickup-basket-title">Your pickup order</h2>{lines.length > 0 && <button type="button" className="demo-text-button" onClick={() => dispatch({ type: "CLEAR_ORDER", orderKey: PICKUP_CART })}>Clear</button>}</div>
        {!lines.length ? <div className="pickup-empty"><strong>Something delicious starts here.</strong><p>Add a dish from the menu to build your pickup order.</p></div> : <ul className="demo-cart-lines">{lines.map((line) => <li key={line.id}><div><strong>{line.name}</strong><span>{money(line.price * line.quantity, state.currency)}</span></div><div className="demo-quantity"><button type="button" aria-label={`Remove one ${line.name} from pickup`} onClick={() => changeQuantity(line.id, -1)}>−</button><span>{line.quantity}</span><button type="button" aria-label={`Add one ${line.name} to pickup`} onClick={() => changeQuantity(line.id, 1)}>+</button></div></li>)}</ul>}
        <div className="demo-total"><span>Total</span><strong>{money(total, state.currency)}</strong></div><p className="demo-tax-note">Sample prices include any applicable tax.</p>
        {!detailsOpen ? <button type="button" className="demo-primary demo-full" disabled={!lines.length} onClick={() => setDetailsOpen(true)}>Continue to pickup details</button> : <form className="pickup-details-form" onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); dispatch({ type: "SUBMIT_PICKUP", name: data.get("customerName"), phone: data.get("phone"), minutes: Number(data.get("minutes")) }); }}>
          <h3>Pickup details</h3><label>Name for the order<input name="customerName" required maxLength={60} autoComplete="name" placeholder="e.g. Alex" /></label><label>Phone <small>(optional in the demo)</small><input name="phone" type="tel" maxLength={30} autoComplete="tel" placeholder="Phone number" /></label><label>Pickup time<select name="minutes" defaultValue="30"><option value="15">As soon as possible · about 15 min</option><option value="30">In about 30 minutes</option><option value="45">In about 45 minutes</option><option value="60">In about 1 hour</option></select></label><p className="pickup-payment-note">Pay on collection. Card is selected by default at the counter.</p><button type="submit" className="demo-primary demo-full" disabled={!lines.length}>Place pickup order</button>
        </form>}
        <p className="pickup-sample-note">Demo only · sample orders and availability.</p>
      </aside>
    </div>
    {quantity > 0 && <button type="button" className="mobile-order-shortcut" aria-controls="pickup-basket" onClick={() => { basketRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); basketRef.current?.focus({ preventScroll: true }); }}><span>{quantity} {quantity === 1 ? "item" : "items"} · View pickup order</span><strong>{money(total, state.currency)}</strong></button>}
  </div>;
}
