import { useState } from "react";
import { pendingPickups, tableStatus, tableStatusLabels } from "../lib/dining";

const money = (cents, currency) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);

export default function DiningRoom({ state, dispatch, navigateTo }) {
  const [editing, setEditing] = useState(false);
  const selected = state.tables.includes(state.current) ? state.current : null;
  const details = selected ? state.tableDetails[selected] : null;
  const pickups = pendingPickups(state);
  const available = state.tables.filter((table) => tableStatus(state, table) === "available").length;
  const seats = state.tables.reduce((sum, table) => sum + (state.tableDetails[table]?.seats || 4), 0);

  function chooseTable(table) {
    dispatch({ type: "SELECT_TABLE", table });
    if (!editing) navigateTo("orders");
  }

  return <div className="dining-room-layout">
    <section className="demo-panel dining-room-panel" aria-labelledby="dining-room-title">
      <div className="dining-room-heading"><div><p className="room-eyebrow">YOUR FLOOR, AT A GLANCE</p><h2 id="dining-room-title">Dining room</h2><p>{editing ? "Select a table to change its shape or seating. Move tables to adjust the layout." : "Choose a table to start an order or return to its current bill."}</p></div><button className="demo-secondary" type="button" aria-pressed={editing} onClick={() => { navigateTo("room"); setEditing((value) => !value); }}>{editing ? "Done editing" : "Edit layout"}</button></div>
      <div className="room-stats"><span><strong>{state.tables.length}</strong> tables</span><span><strong>{available}</strong> available</span><span><strong>{seats}</strong> seats</span>{state.includeBar && <span><strong>{state.barSettings.seats}</strong> bar seats</span>}</div>
      <div className="room-status-legend">{Object.entries(tableStatusLabels).map(([key, label]) => <span key={key}><i className={`room-status-dot status-${key}`} />{label}</span>)}</div>
      <div className={"room-floorplan" + (editing ? " is-editing" : "")} aria-label="Dining room floor plan">
        <div className="room-windows" aria-hidden="true"><span /> <span /> <span /></div>
        <div className="room-kitchen-label" aria-hidden="true">Kitchen pass</div>
        <div className="room-tables">{state.tables.map((table) => {
          const setting = state.tableDetails[table] || { seats: 4, shape: "square" };
          const status = tableStatus(state, table);
          return <button key={table} type="button" className={`floor-table shape-${setting.shape} table-${status}${selected === table ? " is-selected" : ""}`} aria-label={`${table}, ${setting.seats} seats, ${tableStatusLabels[status]}`} onClick={() => chooseTable(table)}>
            <span className="table-chairs" aria-hidden="true">{Array.from({ length: setting.seats }, (_, index) => <i key={index} style={{ "--chair-index": index, "--chair-count": setting.seats }} />)}</span>
            <span className="table-surface"><strong>{table}</strong><small>{setting.seats} seats</small></span>
            <span className="floor-table-status">{tableStatusLabels[status]}</span>
          </button>;
        })}</div>
        {state.includeBar && <div className="room-bar-counter" aria-label={`${state.barSettings.name}, ${state.barSettings.seats} bar seats`}><span>{state.barSettings.name}</span><div aria-hidden="true">{Array.from({ length: state.barSettings.seats }, (_, index) => <i key={index} />)}</div></div>}
        <div className="room-entrance" aria-hidden="true">Entrance ↑</div>
      </div>
      {editing && <div className="room-layout-editor">
        {selected && <section className="room-selected-editor" aria-label={`Edit ${selected}`}><h3>{selected}</h3><form key={`${selected}-${details?.shape}-${details?.seats}`} onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); dispatch({ type: "UPDATE_TABLE", table: selected, shape: form.get("shape"), seats: Number(form.get("seats")) }); }}>
          <label>Shape<select name="shape" defaultValue={details?.shape}><option value="round">Round</option><option value="square">Square</option><option value="rectangle">Rectangle</option></select></label><label>Seats<select name="seats" defaultValue={details?.seats}>{[2, 4, 6, 8].map((count) => <option key={count}>{count}</option>)}</select></label><button type="submit" className="demo-secondary">Save table</button>
        </form><div className="room-table-actions"><button type="button" className="demo-secondary" disabled={state.tables[0] === selected} onClick={() => dispatch({ type: "MOVE_TABLE", table: selected, offset: -1 })}>Move earlier</button><button type="button" className="demo-secondary" disabled={state.tables.at(-1) === selected} onClick={() => dispatch({ type: "MOVE_TABLE", table: selected, offset: 1 })}>Move later</button><button type="button" className="demo-remove-item" onClick={() => dispatch({ type: "REMOVE_TABLE", table: selected })}>Remove {selected}</button></div></section>}
        <form className="room-add-table" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); dispatch({ type: "ADD_TABLE", name: String(form.get("name") || ""), shape: form.get("shape"), seats: Number(form.get("seats")) }); event.currentTarget.reset(); }}><h3>Add a table</h3><label>Table name<input name="name" required maxLength={40} placeholder="e.g. Patio 1" /></label><label>Shape<select name="shape" defaultValue="square"><option value="round">Round</option><option value="square">Square</option><option value="rectangle">Rectangle</option></select></label><label>Seats<select name="seats" defaultValue="4">{[2, 4, 6, 8].map((count) => <option key={count}>{count}</option>)}</select></label><button type="submit" className="demo-primary">Add table</button></form>
      </div>}
    </section>
    <aside className="demo-panel room-service-panel"><h2>Service overview</h2><p>Table orders and online pickups stay together in your kitchen.</p><button type="button" className="demo-primary demo-full" onClick={() => navigateTo("menu")}>Menu View · online pickup ↗</button><button type="button" className="demo-secondary demo-full" onClick={() => navigateTo("kitchen")}>Open kitchen tickets</button>
      <div className="room-pickup-heading"><h3>Pickup orders</h3><span>{pickups.length}</span></div>
      {!pickups.length ? <div className="room-empty-pickups"><strong>No pickups waiting</strong><p>Place a sample order from Menu View to see it here.</p></div> : <ul className="room-pickup-list">{pickups.map((pickup) => <li key={pickup.key}><button type="button" onClick={() => { dispatch({ type: "SELECT_PICKUP", key: pickup.key }); navigateTo("orders"); }}><strong>{pickup.key}</strong><span>{pickup.customer.name} · {pickup.status}</span><small>{money(pickup.total, state.currency)} · checkout on collection →</small></button></li>)}</ul>}
    </aside>
  </div>;
}
