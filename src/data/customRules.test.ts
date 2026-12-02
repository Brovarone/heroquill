import { describe, expect, it } from "vitest";
import * as fs from "fs";
import * as path from "path";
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

const dataDir = path.resolve(__dirname, "../../data/gv10");
const gv10Classes: { entries: Array<{ id: string; kind: string; data: Record<string, unknown> }> } = JSON.parse(
  fs.readFileSync(path.join(dataDir, "classes.json"), "utf8"),
);
const gv10Feats: { entries: Array<{ id: string; kind: string; data: Record<string, unknown> }> } = JSON.parse(
  fs.readFileSync(path.join(dataDir, "feats.json"), "utf8"),
);
const gv10Species: { entries: Array<{ id: string; kind: string; data: Record<string, unknown> }> } = JSON.parse(
  fs.readFileSync(path.join(dataDir, "species.json"), "utf8"),
);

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

  it("two defense points and one attack point per total level", () => {
    expect(freeDefensePoints(3)).toBe(6);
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

const feats = gv10Feats.entries.filter((e: { kind: string }) => e.kind === "feat");

describe("gv10: class and race data", () => {
  const classes = gv10Classes.entries.filter((e: { kind: string }) => e.kind === "class");
  const classIds = classes.map((c: { id: string }) => c.id);

  it("all 14 GV classes are defined", () => {
    expect(classIds).toHaveLength(14);
    expect(classIds).toContain("gv10:class/fighter");
    expect(classIds).toContain("gv10:class/rogue");
    expect(classIds).toContain("gv10:class/mage");
    expect(classIds).toContain("gv10:class/priest");
    expect(classIds).toContain("gv10:class/assassino");
    expect(classIds).toContain("gv10:class/barbaro");
    expect(classIds).toContain("gv10:class/bardo");
    expect(classIds).toContain("gv10:class/druido");
    expect(classIds).toContain("gv10:class/magewar");
    expect(classIds).toContain("gv10:class/monaco");
    expect(classIds).toContain("gv10:class/paladino");
    expect(classIds).toContain("gv10:class/ranger");
    expect(classIds).toContain("gv10:class/sciamano");
    expect(classIds).toContain("gv10:class/specialista");
  });

  it("every class has hitDie, hpPerLevel, classType and primaryAbility", () => {
    for (const c of classes) {
      const d = c.data as Record<string, unknown>;
      expect(typeof d.hitDie).toBe("number");
      expect(typeof d.hpPerLevel).toBe("number");
      expect(["warrior", "rogue", "mage", "priest", "custom"]).toContain(d.classType);
      expect(Array.isArray(d.primaryAbility)).toBe(true);
    }
  });

  it("purchaseOfCategory maps race and class", () => {
    expect(purchaseOfCategory("race")).toBe("feat_race");
    expect(purchaseOfCategory("class")).toBe("feat_class");
    expect(purchaseOfCategory("general")).toBe("feat_general");
  });

  it("class feats require the named class level", () => {
    const fighter = { classId: "gv10:class/fighter", minClassLevel: 1 };
    const allClasses: ClassLevelInput[] = [
      { classId: "gv10:class/fighter", classType: "warrior", level: 3, hpPerLevel: 7 },
    ];
    expect(meetsLevelRequirement("feat_class", fighter, allClasses)).toBe(true);
    expect(
      meetsLevelRequirement("feat_class", { ...fighter, classId: "gv10:class/mage" }, allClasses),
    ).toBe(false);
    expect(meetsLevelRequirement("feat_class", { minClassLevel: 5 }, allClasses)).toBe(false);
  });

  it("race feats require the total character level", () => {
    const allClasses: ClassLevelInput[] = [
      { classId: "gv10:class/fighter", classType: "warrior", level: 2, hpPerLevel: 7 },
      { classId: "gv10:class/rogue", classType: "rogue", level: 1, hpPerLevel: 5 },
    ];
    expect(meetsLevelRequirement("feat_race", { minLevel: 3 }, allClasses)).toBe(true);
    expect(meetsLevelRequirement("feat_race", { minLevel: 4 }, allClasses)).toBe(false);
  });

  it("every class feat has class + minClassLevel", () => {
    const classFeats = feats.filter((f) => (f.data as Record<string, unknown>).category === "class");
    for (const f of classFeats) {
      const d = f.data as Record<string, unknown>;
      expect(typeof d.class).toBe("string");
      expect(typeof d.minClassLevel).toBe("number");
      expect(classIds.includes(d.class as string)).toBe(true);
    }
  });

  it("every race feat has race + minLevel", () => {
    const raceFeats = feats.filter((f) => (f.data as Record<string, unknown>).category === "race");
    for (const f of raceFeats) {
      const d = f.data as Record<string, unknown>;
      expect(typeof d.race).toBe("string");
      expect(typeof d.minLevel).toBe("number");
    }
  });

  it("class IDs referenced by feats exist in classes.json", () => {
    const classIdSet = new Set(classIds);
    for (const f of feats) {
      const d = f.data as Record<string, unknown>;
      if (d.category === "class" && d.class) {
        expect(classIdSet.has(d.class as string)).toBe(true);
      }
    }
  });
});

describe("gv10: species data", () => {
  const species = gv10Species.entries.filter((e: { kind: string }) => e.kind === "species");

  it("all 8 GV species are defined", () => {
    const speciesIds = species.map((s: { id: string }) => s.id);
    expect(speciesIds).toHaveLength(8);
    expect(speciesIds).toContain("gv10:species/elfo");
    expect(speciesIds).toContain("gv10:species/fex");
    expect(speciesIds).toContain("gv10:species/folletto");
    expect(speciesIds).toContain("gv10:species/gnomo");
    expect(speciesIds).toContain("gv10:species/gigante");
    expect(speciesIds).toContain("gv10:species/mezzonano");
    expect(speciesIds).toContain("gv10:species/nano");
    expect(speciesIds).toContain("gv10:species/umano");
  });

  it("every species has speed and size", () => {
    for (const s of species) {
      const d = s.data as Record<string, unknown>;
      expect(typeof d.speed).toBe("number");
      expect(["tiny", "small", "medium", "large", "huge", "gargantuan"]).toContain(d.size);
    }
  });

  it("every species feat references an existing species id", () => {
    const speciesIdSet = new Set(species.map((s: { id: string }) => s.id));
    const raceFeats = feats.filter(
      (f) => (f.data as Record<string, unknown>).category === "race",
    );
    for (const f of raceFeats) {
      const d = f.data as Record<string, unknown>;
      if (d.race) {
        expect(speciesIdSet.has(d.race as string)).toBe(true);
      }
    }
  });
});
