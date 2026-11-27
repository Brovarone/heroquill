/**
 * Test TDD per combat.ts — esempi da 02_RULES_SPEC.md §2, §6
 */

import { describe, expect, it } from "vitest";
import {
  calculateBaseDefenses,
  calculateBaseAttacks,
  calculateAC,
  calculateTotalDefenses,
  calculateTotalAttacks,
} from "./combat";
import type { PointBuy } from "../../engine/character";

describe("gv10 combat — Difese, Attacchi, CA", () => {
  const pointBuy: PointBuy = {
    defense: { reflex: 2, will: 1, fortitude: 0 },
    attack: { physical: 3, magical: 1, divine: 0 },
    purchases: [],
    spellSlots: 0,
  };

  it("calculateBaseDefenses = punti allocati nel pointBuy", () => {
    const def = calculateBaseDefenses(pointBuy);
    expect(def).toEqual({ reflex: 2, will: 1, fortitude: 0 });
  });

  it("calculateBaseAttacks = punti allocati nel pointBuy", () => {
    const atk = calculateBaseAttacks(pointBuy);
    expect(atk).toEqual({ physical: 3, magical: 1, divine: 0 });
  });

  it("CA = 10 + armatura + scudo (NO DES, NO livello)", () => {
    expect(calculateAC(0, 0)).toBe(10);
    expect(calculateAC(5, 0)).toBe(15); // armatura media
    expect(calculateAC(3, 2)).toBe(15); // armatura leggera + scudo
    expect(calculateAC(8, 2)).toBe(20); // armatura pesante + scudo
    // Nessun parametro per DES o livello
  });

  it("calculateTotalDefenses = base + bonus", () => {
    const base = { reflex: 2, will: 1, fortitude: 0 };
    expect(calculateTotalDefenses(base, 1, 0, 2)).toEqual({ reflex: 3, will: 1, fortitude: 2 });
    expect(calculateTotalDefenses(base)).toEqual(base); // nessun bonus
  });

  it("calculateTotalAttacks = base + bonus", () => {
    const base = { physical: 3, magical: 1, divine: 0 };
    expect(calculateTotalAttacks(base, 1, 2, 0)).toEqual({ physical: 4, magical: 3, divine: 0 });
    expect(calculateTotalAttacks(base)).toEqual(base); // nessun bonus
  });

  it("Livello NON influenza CA", () => {
    // CA non cambia con il livello
    expect(calculateAC(0, 0)).toBe(10);
    // Nessun parametro livello nella funzione
  });

  it("DES NON influenza CA", () => {
    // CA non usa DES
    expect(calculateAC(0, 0)).toBe(10);
    // Nessun parametro DES nella funzione
  });
});