import { describe, expect, it } from "vitest";
import { ABILITIES } from "../data/schema";
import { homebrewPacks } from "../test/gv10";
import { srd51Packs } from "../test/srd51";
import { type Character, createCharacter } from "./character";
import { deriveSheet, indexPacks } from "./derive";
import { type ExplainTarget, explain } from "./explain";

const index = indexPacks(...srd51Packs, ...homebrewPacks);

const FIGHTER = "gv10:class/fighter";
const ROGUE = "gv10:class/rogue";
const MAGE = "gv10:class/mage";
const DART = "gv10:spell/dardo-incantato"; // level 2, min class level 2
const ARMOR = "gv10:spell/armatura-magica"; // level 1, min class level 1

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

  it("has six free points to give to defenses and three to attacks", () => {
    expect(sheet.gv10?.free.defense.left).toBe(6);
    expect(sheet.gv10?.free.attack.left).toBe(3);
  });
});

describe("deriveSheet of a gv10 character: allocation and purchases", () => {
  const c = gv10([{ classId: FIGHTER, level: 2 }]);
  c.feats = ["gv10:feat/parry", "gv10:feat/trained-eye"];
  c.pointBuy = {
    defense: { reflex: 1, will: 0, fortitude: 1 },
    attack: { physical: 2, magical: 0, divine: 0 },
    spellSlots: [],
  };
  const sheet = deriveSheet(c, index);

  it("adds what the feats give to what was allocated", () => {
    expect(sheet.gv10?.defenses.reflex.base).toEqual({ allocated: 1, bonus: 0, total: 1 });
    expect(sheet.gv10?.defenses.fortitude.base.total).toBe(1);
    expect(sheet.gv10?.attacks.physical).toEqual({ allocated: 2, bonus: 0, total: 2 });
  });

  it("works out the points spent from the feats held", () => {
    expect(sheet.gv10?.spent.feats).toBe(0);
    expect(sheet.gv10?.remaining).toBe(40);
  });

  it("armor class does not read Dexterity", () => {
    const nimble = gv10([{ classId: FIGHTER, level: 1 }]);
    nimble.abilityBase = { str: 10, dex: 18, con: 10, int: 10, wis: 10, cha: 10 };
    expect(deriveSheet(nimble, index).armorClass.value).toBe(0);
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

describe("gv10 benefits: saving-throw bonuses apply when the character has them", () => {
  const withFeat = (featId: string) => {
    const c = gv10([{ classId: FIGHTER, level: 1 }]);
    c.feats = [featId];
    c.pointBuy = {
      defense: { reflex: 0, will: 0, fortitude: 0 },
      attack: { physical: 0, magical: 0, divine: 0 },
      spellSlots: [],
    };
    return deriveSheet(c, index);
  };

  it("Riflessi agili gives +1 to the Reflex save", () => {
    expect(withFeat("gv10:feat/riflessi-agili").gv10?.defenses.reflex.save).toBe(1);
  });

  it("Tempra forte gives +1 to the Fortitude save", () => {
    expect(withFeat("gv10:feat/tempra-forte").gv10?.defenses.fortitude.save).toBe(1);
  });

  it("Volontà ferrea gives +1 to the Will save", () => {
    expect(withFeat("gv10:feat/volonta-ferrea").gv10?.defenses.will.save).toBe(1);
  });

  it("Riflessi elfici gives +1 to base Reflex, tracked by source", () => {
    const s = withFeat("gv10:feat/riflessi-elfici").gv10!;
    expect(s.defenses.reflex.base.bonus).toBe(1);
    expect(s.defenses.reflex.baseBonusBySource["gv10:feat/riflessi-elfici"]).toBe(1);
  });

  it("Riflessi agili gives +1 to Reflex save, tracked by source", () => {
    const s = withFeat("gv10:feat/riflessi-agili").gv10!;
    expect(s.defenses.reflex.save).toBe(1);
    expect(s.defenses.reflex.saveBonusBySource["gv10:feat/riflessi-agili"]).toBe(1);
  });

  it("without the benefit the save is unchanged (0)", () => {
    const c = gv10([{ classId: FIGHTER, level: 1 }]);
    c.pointBuy = {
      defense: { reflex: 0, will: 0, fortitude: 0 },
      attack: { physical: 0, magical: 0, divine: 0 },
      spellSlots: [],
    };
    const sheet = deriveSheet(c, index);
    expect(sheet.gv10?.defenses.reflex.save).toBe(0);
    expect(sheet.gv10?.defenses.will.save).toBe(0);
    expect(sheet.gv10?.defenses.fortitude.save).toBe(0);
  });
});

describe("GV weapon damage per level (spada corta)", () => {
  const withSword = (level: number) => {
    const c = gv10([{ classId: FIGHTER, level }]);
    c.inventory = [{ itemId: "gv10:item/spada-corta", quantity: 1, equipped: true }];
    return deriveSheet(c, index);
  };

  it("level 1-2 uses dmg1 (1d6)", () => {
    expect(withSword(1).attacks[0]?.damage?.dice).toBe("1d6");
  });

  it("level 3-5 uses dmg3 (1d8)", () => {
    expect(withSword(5).attacks[0]?.damage?.dice).toBe("1d8");
  });

  it("level 6-8 uses dmg6 (1d10)", () => {
    expect(withSword(7).attacks[0]?.damage?.dice).toBe("1d10");
  });

  it("level 9+ uses dmg9 (1d12)", () => {
    expect(withSword(9).attacks[0]?.damage?.dice).toBe("1d12");
  });

  it("damage has no ability modifier, bonus 0, type fisico", () => {
    const sheet = withSword(5);
    expect(sheet.attacks[0]?.damage?.bonus).toBe(0);
    expect(sheet.attacks[0]?.damage?.type).toBe("fisico");
  });
});

describe("gv10 defense bonus per fonte (per l'explain)", () => {
  const withItem = (itemId: string) => {
    const c = gv10([{ classId: FIGHTER, level: 1 }]);
    c.inventory = [{ itemId, quantity: 1, equipped: true }];
    return deriveSheet(c, index);
  };

  it("l'armatura a strisce dà -2 a Riflessi, con la fonte armatura", () => {
    const sheet = withItem("gv10:item/armatura-a-strisce");
    expect(sheet.gv10?.defenses.reflex.defenseBonusBySource).toEqual({
      "gv10:item/armatura-a-strisce": -2,
    });
    expect(sheet.gv10?.defenses.reflex.defense).toBe(-2);
  });

  it("un'arma non aggiunge fonti al bonus difesa", () => {
    const sheet = withItem("gv10:item/spada-corta");
    expect(sheet.gv10?.defenses.reflex.defenseBonusBySource).toEqual({});
  });
});

describe("gv10 feat abile: +1 a tutte le caratteristiche, tracciato nell'explain", () => {
  const withAbile = () => {
    const c = gv10([{ classId: FIGHTER, level: 1 }]);
    c.abilityBase = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
    c.feats = ["gv10:feat/abile"];
    c.pointBuy = {
      defense: { reflex: 0, will: 0, fortitude: 0 },
      attack: { physical: 0, magical: 0, divine: 0 },
      spellSlots: [],
    };
    return deriveSheet(c, index);
  };

  it("dà +1 a ciascuna caratteristica", () => {
    const sheet = withAbile();
    for (const ability of ABILITIES) {
      expect(sheet.abilities[ability].base).toBe(10);
      expect(sheet.abilities[ability].bonus).toBe(1);
      expect(sheet.abilities[ability].score).toBe(11);
    }
  });

  it("traccia il +1 nell'explain di ogni caratteristica", () => {
    const character = gv10([{ classId: FIGHTER, level: 1 }]);
    character.abilityBase = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
    character.feats = ["gv10:feat/abile"];
    character.pointBuy = {
      defense: { reflex: 0, will: 0, fortitude: 0 },
      attack: { physical: 0, magical: 0, divine: 0 },
      spellSlots: [],
    };
    const sheet = deriveSheet(character, index);
    for (const ability of ABILITIES) {
      const explained = explain({ kind: "ability", ability } as ExplainTarget, sheet, character, index);
      expect(explained, ability).toBeDefined();
      const feature = explained?.lines.find((l) => l.part === "feature" && l.ref === "gv10:feat/abile");
      expect(feature?.value).toBe(1);
      expect(explained?.lines.reduce((sum, l) => sum + l.value, 0)).toBe(explained?.total);
    }
  });
});
