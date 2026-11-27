/**
 * Test TDD per pools.ts — esempi numerici da 02_RULES_SPEC.md §2
 */

import { describe, expect, it } from "vitest";
import { calculateMaxPM, calculateMaxPD, calculateMagicPoolsMax, PM_TABLE, PD_TABLE, verifyPoolTables } from "./pools";

describe("gv10 pools — PM/PD", () => {
  const classTypeMap = new Map<string, "warrior" | "rogue" | "mage" | "priest">([
    ["gv:class/fighter", "warrior"],
    ["gv:class/rogue", "rogue"],
    ["gv:class/mage", "mage"],
    ["gv:class/cleric", "priest"],
  ]);

  it("PM = 10 + L(L+1) per Mago", () => {
    // Mago liv 1 = 12, liv 2 = 16, liv 3 = 22
    const classesMage1 = [{ classId: "gv:class/mage", level: 1 }];
    const classesMage2 = [{ classId: "gv:class/mage", level: 2 }];
    const classesMage3 = [{ classId: "gv:class/mage", level: 3 }];

    expect(calculateMaxPM(classesMage1, classTypeMap)).toBe(12);
    expect(calculateMaxPM(classesMage2, classTypeMap)).toBe(16);
    expect(calculateMaxPM(classesMage3, classTypeMap)).toBe(22);
  });

  it("PD = 10 + L(L+1) per Sacerdote", () => {
    const classesPriest2 = [{ classId: "gv:class/cleric", level: 2 }];
    const classesPriest1Mage2 = [
      { classId: "gv:class/mage", level: 2 },
      { classId: "gv:class/cleric", level: 1 },
    ];

    expect(calculateMaxPD(classesPriest2, classTypeMap)).toBe(16);
    expect(calculateMaxPD(classesPriest1Mage2, classTypeMap)).toBe(12);
  });

  it("Mago 1 / Sacerdote 2 → PM 12, PD 16 (esempio spec §2)", () => {
    const classes = [
      { classId: "gv:class/mage", level: 1 },
      { classId: "gv:class/cleric", level: 2 },
    ];
    const pools = calculateMagicPoolsMax(classes, classTypeMap);
    expect(pools.pm).toBe(12);
    expect(pools.pd).toBe(16);
  });

  it("Mago 3 → PM 22 (esempio spec §2)", () => {
    const classes = [{ classId: "gv:class/mage", level: 3 }];
    expect(calculateMaxPM(classes, classTypeMap)).toBe(22);
  });

  it("Senza classi mage/priest → PM/PD = 0", () => {
    const classes = [{ classId: "gv:class/fighter", level: 5 }];
    expect(calculateMaxPM(classes, classTypeMap)).toBe(0);
    expect(calculateMaxPD(classes, classTypeMap)).toBe(0);
  });

  it("Tabelle PM/PD corrette per L=1..20", () => {
    for (let L = 1; L <= 20; L++) {
      const expected = 10 + L * (L + 1);
      expect(PM_TABLE[L]).toBe(expected);
      expect(PD_TABLE[L]).toBe(expected);
    }
    // Valori chiave
    expect(PM_TABLE[1]).toBe(12);
    expect(PM_TABLE[3]).toBe(22);
    expect(PM_TABLE[5]).toBe(40);
    expect(PM_TABLE[10]).toBe(120);
    expect(PM_TABLE[20]).toBe(430);
  });

  it("verifyPoolTables restituisce true", () => {
    expect(verifyPoolTables()).toBe(true);
  });

  it("Multiclasse: livelli si sommano per tipo", () => {
    const classes = [
      { classId: "gv:class/mage", level: 2 },
      { classId: "gv:class/fighter", level: 3 }, // warrior non conta per PM
      { classId: "gv:class/cleric", level: 1 },
    ];
    // Mage 2 → PM 16, Cleric 1 → PD 12
    expect(calculateMaxPM(classes, classTypeMap)).toBe(16);
    expect(calculateMaxPD(classes, classTypeMap)).toBe(12);
  });
});