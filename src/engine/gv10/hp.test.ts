/**
 * Test TDD per hp.ts — esempi da 02_RULES_SPEC.md §2
 */

import { describe, expect, it } from "vitest";
import { calculateBaseHP, calculateHP } from "./hp";

describe("gv10 hp — Punti Ferita", () => {
  // Guerriero 1 (hpPerLevel=7) / Ladro 2 (hpPerLevel=5)
  const classes = [
    { classId: "gv:class/fighter", level: 1 },
    { classId: "gv:class/rogue", level: 2 },
  ];
  const hpPerLevelMap = new Map<string, number>([
    ["gv:class/fighter", 7],
    ["gv:class/rogue", 5],
  ]);

  it("PF = 10 + Σ(livello × hpPerLevel) — Guerriero 1 / Ladro 2 = 27", () => {
    // 10 + (1×7) + (2×5) = 10 + 7 + 10 = 27
    expect(calculateBaseHP(classes, hpPerLevelMap)).toBe(27);
  });

  it("Mago 3 (hpPerLevel=4) → PF = 10 + 3×4 = 22", () => {
    const classes = [{ classId: "gv:class/mage", level: 3 }];
    const hpMap = new Map([["gv:class/mage", 4]]);
    expect(calculateBaseHP(classes, hpMap)).toBe(22);
  });

  it("Sacerdote 2 (hpPerLevel=5) → PF = 10 + 2×5 = 20", () => {
    const classes = [{ classId: "gv:class/cleric", level: 2 }];
    const hpMap = new Map([["gv:class/cleric", 5]]);
    expect(calculateBaseHP(classes, hpMap)).toBe(20);
  });

  it("Senza classi → PF = 10 (base)", () => {
    expect(calculateBaseHP([], new Map())).toBe(10);
  });

  it("Classe sconosciuta in hpPerLevelMap → salta (non rompe)", () => {
    const classes = [
      { classId: "gv:class/fighter", level: 1 },
      { classId: "gv:class/unknown", level: 3 },
    ];
    // Solo fighter conta (unknown non in mappa)
    expect(calculateBaseHP(classes, hpPerLevelMap)).toBe(17); // 10 + 1×7
  });

  it("calculateHP con modifier", () => {
    expect(calculateHP(classes, hpPerLevelMap, 5)).toBe(32); // 27 + 5
    expect(calculateHP(classes, hpPerLevelMap, -3)).toBe(24); // 27 - 3
    expect(calculateHP([], new Map(), 2)).toBe(12); // 10 + 2
  });
});