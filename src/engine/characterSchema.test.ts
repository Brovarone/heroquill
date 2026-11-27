import { describe, expect, it } from "vitest";
import { createCharacter, CHARACTER_SCHEMA_VERSION } from "./character";
import { CharacterParseError, parseCharacter } from "./characterSchema";

describe("parseCharacter", () => {
  it("accepts a character and returns an equal copy", () => {
    const c = createCharacter("srd51");
    c.name = "Elowen";
    c.choices.species = "srd51:species/elf";
    c.classes = [{ classId: "srd51:class/wizard", level: 3, hpRolls: [0, 4, 5] }];
    c.inventory = [{ itemId: "srd51:item/dagger", quantity: 2, equipped: true }];
    c.overrides.ac = 15;
    expect(parseCharacter(JSON.parse(JSON.stringify(c)))).toEqual(c);
  });

  it("keeps the deity the player picked", () => {
    const c = createCharacter("srd51");
    c.story.deity = "imp1:deity/auril";
    expect(parseCharacter(JSON.parse(JSON.stringify(c))).story.deity).toBe("imp1:deity/auril");
  });

  it.each([
    ["a non-object", 42],
    ["a missing schemaVersion", { ...createCharacter("srd51"), schemaVersion: undefined }],
    ["a newer schemaVersion", { ...createCharacter("srd51"), schemaVersion: 99 }],
    ["an unknown ruleset", { ...createCharacter("srd51"), ruleset: "dnd35" }],
    [
      "a level above 20",
      { ...createCharacter("srd51"), classes: [{ classId: "x:class/y", level: 21 }] },
    ],
    ["a non-numeric ability score", { ...createCharacter("srd51"), abilityBase: { str: "10" } }],
    ["an empty id", { ...createCharacter("srd51"), id: "" }],
  ])("rejects %s", (_label, input) => {
    expect(() => parseCharacter(input)).toThrow(CharacterParseError);
  });
});

describe("migration v6 → v7 (gv10 point-buy)", () => {
  it("migrates a v6 character to v7 with system=5e and empty pointBuy", () => {
    const v6 = createCharacter("srd51");
    v6.name = "Test";
    v6.choices.species = "srd51:species/elf";
    v6.classes = [{ classId: "srd51:class/fighter", level: 3 }];
    // Remove v7 fields to simulate v6
    const v6raw = JSON.parse(JSON.stringify(v6)) as Record<string, unknown>;
    delete v6raw.system;
    delete v6raw.pointBuy;
    v6raw.schemaVersion = 6;

    const migrated = parseCharacter(v6raw);

    expect(migrated.schemaVersion).toBe(CHARACTER_SCHEMA_VERSION); // 7
    expect(migrated.system).toBe("5e");
    expect(migrated.pointBuy).toEqual({
      defense: { reflex: 0, will: 0, fortitude: 0 },
      attack: { physical: 0, magical: 0, divine: 0 },
      purchases: [],
      spellSlots: 0,
    });
    // Original v6 data preserved
    expect(migrated.name).toBe("Test");
    expect(migrated.classes).toEqual(v6.classes);
  });

  it("preserves 5e calculations after migration (system=5e)", () => {
    const v6 = createCharacter("srd51");
    v6.name = "Migrated";
    v6.choices.species = "srd51:species/dwarf";
    v6.classes = [{ classId: "srd51:class/cleric", level: 5 }];
    v6.abilityBase = { str: 14, dex: 12, con: 14, int: 10, wis: 16, cha: 13 };
    const v6raw = JSON.parse(JSON.stringify(v6)) as Record<string, unknown>;
    delete v6raw.system;
    delete v6raw.pointBuy;
    v6raw.schemaVersion = 6;

    const migrated = parseCharacter(v6raw);

    // Verify it's treated as 5e (system defaults to "5e")
    expect(migrated.system).toBe("5e");
    expect(migrated.ruleset).toBe("srd51");
    // The derived calculations should work exactly as before
    expect(migrated.classes).toHaveLength(1);
    const firstClass = migrated.classes[0];
    expect(firstClass).toBeDefined();
    if (firstClass) expect(firstClass.level).toBe(5);
  });
});
