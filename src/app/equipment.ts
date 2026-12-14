import { type BoardSlot, equipItem, unequipItem } from "../engine/slots";
import type { Character } from "../engine/character";
import type { Entry } from "../data/schema";
import { character, content, updateCharacter } from "./store";

type Gv10ProficiencyRule = {
  weaponGroups: number;
  weaponSingles: number;
  armorSingles: number;
  tools: number;
  allSimpleWeapons: boolean;
};

/** G.V.: un personaggio può equipaggiare quest'arma o quest'armatura? (competenza per gruppo o arma singola, o tutte le semplici). */
export function canEquipGv10Item(
  ch: Character | undefined,
  index: ReadonlyMap<string, Entry>,
  itemId: string,
): boolean {
  if (ch?.system !== "gv10") return true;
  const entry = index.get(itemId);
  if (!entry || entry.kind !== "item") return true;
  const w = (entry.data as { weapon?: { group?: string; simple?: boolean; exotic?: boolean } }).weapon;
  const a = (entry.data as { armor?: { group?: string; exotic?: boolean } }).armor;
  const sel = ch.selections ?? {};
  // Competenze di classe e scelte dai benefici di addestramento valgono allo stesso modo.
  const ids = (...keys: string[]) =>
    new Set<string>(keys.flatMap((k) => (sel[k] as string[] | undefined) ?? []));
  const wp = ids("proficiency:weapon", "benefit:weapon");
  const ap = ids("proficiency:armor", "benefit:armor");
  const allSimple = (ch.classes.flatMap((cl) => {
    const e = index.get(cl.classId);
    return e ? (e.data as { proficiency?: Gv10ProficiencyRule } | undefined)?.proficiency : undefined;
  }) as Gv10ProficiencyRule[]).some((p) => p?.allSimpleWeapons === true);
  // Senza il talento dedicato un esotico non è mai equipaggiabile, né da gruppo né da scelta singola.
  const knowsExotic = ch.feats.includes("gv10:feat/conoscenze-esotiche");
  const canExoticWeapon =
    knowsExotic || ch.feats.includes("gv10:feat/addestramento-in-un-arma-esotica");
  const canExoticArmor =
    knowsExotic || ch.feats.includes("gv10:feat/addestramento-in-un-armatura-esotica");
  if (w) {
    if (w.exotic && !canExoticWeapon) return false;
    if (allSimple && w.simple) return true;
    return wp.has(itemId) || (w.group ? wp.has(w.group) : false);
  }
  if (a) return (!a.exotic || canExoticArmor) && ap.has(itemId);
  return true;
}

/** Puts an item of the inventory on, in the given place or the first that fits, taking off what was there. */
export function putOn(itemId: string, slot?: BoardSlot): void {
  const index = content.value?.index;
  const ch = character.value;
  if (!index) return;
  if (!canEquipGv10Item(ch, index, itemId)) return;
  updateCharacter((d) => equipItem(d.inventory, index, itemId, slot));
}

/** Takes an item off: it stays in the inventory, in the backpack. */
export function takeOff(itemId: string): void {
  updateCharacter((d) => unequipItem(d.inventory, itemId));
}
