/**
 * Test TDD per budget.ts — esempi numerici da 02_RULES_SPEC.md §2
 */

import { describe, expect, it } from "vitest";
import {
  getTotalLevel,
  getClassLevel,
  getPLBudget,
  getPLSpent,
  getPLRemaining,
  getFreeDefensePoints,
  getFreeAttackPoints,
  getAllocatedDefensePoints,
  getAllocatedAttackPoints,
  getUnallocatedDefensePoints,
  getUnallocatedAttackPoints,
  isDefenseAllocationValid,
  isAttackAllocationValid,
  validateBudget,
} from "./budget";
import type { ClassLevel } from "../character";

// Fixture: Guerriero 1 / Ladro 2
const classes: ClassLevel[] = [
  { classId: "gv:class/fighter", level: 1 },
  { classId: "gv:class/rogue", level: 2 },
];

describe("gv10 budget — formule pure", () => {
  it("livello totale = somma livelli classi", () => {
    expect(getTotalLevel(classes)).toBe(3);
    expect(getTotalLevel([])).toBe(0);
  });

  it("livello per classId", () => {
    expect(getClassLevel(classes, "gv:class/fighter")).toBe(1);
    expect(getClassLevel(classes, "gv:class/rogue")).toBe(2);
    expect(getClassLevel(classes, "gv:class/mage")).toBe(0);
  });

  it("budget PL = livello_totale × 20 (incluso livello 1)", () => {
    expect(getPLBudget(classes)).toBe(60); // 3 × 20
    expect(getPLBudget([{ classId: "x", level: 1 }])).toBe(20);
    expect(getPLBudget([{ classId: "x", level: 20 }])).toBe(400);
  });

  it("PL spesi = somma costi acquisti + spellSlots × 3", () => {
    const purchases = [
      { category: "feat_general", entry: "gv:feat/alert" },
      { category: "style", entry: "gv:style/thief" },
      { category: "spell", entry: "gv:spell/magic-missile" },
    ];
    // feat_general=5 + style=4 + spell=1 = 10, + 2 spellSlots × 3 = 16
    expect(getPLSpent(purchases, 2)).toBe(16);
  });

  it("PL rimanenti = budget - spesi (mai negativo)", () => {
    expect(getPLRemaining(classes, [], 0)).toBe(60);
    expect(getPLRemaining(classes, [{ category: "feat_general", entry: "x" }], 0)).toBe(55);
    expect(getPLRemaining(classes, [], 10)).toBe(30); // 60 - 10*3
  });

  it("punti difesa/attacco liberi = livello_totale (incluso 1°)", () => {
    expect(getFreeDefensePoints(classes)).toBe(3);
    expect(getFreeAttackPoints(classes)).toBe(3);
    expect(getFreeDefensePoints([{ classId: "x", level: 1 }])).toBe(1);
    expect(getFreeDefensePoints([{ classId: "x", level: 20 }])).toBe(20);
  });

  it("punti allocati = somma componenti", () => {
    expect(getAllocatedDefensePoints({ reflex: 1, will: 1, fortitude: 1 })).toBe(3);
    expect(getAllocatedAttackPoints({ physical: 2, magical: 0, divine: 1 })).toBe(3);
  });

  it("punti non allocati = liberi - allocati (>= 0)", () => {
    expect(getUnallocatedDefensePoints(classes, { reflex: 1, will: 1, fortitude: 1 })).toBe(0);
    expect(getUnallocatedDefensePoints(classes, { reflex: 1, will: 0, fortitude: 0 })).toBe(2);
    expect(getUnallocatedAttackPoints(classes, { physical: 3, magical: 0, divine: 0 })).toBe(0);
    expect(getUnallocatedAttackPoints(classes, { physical: 1, magical: 0, divine: 0 })).toBe(2);
  });

  it("validazione allocazione difesa", () => {
    expect(isDefenseAllocationValid(classes, { reflex: 1, will: 1, fortitude: 1 })).toBe(true);
    expect(isDefenseAllocationValid(classes, { reflex: 2, will: 1, fortitude: 1 })).toBe(false); // 4 > 3
    expect(isDefenseAllocationValid(classes, { reflex: -1, will: 1, fortitude: 1 })).toBe(false);
  });

  it("validazione allocazione attacco", () => {
    expect(isAttackAllocationValid(classes, { physical: 1, magical: 1, divine: 1 })).toBe(true);
    expect(isAttackAllocationValid(classes, { physical: 2, magical: 1, divine: 1 })).toBe(false); // 4 > 3
    expect(isAttackAllocationValid(classes, { physical: -1, magical: 1, divine: 1 })).toBe(false);
  });

  it("validazione budget completo — ok", () => {
    const result = validateBudget(classes, {
      defense: { reflex: 1, will: 1, fortitude: 1 },
      attack: { physical: 1, magical: 1, divine: 1 },
      purchases: [{ category: "feat_general", entry: "x" }], // 5 PL
      spellSlots: 2, // 6 PL
    });
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("validazione budget — PL spesi > budget", () => {
    const result = validateBudget(classes, {
      defense: { reflex: 0, will: 0, fortitude: 0 },
      attack: { physical: 0, magical: 0, divine: 0 },
      purchases: Array(13).fill({ category: "feat_general", entry: "x" }), // 65 PL
      spellSlots: 0,
    });
    expect(result.ok).toBe(false);
    expect(result.errors.some(e => e.includes("superano budget"))).toBe(true);
  });

  it("validazione budget — difesa over-allocata", () => {
    const result = validateBudget(classes, {
      defense: { reflex: 2, will: 1, fortitude: 1 }, // 4 > 3
      attack: { physical: 0, magical: 0, divine: 0 },
      purchases: [],
      spellSlots: 0,
    });
    expect(result.ok).toBe(false);
    expect(result.errors.some(e => e.includes("difesa invalida"))).toBe(true);
  });

  it("validazione budget — attacco over-allocato", () => {
    const result = validateBudget(classes, {
      defense: { reflex: 0, will: 0, fortitude: 0 },
      attack: { physical: 2, magical: 1, divine: 1 }, // 4 > 3
      purchases: [],
      spellSlots: 0,
    });
    expect(result.ok).toBe(false);
    expect(result.errors.some(e => e.includes("attacco invalida"))).toBe(true);
  });
});