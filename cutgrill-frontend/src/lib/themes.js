export const presetThemes = [
  { id: "classic", name: "Classic", colors: { background: "#f4f5f3", surface: "#ffffff", text: "#25323d", accent: "#ee7040" } },
  { id: "forest", name: "Forest", colors: { background: "#eff4ed", surface: "#ffffff", text: "#253e2e", accent: "#426b4f" } },
  { id: "ocean", name: "Ocean", colors: { background: "#edf5f9", surface: "#ffffff", text: "#193e54", accent: "#087d9a" } },
  { id: "plum", name: "Plum", colors: { background: "#f7f0f6", surface: "#fffcff", text: "#432c43", accent: "#9c457c" } },
  { id: "midnight", name: "Midnight", colors: { background: "#151c24", surface: "#212c38", text: "#edf3f8", accent: "#f0a16a" } },
];

const validHex = (color) => /^#[0-9a-f]{6}$/i.test(color || "");
const rgb = (hex) => [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
const luminance = (hex) => rgb(hex).map((channel) => { const value = channel / 255; return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4; }).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
export function contrastRatio(first, second) {
  const light = Math.max(luminance(first), luminance(second));
  const dark = Math.min(luminance(first), luminance(second));
  return (light + 0.05) / (dark + 0.05);
}
function blend(first, second, amount) {
  const a = rgb(first), b = rgb(second);
  return "#" + a.map((value, index) => Math.round(value * amount + b[index] * (1 - amount)).toString(16).padStart(2, "0")).join("");
}
export function validatePersonalTheme(theme) {
  if (!theme?.name?.trim() || theme.name.trim().length > 30) return "Give your theme a name of 1–30 characters.";
  if (!["background", "surface", "text", "accent"].every((key) => validHex(theme.colors?.[key]))) return "Choose a valid color for every field.";
  if (contrastRatio(theme.colors.text, theme.colors.surface) < 4.5 || contrastRatio(theme.colors.text, theme.colors.background) < 4.5) return "Increase the contrast between text and the page/panel colors so your theme stays readable.";
  return "";
}
export function themeVariables(theme) {
  const { background, surface, text, accent } = theme.colors;
  let accentText = contrastRatio(accent, "#17232d") >= contrastRatio(accent, "#ffffff") ? "#17232d" : "#ffffff";
  if (contrastRatio(accent, accentText) < 4.5) accentText = "#000000";
  const muted = blend(text, surface, 0.72);
  return { "--demo-page": background, "--demo-surface": surface, "--demo-ink": text, "--demo-orange": accent, "--demo-accent-text": accentText, "--demo-muted": contrastRatio(muted, surface) >= 4.5 ? muted : text, "--demo-line": blend(text, surface, 0.2), "--demo-soft": blend(text, surface, 0.055), "--demo-accent-soft": blend(accent, surface, 0.12) };
}
export const THEME_STORAGE_KEY = "cutgrill.demo.theme.v2";
export function readThemePreferences(storage) {
  const defaults = { selected: "classic", personal: null };
  try {
    const raw = JSON.parse(storage.getItem(THEME_STORAGE_KEY) || "null");
    if (!raw) return defaults;
    const personal = raw.personal && !validatePersonalTheme(raw.personal) ? { ...raw.personal, id: "personal" } : null;
    const selected = presetThemes.some((theme) => theme.id === raw.selected) || (raw.selected === "personal" && personal) ? raw.selected : "classic";
    return { selected, personal };
  } catch { return defaults; }
}
