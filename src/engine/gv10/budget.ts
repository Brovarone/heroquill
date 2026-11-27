/**
 * gv10 — Budget PL e punti liberi (funzioni pure, TDD).
 * MOTIVAZIONE: Separare la logica di calcolo dal motore 5e; testabile in isolamento.
 * Usa le costanti da customRules.ts per single source of truth.
 */

import {
  calculatePLBudget,
  calculatePLSpent,
  freeDefensePoints,
  freeAttackPoints,
} from "../../data/customRules";
import type { ClassLevel } from "../character";

/** Livello totale personaggio = somma livelli classi */
export const getTotalLevel = (classes: readonly ClassLevel[]): number =>
  classes.reduce((sum, c) => sum + Math.max(0, c.level), 0);

/** Livello in una classe specifica (per classId) */
export const getClassLevel = (classes: readonly ClassLevel[], classId: string): number =>
  classes.find((c) => c.classId === classId)?.level ?? 0;

/** Livello per classType (warrior/rogue/mage/priest) — somma livelli di classi di quel tipo.
 * Richiede che le classi abbiano classType nel pack; qui usiamo una Map classId→classType.
 * MOTIVAZIONE: In gv10 i prerequisiti usano classType; il motore deriva il type dal pack.
 */
export const getLevelByType = (
  classes: readonly ClassLevel[],
  classType: "warrior" | "rogue" | "mage" | "priest",
  classTypeMap: Map<string, "warrior" | "rogue" | "mage" | "priest">,
): number => {
  let total = 0;
  for (const c of classes) {
    const type = classTypeMap.get(c.classId);
    if (type === classType) total += Math.max(0, c.level);
  }
  return total;
};

/** Budget PL totale = livello_totale × 20 (incluso livello 1) */
export const getPLBudget = (classes: readonly ClassLevel[]): number =>
  calculatePLBudget(getTotalLevel(classes));

/** PL spesi = somma costi acquisti + spellSlots × costo(spell_slot) */
export const getPLSpent = (
  purchases: readonly { category: string; entry: string }[],
  spellSlots: number,
): number => {
  // Cast a PurchaseCategory[] per usare calculatePLSpent
  const typed = purchases.map((p) => ({ category: p.category as import("../../data/customRules").PurchaseCategory }));
  return calculatePLSpent(typed, spellSlots);
};

/** PL rimanenti = budget - spesi (mai negativo) */
export const getPLRemaining = (classes: readonly ClassLevel[], purchases: readonly { category: string; entry: string }[], spellSlots: number): number =>
  Math.max(0, getPLBudget(classes) - getPLSpent(purchases, spellSlots));

/** Punti difesa liberi da allocare = livello_totale (1 per livello, incluso 1°) */
export const getFreeDefensePoints = (classes: readonly ClassLevel[]): number =>
  freeDefensePoints(getTotalLevel(classes));

/** Punti attacco liberi da allocare = livello_totale (1 per livello, incluso 1°) */
export const getFreeAttackPoints = (classes: readonly ClassLevel[]): number =>
  freeAttackPoints(getTotalLevel(classes));

/** Punti difesa già allocati */
export const getAllocatedDefensePoints = (defense: { reflex: number; will: number; fortitude: number }): number =>
  defense.reflex + defense.will + defense.fortitude;

/** Punti attacco già allocati */
export const getAllocatedAttackPoints = (attack: { physical: number; magical: number; divine: number }): number =>
  attack.physical + attack.magical + attack.divine;

/** Punti difesa non ancora allocati (>= 0 se validi) */
export const getUnallocatedDefensePoints = (classes: readonly ClassLevel[], defense: { reflex: number; will: number; fortitude: number }): number =>
  Math.max(0, freeDefensePoints(getTotalLevel(classes)) - (defense.reflex + defense.will + defense.fortitude));

/** Punti attacco non ancora allocati (>= 0 se validi) */
export const getUnallocatedAttackPoints = (classes: readonly ClassLevel[], attack: { physical: number; magical: number; divine: number }): number =>
  Math.max(0, freeAttackPoints(getTotalLevel(classes)) - (attack.physical + attack.magical + attack.divine));

/** Verifica che l'allocazione difesa sia valida (somma <= punti liberi, tutti >= 0) */
export const isDefenseAllocationValid = (classes: readonly ClassLevel[], defense: { reflex: number; will: number; fortitude: number }): boolean =>
  defense.reflex >= 0 && defense.will >= 0 && defense.fortitude >= 0 &&
  (defense.reflex + defense.will + defense.fortitude) <= freeDefensePoints(getTotalLevel(classes));

/** Verifica che l'allocazione attacco sia valida */
export const isAttackAllocationValid = (classes: readonly ClassLevel[], attack: { physical: number; magical: number; divine: number }): boolean =>
  attack.physical >= 0 && attack.magical >= 0 && attack.divine >= 0 &&
  (attack.physical + attack.magical + attack.divine) <= freeAttackPoints(getTotalLevel(classes));

/** Risultato validazione budget completo */
export interface BudgetValidation {
  ok: boolean;
  errors: string[];
}

/** Valida budget completo: PL, difesa, attacco */
export const validateBudget = (
  classes: readonly ClassLevel[],
  pointBuy: { defense: { reflex: number; will: number; fortitude: number }; attack: { physical: number; magical: number; divine: number }; purchases: { category: string; entry: string }[]; spellSlots: number },
): BudgetValidation => {
  const errors: string[] = [];
  const totalLevel = getTotalLevel(classes);
  const budget = calculatePLBudget(totalLevel);
  const spent = getPLSpentFromPointBuy(pointBuy);

  if (spent > budget) errors.push(`PL spesi (${spent}) superano budget (${budget})`);
  if (!isDefenseAllocationValid(classes, pointBuy.defense)) {
    errors.push(`Allocazione difesa invalida: ${getAllocatedDefensePoints(pointBuy.defense)}/${freeDefensePoints(getTotalLevel(classes))} punti usati`);
  }
  if (!isAttackAllocationValid(classes, pointBuy.attack)) {
    errors.push(`Allocazione attacco invalida: ${getAllocatedAttackPoints(pointBuy.attack)}/${freeAttackPoints(getTotalLevel(classes))} punti usati`);
  }
  return { ok: errors.length === 0, errors };
};

/** Helper interno: calcola PL spesi per validateBudget (usa purchases del pointBuy) */
function getPLSpentFromPointBuy(pointBuy: { purchases: { category: string; entry: string }[]; spellSlots: number }): number {
  const typed = pointBuy.purchases.map((p) => ({ category: p.category as import("../../data/customRules").PurchaseCategory }));
  return calculatePLSpent(typed, pointBuy.spellSlots);
}