/**
 * Test TDD per prereq.ts — esempi da 02_RULES_SPEC.md §2, §3
 */

import { describe, expect, it } from "vitest";
import { checkPrerequisites, checkEntryPrerequisites } from "./prereq";
import type { PurchaseCategory } from "../../data/customRules";
import type { Entry } from "../../data/schema";

describe("gv10 prereq — checkPrerequisites", () => {
  // Fixture: Guerriero 1 / Ladro 2 = livello totale 3
  const classes = [
    { classId: "gv:class/fighter", level: 1 },
    { classId: "gv:class/rogue", level: 2 },
  ];

  const classTypeMap = new Map<string, "warrior" | "rogue" | "mage" | "priest">([
    ["gv:class/fighter", "warrior"],
    ["gv:class/rogue", "rogue"],
  ]);

  it("feat_general/race/benefit: richiedono livello totale", () => {
    const totalCategories: PurchaseCategory[] = ["feat_general", "feat_race", "benefit"];
    // Classi che sommano a livello 3
    const classesLvl3 = [{ classId: "x", level: 3 }];
    for (const cat of totalCategories) {
      // Livello totale 3 >= 3 → ok
      expect(checkPrerequisites(cat, 3, classesLvl3, new Map()).ok).toBe(true);
      // Livello totale 3 < 4 → unmet
      const result = checkPrerequisites(cat, 4, classesLvl3, new Map());
      expect(result.ok).toBe(false);
      const unmet = result.unmet[0];
      expect(unmet).toBeDefined();
      if (unmet) {
        expect(unmet.type).toBe("totalLevel");
        expect(unmet.required).toBe(4);
        expect(unmet.current).toBe(3);
      }
    }
  });

  it("style: richiede livello in classType rogue", () => {
    // Ladro 2 >= 2 → ok
    expect(checkPrerequisites("style", 2, classes, classTypeMap).ok).toBe(true);
    // Ladro 2 < 3 → unmet
    const result = checkPrerequisites("style", 3, classes, classTypeMap);
    expect(result.ok).toBe(false);
    const unmet = result.unmet[0];
    expect(unmet).toBeDefined();
    if (unmet) {
      expect(unmet.type).toBe("classLevel");
      expect(unmet.required).toBe(3);
      expect(unmet.current).toBe(2);
      expect(unmet.description).toBe("Ladro 3");
    }
  });

  it("discipline: richiede livello in classType warrior", () => {
    // Guerriero 1 < 2 → unmet
    const result = checkPrerequisites("discipline", 2, classes, classTypeMap);
    expect(result.ok).toBe(false);
    const unmet = result.unmet[0];
    expect(unmet).toBeDefined();
    if (unmet) expect(unmet.description).toBe("Guerriero 2");
  });

  it("domain: richiede livello in classType priest", () => {
    // Nessun sacerdote → 0 < 1 → unmet
    const result = checkPrerequisites("domain", 1, classes, classTypeMap);
    expect(result.ok).toBe(false);
    const unmet = result.unmet[0];
    expect(unmet).toBeDefined();
    if (unmet) expect(unmet.description).toBe("Sacerdote 1");
  });

  it("spell/spell_slot: richiedono livello in classType mage", () => {
    // Nessun mago → 0 < 1 → unmet
    let result = checkPrerequisites("spell", 1, classes, classTypeMap);
    expect(result.ok).toBe(false);
    const unmet = result.unmet[0];
    expect(unmet).toBeDefined();
    if (unmet) expect(unmet.description).toBe("Mago 1");

    result = checkPrerequisites("spell_slot", 1, classes, classTypeMap);
    expect(result.ok).toBe(false);
    const unmet2 = result.unmet[0];
    expect(unmet2).toBeDefined();
    if (unmet2) expect(unmet2.description).toBe("Mago 1");
  });

  it("feat_class: richiede livello nella classe specifica (classId)", () => {
    const classTypeMapWithMage = new Map(classTypeMap);
    classTypeMapWithMage.set("gv:class/mage", "mage");

    const classesWithMage = [
      { classId: "gv:class/fighter", level: 1 },
      { classId: "gv:class/rogue", level: 2 },
      { classId: "gv:class/mage", level: 3 },
    ];

    // Mago 3 >= 2 → ok
    expect(checkPrerequisites("feat_class", 2, classesWithMage, classTypeMapWithMage, "gv:class/mage").ok).toBe(true);
    // Mago 3 < 4 → unmet
    const result = checkPrerequisites("feat_class", 4, classesWithMage, classTypeMapWithMage, "gv:class/mage");
    expect(result.ok).toBe(false);
    const unmet = result.unmet[0];
    expect(unmet).toBeDefined();
    if (unmet) expect(unmet.description).toBe("mage 4");
  });
});

describe("gv10 prereq — checkEntryPrerequisites", () => {
  const classes = [
    { classId: "gv:class/fighter", level: 2 },
    { classId: "gv:class/mage", level: 1 },
  ];
  const classTypeMap = new Map<string, "warrior" | "rogue" | "mage" | "priest">([
    ["gv:class/fighter", "warrior"],
    ["gv:class/mage", "mage"],
  ]);

  const makeEntry = (prereqs: Entry["data"]["prerequisites"]): Entry => ({
    id: "test:entry/test",
    kind: "feat",
    effects: [],
    data: { prerequisites: prereqs },
  });

  it("prerequisito totalLevel", () => {
    const entry = makeEntry([{ type: "totalLevel", level: 3 }]);
    // Livello totale 3 >= 3 → ok
    expect(checkEntryPrerequisites(entry, classes, classTypeMap).ok).toBe(true);
    // Livello totale 3 < 4 → unmet
    const entry4 = makeEntry([{ type: "totalLevel", level: 4 }]);
    const result = checkEntryPrerequisites(entry4, classes, classTypeMap);
    expect(result.ok).toBe(false);
    const unmet = result.unmet[0];
    expect(unmet).toBeDefined();
    if (unmet) {
      expect(unmet.type).toBe("totalLevel");
      expect(unmet.required).toBe(4);
    }
  });

  it("prerequisito classLevel con classType", () => {
    const entry = makeEntry([{ type: "classLevel", classType: "warrior", level: 2 }]);
    // Guerriero 2 >= 2 → ok
    expect(checkEntryPrerequisites(entry, classes, classTypeMap).ok).toBe(true);
    // Guerriero 2 < 3 → unmet
    const entry3 = makeEntry([{ type: "classLevel", classType: "warrior", level: 3 }]);
    const result = checkEntryPrerequisites(entry3, classes, classTypeMap);
    expect(result.ok).toBe(false);
    const unmet = result.unmet[0];
    expect(unmet).toBeDefined();
    if (unmet) {
      expect(unmet.type).toBe("classLevel");
      expect(unmet.description).toBe("Guerriero 3");
    }
  });

  it("prerequisito classLevel con classId", () => {
    const entry = makeEntry([{ type: "classLevel", classId: "gv:class/mage", level: 2 }]);
    // Mago 1 < 2 → unmet
    const result = checkEntryPrerequisites(entry, classes, classTypeMap);
    expect(result.ok).toBe(false);
    const unmet = result.unmet[0];
    expect(unmet).toBeDefined();
    if (unmet) expect(unmet.description).toBe("mage 2");
  });

  it("più prerequisiti: tutti devono essere soddisfatti", () => {
    const entry = makeEntry([
      { type: "totalLevel", level: 3 },
      { type: "classLevel", classType: "warrior", level: 2 },
    ]);
    // Livello totale 3 >= 3, Guerriero 2 >= 2 → ok
    expect(checkEntryPrerequisites(entry, classes, classTypeMap).ok).toBe(true);
    // Se uno fallisce → unmet
    const entryFail = makeEntry([
      { type: "totalLevel", level: 4 },
      { type: "classLevel", classType: "warrior", level: 2 },
    ]);
    const result = checkEntryPrerequisites(entryFail, classes, classTypeMap);
    expect(result.ok).toBe(false);
    expect(result.unmet.length).toBe(1); // solo totalLevel fallisce
  });

  it("nessun prerequisito → ok", () => {
    const entry = makeEntry([]);
    expect(checkEntryPrerequisites(entry, [], new Map()).ok).toBe(true);
    const entry2 = makeEntry(undefined);
    expect(checkEntryPrerequisites(entry2, [], new Map()).ok).toBe(true);
  });
});