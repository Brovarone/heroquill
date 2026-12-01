import { readFileSync, readdirSync } from "node:fs";
import { withOriginRules } from "../data/originRules";
import { type Pack, parsePack } from "../data/schema";

/** The files of the built-in point-buy pack (`data/gv10/*.json`), the same way the app loads them. */
export const HOMEBREW_DIR = "data/gv10";
export const HOMEBREW_STRINGS = "locales/it/gv10";

export const homebrewFiles = readdirSync(HOMEBREW_DIR)
  .filter((f) => f.endsWith(".json"))
  .sort();

export const loadHomebrewPack = (file: string): Pack =>
  withOriginRules(parsePack(JSON.parse(readFileSync(`${HOMEBREW_DIR}/${file}`, "utf8"))));

export const loadHomebrewStrings = (file: string): Record<string, string> =>
  JSON.parse(readFileSync(`${HOMEBREW_STRINGS}/${file}`, "utf8"));

export const homebrewPacks = homebrewFiles.map(loadHomebrewPack);
