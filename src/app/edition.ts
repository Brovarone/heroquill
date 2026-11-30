import type { Character } from "../engine/character";

export type Ruleset = Character["ruleset"];

/** The editions in the order they are offered. */
export const EDITIONS: Ruleset[] = ["srd51", "srd52"];

/**
 * What the first step of a character offers: the two editions, and the homebrew point-buy system
 * (`gv10`), which uses the words of the 2014 SRD (skills, schools, damage types) and the content of a pack.
 */
export type RulesChoice = Ruleset | "gv10";

/** The rules a character follows, as the first step names them. */
export const rulesChoiceOf = (c: { ruleset: Ruleset; system?: string | undefined }): RulesChoice =>
  c.system === "gv10" ? "gv10" : c.ruleset;

/** The editions whose rules are loaded, in the order they are offered. */
export const editionsIn = (packRulesets: string[]): Ruleset[] =>
  EDITIONS.filter((e) => packRulesets.includes(e));
