/** Funzioni pure per le regole armi/armature del sistema G.V.
 * Lavorano sugli oggetti dati già letti dal pack `gv10:item/…` (es. `entry.data.weapon`),
 * quindi non contengono dati hardcoded: i numeri vivono in `data/gv10/items.json`.
 */
import type { Entry } from "../../data/schema";

export type WeaponSize = "G" | "M" | "P" | "m";

export interface WeaponData {
  /** Arma semplice (colonna "Semplice" della tabella G.V.). */
  simple: boolean;
  /** Arma esotica (colonna "Esotica" della tabella G.V.). */
  exotic: boolean;
  /** melee | ranged. */
  kind: string;
  group: string;
  size: WeaponSize;
  /** Tiro per colpire (TXC). */
  txc: number;
  /** Danno per livello: 1-2 → dmg1, 3-5 → dmg3, 6-8 → dmg6, 9+ → dmg9. */
  dmg1: string;
  dmg3: string;
  dmg6: string;
  dmg9: string;
  /** Gittata in quadretti; 0 = mischia. */
  reach: number;
  /** Numero di attacchi (balestra a ripetizione: 5). */
  extraAttacks?: number;
}

export interface ArmorData {
  group: "Leggere" | "Pesanti" | "Scudi";
  ca: number;
  /** Riduzione danno, solo danni fisici (es. 8 danni - RD 2 = 6). */
  rd: number;
  /** Malus difesa Riflessi (già negativo). */
  dr: number;
  movement: number;
  abilities: number;
  /** Malus concentrazione magie con componente S (tiro 10 + x + livello del potere). */
  powers: number;
}

export function weaponDamageLevel(w: WeaponData, level: number): string {
  const index = level <= 2 ? 0 : level <= 5 ? 1 : level <= 8 ? 2 : 3;
  return [w.dmg1, w.dmg3, w.dmg6, w.dmg9][index] ?? w.dmg1;
}

export function weaponTxC(w: WeaponData): number {
  return w.txc;
}

export function armorDamageReduction(a: ArmorData): number {
  return a.rd;
}

export function armorReflexMalus(a: ArmorData): number {
  return a.dr;
}

export function armorCaBonus(a: ArmorData): number {
  return a.ca;
}

export function armorPowerMalus(a: ArmorData): number {
  return a.powers;
}

export function armorMovementMalus(a: ArmorData): number {
  return a.movement;
}

export function armorAbilitiesMalus(a: ArmorData): number {
  return a.abilities;
}

/** CD del tiro di concentrazione per lanciare un potere con componente S indossando un'armatura.
 * 10 + |malus poteri dell'armatura| + livello del potere. undefined quando non è richiesto. */
export function armorConcentrationCd(
  character: { inventory: readonly { itemId: string; equipped: boolean }[] },
  index: ReadonlyMap<string, Entry> | undefined,
  spellId: string,
): number | undefined {
  if (!index) return undefined;
  const spell = index.get(spellId);
  const components = spell?.data?.components as string[] | undefined;
  if (!components?.includes("S")) return undefined;
  const level = typeof spell?.data?.level === "number" ? spell.data.level : 0;
  let malus = 0;
  for (const item of character.inventory) {
    if (!item.equipped) continue;
    const entry = index.get(item.itemId);
    const armor = entry?.data?.armor as { powers?: number } | undefined;
    if (armor?.powers && armor.powers < 0) malus += armor.powers;
  }
  if (malus === 0) return undefined;
  return 10 + Math.abs(malus) + level;
}
