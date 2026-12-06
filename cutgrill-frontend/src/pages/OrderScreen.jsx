import { useEffect, useState, useCallback } from "react";
import Shell from "../components/Shell";
import { api, connectLive } from "../lib/api";
import { useAuth } from "../lib/auth";
import "../components/ui.css";
import "./OrderScreen.css";

const STATE_PILL = {
  open: "pill-amber",
  sent: "pill-ember",
  settled: "pill-olive",
  voided: "pill-red",
};

export default function OrderScreen() {
  const { user } = useAuth();
  const [recentOrders, setRecentOrders] = useState([]);
  const [locked, setLocked] = useState(false);
  const [lockMessage, setLockMessage] = useState("");
  const [tableNumber, setTableNumber] = useState("");
  const [order, setOrder] = useState(null);
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.menuItems().then(setItems).catch((e) => setError(e.message));
    api.categories().then(setCategories).catch((e) => setError(e.message));
  }, []);

  const refresh = useCallback(() => {
    api.orders().then(setRecentOrders).catch((e) => setError(e.message));
    api.menuItems().then(setItems).catch((e) => setError(e.message));
    if (order?.id) api.getOrder(order.id).then((data) => setOrder((current) => current?.id === data.id ? data : current)).catch((e) => setError(e.message));
  }, [order?.id]);

  useEffect(() => {
    refresh();
    return connectLive("/kitchen/ws/floor", refresh);
  }, [refresh]);

  const startTable = useCallback(async () => {
    if (!tableNumber) return;
    setError("");
    setBusy(true);
    try {
      const o = await api.createOrder({ table_number: tableNumber });
      setOrder(o);
    } catch (err) {
      if (err.status === 402) {
        setLocked(true);
        setLockMessage(err.message);
      } else {
        setError(err.message);
      }
    } finally {
      setBusy(false);
    }
  }, [tableNumber]);

  const addItem = async (itemId) => {
    if (!order) return;
    setError("");
    try {
      const updated = await api.addLine(order.id, { menu_item_id: itemId, quantity: 1 });
      setOrder(updated);
    } catch (err) {
      setError(err.message);
    }
  };

  const sendToKitchen = async () => {
    setBusy(true);
    try {
      setOrder(await api.sendToKitchen(order.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const settle = async () => {
    setBusy(true);
    try {
      setOrder(await api.settleOrder(order.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const voidOrder = async () => {
    const reason = window.prompt("Reason for void:");
    if (!reason) return;
    setBusy(true);
    try {
      setOrder(await api.requestVoid(order.id, { reason }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const newTable = () => {
    setOrder(null);
    setTableNumber("");
    setError("");
  };

  const decideVoid = async (approve) => {
    setBusy(true);
    setError("");
    try { setOrder(await api.decideVoid(order.id, { approve })); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  if (locked) {
    return (
      <Shell>
        <TrialLockCard message={lockMessage} onUnlock={() => setLocked(false)} />
      </Shell>
    );
  }

  if (!order) {
    return (
      <Shell>
        <div className="card" style={{ maxWidth: 360 }}>
          <h2 style={{ marginBottom: 6 }}>Open a table</h2>
          <p className="muted" style={{ marginTop: 0, fontSize: "0.875rem" }}>
            Enter a table number or name to start an order.
          </p>
          <div className="field">
            <label>Table</label>
            <input
              value={tableNumber}
              onChange={(e) => setTableNumber(e.target.value)}
              placeholder="Table 5"
              onKeyDown={(e) => e.key === "Enter" && startTable()}
            />
          </div>
          {error && <p className="error-text">{error}</p>}
          <button className="btn btn-primary" onClick={startTable} disabled={busy || !tableNumber}>
            Start order
          </button>
        </div>
        {recentOrders.length > 0 && <div className="card" style={{ marginTop: 20, maxWidth: 600 }}>
          <h3>Recent orders</h3>
          <p className="muted">Resume an order, including online orders.</p>
          {recentOrders.map((o) => <button key={o.id} className="btn btn-outline" style={{ margin: 4 }} onClick={() => { setOrder(o); setError(""); }}>
            {o.table_number || "Order"} · {o.state} · ${o.total.toFixed(2)}
          </button>)}
        </div>}
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="order-layout">
        <div className="menu-panel">
          <h2 style={{ marginBottom: 14 }}>Menu</h2>
          {categories.map((cat) => (
            <div key={cat.id} style={{ marginBottom: 18 }}>
              <h3 className="cat-label">{cat.name}</h3>
              <div className="item-grid">
                {items
                  .filter((i) => i.category_id === cat.id)
                  .map((i) => (
                    <button key={i.id} className="menu-item-btn" disabled={busy || ["settled", "voided"].includes(order.state)} onClick={() => addItem(i.id)}>
                      <span>{i.name}</span>
                      <span className="muted">${i.price.toFixed(2)}</span>
                    </button>
                  ))}
              </div>
            </div>
          ))}
        </div>

        <div className="cart-panel card">
          <div className="cart-header">
            <div>
              <h2>{order.table_number}</h2>
              <span className={`pill ${STATE_PILL[order.state]}`}>{order.state}</span>
            </div>
            <button className="btn-ghost-dark" onClick={newTable}>
              New table
            </button>
          </div>

          <div className="cart-lines">
            {order.lines.length === 0 && <p className="muted">No items yet — tap the menu to add.</p>}
            {order.lines.map((l) => (
              <div key={l.id} className="cart-line">
                <span>
                  {l.quantity} × {l.item_name}
                </span>
                <span>${(l.unit_price * l.quantity).toFixed(2)}</span>
              </div>
            ))}
          </div>

          <div className="cart-total">
            <span>Total</span>
            <span>${order.total.toFixed(2)}</span>
          </div>

          {error && <p className="error-text">{error}</p>}

          <div className="cart-actions">
            {order.state === "open" && (
              <>
                <button className="btn btn-secondary" onClick={sendToKitchen} disabled={busy || order.lines.length === 0}>
                  Send to kitchen
                </button>
                <button className="btn btn-outline" onClick={voidOrder} disabled={busy}>
                  Void
                </button>
              </>
            )}
            {order.state === "sent" && (
              <>
                <button className="btn btn-primary" onClick={settle} disabled={busy}>
                  Settle
                </button>
                <button className="btn btn-outline" onClick={voidOrder} disabled={busy}>
                  Void (needs manager)
                </button>
              </>
            )}
            {order.state === "settled" && (
              <>
                <p className="muted">Paid. Table closed.</p>
                <button className="btn btn-outline" onClick={voidOrder} disabled={busy}>
                  Void (needs admin)
                </button>
              </>
            )}
            {order.state === "voided" && <p className="muted">Voided.</p>}
            {order.void_request_state && order.void_request_state !== "none" && (
              <p className="muted" style={{ fontSize: "0.8125rem" }}>
                Void status: {order.void_request_state.replace("_", " ")}
              </p>
            )}
            {((order.void_request_state === "pending_manager" && ["manager", "admin"].includes(user.role)) ||
              (order.void_request_state === "pending_admin" && user.role === "admin")) && <>
                <button className="btn btn-danger" disabled={busy} onClick={() => decideVoid(true)}>Approve void</button>
                <button className="btn btn-outline" disabled={busy} onClick={() => decideVoid(false)}>Deny void</button>
              </>}
          </div>
        </div>
      </div>
    </Shell>
  );
}

function TrialLockCard({ message, onUnlock }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const subscribe = async () => {
    setBusy(true);
    setErr("");
    try {
      await api.subscribe();
      onUnlock();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card" style={{ maxWidth: 420 }}>
      <span className="pill pill-red" style={{ marginBottom: 10 }}>
        Trial ended
      </span>
      <h2 style={{ margin: "6px 0 8px" }}>{message}</h2>
      <p className="muted" style={{ fontSize: "0.875rem" }}>
        Subscribe to restore full access to order taking, kitchen, and menu management.
      </p>
      {err && <p className="error-text">{err}</p>}
      <button className="btn btn-primary" onClick={subscribe} disabled={busy}>
        {busy ? "Subscribing..." : "Subscribe now"}
      </button>
    </div>
  );
}
