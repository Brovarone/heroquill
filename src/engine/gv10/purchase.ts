import {
  type ClassLevelInput,
  type PurchaseCategory,
  SLOT_COST,
  SPELL_COST,
  costOf,
  meetsLevelRequirement,
  purchaseOfCategory,
} from "../../data/customRules";
import type { Entry } from "../../data/schema";
import type { Character, ClassSpells } from "../character";

export type OfferState =
  /** Already taken. */
  | "owned"
  /** The level it asks for is not reached. */
  | "level"
  /** Not enough Level Points left. */
  | "budget"
  | "available";

export interface Offer {
  id: string;
  category: PurchaseCategory | "spell";
  cost: number;
  state: OfferState;
  /** The level it asks for, to tell the person. */
  needs: { total?: number; inClass?: number };
}

const numberOf = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

const stateOf = (owned: boolean, levelOk: boolean, cost: number, remaining: number): OfferState =>
  owned ? "owned" : !levelOk ? "level" : cost > remaining ? "budget" : "available";

/** What a feat, style, discipline, domain or benefit is to this character: its cost, and whether it can be taken. */
export function featOffer(
  entry: Entry,
  held: readonly string[],
  classes: readonly ClassLevelInput[],
  remaining: number,
): Offer | undefined {
  const category = purchaseOfCategory(entry.data.category);
  if (!category) return undefined;
  const minLevel = numberOf(entry.data.minLevel);
  const minClassLevel = numberOf(entry.data.minClassLevel);
  const classId = typeof entry.data.class === "string" ? entry.data.class : undefined;
  const levelOk = meetsLevelRequirement(category, { minLevel, minClassLevel, classId }, classes);
  const cost = costOf(category);
  return {
    id: entry.id,
    category,
    cost,
    state: stateOf(held.includes(entry.id), levelOk, cost, remaining),
    needs: {
      ...(minLevel !== undefined && { total: minLevel }),
      ...(minClassLevel !== undefined && { inClass: minClassLevel }),
    },
  };
}

/** The same for a spell of the book of a mage. */
export function spellOffer(
  entry: Entry,
  book: readonly string[],
  classes: readonly ClassLevelInput[],
  remaining: number,
): Offer {
  const minClassLevel = numberOf(entry.data.minClassLevel);
  const levelOk = meetsLevelRequirement("spell", { minClassLevel }, classes);
  return {
    id: entry.id,
    category: "spell",
    cost: SPELL_COST,
    state: stateOf(book.includes(entry.id), levelOk, SPELL_COST, remaining),
    needs: { ...(minClassLevel !== undefined && { inClass: minClassLevel }) },
  };
}

export const slotCost = SLOT_COST;

// ── Edits to a character (they change the one they are given) ──────────────
export function buyFeat(character: Pick<Character, "feats">, id: string): void {
  if (!character.feats.includes(id)) character.feats = [...character.feats, id];
}

export function refundFeat(character: Pick<Character, "feats">, id: string): void {
  character.feats = character.feats.filter((f) => f !== id);
}

const picksOf = (character: Pick<Character, "spells">, classId: string): ClassSpells => {
  const found = character.spells[classId] ?? { cantrips: [], known: [], prepared: [] };
  character.spells[classId] = found;
  return found;
};

export function buySpell(character: Pick<Character, "spells">, classId: string, id: string): void {
  const picks = picksOf(character, classId);
  if (!picks.known.includes(id)) picks.known = [...picks.known, id];
}

/** Giving a spell back takes it out of the prepared ones too. */
export function refundSpell(
  character: Pick<Character, "spells">,
  classId: string,
  id: string,
): void {
  const picks = picksOf(character, classId);
  picks.known = picks.known.filter((s) => s !== id);
  picks.prepared = picks.prepared.filter((s) => s !== id);
}

/** Prepares a spell of the book in a slot, or puts it away. */
export function togglePrepared(
  character: Pick<Character, "spells">,
  classId: string,
  id: string,
): void {
  const picks = picksOf(character, classId);
  if (!picks.known.includes(id)) return;
  picks.prepared = picks.prepared.includes(id)
    ? picks.prepared.filter((s) => s !== id)
    : [...picks.prepared, id];
}
