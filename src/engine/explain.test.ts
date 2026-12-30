import { describe, expect, it } from "vitest";
import { ABILITIES } from "../data/schema";
import { CLASSES, build, complete } from "../test/characters";
import { homebrewPacks } from "../test/gv10";
import { BASE_HP } from "../data/gv10";
import { srd51Index as index, srd51Packs } from "../test/srd51";
import { createCharacter } from "./character";
import { deriveSheet, indexPacks } from "./derive";
import { allAttacks } from "./equipment";
import { type ExplainTarget, explain } from "./explain";
import { OVERRIDE } from "./overrides";

const sum = (lines: { value: number }[]) => lines.reduce((total, l) => total + l.value, 0);

describe("explaining a number", () => {
  it("adds up to the number shown, for every class", () => {
    for (const cls of CLASSES) {
      for (const level of [1, 5, 11]) {
        const character = complete(build(cls, level, "human"));
        const sheet = deriveSheet(character, index);
        const targets: ExplainTarget[] = [
          { kind: "ac" },
          { kind: "initiative" },
          { kind: "speed" },
          { kind: "hitPoints" },
          ...ABILITIES.map((ability) => ({ kind: "save" as const, ability })),
          ...sheet.skills.map((s) => ({ kind: "skill" as const, id: s.id })),
          ...allAttacks(sheet).map((a) => ({ kind: "attack" as const, itemId: a.itemId })),
        ];
        for (const target of targets) {
          const explained = explain(target, sheet, character, index);
          const where = `${cls} ${level} ${JSON.stringify(target)}`;
          expect(explained, where).toBeDefined();
          if (explained) expect(sum(explained.lines), where).toBe(explained.total);
        }
      }
    }
  });

  it("names the armor, the shield and the ability of armor class", () => {
    const character = build("fighter", 1, "human");
    character.inventory.push({ itemId: "srd51:item/shield", quantity: 1, equipped: true });
    const sheet = deriveSheet(character, index);
    const explained = explain({ kind: "ac" }, sheet, character, index);
    expect(explained?.lines).toEqual([
      { part: "armor", value: 16, ref: "srd51:item/chain-mail" },
      { part: "shield", value: 2, ref: "srd51:item/shield" },
    ]);
  });

  it("separates proficiency from expertise on a skill", () => {
    const character = complete(build("rogue", 1, "human"));
    const sheet = deriveSheet(character, index);
    const expert = sheet.skills.find((s) => s.proficient);
    expect(expert).toBeDefined();
    const lines = explain({ kind: "skill", id: expert?.id ?? "" }, sheet, character, index)?.lines;
    expect(lines?.some((l) => l.part === "proficiency")).toBe(true);
  });

  it("says a forced value is forced", () => {
    const character = build("fighter", 1, "human");
    character.overrides.ac = 25;
    const sheet = deriveSheet(character, index);
    const explained = explain({ kind: "ac" }, sheet, character, index);
    expect(explained?.total).toBe(25);
    expect(explained?.forced).toBe(true);
  });

  it("names half Will instead of a second base on a gv10 saving throw", () => {
    const character = createCharacter("srd51", "gv10");
    character.classes = [{ classId: "gv10:class/fighter", level: 1 }];
    character.pointBuy = {
      defense: { reflex: 1, will: 4, fortitude: 0 },
      attack: { physical: 0, magical: 0, divine: 0 },
      spellSlots: [],
    };
    const gv10Index = indexPacks(...srd51Packs, ...homebrewPacks);
    const sheet = deriveSheet(character, gv10Index);
    const explained = explain({ kind: "gv10Save", defense: "reflex" }, sheet, character, gv10Index);
    expect(explained?.lines).toContainEqual({ part: "halfWill", value: 2, ref: "will" });
    expect(explained?.lines.filter((l) => l.part === "base")).toHaveLength(1);
    expect(sum(explained?.lines ?? [])).toBe(explained?.total);
  });

  it("nomina il talento che dà +1 al punteggio base Riflessi nel tiro salvezza", () => {
    const character = createCharacter("srd51", "gv10");
    character.classes = [{ classId: "gv10:class/fighter", level: 1 }];
    character.pointBuy = {
      defense: { reflex: 0, will: 0, fortitude: 0 },
      attack: { physical: 0, magical: 0, divine: 0 },
      spellSlots: [],
    };
    character.feats = ["gv10:feat/riflessi-elfici"];
    const gv10Index = indexPacks(...srd51Packs, ...homebrewPacks);
    const sheet = deriveSheet(character, gv10Index);
    const explained = explain({ kind: "gv10Save", defense: "reflex" }, sheet, character, gv10Index);
    expect(explained?.lines).toContainEqual({
      part: "feature",
      value: 1,
      ref: "gv10:feat/riflessi-elfici",
    });
    expect(sum(explained?.lines ?? [])).toBe(explained?.total);
  });

  it("nomina l'armatura che abbassa la difesa invece del generico privilegio", () => {
    const character = createCharacter("srd51", "gv10");
    character.classes = [{ classId: "gv10:class/fighter", level: 1 }];
    character.pointBuy = {
      defense: { reflex: 0, will: 0, fortitude: 0 },
      attack: { physical: 0, magical: 0, divine: 0 },
      spellSlots: [],
    };
    character.inventory = [{ itemId: "gv10:item/armatura-a-strisce", quantity: 1, equipped: true }];
    const gv10Index = indexPacks(...srd51Packs, ...homebrewPacks);
    const sheet = deriveSheet(character, gv10Index);
    const explained = explain(
      { kind: "gv10Defense", defense: "reflex" },
      sheet,
      character,
      gv10Index,
    );
    expect(explained?.lines).toEqual([
      { part: "base", value: 0 },
      { part: "armor", value: -2, ref: "gv10:item/armatura-a-strisce" },
    ]);
    expect(explained?.total).toBe(-2);
  });
});

describe("explaining the speed", () => {
  it("shows the walking speed of the species, and the others with the senses", () => {
    const character = build("fighter", 1, "dwarf");
    const sheet = deriveSheet(character, index);
    const explained = explain({ kind: "speed" }, sheet, character, index);
    expect(explained?.lines).toEqual([{ part: "base", value: 25 }]);
    expect(explained?.total).toBe(25);
    expect(explained?.also?.movement.swim).toEqual({ feet: 12, half: true });
    expect(explained?.also?.movement.fly).toBeUndefined();
  });
});

describe("explaining hit points", () => {
  it("adds up to the maximum, hit dice first", () => {
    const character = complete(build("fighter", 3, "human"));
    const sheet = deriveSheet(character, index);
    const explained = explain({ kind: "hitPoints" }, sheet, character, index);
    expect(explained?.total).toBe(sheet.hitPoints.max);
    expect(sum(explained?.lines ?? [])).toBe(explained?.total);
    expect(explained?.lines[0]?.part).toBe("base");
  });

  it("says a forced maximum is forced, with the calculated lines", () => {
    const character = complete(build("fighter", 3, "human"));
    character.overrides[OVERRIDE.hitPoints] = 999;
    const sheet = deriveSheet(character, index);
    const explained = explain({ kind: "hitPoints" }, sheet, character, index);
    expect(explained?.total).toBe(999);
    expect(explained?.forced).toBe(true);
    expect(sum(explained?.lines ?? [])).toBeLessThan(999);
  });

  it("names base Fortitude on a point-buy character", () => {
    const character = createCharacter("srd51", "gv10");
    character.classes = [{ classId: "gv10:class/fighter", level: 1 }];
    character.pointBuy = {
      defense: { reflex: 0, will: 0, fortitude: 3 },
      attack: { physical: 0, magical: 0, divine: 0 },
      spellSlots: [],
    };
    const gv10Index = indexPacks(...srd51Packs, ...homebrewPacks);
    const sheet = deriveSheet(character, gv10Index);
    const explained = explain({ kind: "hitPoints" }, sheet, character, gv10Index);
    expect(explained?.lines).toContainEqual({ part: "base", value: BASE_HP });
    expect(explained?.lines).toContainEqual({ part: "fortitude", value: 3 });
    expect(sum(explained?.lines ?? [])).toBe(explained?.total);
  });
});
