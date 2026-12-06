import { useState } from "react";
import CatalogPhoto, { PhotoSelect } from "./CatalogPhoto";
import { visibleItems } from "../lib/demo";

const money = (cents, currency) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
function readProduct(form) {
  const data = new FormData(form);
  return { name: String(data.get("name") || ""), category: String(data.get("category") || ""), price: Math.round(Number(data.get("price")) * 100), stock: Number(data.get("stock")), photo: String(data.get("photo") || ""), bar: data.get("bar") === "on" };
}

function ProductFields({ item, business, currency }) {
  return <><label>Item name<input name="name" defaultValue={item?.name || ""} required maxLength={80} placeholder="Item name" /></label><label>Category<input name="category" defaultValue={item?.category || ""} required maxLength={40} placeholder="Choose a category" /></label><label>Price ({currency})<input name="price" type="number" min="0" max="1000000" step="0.01" defaultValue={item ? (item.price / 100).toFixed(2) : "5.00"} required /></label><label>Available stock<input name="stock" type="number" min="0" max="1000000" step="1" defaultValue={item?.stock ?? 10} required /></label><PhotoSelect business={business} value={item?.photo} /></>;
}

export default function InventoryEditor({ state, dispatch }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [editing, setEditing] = useState(null);
  const [adding, setAdding] = useState(false);
  const items = visibleItems(state);
  const categories = [...new Set(items.map((item) => item.category))];
  const selectedCategory = categories.includes(category) ? category : "All";
  const shown = items.filter((item) => (selectedCategory === "All" || item.category === selectedCategory) && `${item.name} ${item.category}`.toLowerCase().includes(query.trim().toLowerCase()));

  return <section className="demo-panel inventory-workspace" aria-labelledby="inventory-title">
    <div className="demo-panel-heading"><div><h2 id="inventory-title">{state.business === "restaurant" ? "Menu & inventory" : "Product inventory"}</h2><p>{state.business === "restaurant" ? "Manage your catalog here. Saved changes appear in table ordering and Menu View." : "Manage your catalog here. Saved changes appear in store checkout."}</p></div><button type="button" className="demo-primary" onClick={() => setAdding((value) => !value)}>{adding ? "Close new item" : "+ Add item"}</button></div>
    {adding && <form className="inventory-edit-form inventory-new-item" aria-label="Add catalog item" onSubmit={(event) => { event.preventDefault(); dispatch({ type: "ADD_PRODUCT", product: readProduct(event.currentTarget) }); event.currentTarget.reset(); setAdding(false); }}><h3>New {state.business === "restaurant" ? "dish or drink" : "product"}</h3><ProductFields business={state.business} currency={state.currency} />{state.business === "restaurant" && state.includeBar && <label className="inventory-bar-check"><input type="checkbox" name="bar" />Bar item</label>}<div className="inventory-edit-actions"><button type="submit" className="demo-primary">Save new item</button><button type="button" className="demo-secondary" onClick={() => setAdding(false)}>Cancel</button></div></form>}
    <div className="inventory-toolbar"><label>Search inventory<input type="search" placeholder="Item name or category" value={query} onChange={(event) => setQuery(event.target.value)} /></label><label>Category<select value={selectedCategory} onChange={(event) => setCategory(event.target.value)}><option>All</option>{categories.map((name) => <option key={name}>{name}</option>)}</select></label><span>{shown.length} of {items.length} items</span></div>
    <div className="inventory-compact-list">{shown.map((item) => <article key={item.id} className="inventory-compact-row">
      <div className="inventory-item-summary"><CatalogPhoto photo={item.photo} name={item.name} className="inventory-list-photo" /><div><h3>{item.name}</h3><p>{item.category}</p></div><strong>{money(item.price, state.currency)}</strong><span className="inventory-stock">{item.stock} in stock</span><div className="inventory-row-actions"><button type="button" className="demo-secondary" aria-expanded={editing === item.id} aria-label={`Edit ${item.name}`} onClick={() => setEditing(editing === item.id ? null : item.id)}>{editing === item.id ? "Close" : "Edit"}</button><button type="button" className="demo-remove-item" aria-label={`Remove ${item.name}`} onClick={() => dispatch({ type: "REMOVE_PRODUCT", id: item.id })}>Remove</button></div></div>
      {editing === item.id && <form key={`${item.id}-${item.name}-${item.category}-${item.price}-${item.stock}-${item.photo}`} className="inventory-edit-form" aria-label={`Edit ${item.name}`} onSubmit={(event) => { event.preventDefault(); dispatch({ type: "SAVE_PRODUCT", id: item.id, product: { ...readProduct(event.currentTarget), bar: item.bar || false } }); setEditing(null); }}><ProductFields item={item} business={state.business} currency={state.currency} /><div className="inventory-edit-actions"><button type="submit" className="demo-primary">Save changes</button><button type="button" className="demo-secondary" onClick={() => setEditing(null)}>Cancel</button></div></form>}
    </article>)}</div>
    {!shown.length && <div className="catalog-no-results"><h3>No matching items</h3><p>Try another search or choose All categories.</p></div>}
    {state.items.some((item) => item.active === false) && <details className="demo-removed-items"><summary>Removed items</summary><ul>{state.items.filter((item) => item.active === false).map((item) => <li key={item.id}><span>{item.name}</span><button type="button" className="demo-secondary" aria-label={`Restore ${item.name}`} onClick={() => dispatch({ type: "RESTORE_PRODUCT", id: item.id })}>Restore</button></li>)}</ul></details>}
  </section>;
}
