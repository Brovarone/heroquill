import { describe, expect, it } from "vitest";
import { canPrepare } from "../../data/customRules";
import { assignSlots } from "./spellbook";

describe("gv10 spellbook: which slot holds which spell", () => {
  it("puts each spell in the lowest slot that can hold it", () => {
    const { rows, unplaced } = assignSlots(
      [
        { id: "dart", level: 2 },
        { id: "armor", level: 1 },
      ],
      [2, 1],
    );
    expect(rows).toEqual([{ level: 1, spell: "armor" }, { level: 1 }, { level: 2, spell: "dart" }]);
    expect(unplaced).toEqual([]);
  });

  it("leaves a spell out when no slot can hold it", () => {
    const { rows, unplaced } = assignSlots(
      [
        { id: "a", level: 2 },
        { id: "b", level: 2 },
      ],
      [2, 1],
    );
    expect(unplaced).toEqual(["b"]);
    expect(rows.filter((r) => r.spell !== undefined)).toHaveLength(1);
  });

  it("a high spell is not blocked by a low one placed first", () => {
    const { unplaced } = assignSlots(
      [
        { id: "low", level: 1 },
        { id: "high", level: 3 },
      ],
      [1, 0, 1],
    );
    expect(unplaced).toEqual([]);
  });

  it("agrees with canPrepare on every small case", () => {
    const profiles = [[], [1], [2, 1], [3, 2, 1], [1, 1, 1], [2, 2]];
    const sets = [[], [1], [2], [1, 1], [2, 1], [3], [3, 2, 1], [2, 2, 2], [1, 1, 1, 1]];
    for (const slots of profiles)
      for (const levels of sets) {
        const placed =
          assignSlots(
            levels.map((level, i) => ({ id: `s${i}`, level })),
            slots,
          ).unplaced.length === 0;
        expect(placed).toBe(canPrepare(levels, slots));
      }
  });

  it("cantrips need no slot", () => {
    expect(assignSlots([{ id: "c", level: 0 }], []).unplaced).toEqual([]);
  });
});
