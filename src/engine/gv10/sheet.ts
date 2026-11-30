import {
  ATTACKS,
  type AttackKey,
  type ClassLevelInput,
  DEFENSES,
  type DefenseKey,
  type PurchaseCategory,
  calculateBaseHP,
  calculatePLBudget,
  calculatePLSpent,
  calculatePool,
  freeAttackPoints,
  freeDefensePoints,
  isClassType,
  isValidSlotProfile,
  levelInType,
  maxSlotLevel,
  purchaseOfCategory,
  slotsWithinLevel,
  totalLevelOf,
  totalSlots,
} from "../../data/customRules";
import type { Entry } from "../../data/schema";
import type { Character, PointBuy } from "../character";
import type { ClassResource, ResourceRecovery } from "../resources";
import { emptyPointBuy } from "./pointBuy";

/** What the engine needs to look entries up: the index of the packs. */
type Index = ReadonlyMap<string, Entry>;

/** The levels of the character, with what each class says about its type and hit points. */
export function classLevelInputs(
  character: Pick<Character, "classes">,
  index: Index,
): ClassLevelInput[] {
  return character.classes.flatMap((cl) => {
    const entry = index.get(cl.classId);
    if (!entry) return [];
    const { classType, hpPerLevel } = entry.data;
    return [
      {
        classId: cl.classId,
        classType: isClassType(classType) ? classType : undefined,
        level: cl.level,
        hpPerLevel: typeof hpPerLevel === "number" ? hpPerLevel : 0,
      },
    ];
  });
}

/** What the character has bought: feats of every category (from `feats`) and the spells of the spellbook. */
export function heldPurchases(
  character: Pick<Character, "classes" | "feats" | "spells">,
  index: Index,
): { purchases: PurchaseCategory[]; bookSpells: number } {
  const purchases = (character.feats ?? []).flatMap((id) => {
    const purchase = purchaseOfCategory(index.get(id)?.data.category);
    return purchase ? [purchase] : [];
  });
  let bookSpells = 0;
  for (const cl of character.classes) {
    const casting = index.get(cl.classId)?.data.spellcasting as
      | { preparation?: { type?: string; mode?: string } }
      | undefined;
    if (casting?.preparation?.type === "purchased" && casting.preparation.mode === "book")
      bookSpells += character.spells[cl.classId]?.known.length ?? 0;
  }
  return { purchases, bookSpells };
}

// ── Defenses and attacks ───────────────────────────────────────────────────
/**
 * The defenses before bonuses. Today it is the points the person gave to each; this is the one
 * function to change when the rules ask for more complex formulas.
 */
export function calculateBaseDefenses(
  character: Pick<Character, "pointBuy">,
): Record<DefenseKey, number> {
  const { defense } = character.pointBuy ?? emptyPointBuy();
  return { reflex: defense.reflex, will: defense.will, fortitude: defense.fortitude };
}

export function calculateBaseAttacks(
  character: Pick<Character, "pointBuy">,
): Record<AttackKey, number> {
  const { attack } = character.pointBuy ?? emptyPointBuy();
  return { physical: attack.physical, magical: attack.magical, divine: attack.divine };
}

/** Armor class: 10 or the armor, plus shield and bonuses. It does not read Dexterity and it does not grow with the level. */
export function calculateArmorClass(armor: {
  value: number;
  overridden: boolean;
  parts: readonly { source: string; value: number }[];
}): number {
  if (armor.overridden) return armor.value;
  return armor.parts.filter((p) => p.source !== "dex").reduce((sum, p) => sum + p.value, 0);
}

// ── The sheet ──────────────────────────────────────────────────────────────
export interface Gv10Number {
  /** Points the person gave. */
  allocated: number;
  /** What features and items add. */
  bonus: number;
  total: number;
}

export interface Gv10Sheet {
  totalLevel: number;
  /** The Level Points: 20 for each level. */
  budget: number;
  spent: { feats: number; spells: number; slots: number; total: number };
  remaining: number;
  overspent: boolean;
  /** Hit points before what features add (10 + the fixed points of the levels). */
  baseHp: number;
  hp: number;
  ac: number;
  defenses: Record<DefenseKey, Gv10Number>;
  attacks: Record<AttackKey, Gv10Number>;
  /** The free points: one defense and one attack per level. */
  free: {
    defense: { total: number; allocated: number; left: number };
    attack: { total: number; allocated: number; left: number };
  };
  /** Magic points of a mage and divine points of a priest (0 without levels). */
  pools: { pm: number; pd: number };
  slots: {
    profile: number[];
    total: number;
    valid: boolean;
    withinLevel: boolean;
    maxLevel: number;
  };
}

export interface Gv10Input {
  character: Pick<Character, "classes" | "feats" | "spells" | "pointBuy">;
  index: Index;
  /** The bonuses that features and items give (`modifier` effects on the new targets). */
  bonus: Record<"defReflex" | "defWill" | "defFortitude", number> &
    Record<"attackPhysical" | "attackMagical" | "attackDivine", number>;
  /** Hit points that features add to the base. */
  hpExtra: number;
  armorClass: Parameters<typeof calculateArmorClass>[0];
}

const SUM = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

export function deriveGv10(input: Gv10Input): Gv10Sheet {
  const { character, index, bonus } = input;
  const pointBuy: PointBuy = character.pointBuy ?? emptyPointBuy();
  const classes = classLevelInputs(character, index);
  const totalLevel = totalLevelOf(classes);
  const budget = calculatePLBudget(totalLevel);

  const held = heldPurchases(character, index);
  const feats = calculatePLSpent({ purchases: held.purchases, bookSpells: 0, slots: [] });
  const spells = calculatePLSpent({ purchases: [], bookSpells: held.bookSpells, slots: [] });
  const slots = calculatePLSpent({ purchases: [], bookSpells: 0, slots: pointBuy.spellSlots });
  const total = feats + spells + slots;

  const defenseBase = calculateBaseDefenses(character);
  const attackBase = calculateBaseAttacks(character);
  const defenseBonus: Record<DefenseKey, number> = {
    reflex: bonus.defReflex,
    will: bonus.defWill,
    fortitude: bonus.defFortitude,
  };
  const attackBonus: Record<AttackKey, number> = {
    physical: bonus.attackPhysical,
    magical: bonus.attackMagical,
    divine: bonus.attackDivine,
  };
  const number = (allocated: number, add: number): Gv10Number => ({
    allocated,
    bonus: add,
    total: allocated + add,
  });
  const defenses = Object.fromEntries(
    DEFENSES.map((k) => [k, number(defenseBase[k], defenseBonus[k])]),
  ) as Record<DefenseKey, Gv10Number>;
  const attacks = Object.fromEntries(
    ATTACKS.map((k) => [k, number(attackBase[k], attackBonus[k])]),
  ) as Record<AttackKey, Gv10Number>;

  const freeDef = freeDefensePoints(totalLevel);
  const freeAtt = freeAttackPoints(totalLevel);
  const defAllocated = SUM(Object.values(pointBuy.defense));
  const attAllocated = SUM(Object.values(pointBuy.attack));
  const mageLevel = levelInType(classes, "mage");
  const baseHp = calculateBaseHP(classes);

  return {
    totalLevel,
    budget,
    spent: { feats, spells, slots, total },
    remaining: budget - total,
    overspent: total > budget,
    baseHp,
    hp: baseHp + input.hpExtra,
    ac: calculateArmorClass(input.armorClass),
    defenses,
    attacks,
    free: {
      defense: { total: freeDef, allocated: defAllocated, left: freeDef - defAllocated },
      attack: { total: freeAtt, allocated: attAllocated, left: freeAtt - attAllocated },
    },
    pools: {
      pm: calculatePool(mageLevel),
      pd: calculatePool(levelInType(classes, "priest")),
    },
    slots: {
      profile: pointBuy.spellSlots,
      total: totalSlots(pointBuy.spellSlots),
      valid: isValidSlotProfile(pointBuy.spellSlots),
      withinLevel: slotsWithinLevel(pointBuy.spellSlots, mageLevel),
      maxLevel: maxSlotLevel(mageLevel),
    },
  };
}

// ── What the sheet needs from the engine ───────────────────────────────────
/** Warnings of the 5e rules that mean nothing to a point-buy character (ability score improvements, multiclass scores). */
export const GV10_SILENT_WARNINGS: ReadonlySet<string> = new Set([
  "asiTooMany",
  "asiInvalid",
  "multiclassPrerequisite",
  "featPrerequisite",
]);

/** The most points a pool can hold, as for every reserve (`engine/uses.ts`). */
const MAX_POOL = 9999;

/**
 * Adds the magic points of a mage and the divine points of a priest to the resources: the reserve
 * `pm` or `pd` that the pack declares. What features add to the same reserve (`uses` effects)
 * stays, and the base is added to it.
 */
export function addGv10Pools(
  resources: ClassResource[],
  pools: { pm: number; pd: number },
  recharge: (reserve: string) => ResourceRecovery | undefined,
): void {
  for (const [reserve, base] of [
    ["pm", pools.pm],
    ["pd", pools.pd],
  ] as const) {
    if (base <= 0) continue;
    const id = `reserve:${reserve}`;
    const at = resources.findIndex((r) => r.id === id);
    const existing = at >= 0 ? resources[at] : undefined;
    if (existing) resources[at] = { ...existing, max: Math.min(existing.max + base, MAX_POOL) };
    else
      resources.push({
        id,
        kind: "reserve",
        classId: "",
        reserve,
        max: Math.min(base, MAX_POOL),
        recovery: recharge(reserve) ?? "long",
        pool: true,
      });
  }
}

/** The attack a caster rolls with its spells: the divine one for a priest, the magical one for the others. */
export const spellAttackKey = (classType: unknown): AttackKey =>
  classType === "priest" ? "divine" : "magical";
