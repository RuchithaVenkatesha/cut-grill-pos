export default function BarSetup({ state, dispatch, navigateTo }) {
  return <details className="bar-setup">
    <summary><span><strong>Set up bar</strong><small>Add drinks and a bar area to your restaurant</small></span><span className={"bar-setup-badge" + (state.includeBar ? " is-enabled" : "")}>{state.includeBar ? "Bar enabled" : "Optional"}</span></summary>
    <form key={`${state.includeBar}-${state.barSettings.name}-${state.barSettings.seats}`} onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); dispatch({ type: "SAVE_BAR_SETUP", enabled: data.get("enabled") === "on", name: String(data.get("barName") || ""), seats: Number(data.get("barSeats")) }); }}>
      <label className="bar-enable-switch"><input name="enabled" type="checkbox" defaultChecked={state.includeBar} /><span><strong>Enable bar service</strong><small>Show the drinks menu, beverage inventory, and bar counter.</small></span></label>
      <div className="bar-setup-fields"><label>Bar name<input name="barName" required maxLength={40} defaultValue={state.barSettings.name} /></label><label>Bar seats<input name="barSeats" type="number" min="2" max="16" step="1" required defaultValue={state.barSettings.seats} /></label><button type="submit" className="demo-primary">Save bar setup</button></div>
      {state.includeBar && <button type="button" className="demo-text-button" onClick={() => navigateTo("inventory")}>Manage drinks and bar prices →</button>}
    </form>
  </details>;
}
