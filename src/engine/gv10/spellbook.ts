/** A prepared spell, by what a slot has to be to hold it. */
export interface Preparing {
  id: string;
  level: number;
}

/** One slot of a mage, with the spell that is prepared in it (none: the slot is free). */
export interface SlotRow {
  level: number;
  spell?: string | undefined;
}

/**
 * Where each prepared spell sits: the slots by level (`[2, 1]` is two of level 1 and one of level 2)
 * and the spells, the highest first, each in the lowest free slot that can hold it. A spell no slot
 * can hold is left out (`unplaced`); spells of level 0 need no slot.
 */
export function assignSlots(
  spells: readonly Preparing[],
  slots: readonly number[],
): { rows: SlotRow[]; unplaced: string[] } {
  const rows: SlotRow[] = slots.flatMap((count, i) =>
    Array.from({ length: Math.max(0, count) }, () => ({ level: i + 1 }) as SlotRow),
  );
  const unplaced: string[] = [];
  const byLevel = spells.filter((s) => s.level > 0).sort((a, b) => b.level - a.level);
  for (const spell of byLevel) {
    const row = rows.find((r) => r.spell === undefined && r.level >= spell.level);
    if (row) row.spell = spell.id;
    else unplaced.push(spell.id);
  }
  return { rows, unplaced };
}
