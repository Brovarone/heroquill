/**
 * gv10 — Pool Magia/Divini (PM/PD) (funzioni pure, TDD).
 * MOTIVAZIONE: Calcolo pool separato dal motore 5e; PM = 10 + L(L+1) per Mago, PD = 10 + L(L+1) per Sacerdote.
 * Bonus da talenti arrivano via `uses {reserve:"pm"|"pd"}` nel pack.
 */

import type { ClassTypeMap } from "./prereq";

/** Formula base pool: 10 + L(L+1) se L>0, altrimenti 0 */
const calculatePoolBase = (level: number): number =>
  level <= 0 ? 0 : 10 + level * (level + 1);

/** Calcola PM massimi per livello Mago: 10 + L(L+1) dove L = livello in classType "mage" */
export const calculateMaxPM = (classes: readonly { classId: string; level: number }[], classTypeMap: ClassTypeMap): number => {
  const mageLevel = classes
    .filter((c) => classTypeMap.get(c.classId) === "mage")
    .reduce((sum, c) => sum + Math.max(0, c.level), 0);
  return calculatePoolBase(mageLevel);
};

/** Calcola PD massimi per livello Sacerdote: 10 + L(L+1) dove L = livello in classType "priest" */
export const calculateMaxPD = (classes: readonly { classId: string; level: number }[], classTypeMap: ClassTypeMap): number => {
  const priestLevel = classes
    .filter((c) => classTypeMap.get(c.classId) === "priest")
    .reduce((sum, c) => sum + Math.max(0, c.level), 0);
  return calculatePoolBase(priestLevel);
};

/** Pool massimi combinati (per UI) */
export interface MagicPoolsMax {
  pm: number;
  pd: number;
}

/** Calcola PM/PD massimi dai livelli classi */
export const calculateMagicPoolsMax = (classes: readonly { classId: string; level: number }[], classTypeMap: ClassTypeMap): MagicPoolsMax => ({
  pm: calculateMaxPM(classes, classTypeMap),
  pd: calculateMaxPD(classes, classTypeMap),
});

/** Tabella PM per livello Mago (L=1..20): 10 + L(L+1) = 12, 16, 22, 30, 40, 52, 66, 82, 100, 120, 142, 166, 192, 220, 250, 282, 316, 352, 390, 430 */
export const PM_TABLE: Record<number, number> = Object.fromEntries(
  Array.from({ length: 20 }, (_, i) => i + 1).map((L) => [L, 10 + L * (L + 1)])
);

/** Tabella PD per livello Sacerdote (identica a PM) */
export const PD_TABLE: Record<number, number> = PM_TABLE;

/** Verifica che i valori calcolati corrispondano alle tabelle di riferimento */
export const verifyPoolTables = (): boolean => {
  for (let L = 1; L <= 20; L++) {
    const expected = 10 + L * (L + 1);
    if (PM_TABLE[L] !== expected) return false;
    if (PD_TABLE[L] !== expected) return false;
  }
  return true;
};