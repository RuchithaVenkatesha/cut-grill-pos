import { useState } from "react";
import CatalogPhoto from "./CatalogPhoto";

const money = (cents, currency) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);

export default function CatalogBrowser({ items, currency, onAdd, disabled = false, label = "Search menu", availabilityOnly = false }) {
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const categories = [...new Set(items.map((item) => item.category))];
  const activeCategory = categories.includes(category) ? category : "All";
  const query = search.trim().toLowerCase();
  const matches = items.filter((item) => (activeCategory === "All" || item.category === activeCategory) && `${item.name} ${item.category}`.toLowerCase().includes(query));
  const groups = [...new Set(matches.map((item) => item.category))];

  return <div className="catalog-browser">
    <label className="catalog-search"><span>{label}</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={label.toLowerCase().includes("product") ? "Find a product or category" : "Find a dish, drink, or category"} /></label>
    <div className="catalog-category-tabs" aria-label="Product categories">
      {["All", ...categories].map((name) => <button type="button" key={name} aria-pressed={activeCategory === name} onClick={() => setCategory(name)}>{name}<span>{name === "All" ? items.length : items.filter((item) => item.category === name).length}</span></button>)}
    </div>
    {!matches.length && <div className="catalog-no-results"><h3>No matching items</h3><p>Try a different name or category.</p><button type="button" className="demo-secondary" onClick={() => { setSearch(""); setCategory("All"); }}>Show all items</button></div>}
    {groups.map((group) => <section className="catalog-category-section" key={group} aria-label={group}>
      <div className="catalog-category-heading"><h3>{group}</h3><span>{matches.filter((item) => item.category === group).length} items</span></div>
      <div className="compact-menu-grid">{matches.filter((item) => item.category === group).map((item) => <article className="compact-menu-item" key={item.id}>
        <CatalogPhoto photo={item.photo} name={item.name} className="compact-dish-photo" />
        <div className="compact-dish-info"><h4>{item.name}</h4><p>{money(item.price, currency)}</p><small>{item.stock > 0 ? availabilityOnly ? "Available for pickup" : `${item.stock} available` : "Currently unavailable"}</small></div>
        <button type="button" className="compact-add-item" aria-label={`Add ${item.name}`} disabled={disabled || item.stock === 0} onClick={() => onAdd(item.id)}><span aria-hidden="true">+</span><span>Add</span></button>
      </article>)}</div>
    </section>)}
  </div>;
}
