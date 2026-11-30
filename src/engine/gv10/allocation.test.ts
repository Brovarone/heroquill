import { describe, expect, it } from "vitest";
import type { ClassLevelInput } from "../../data/customRules";
import type { Entry } from "../../data/schema";
import type { PointBuy } from "../character";
import { adjustPoint, adjustSlot } from "./allocation";
import { emptyPointBuy } from "./pointBuy";
import {
  buyFeat,
  buySpell,
  featOffer,
  refundFeat,
  refundSpell,
  spellOffer,
  togglePrepared,
} from "./purchase";

const entry = (id: string, kind: string, data: Record<string, unknown>): Entry =>
  ({ id, kind, effects: [], data }) as unknown as Entry;

describe("gv10 allocation: free points", () => {
  it("gives a point while there are some left, and takes one back that was given", () => {
    const one = adjustPoint(emptyPointBuy(), "defense", "will", 1, 3);
    expect(one.defense.will).toBe(1);
    expect(adjustPoint(one, "defense", "will", -1, 2).defense.will).toBe(0);
  });

  it("can take points back when none are left (no dead end)", () => {
    const full: PointBuy = { ...emptyPointBuy(), attack: { physical: 3, magical: 0, divine: 0 } };
    expect(adjustPoint(full, "attack", "physical", 1, 0)).toBe(full); // none left: no more
    expect(adjustPoint(full, "attack", "physical", -1, 0).attack.physical).toBe(2);
  });

  it("does not go below 0", () => {
    const empty = emptyPointBuy();
    expect(adjustPoint(empty, "attack", "divine", -1, 5)).toBe(empty);
  });
});

describe("gv10 allocation: slots", () => {
  it("builds the tree from the first level up", () => {
    let pb = emptyPointBuy();
    pb = adjustSlot(pb, 1, 1, 4);
    pb = adjustSlot(pb, 1, 1, 4);
    pb = adjustSlot(pb, 2, 1, 4);
    expect(pb.spellSlots).toEqual([2, 1]);
  });

  it("refuses a level with more slots than the level below (3/1/2 is not allowed)", () => {
    let pb: PointBuy = { ...emptyPointBuy(), spellSlots: [3, 1] };
    expect(adjustSlot(pb, 2, 1, 4).spellSlots).toEqual([3, 2]);
    pb = adjustSlot(pb, 3, 1, 4); // level 3 may have one: level 2 has one
    expect(pb.spellSlots).toEqual([3, 1, 1]);
    expect(adjustSlot(pb, 3, 1, 4)).toBe(pb); // a second one would pass the level below
    expect(adjustSlot(emptyPointBuy(), 2, 1, 4).spellSlots).toEqual([]); // no level 1 yet
  });

  it("refuses a level above the mage's", () => {
    const pb: PointBuy = { ...emptyPointBuy(), spellSlots: [3, 3, 3] };
    expect(adjustSlot(pb, 3, 1, 2)).toBe(pb);
    expect(adjustSlot(emptyPointBuy(), 1, 1, 0)).toEqual(emptyPointBuy());
  });

  it("giving back a slot trims what would no longer fit above it", () => {
    const pb: PointBuy = { ...emptyPointBuy(), spellSlots: [3, 3, 2] };
    expect(adjustSlot(pb, 2, -1, 4).spellSlots).toEqual([3, 2, 2]);
    expect(adjustSlot({ ...pb, spellSlots: [3, 3, 3] }, 1, -1, 4).spellSlots).toEqual([2, 2, 2]);
    expect(adjustSlot({ ...pb, spellSlots: [1, 1] }, 1, -1, 4).spellSlots).toEqual([]);
  });
});

describe("gv10 purchases", () => {
  const classes: ClassLevelInput[] = [
    { classId: "hc:class/rogue", classType: "rogue", level: 2, hpPerLevel: 5 },
  ];
  const style = entry("hc:feat/feint", "feat", { category: "style", minClassLevel: 2 });
  const advanced = entry("hc:feat/shadow", "feat", { category: "style", minClassLevel: 3 });
  const benefit = entry("hc:feat/alert", "feat", { category: "benefit", minLevel: 2 });
  const origin = entry("srd51:feat/grappler", "feat", { category: "origin" });

  it("works out cost and availability of a feat", () => {
    expect(featOffer(style, [], classes, 10)).toMatchObject({ cost: 4, state: "available" });
    expect(featOffer(advanced, [], classes, 10)?.state).toBe("level");
    expect(featOffer(benefit, [], classes, 1)?.state).toBe("budget");
    expect(featOffer(benefit, ["hc:feat/alert"], classes, 10)?.state).toBe("owned");
    expect(featOffer(origin, [], classes, 10)).toBeUndefined(); // not a purchase
  });

  it("a spell of the book asks for the mage class", () => {
    const dart = entry("hc:spell/dart", "spell", { level: 2, minClassLevel: 1 });
    expect(spellOffer(dart, [], classes, 10).state).toBe("level"); // no mage levels
    const mage: ClassLevelInput[] = [
      { classId: "hc:class/mage", classType: "mage", level: 3, hpPerLevel: 4 },
    ];
    expect(spellOffer(dart, [], mage, 10)).toMatchObject({ cost: 1, state: "available" });
    expect(spellOffer(dart, ["hc:spell/dart"], mage, 10).state).toBe("owned");
    expect(spellOffer(dart, [], mage, 0).state).toBe("budget");
  });

  it("buying and giving back feats and spells", () => {
    const c = { feats: [] as string[], spells: {} as Record<string, never> } as never as {
      feats: string[];
      spells: Record<string, { cantrips: string[]; known: string[]; prepared: string[] }>;
    };
    buyFeat(c, "a");
    buyFeat(c, "a");
    expect(c.feats).toEqual(["a"]);
    refundFeat(c, "a");
    expect(c.feats).toEqual([]);

    buySpell(c, "mage", "dart");
    buySpell(c, "mage", "dart");
    expect(c.spells.mage?.known).toEqual(["dart"]);
    togglePrepared(c, "mage", "dart");
    expect(c.spells.mage?.prepared).toEqual(["dart"]);
    togglePrepared(c, "mage", "unknown");
    expect(c.spells.mage?.prepared).toEqual(["dart"]);
    refundSpell(c, "mage", "dart");
    expect(c.spells.mage).toEqual({ cantrips: [], known: [], prepared: [] });
  });
});
