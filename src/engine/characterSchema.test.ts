import { describe, expect, it } from "vitest";
import { CHARACTER_SCHEMA_VERSION, createCharacter } from "./character";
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

  it("turns the bundles of ammunition of version 6 into pieces", () => {
    const line = (itemId: string, quantity: number) => ({ itemId, quantity, equipped: false });
    const v6 = {
      ...createCharacter("srd52"),
      schemaVersion: 6,
      inventory: [
        line("srd52:item/arrows", 2),
        line("srd51:item/blowgun-needle", 1),
        line("srd52:item/bullets-firearm", 3),
        // up to 1.26 the inventory held pieces: a count of a whole bundle or more is left as it is
        line("srd51:item/crossbow-bolt", 20),
        line("srd51:item/arrow", 25),
        line("srd51:item/sling-bullet", 21),
        line("srd52:item/torch", 10),
        { ...line("srd52:item/arrows", 3), custom: { name: "Arrows" } },
      ],
    };
    expect(parseCharacter(JSON.parse(JSON.stringify(v6))).inventory.map((i) => i.quantity)).toEqual(
      [40, 50, 30, 20, 25, 21, 10, 3],
    );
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
  const v6Of = (c: ReturnType<typeof createCharacter>) => {
    const raw = JSON.parse(JSON.stringify(c)) as Record<string, unknown>;
    raw.schemaVersion = 6;
    return raw;
  };

  it("a v6 character opens as it was: it is a 5e one and gets nothing added", () => {
    const v6 = createCharacter("srd51");
    v6.name = "Test";
    v6.choices.species = "srd51:species/elf";
    v6.classes = [{ classId: "srd51:class/fighter", level: 3 }];

    const migrated = parseCharacter(v6Of(v6));

    expect(migrated.schemaVersion).toBe(CHARACTER_SCHEMA_VERSION);
    expect(migrated.system).toBeUndefined();
    expect(migrated.pointBuy).toBeUndefined();
    expect(migrated.name).toBe("Test");
    expect(migrated.classes).toEqual(v6.classes);
  });
});

describe("a gv10 (point-buy) character", () => {
  const gv10 = () => {
    const c = createCharacter("srd51", "gv10");
    c.name = "Mira";
    c.classes = [{ classId: "homebrewcore:class/mage", level: 3 }];
    c.feats = ["homebrewcore:feat/alert"];
    c.pointBuy = {
      defense: { reflex: 1, will: 2, fortitude: 0 },
      attack: { physical: 0, magical: 3, divine: 0 },
      spellSlots: [3, 2, 1],
      domains: {},
    };
    return c;
  };

  it("is made as a gv10 character with nothing allocated", () => {
    const c = createCharacter("srd51", "gv10");
    expect(c.system).toBe("gv10");
    expect(c.pointBuy).toEqual({
      defense: { reflex: 0, will: 0, fortitude: 0 },
      attack: { physical: 0, magical: 0, divine: 0 },
      spellSlots: [],
      bookSpellsPerLevel: [0, 0, 0, 0, 0, 0, 0, 0, 0],
      domains: {},
    });
    expect(createCharacter("srd51").system).toBeUndefined();
  });

  it("is kept whole when it is saved and read again", () => {
    const c = gv10();
    c.play.actions = { standard: "spent", minor: "reserved" };
    c.play.toRecover = ["homebrewcore:spell/magic-missile"];
    c.play.activeSpells = ["homebrewcore:spell/mage-armor"];
    expect(parseCharacter(JSON.parse(JSON.stringify(c)))).toEqual(c);
  });

  it.each([
    ["more than nine levels of slots", [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]],
    ["a negative number of slots", [-1]],
    ["a slot count that is not whole", [1.5]],
  ])("rejects %s", (_label, spellSlots) => {
    const c = gv10();
    if (c.pointBuy) c.pointBuy.spellSlots = spellSlots;
    expect(() => parseCharacter(JSON.parse(JSON.stringify(c)))).toThrow(CharacterParseError);
  });

  it("rejects an action state that is not one", () => {
    const raw = JSON.parse(JSON.stringify(gv10())) as { play: Record<string, unknown> };
    raw.play.actions = { standard: "busy" };
    expect(() => parseCharacter(raw)).toThrow(CharacterParseError);
  });

  it("accepts domains in pointBuy", () => {
    // Use the existing createCharacter flow to get a valid base structure
    const c = createCharacter("srd51", "gv10");
    c.name = "Test";
    c.classes = [{ classId: "gv10:class/priest", level: 3 }];
    c.pointBuy = {
      defense: { reflex: 0, will: 0, fortitude: 0 },
      attack: { physical: 0, magical: 0, divine: 0 },
      spellSlots: [],
      domains: { fato: 2, guerra: 1, luce: 1 },
    };
    const result = parseCharacter(JSON.parse(JSON.stringify(c)));
    expect(result.pointBuy?.domains).toEqual({ fato: 2, guerra: 1, luce: 1 });
  });
});
