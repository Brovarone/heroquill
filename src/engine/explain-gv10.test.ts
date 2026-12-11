import { describe, expect, it } from "vitest";
import { indexPacks } from "./derive";
import { homebrewFiles, loadHomebrewPack } from "../test/gv10";
import { createCharacter } from "../engine/character";
import { deriveSheet } from "./derive";
import { type ExplainTarget, explain } from "./explain";

const gv10Packs = homebrewFiles.map(loadHomebrewPack);
const gv10Index = indexPacks(...gv10Packs);

function gv10Character(speciesId: string) {
  const c = createCharacter("gv10", "gv10");
  c.choices.species = speciesId;
  return c;
}

describe("explaining gv10 speed", () => {
  it("shows the species speed as base for an elfo", () => {
    const character = gv10Character("gv10:species/elfo");
    const sheet = deriveSheet(character, gv10Index);
    const explained = explain({ kind: "speed" }, sheet, character, gv10Index);
    expect(explained?.lines).toContainEqual({ part: "base", value: 6 });
    expect(explained?.total).toBe(6);
  });

  it("shows swim and climb at half speed in also", () => {
    const character = gv10Character("gv10:species/elfo");
    const sheet = deriveSheet(character, gv10Index);
    const explained = explain({ kind: "speed" }, sheet, character, gv10Index);
    expect(explained?.also?.movement.swim).toEqual({ feet: 3, half: true });
    expect(explained?.also?.movement.climb).toEqual({ feet: 3, half: true });
    // Correre: velocità +2; Strisciare: rallentati 3 → velocità −3.
    expect(explained?.also?.movement.run).toEqual({ feet: 8 });
    expect(explained?.also?.movement.crawl).toEqual({ feet: 3 });
  });

  it("adds up lines to total", () => {
    for (const speciesId of [
      "gv10:species/elfo",
      "gv10:species/fex",
      "gv10:species/folletto",
      "gv10:species/gnomo",
      "gv10:species/gigante",
      "gv10:species/mezzonano",
      "gv10:species/nano",
      "gv10:species/umano",
    ]) {
      const character = gv10Character(speciesId);
      const sheet = deriveSheet(character, gv10Index);
      const explained = explain({ kind: "speed" }, sheet, character, gv10Index);
      expect(explained).toBeDefined();
      if (explained) {
        const sum = explained.lines.reduce((t, l) => t + l.value, 0);
        expect(sum).toBe(explained.total);
      }
    }
  });
});
