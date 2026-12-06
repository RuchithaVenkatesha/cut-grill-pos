import { useState } from "react";
import { validatePersonalTheme } from "../lib/themes";

export default function ThemePicker({ controller }) {
  const [error, setError] = useState("");
  const { theme, choices, select, save } = controller;
  return <details className="demo-theme-picker">
    <summary><span className="theme-current-swatch" style={{ background: theme.colors.accent }} />Theme <span aria-hidden="true">⌄</span></summary>
    <div className="theme-picker-panel">
      <h2>Make it feel like your business</h2>
      <p>Choose a preset or create a personal theme. Your choice is saved in this browser.</p>
      <div className="theme-presets">{choices.map((choice) => <button key={choice.id} type="button" aria-pressed={theme.id === choice.id} onClick={() => { select(choice.id); setError(""); }}>
        <span className="theme-preview" style={{ background: choice.colors.background, borderColor: choice.colors.text }}><span style={{ background: choice.colors.surface }} /><i style={{ background: choice.colors.accent }} /></span><strong>{choice.name}</strong>
      </button>)}</div>
      <details className="theme-custom-form"><summary>Create a personal theme</summary>
        <form key={theme.id + theme.name} onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); const personal = { name: String(data.get("name") || ""), colors: Object.fromEntries(["background", "surface", "text", "accent"].map((key) => [key, data.get(key)])) }; const problem = validatePersonalTheme(personal); setError(problem); if (!problem) save(personal); }}>
          <label>Theme name<input name="name" maxLength={30} defaultValue={theme.id === "personal" ? theme.name : "My theme"} required /></label>
          <div className="theme-colors">{[["background", "Page"], ["surface", "Panels"], ["text", "Text"], ["accent", "Accent"]].map(([key, name]) => <label key={key}>{name}<input name={key} type="color" defaultValue={theme.colors[key]} /></label>)}</div>
          {error && <p className="theme-error" role="alert">{error}</p>}
          <button className="demo-primary" type="submit">Save personal theme</button>
        </form>
      </details>
    </div>
  </details>;
}
