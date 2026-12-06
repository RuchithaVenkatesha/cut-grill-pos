import { useEffect, useState } from "react";
import Shell from "../components/Shell";
import { api } from "../lib/api";
import "../components/ui.css";
import "./AdminDashboard.css";

export default function AdminDashboard() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [trial, setTrial] = useState(null);
  const [editing, setEditing] = useState({}); // itemId -> { price, stock_qty }
  const [error, setError] = useState("");
  const [newItem, setNewItem] = useState({ name: "", price: "", category_id: "", stock_qty: "" });

  const load = () => {
    setError("");
    api.allMenuItems().then(setItems).catch((e) => setError(e.message));
    api.categories().then((cats) => {
      setCategories(cats);
      setNewItem((n) => ({ ...n, category_id: n.category_id || cats[0]?.id || "" }));
    }).catch((e) => setError(e.message));
    api.trialStatus().then(setTrial).catch((e) => setError(e.message));
  };

  useEffect(load, []);

  const startEdit = (item) => {
    setEditing((e) => ({ ...e, [item.id]: { price: item.price, stock_qty: item.stock_qty } }));
  };

  const changeEdit = (id, field, value) => {
    setEditing((e) => ({ ...e, [id]: { ...e[id], [field]: value } }));
  };

  const saveEdit = async (id) => {
    setError("");
    try {
      await api.updateMenuItem(id, {
        price: parseFloat(editing[id].price),
        stock_qty: parseInt(editing[id].stock_qty, 10),
      });
      setEditing((e) => {
        const next = { ...e };
        delete next[id];
        return next;
      });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (id) => {
    setError("");
    try {
      await api.removeMenuItem(id);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const restore = async (id) => {
    setError("");
    try {
      await api.restoreMenuItem(id);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const addItem = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.createMenuItem({
        name: newItem.name,
        price: parseFloat(newItem.price),
        category_id: newItem.category_id,
        stock_qty: parseInt(newItem.stock_qty || "0", 10),
      });
      setNewItem((n) => ({ ...n, name: "", price: "", stock_qty: "" }));
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Shell>
      <h2 style={{ marginBottom: 18 }}>Menu &amp; inventory</h2>

      {trial && (
        <div className="card trial-card">
          <span>{trial.message}</span>
          {!trial.subscribed && (
            <button className="btn btn-outline" onClick={() => api.subscribe().then(load).catch((e) => setError(e.message))}>
              Subscribe
            </button>
          )}
        </div>
      )}

      {error && <p className="error-text">{error}</p>}

      <table className="admin-table">
        <thead>
          <tr>
            <th>Item</th>
            <th>Category</th>
            <th>Price</th>
            <th>Stock</th>
            <th>Status</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const cat = categories.find((c) => c.id === item.category_id);
            const isEditing = editing[item.id];
            return (
              <tr key={item.id} className={item.active ? "" : "row-inactive"}>
                <td>{item.name}</td>
                <td className="muted">{cat?.name}</td>
                <td>
                  {isEditing ? (
                    <input
                      className="table-input"
                      type="number"
                      step="0.01"
                      value={isEditing.price}
                      onChange={(e) => changeEdit(item.id, "price", e.target.value)}
                    />
                  ) : (
                    `$${item.price.toFixed(2)}`
                  )}
                </td>
                <td>
                  {isEditing ? (
                    <input
                      className="table-input"
                      type="number"
                      value={isEditing.stock_qty}
                      onChange={(e) => changeEdit(item.id, "stock_qty", e.target.value)}
                    />
                  ) : item.track_stock ? (
                    item.stock_qty
                  ) : (
                    <span className="muted">n/a</span>
                  )}
                </td>
                <td>
                  <span className={`pill ${item.active ? "pill-olive" : "pill-red"}`}>
                    {item.active ? "On menu" : "Removed"}
                  </span>
                </td>
                <td className="row-actions">
                  {!item.active ? (
                    <button className="btn btn-outline btn-sm" onClick={() => restore(item.id)}>
                      Restore
                    </button>
                  ) : isEditing ? (
                    <button className="btn btn-primary btn-sm" onClick={() => saveEdit(item.id)}>
                      Save
                    </button>
                  ) : (
                    <>
                      <button className="btn btn-outline btn-sm" onClick={() => startEdit(item)}>
                        Edit
                      </button>
                      <button className="btn btn-danger btn-sm" onClick={() => remove(item.id)}>
                        Remove
                      </button>
                    </>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <h3 style={{ margin: "28px 0 12px" }}>Add menu item</h3>
      <form className="card add-item-form" onSubmit={addItem}>
        <input
          placeholder="Name"
          required
          value={newItem.name}
          onChange={(e) => setNewItem((n) => ({ ...n, name: e.target.value }))}
        />
        <select
          value={newItem.category_id}
          onChange={(e) => setNewItem((n) => ({ ...n, category_id: e.target.value }))}
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          placeholder="Price"
          type="number"
          required
          min="0"
          step="0.01"
          value={newItem.price}
          onChange={(e) => setNewItem((n) => ({ ...n, price: e.target.value }))}
        />
        <input
          placeholder="Stock"
          type="number"
          min="0"
          value={newItem.stock_qty}
          onChange={(e) => setNewItem((n) => ({ ...n, stock_qty: e.target.value }))}
        />
        <button className="btn btn-primary" type="submit">
          Add
        </button>
      </form>
    </Shell>
  );
}
