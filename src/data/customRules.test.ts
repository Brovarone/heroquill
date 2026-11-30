import { describe, expect, it } from "vitest";
import {
  type ClassLevelInput,
  calculateBaseHP,
  calculatePLBudget,
  calculatePLSpent,
  calculatePool,
  canPrepare,
  freeAttackPoints,
  freeDefensePoints,
  isValidSlotProfile,
  maxSlotLevel,
  meetsLevelRequirement,
  purchaseOfCategory,
  shortRestGain,
  slotsWithinLevel,
  totalLevelOf,
} from "./customRules";

// Guerriero 1 / Ladro 2
const classes: ClassLevelInput[] = [
  { classId: "hc:class/fighter", classType: "warrior", level: 1, hpPerLevel: 7 },
  { classId: "hc:class/rogue", classType: "rogue", level: 2, hpPerLevel: 5 },
];

describe("gv10: budget, hit points, pools", () => {
  it("total level and PL budget (20 per level, the first included)", () => {
    expect(totalLevelOf(classes)).toBe(3);
    expect(calculatePLBudget(3)).toBe(60);
    expect(calculatePLBudget(1)).toBe(20);
    expect(calculatePLBudget(0)).toBe(0);
  });

  it("hit points are 10 + the fixed points of every level", () => {
    expect(calculateBaseHP(classes)).toBe(10 + 7 + 5 * 2);
    expect(calculateBaseHP([])).toBe(10);
  });

  it("a pool is 10 + 2 + 4 + 6… (level 3 is 22)", () => {
    expect([1, 2, 3, 4, 5, 10, 20].map(calculatePool)).toEqual([12, 16, 22, 30, 40, 120, 430]);
    expect(calculatePool(0)).toBe(0);
  });

  it("one defense point and one attack point per total level", () => {
    expect(freeDefensePoints(3)).toBe(3);
    expect(freeAttackPoints(3)).toBe(3);
  });

  it("PL spent: feats and benefits, spellbook at 1, slots at 3", () => {
    const spent = calculatePLSpent({
      purchases: ["feat_general", "style", "benefit"],
      bookSpells: 4,
      slots: [3, 2, 1],
    });
    expect(spent).toBe(5 + 4 + 2 + 4 + 6 * 3);
  });

  it("a short rest gives a quarter, at least 1, never more than is missing", () => {
    expect(shortRestGain(22, 10)).toBe(5);
    expect(shortRestGain(22, 3)).toBe(3);
    expect(shortRestGain(3, 3)).toBe(1);
    expect(shortRestGain(22, 0)).toBe(0);
    expect(shortRestGain(0, 5)).toBe(0);
  });
});

describe("gv10: level requirements", () => {
  it("styles ask for levels in the class of type rogue", () => {
    expect(meetsLevelRequirement("style", { minClassLevel: 2 }, classes)).toBe(true);
    expect(meetsLevelRequirement("style", { minClassLevel: 3 }, classes)).toBe(false);
  });

  it("disciplines and spells ask for their own class", () => {
    expect(meetsLevelRequirement("discipline", { minClassLevel: 2 }, classes)).toBe(false);
    expect(meetsLevelRequirement("spell", {}, classes)).toBe(false); // no mage
  });

  it("benefits and general feats ask for the total level", () => {
    expect(meetsLevelRequirement("benefit", { minLevel: 3 }, classes)).toBe(true);
    expect(meetsLevelRequirement("feat_general", { minLevel: 4 }, classes)).toBe(false);
  });

  it("class feats ask for the class they name", () => {
    const rogue = { classId: "hc:class/rogue", minClassLevel: 2 };
    expect(meetsLevelRequirement("feat_class", rogue, classes)).toBe(true);
    expect(meetsLevelRequirement("feat_class", { ...rogue, classId: "hc:class/fighter" }, classes)).toBe(false);
    expect(meetsLevelRequirement("feat_class", { minClassLevel: 1 }, classes)).toBe(false);
  });

  it("maps the category of a feat to its purchase", () => {
    expect(purchaseOfCategory("discipline")).toBe("discipline");
    expect(purchaseOfCategory("race")).toBe("feat_race");
    expect(purchaseOfCategory("origin")).toBeUndefined();
    expect(purchaseOfCategory(undefined)).toBeUndefined();
  });
});

describe("gv10: spell slots", () => {
  it("slots form a tree: they never grow with the level", () => {
    expect(isValidSlotProfile([3, 2, 1])).toBe(true);
    expect(isValidSlotProfile([3, 2, 2])).toBe(true);
    expect(isValidSlotProfile([3, 1, 2])).toBe(false);
    expect(isValidSlotProfile([])).toBe(true);
    expect(isValidSlotProfile([1, 1, 1, 1, 1, 1, 1, 1, 1, 1])).toBe(false); // ten levels
    expect(isValidSlotProfile([2.5])).toBe(false);
  });

  it("a mage of level 4 may have slots of levels 1 to 4", () => {
    expect(maxSlotLevel(4)).toBe(4);
    expect(maxSlotLevel(15)).toBe(9);
    expect(slotsWithinLevel([3, 2, 1, 1], 4)).toBe(true);
    expect(slotsWithinLevel([3, 2, 1, 1, 1], 4)).toBe(false);
    expect(slotsWithinLevel([0, 0, 0], 1)).toBe(true);
  });

  it("a slot holds a spell of its level or lower", () => {
    // slots 3/2/1: one of level 3, two of level 2, three of level 1 (the profile counts per level)
    expect(canPrepare([2, 1, 1], [3, 2, 1])).toBe(true);
    expect(canPrepare([3, 3], [3, 2, 1])).toBe(false);
    expect(canPrepare([3, 2, 2, 1, 1, 1], [3, 2, 1])).toBe(true);
    expect(canPrepare([1, 1, 1, 1, 1, 1, 1], [3, 2, 1])).toBe(false);
    expect(canPrepare([0, 0], [])).toBe(true); // cantrips need no slot
    expect(canPrepare([2], [3])).toBe(false); // three slots of level 1 only
  });
});
