import {
  type AttackKey,
  type DefenseKey,
  MAX_SLOT_LEVEL,
  maxSlotLevel,
} from "../../data/customRules";
import type { PointBuy } from "../character";

/**
 * Gives (or takes back) one free point of a defense or an attack. A point can only be given when
 * some are left, and only taken from what has any.
 */
export function adjustPoint(
  pointBuy: PointBuy,
  group: "defense",
  key: DefenseKey,
  delta: 1 | -1,
  left: number,
): PointBuy;
export function adjustPoint(
  pointBuy: PointBuy,
  group: "attack",
  key: AttackKey,
  delta: 1 | -1,
  left: number,
): PointBuy;
export function adjustPoint(
  pointBuy: PointBuy,
  group: "defense" | "attack",
  key: string,
  delta: 1 | -1,
  left: number,
): PointBuy {
  const current = (pointBuy[group] as Record<string, number>)[key] ?? 0;
  if (delta > 0 && left <= 0) return pointBuy;
  if (delta < 0 && current <= 0) return pointBuy;
  return { ...pointBuy, [group]: { ...pointBuy[group], [key]: current + delta } };
}

/** Slots as a list of exactly 9 numbers, 0 where there are none. */
const padded = (slots: readonly number[]): number[] =>
  Array.from({ length: MAX_SLOT_LEVEL }, (_, i) => Math.max(0, slots[i] ?? 0));

/** The slots without the zeros at the end (`[2, 1, 0, 0]` is `[2, 1]`). */
const trimmed = (slots: readonly number[]): number[] => {
  const list = [...slots];
  while (list.length > 0 && list[list.length - 1] === 0) list.pop();
  return list;
};

/**
 * Buys or gives back a slot of a level. The slots form a tree (never more of a level than of the one
 * before) and a mage has slots of levels up to their own: a slot is refused when it would break
 * either, and giving back one of a level takes away what would no longer fit above it.
 */
export function adjustSlot(
  pointBuy: PointBuy,
  level: number,
  delta: 1 | -1,
  mageLevel: number,
): PointBuy {
  if (level < 1 || level > maxSlotLevel(mageLevel)) return pointBuy;
  const slots = padded(pointBuy.spellSlots);
  const at = level - 1;
  const current = slots[at] as number;
  if (delta > 0) {
    const before = at === 0 ? Number.POSITIVE_INFINITY : (slots[at - 1] as number);
    // The first level has no limit but the points; the others never pass the level below.
    if (current + 1 > before) return pointBuy;
    slots[at] = current + 1;
  } else {
    if (current <= 0) return pointBuy;
    slots[at] = current - 1;
    // What is above cannot be more than this level now has.
    for (let i = at + 1; i < slots.length; i++)
      slots[i] = Math.min(slots[i] as number, slots[at] as number);
  }
  return { ...pointBuy, spellSlots: trimmed(slots) };
}
