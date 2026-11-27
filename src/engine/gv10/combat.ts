/**
 * gv10 — Difese, Attacchi, CA (funzioni pure, TDD).
 * MOTIVAZIONE: Separare calcolo difese/attacchi/CA dal motore 5e.
 * - CA = 10 + armatura + scudo (NO DES, NO livello)
 * - Difese: reflex/will/fortitude = punti allocati + bonus talenti (modifier target defReflex/defWill/defFortitude)
 * - Attacchi: physical/magical/divine = punti allocati + bonus talenti (modifier target attackPhysical/attackMagical/attackDivine)
 * - calculateBaseDefenses() modulare per future formule complesse
 */

import type { PointBuy } from "../../engine/character";

/** Difese base gv10 */
export interface BaseDefenses {
  reflex: number;
  will: number;
  fortitude: number;
}

/** Attacchi base gv10 */
export interface BaseAttacks {
  physical: number;
  magical: number;
  divine: number;
}

/**
 * Calcola difese base dai punti allocati nel pointBuy.
 * MOTIVAZIONE: Funzione modulare/pubblica per future estensioni (bonus da talenti, equipaggiamento, condizioni).
 * Al momento = punti allocati nel pointBuy; in futuro sommerà anche modifier target defReflex/defWill/defFortitude.
 */
export const calculateBaseDefenses = (pointBuy: PointBuy): BaseDefenses => ({
  reflex: pointBuy.defense.reflex,
  will: pointBuy.defense.will,
  fortitude: pointBuy.defense.fortitude,
});

/**
 * Calcola attacchi base dai punti allocati nel pointBuy.
 * Al momento = punti allocati; in futuro sommerà modifier target attackPhysical/attackMagical/attackDivine.
 */
export const calculateBaseAttacks = (pointBuy: PointBuy): BaseAttacks => ({
  physical: pointBuy.attack.physical,
  magical: pointBuy.attack.magical,
  divine: pointBuy.attack.divine,
});

/**
 * Calcola CA gv10: 10 + armatura + scudo (NO DES, NO livello).
 * MOTIVAZIONE: Regola 6: "CA (10 + armatura/scudo, non sale col livello)".
 */
export const calculateAC = (armorBonus: number = 0, shieldBonus: number = 0): number =>
  10 + armorBonus + shieldBonus;

/**
 * Calcola difesa totale: base + bonus da modifier (defReflex/defWill/defFortitude).
 * MOTIVAZIONE: Per future estensioni con talenti/equipaggiamento che danno bonus difesa.
 */
export const calculateTotalDefenses = (
  base: BaseDefenses,
  reflexBonus: number = 0,
  willBonus: number = 0,
  fortitudeBonus: number = 0,
) => ({
  reflex: base.reflex + reflexBonus,
  will: base.will + willBonus,
  fortitude: base.fortitude + fortitudeBonus,
});

/**
 * Calcola attacco totale: base + bonus da modifier (attackPhysical/attackMagical/attackDivine).
 */
export const calculateTotalAttacks = (
  base: BaseAttacks,
  physicalBonus: number = 0,
  magicalBonus: number = 0,
  divineBonus: number = 0,
) => ({
  physical: base.physical + physicalBonus,
  magical: base.magical + magicalBonus,
  divine: base.divine + divineBonus,
});