import de from "../../locales/de/ui.json";
import en from "../../locales/en/ui.json";
import es from "../../locales/es/ui.json";
import fr from "../../locales/fr/ui.json";
import it from "../../locales/it/ui.json";
import itGv10 from "../../locales/it/gv10/ui.json";
import { language } from "../app/language";

export type UiKey = keyof typeof en;

/** Interface texts per language. Missing keys fall back to English, so a partial translation works. */
const TEXTS: Record<string, Record<string, string>> = {
  en: en as Record<string, string>,
  it: { ...it, ...itGv10 } as Record<string, string>,
  fr: fr as Record<string, string>,
  de: de as Record<string, string>,
  es: es as Record<string, string>,
};

/** Interface text in the chosen language. Reading it in a component re-renders on language change. */
export function ui(key: string, params: Record<string, string | number> = {}): string {
  const text = TEXTS[language.value]?.[key] || TEXTS.en![key];
  if (!text) return key;
  return text.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
}

/** Whether a text of the interface has this key (for keys built from data). */
export const isUiKey = (key: string): key is UiKey => Object.hasOwn(en, key);

/** Signed number for modifiers: `+3`, `-1`, `0` shown as `+0`. */
export const signed = (n: number) => (n >= 0 ? `+${n}` : String(n));
