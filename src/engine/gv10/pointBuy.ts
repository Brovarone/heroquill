import type { PointBuy } from "../character";

/** A character that has allocated nothing yet. */
export const emptyPointBuy = (): PointBuy => ({
  defense: { reflex: 0, will: 0, fortitude: 0 },
  attack: { physical: 0, magical: 0, divine: 0 },
  spellSlots: [],
  bookSpellsPerLevel: Array.from({ length: 9 }, () => 0),
  domains: {},
});
