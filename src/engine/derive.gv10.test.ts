import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parsePackFile } from "../storage/packs";
import { srd51Packs } from "../test/srd51";
import { type Character, createCharacter } from "./character";
import { deriveSheet, indexPacks } from "./derive";

const homebrew = parsePackFile(
  readFileSync(new URL("../../packs/homebrewcore.dndpack.json", import.meta.url), "utf-8"),
).pack;
const index = indexPacks(...srd51Packs, homebrew);

const FIGHTER = "homebrewcore:class/fighter";
const ROGUE = "homebrewcore:class/rogue";
const MAGE = "homebrewcore:class/mage";
const DART = "homebrewcore:spell/magic-missile"; // level 2
const ARMOR = "homebrewcore:spell/mage-armor"; // level 1

const gv10 = (classes: Character["classes"]): Character => {
  const c = createCharacter("srd51", "gv10");
  c.classes = classes;
  return c;
};

const CODES_OF_5E = ["asiTooMany", "asiInvalid", "multiclassPrerequisite", "featPrerequisite"];

describe("deriveSheet of a gv10 character: Fighter 1 / Rogue 2", () => {
  const sheet = deriveSheet(
    gv10([
      { classId: FIGHTER, level: 1 },
      { classId: ROGUE, level: 2 },
    ]),
    index,
  );

  it("works out level, Level Points and hit points", () => {
    expect(sheet.gv10?.totalLevel).toBe(3);
    expect(sheet.gv10?.budget).toBe(60);
    expect(sheet.hitPoints.max).toBe(10 + 7 + 5 * 2);
  });

  it("has no hit dice and no ability score improvements, and none of the 5e warnings", () => {
    expect(sheet.hitPoints.hitDice).toEqual({});
    expect(sheet.asi).toEqual({ available: 0, used: 0 });
    expect(sheet.warnings.filter((w) => CODES_OF_5E.includes(w.code))).toEqual([]);
  });

  it("has three free points to give to defenses and three to attacks", () => {
    expect(sheet.gv10?.free.defense.left).toBe(3);
    expect(sheet.gv10?.free.attack.left).toBe(3);
  });
});

describe("deriveSheet of a gv10 character: allocation and purchases", () => {
  const c = gv10([{ classId: FIGHTER, level: 2 }]);
  c.feats = ["homebrewcore:feat/parry", "homebrewcore:feat/trained-eye"];
  c.pointBuy = {
    defense: { reflex: 1, will: 0, fortitude: 1 },
    attack: { physical: 2, magical: 0, divine: 0 },
    spellSlots: [],
  };
  const sheet = deriveSheet(c, index);

  it("adds what the feats give to what was allocated", () => {
    expect(sheet.gv10?.defenses.reflex).toEqual({ allocated: 1, bonus: 1, total: 2 });
    expect(sheet.gv10?.defenses.fortitude.total).toBe(1);
    expect(sheet.gv10?.attacks.physical).toEqual({ allocated: 2, bonus: 1, total: 3 });
  });

  it("works out the points spent from the feats held", () => {
    expect(sheet.gv10?.spent.feats).toBe(4 + 2);
    expect(sheet.gv10?.remaining).toBe(40 - 6);
  });

  it("armor class does not read Dexterity", () => {
    const nimble = gv10([{ classId: FIGHTER, level: 1 }]);
    nimble.abilityBase = { str: 10, dex: 18, con: 10, int: 10, wis: 10, cha: 10 };
    expect(deriveSheet(nimble, index).armorClass.value).toBe(10);
  });
});

describe("deriveSheet of a gv10 mage", () => {
  const mage = (level: number) => {
    const c = gv10([{ classId: MAGE, level }]);
    c.spells[MAGE] = { cantrips: [], known: [DART, ARMOR], prepared: [DART, ARMOR] };
    c.pointBuy = {
      defense: { reflex: 0, will: 0, fortitude: 0 },
      attack: { physical: 0, magical: 0, divine: 0 },
      spellSlots: [2, 1],
    };
    return c;
  };

  it("has the magic points of its level as a reserve to cast from", () => {
    const sheet = deriveSheet(mage(3), index);
    expect(sheet.gv10?.pools.pm).toBe(22);
    expect(sheet.resources.find((r) => r.id === "reserve:pm")?.max).toBe(22);
    expect(sheet.spellcasters[0]?.reserve).toBe("pm");
  });

  it("knows the spells it bought and prepares them in its slots", () => {
    const sheet = deriveSheet(mage(3), index);
    const lists = sheet.spellcasters[0]?.lists;
    expect(lists?.known?.chosen).toEqual([DART, ARMOR]);
    expect(lists?.prepared?.allowed).toBe(3);
    expect(lists?.prepared?.chosen).toEqual([DART, ARMOR]);
    expect(sheet.warnings.filter((w) => w.code === "spellSlotLevel")).toEqual([]);
    expect(sheet.gv10?.spent).toMatchObject({ spells: 2, slots: 9 });
  });

  it("warns when a prepared spell does not fit the slots", () => {
    const c = mage(3);
    c.pointBuy = { ...(c.pointBuy as NonNullable<typeof c.pointBuy>), spellSlots: [3] };
    const sheet = deriveSheet(c, index);
    expect(sheet.warnings.filter((w) => w.code === "spellSlotLevel")).toHaveLength(1);
  });

  it("does not offer a spell the class has not reached", () => {
    const sheet = deriveSheet(mage(1), index);
    expect(sheet.spellcasters[0]?.lists.known?.chosen).toEqual([ARMOR]);
    expect(sheet.warnings.some((w) => w.code === "invalidSpell")).toBe(true);
  });
});

describe("a 5e character next to the point-buy ones", () => {
  it("has no point-buy numbers and keeps its hit dice", () => {
    const c = createCharacter("srd51");
    c.classes = [{ classId: "srd51:class/fighter", level: 2 }];
    const sheet = deriveSheet(c, index);
    expect(sheet.gv10).toBeUndefined();
    expect(Object.keys(sheet.hitPoints.hitDice).length).toBeGreaterThan(0);
  });
});
