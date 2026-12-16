// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { movementLines } from "./movementLines";
import type { Movement } from "../engine/movement";

describe("the lines of speeds and senses", () => {
  const movement = {
    climb: { feet: 15, half: true },
    swim: { feet: 40 },
    fly: { feet: 60 },
  };

  it("honours the metric flag over the preference", () => {
    expect(movementLines({ fly: { feet: 60 } }, {}, false, true)).toEqual([["Fly", "18 m"]]);
    expect(movementLines({ fly: { feet: 60 } }, {}, false, false)).toEqual([["Fly", "60 ft"]]);
  });

  it("lists the speeds and the senses with their units", () => {
    expect(movementLines(movement, { darkvision: 60 })).toEqual([
      ["Climb", "15 ft (half speed)"],
      ["Swim", "40 ft"],
      ["Fly", "60 ft"],
      ["Darkvision", "60 ft"],
    ]);
  });

  it("leaves out the half speed of climbing and swimming when only what is given is wanted", () => {
    expect(movementLines(movement, {}, true)).toEqual([
      ["Swim", "40 ft"],
      ["Fly", "60 ft"],
    ]);
    expect(movementLines({ climb: { feet: 15, half: true } }, {}, true)).toEqual([]);
  });

  it("shows squares for G.V. point-buy instead of feet", () => {
    expect(
      movementLines(
        {
          climb: { feet: 3, half: true },
          swim: { feet: 3 },
          run: { feet: 8 },
          crawl: { feet: 3 },
        } as Movement,
        {},
        false,
        false,
        true,
      ),
    ).toEqual([
      ["Climb", "3 (half speed)"],
      ["Swim", "3"],
      ["Run", "8"],
      ["Crawl", "3"],
    ]);
  });
});
