import { describe, expect, it } from "vitest";
import type { Entry } from "../../data/schema";
import type { Character } from "../character";
import { emptyPointBuy } from "./pointBuy";
import {
  calculateArmorClass,
  calculateBaseDefenses,
  classLevelInputs,
  deriveGv10,
  heldPurchases,
} from "./sheet";

const entry = (id: string, kind: string, data: Record<string, unknown>): Entry =>
  ({ id, kind, effects: [], data }) as unknown as Entry;

const index = new Map<string, Entry>(
  [
    entry("hc:class/fighter", "class", { hitDie: 10, hpPerLevel: 7, classType: "warrior" }),
    entry("hc:class/rogue", "class", { hitDie: 8, hpPerLevel: 5, classType: "rogue" }),
    entry("hc:class/mage", "class", {
      hitDie: 6,
      hpPerLevel: 4,
      classType: "mage",
      spellcasting: { preparation: { type: "purchased", mode: "book" } },
    }),
    entry("hc:feat/riposte", "feat", { category: "discipline" }),
    entry("hc:feat/alert", "feat", { category: "benefit" }),
    entry("hc:feat/lucky", "feat", { category: "general" }),
    entry("srd51:feat/grappler", "feat", { category: "origin" }),
  ].map((e) => [e.id, e]),
);

const NO_BONUS = {
  baseReflex: 0,
  baseWill: 0,
  baseFortitude: 0,
  defenseReflex: 0,
  defenseWill: 0,
  defenseFortitude: 0,
  saveReflex: 0,
  saveWill: 0,
  saveFortitude: 0,
  attackPhysical: 0,
  attackMagical: 0,
  attackDivine: 0,
};
const UNARMORED = {
  value: 13,
  overridden: false,
  parts: [
    { source: "base", value: 10 },
    { source: "dex", value: 3 },
  ],
};

function character(
  over: Partial<Character> = {},
): Pick<Character, "classes" | "feats" | "spells" | "pointBuy" | "selections"> {
  return { classes: [], feats: [], spells: {}, pointBuy: emptyPointBuy(), selections: {}, ...over };
}

describe("gv10 sheet: Fighter 1 / Rogue 2", () => {
  const c = character({
    classes: [
      { classId: "hc:class/fighter", level: 1 },
      { classId: "hc:class/rogue", level: 2 },
    ],
  });
  const sheet = deriveGv10({
    character: c,
    index,
    bonus: NO_BONUS,
    hpExtra: 0,
    armorClass: UNARMORED,
  });

  it("level, Level Points and hit points", () => {
    expect(sheet.totalLevel).toBe(3);
    expect(sheet.budget).toBe(60);
    expect(sheet.baseHp).toBe(27);
    expect(sheet.hp).toBe(27);
    expect(sheet.remaining).toBe(60);
    expect(sheet.overspent).toBe(false);
  });

  it("armor class ignores Dexterity", () => {
    expect(sheet.ac).toBe(0);
  });

  it("starts with three free points of each and nothing allocated", () => {
    expect(sheet.free.defense).toEqual({ total: 6, allocated: 0, left: 6 });
    expect(sheet.free.attack).toEqual({ total: 3, allocated: 0, left: 3 });
    expect(sheet.defenses.reflex.base.total).toBe(0);
    expect(sheet.attacks.divine.total).toBe(0);
  });

  it("no mage or priest levels: no pools", () => {
    expect(sheet.pools).toEqual({ pm: 0, pd: 0 });
  });
});

describe("gv10 sheet: allocation, bonuses and hit point extras", () => {
  it("adds the bonuses to what the person allocated", () => {
    const c = character({
      classes: [{ classId: "hc:class/fighter", level: 2 }],
      pointBuy: {
        defense: { reflex: 1, will: 0, fortitude: 1 },
        attack: { physical: 2, magical: 0, divine: 0 },
        spellSlots: [],
      },
    });
    const sheet = deriveGv10({
      character: c,
      index,
      bonus: { ...NO_BONUS, baseFortitude: 2, attackPhysical: 1 },
      hpExtra: 3,
      armorClass: UNARMORED,
    });
    expect(sheet.defenses.fortitude.base).toEqual({ allocated: 1, bonus: 2, total: 3 });
    expect(sheet.attacks.physical).toEqual({ allocated: 2, bonus: 1, total: 3 });
    expect(sheet.free.defense.left).toBe(2);
    expect(sheet.free.attack.left).toBe(0);
    expect(sheet.hp).toBe(10 + 14 + 3 + 3);
  });

  it("calculateBaseDefenses is the points allocated", () => {
    expect(calculateBaseDefenses(character()).reflex).toBe(0);
    expect(
      calculateBaseDefenses({
        pointBuy: { ...emptyPointBuy(), defense: { reflex: 2, will: 1, fortitude: 0 } },
      }),
    ).toEqual({ reflex: 2, will: 1, fortitude: 0 });
  });
});

describe("gv10 sheet: armor class", () => {
  it("armor and shield count, Dexterity does not, an override wins", () => {
    const armored = {
      value: 18,
      overridden: false,
      parts: [
        { source: "armor", value: 14 },
        { source: "dex", value: 2 },
        { source: "shield", value: 2 },
      ],
    };
    expect(calculateArmorClass(armored, 0)).toBe(16);
    expect(calculateArmorClass({ ...armored, overridden: true, value: 21 }, 0)).toBe(21);
  });
});

describe("gv10 sheet: a mage of level 3 with purchases", () => {
  const c = character({
    classes: [{ classId: "hc:class/mage", level: 3 }],
    feats: ["hc:feat/riposte", "hc:feat/alert", "srd51:feat/grappler", "hc:feat/missing"],
    spells: {
      "hc:class/mage": {
        cantrips: [],
        known: ["a", "b", "c", "d"],
        prepared: ["a"],
      },
    },
    pointBuy: { ...emptyPointBuy(), spellSlots: [3, 2, 1] },
    selections: {},
  });

  it("works out the points spent from what is held", () => {
    expect(heldPurchases(c, index)).toEqual({
      purchases: ["discipline", "benefit"],
      bookSpells: 4,
    });
    const sheet = deriveGv10({
      character: c,
      index,
      bonus: NO_BONUS,
      hpExtra: 0,
      armorClass: UNARMORED,
    });
    expect(sheet.spent).toEqual({ feats: 5, spells: 4, slots: 18, total: 27 });
    expect(sheet.remaining).toBe(60 - 27);
  });

  it("gives 22 magic points at level 3 and checks the slots", () => {
    const sheet = deriveGv10({
      character: c,
      index,
      bonus: NO_BONUS,
      hpExtra: 0,
      armorClass: UNARMORED,
    });
    expect(sheet.pools.pm).toBe(22);
    expect(sheet.slots).toEqual({
      profile: [3, 2, 1],
      total: 6,
      valid: true,
      withinLevel: true,
      maxLevel: 3,
    });
  });

  it("flags slots above the mage level, a profile that grows and overspending", () => {
    const bad = character({
      classes: [{ classId: "hc:class/mage", level: 1 }],
      pointBuy: { ...emptyPointBuy(), spellSlots: [1, 2, 6, 6, 6, 6] },
    });
    const sheet = deriveGv10({
      character: bad,
      index,
      bonus: NO_BONUS,
      hpExtra: 0,
      armorClass: UNARMORED,
    });
    expect(sheet.slots.valid).toBe(false);
    expect(sheet.slots.withinLevel).toBe(false);
    expect(sheet.overspent).toBe(true);
  });
});

describe("gv10 sheet: class levels", () => {
  it("skips a class that is not in the index and reads missing data as zero", () => {
    const inputs = classLevelInputs(
      {
        classes: [
          { classId: "hc:class/gone", level: 2 },
          { classId: "hc:feat/alert", level: 1 },
        ],
      },
      index,
    );
    expect(inputs).toEqual([
      { classId: "hc:feat/alert", classType: undefined, level: 1, hpPerLevel: 0 },
    ]);
  });
});
