import { describe, expect, it } from "vitest";
import { inRuleset, inSystem, isBackgroundOf2024, subclassOf } from "./rulesets";

describe("rulesets", () => {
  it("shows a character its own SRD and the packs, never the other SRD", () => {
    expect(inRuleset("srd52:spell/fireball", "srd52")).toBe(true);
    expect(inRuleset("srd51:spell/fireball", "srd52")).toBe(false);
    expect(inRuleset("imp1:spell/fireball", "srd52")).toBe(true);
  });

  it("offers a gv10 character only the GV breeds, never the SRD's", () => {
    const gv10 = { ruleset: "srd51", system: "gv10" as const };
    expect(inSystem({ id: "gv10:species/elfo", kind: "species" }, gv10)).toBe(true);
    expect(inSystem({ id: "srd51:species/elf", kind: "species" }, gv10)).toBe(false);
    expect(inSystem({ id: "srd52:species/elf", kind: "species" }, gv10)).toBe(false);
    // Same name, different pack: only the GV one is offered.
    expect(inSystem({ id: "srd51:species/elfo", kind: "species" }, gv10)).toBe(false);
    // Other kinds keep following the edition as usual.
    expect(inSystem({ id: "srd51:item/longsword", kind: "item" }, gv10)).toBe(true);
    expect(inSystem({ id: "srd52:item/longsword", kind: "item" }, gv10)).toBe(false);
  });

  it("keeps the SRD breeds for a 5e character", () => {
    const five = { ruleset: "srd51", system: undefined };
    expect(inSystem({ id: "srd51:species/elf", kind: "species" }, five)).toBe(true);
    expect(inSystem({ id: "srd52:species/elf", kind: "species" }, five)).toBe(false);
    expect(inSystem({ id: "gv10:species/elfo", kind: "species" }, five)).toBe(false);
  });

  it("gives a subclass of a book to the 2014 class and to the 2024 class of the same name", () => {
    const book = { id: "imp1:subclass/battle-master", parent: "srd51:class/fighter" };
    expect(subclassOf(book, "srd51:class/fighter")).toBe(true);
    expect(subclassOf(book, "srd52:class/fighter")).toBe(true);
    expect(subclassOf(book, "srd52:class/wizard")).toBe(false);
  });

  it("keeps the subclasses of an SRD with the class of its own edition", () => {
    const srd51 = { id: "srd51:subclass/champion", parent: "srd51:class/fighter" };
    expect(subclassOf(srd51, "srd52:class/fighter")).toBe(false);
    const srd52 = { id: "srd52:subclass/champion", parent: "srd52:class/fighter" };
    expect(subclassOf(srd52, "srd52:class/fighter")).toBe(true);
    expect(subclassOf(srd52, "srd51:class/fighter")).toBe(false);
  });

  it("knows a background of the 2024 books by the flag it sets", () => {
    const flag = { type: "flag", id: "ID_INTERNAL_GRANTS_BACKGROUND_ASI" };
    expect(isBackgroundOf2024({ kind: "background", effects: [flag] })).toBe(true);
    expect(
      isBackgroundOf2024({ kind: "background", effects: [{ type: "when", effects: [flag] }] }),
    ).toBe(true);
    expect(isBackgroundOf2024({ kind: "background", effects: [{ type: "flag", id: "x" }] })).toBe(
      false,
    );
    expect(isBackgroundOf2024({ kind: "species", effects: [flag] })).toBe(false);
  });
});
