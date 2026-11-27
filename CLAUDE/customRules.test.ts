import { describe, expect, it } from "vitest";
import {
  type ClassLevelInput,
  calculateBaseHP,
  calculatePLBudget,
  calculatePLSpent,
  calculatePool,
  freeAttackPoints,
  freeDefensePoints,
  meetsLevelRequirement,
  totalLevelOf,
} from "./customRules";

// Guerriero 1 / Ladro 2
const classes: ClassLevelInput[] = [
  { classId: "hc:class/fighter", classType: "warrior", level: 1, hpPerLevel: 7 },
  { classId: "hc:class/rogue", classType: "rogue", level: 2, hpPerLevel: 5 },
];

describe("point-buy d20: formule", () => {
  it("livello totale e budget PL (20 per livello, incluso il 1°)", () => {
    expect(totalLevelOf(classes)).toBe(3);
    expect(calculatePLBudget(3)).toBe(60);
    expect(calculatePLBudget(1)).toBe(20);
  });

  it("PF = 10 + somma dei PF fissi per livello di classe", () => {
    expect(calculateBaseHP(classes)).toBe(10 + 7 + 5 * 2); // 27
  });

  it("PM/PD = 10 + 2+4+6… (liv 3 = 22)", () => {
    expect([1, 2, 3, 4, 5, 10, 20].map(calculatePool)).toEqual([12, 16, 22, 30, 40, 120, 430]);
    expect(calculatePool(0)).toBe(0);
  });

  it("punti gratuiti: 1 difesa e 1 attacco per livello totale", () => {
    expect(freeDefensePoints(3)).toBe(3);
    expect(freeAttackPoints(3)).toBe(3);
  });

  it("PL spesi derivati: talento 5 + stile 4 + incantesimo 1 + 2 slot × 3", () => {
    const purchases = [
      { category: "feat_general" },
      { category: "style" },
      { category: "spell" },
    ] as const;
    expect(calculatePLSpent(purchases, 2)).toBe(16);
  });
});

describe("point-buy d20: prerequisiti di livello", () => {
  it("stili: livello nella classe di tipo rogue", () => {
    expect(meetsLevelRequirement("style", 2, classes)).toBe(true);
    expect(meetsLevelRequirement("style", 3, classes)).toBe(false);
  });

  it("discipline/incantesimi richiedono la loro classe", () => {
    expect(meetsLevelRequirement("discipline", 2, classes)).toBe(false);
    expect(meetsLevelRequirement("spell", 1, classes)).toBe(false); // nessun mago
  });

  it("benefici e talenti generali: livello totale", () => {
    expect(meetsLevelRequirement("benefit", 3, classes)).toBe(true);
    expect(meetsLevelRequirement("feat_general", 4, classes)).toBe(false);
  });

  it("talenti di classe: livello nella classe del talento", () => {
    expect(meetsLevelRequirement("feat_class", 2, classes, "hc:class/rogue")).toBe(true);
    expect(meetsLevelRequirement("feat_class", 2, classes, "hc:class/fighter")).toBe(false);
    expect(meetsLevelRequirement("feat_class", 1, classes)).toBe(false);
  });
});
