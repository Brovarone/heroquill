import { describe, expect, it } from "vitest";
import { type EntryKind, checkData } from "../homebrew/catalog";
import { srd51Packs } from "../test/srd51";
import {
  HOMEBREW_STRINGS,
  homebrewFiles,
  homebrewPacks,
  loadHomebrewPack,
  loadHomebrewStrings,
} from "../test/gv10";
import {
  ACTIONS,
  CLASS_TYPES,
  FEAT_CATEGORIES,
  GV10_PACK_ID,
  RECOVERIES,
} from "./customRules";
import { findBrokenReferences } from "./schema";

/** The content of the point-buy system: what is in `data/gv10/` must be whole and well made, every run. */
describe("the built-in pack of the point-buy system", () => {
  const entries = homebrewPacks.flatMap((p) => p.entries);

  it("has files, and each is one pack of the system", () => {
    expect(homebrewFiles.length).toBeGreaterThan(0);
    for (const pack of homebrewPacks) expect(pack.manifest.id).toBe(GV10_PACK_ID);
  });

  it("has no two entries with the same id, in any file", () => {
    const ids = entries.map((e) => e.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  it("has only data fields the catalog knows, with the right kind of value", () => {
    const problems = entries.flatMap((e) =>
      checkData(e.kind as EntryKind, e.data).map((p) => `${e.id}: ${p}`),
    );
    expect(problems).toEqual([]);
  });

  it("refers only to entries that exist", () => {
    const broken = findBrokenReferences([...srd51Packs, ...homebrewPacks]).filter((p) =>
      p.startsWith(`${GV10_PACK_ID}:`),
    );
    expect(broken).toEqual([]);
  });

  it("has a name for every entry and no text for an entry that is not there", () => {
    for (const file of homebrewFiles) {
      const slugs = new Set(loadHomebrewPack(file).entries.map((e) => e.id.split("/")[1]));
      const texts = loadHomebrewStrings(file);
      const keys = Object.keys(texts);
      expect([...slugs].filter((slug) => !(`${slug}.name` in texts))).toEqual([]);
      expect(keys.filter((k) => !slugs.has(k.slice(0, k.indexOf("."))))).toEqual([]);
      expect(keys.filter((k) => !texts[k]?.trim())).toEqual([]);
    }
    expect(HOMEBREW_STRINGS).toContain("gv10");
  });

  it("gives every class its hit points and type, and every feat a category the catalog buys", () => {
    for (const e of entries) {
      if (e.kind === "class") {
        expect(typeof e.data.hpPerLevel, e.id).toBe("number");
        expect(CLASS_TYPES as readonly unknown[], e.id).toContain(e.data.classType);
      }
      if (e.kind === "feat" && e.data.category !== undefined)
        expect(Object.keys(FEAT_CATEGORIES), e.id).toContain(e.data.category);
    }
  });

  it("gives every spell actions of the round the system knows", () => {
    for (const e of entries.filter((x) => x.kind === "spell")) {
      if (e.data.castAction !== undefined)
        expect(ACTIONS as readonly unknown[], e.id).toContain(e.data.castAction);
      if (e.data.recoveryAction !== undefined)
        expect(RECOVERIES as readonly unknown[], e.id).toContain(e.data.recoveryAction);
    }
  });
});
