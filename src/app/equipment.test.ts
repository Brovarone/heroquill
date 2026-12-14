// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import type { Entry } from "../data/schema";
import { createCharacter } from "../engine/character";
import { canEquipGv10Item } from "./equipment";

const item = (id: string, data: Record<string, unknown>) =>
  ({ id, kind: "item", effects: [], data }) as unknown as Entry;

const index = new Map<string, Entry>([
  [
    "gv10:item/spada-lunga",
    item("gv10:item/spada-lunga", { weapon: { group: "Lame", simple: false, exotic: false } }),
  ],
  [
    "gv10:item/catena-maglia",
    item("gv10:item/catena-maglia", { armor: { group: "Pesanti" } }),
  ],
  [
    "gv10:item/spada-bastarda",
    item("gv10:item/spada-bastarda", {
      weapon: { group: "Lame", simple: false, exotic: true },
    }),
  ],
  [
    "gv10:item/armatura-completa",
    item("gv10:item/armatura-completa", { armor: { group: "Pesanti", exotic: true } }),
  ],
]);

function gvCharacter(selections: Record<string, string[]>, feats: string[] = []) {
  const c = createCharacter("srd51", "gv10");
  c.classes = [{ classId: "gv10:class/mage", level: 1 }];
  c.selections = selections;
  c.feats = feats;
  return c;
}

describe("canEquipGv10Item with benefit selections", () => {
  it("honours a weapon chosen through the training benefit, like a class pick", () => {
    expect(canEquipGv10Item(gvCharacter({}), index, "gv10:item/spada-lunga")).toBe(false);
    expect(
      canEquipGv10Item(
        gvCharacter({ "benefit:weapon": ["gv10:item/spada-lunga"] }),
        index,
        "gv10:item/spada-lunga",
      ),
    ).toBe(true);
    expect(
      canEquipGv10Item(
        gvCharacter({ "proficiency:weapon": ["gv10:item/spada-lunga"] }),
        index,
        "gv10:item/spada-lunga",
      ),
    ).toBe(true);
  });

  it("blocks exotic weapons and armors without the dedicated feat, allows them with it", () => {
    const wpFeat = ["gv10:feat/addestramento-in-un-arma-esotica"];
    const apFeat = ["gv10:feat/addestramento-in-un-armatura-esotica"];
    // Senza talento: né la scelta singola né il gruppo bastano per un esotico.
    expect(
      canEquipGv10Item(
        gvCharacter({ "proficiency:weapon": ["gv10:item/spada-bastarda"] }),
        index,
        "gv10:item/spada-bastarda",
      ),
    ).toBe(false);
    expect(
      canEquipGv10Item(
        gvCharacter({ "proficiency:weapon": ["Lame"] }),
        index,
        "gv10:item/spada-bastarda",
      ),
    ).toBe(false);
    expect(
      canEquipGv10Item(
        gvCharacter({ "proficiency:armor": ["gv10:item/armatura-completa"] }),
        index,
        "gv10:item/armatura-completa",
      ),
    ).toBe(false);
    // Con il talento dedicato la scelta fatta in creazione vale.
    expect(
      canEquipGv10Item(
        gvCharacter({ "proficiency:weapon": ["gv10:item/spada-bastarda"] }, wpFeat),
        index,
        "gv10:item/spada-bastarda",
      ),
    ).toBe(true);
    expect(
      canEquipGv10Item(
        gvCharacter({ "proficiency:armor": ["gv10:item/armatura-completa"] }, apFeat),
        index,
        "gv10:item/armatura-completa",
      ),
    ).toBe(true);
  });

  it("honours an armor chosen through the training benefit", () => {
    expect(canEquipGv10Item(gvCharacter({}), index, "gv10:item/catena-maglia")).toBe(false);
    expect(
      canEquipGv10Item(
        gvCharacter({ "benefit:armor": ["gv10:item/catena-maglia"] }),
        index,
        "gv10:item/catena-maglia",
      ),
    ).toBe(true);
  });
});
