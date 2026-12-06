import { useEffect, useState } from "react";
import { api } from "../lib/api";
import "../components/ui.css";
import "./Storefront.css";

export default function Storefront() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [cart, setCart] = useState({}); // itemId -> quantity
  const [name, setName] = useState("");
  const [confirmed, setConfirmed] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.storefrontMenu().then(setItems).catch((e) => setError(e.message));
    api.storefrontCategories().then(setCategories).catch((e) => setError(e.message));
  }, []);

  const addToCart = (id) => setCart((c) => ({ ...c, [id]: (c[id] || 0) + 1 }));
  const removeFromCart = (id) =>
    setCart((c) => {
      const next = { ...c };
      if (next[id] > 1) next[id] -= 1;
      else delete next[id];
      return next;
    });

  const cartLines = Object.entries(cart).map(([id, qty]) => {
    const item = items.find((i) => i.id === id);
    return { id, qty, item };
  });
  const total = cartLines.reduce((sum, l) => sum + (l.item?.price || 0) * l.qty, 0);

  const placeOrder = async () => {
    if (!name.trim() || cartLines.length === 0) return;
    setBusy(true);
    setError("");
    try {
      const order = await api.placeStorefrontOrder({
        customer_name: name.trim(),
        lines: cartLines.map((l) => ({ menu_item_id: l.id, quantity: l.qty })),
      });
      setConfirmed(order);
      setCart({});
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (confirmed) {
    return (
      <div className="storefront-page">
        <div className="card confirm-card">
          <h1>Order placed</h1>
          <p className="muted">Thanks, {name} — your order is on its way to the kitchen.</p>
          <p style={{ fontWeight: 600, fontSize: "1.125rem" }}>Total: ${confirmed.total.toFixed(2)}</p>
          <button className="btn btn-primary" onClick={() => setConfirmed(null)}>
            Place another order
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="storefront-page">
      <header className="storefront-hero">
        <h1>CutGrill</h1>
        <p>Fire-grilled, fast. Order online for pickup.</p>
      </header>

      <div className="storefront-layout">
        <div>
          {categories.map((cat) => (
            <div key={cat.id} style={{ marginBottom: 24 }}>
              <h2 className="storefront-cat">{cat.name}</h2>
              <div className="storefront-grid">
                {items
                  .filter((i) => i.category_id === cat.id)
                  .map((i) => (
                    <div key={i.id} className="storefront-item card">
                      <div>
                        <div className="sf-item-name">{i.name}</div>
                        <div className="muted">${i.price.toFixed(2)}</div>
                      </div>
                      <button className="btn btn-outline btn-sm" onClick={() => addToCart(i.id)}>
                        Add
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>

        <div className="card cart-side">
          <h2 style={{ marginBottom: 12 }}>Your order</h2>
          {cartLines.length === 0 && <p className="muted">Cart is empty.</p>}
          {cartLines.map((l) => (
            <div key={l.id} className="sf-cart-line">
              <span>
                {l.item?.name} × {l.qty}
              </span>
              <div className="sf-qty-controls">
                <button className="btn-ghost-dark" onClick={() => removeFromCart(l.id)}>
                  −
                </button>
                <button className="btn-ghost-dark" onClick={() => addToCart(l.id)}>
                  +
                </button>
              </div>
            </div>
          ))}
          <div className="cart-total" style={{ marginTop: 12 }}>
            <span>Total</span>
            <span>${total.toFixed(2)}</span>
          </div>
          <div className="field">
            <label>Your name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Sam" />
          </div>
          {error && <p className="error-text">{error}</p>}
          <button
            className="btn btn-primary"
            style={{ width: "100%" }}
            disabled={busy || cartLines.length === 0 || !name}
            onClick={placeOrder}
          >
            {busy ? "Placing order..." : "Place order"}
          </button>
        </div>
      </div>
    </div>
  );
}
