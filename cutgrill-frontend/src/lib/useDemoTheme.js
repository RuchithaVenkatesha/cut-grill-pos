import { useEffect, useState } from "react";
import { presetThemes, readThemePreferences, THEME_STORAGE_KEY, themeVariables } from "./themes";

export function useDemoTheme() {
  const [preferences, setPreferences] = useState(() => { try { return readThemePreferences(window.localStorage); } catch { return readThemePreferences(null); } });
  useEffect(() => { try { localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(preferences)); } catch { /* Apply the theme in memory if browser storage is unavailable. */ } }, [preferences]);
  const choices = preferences.personal ? [...presetThemes, preferences.personal] : presetThemes;
  const theme = choices.find((choice) => choice.id === preferences.selected) || presetThemes[0];
  return { theme, choices, variables: themeVariables(theme), select: (id) => setPreferences((current) => ({ ...current, selected: id })), save: (personal) => setPreferences({ selected: "personal", personal: { ...personal, id: "personal", name: personal.name.trim() } }) };
}
