/**
 * Rules of the homebrew point-buy d20 system ("gv10"): numbers, vocabularies and the pure formulas
 * built on them. It is the one place the engine and the screens read them from; the content
 * (classes, spells, feats) lives in the packs, not here. Texts the person reads are in the locales.
 */

/** The built-in pack of the system (`data/gv10/`): only a point-buy character sees what is in it. */
export const GV10_PACK_ID = "gv10";

/** Whether an entry belongs to the pack of the point-buy system. */
export const isGv10Entry = (entryId: string): boolean => entryId.startsWith(`${GV10_PACK_ID}:`);

// ── Rule constants ─────────────────────────────────────────────────────────
export const PL_PER_LEVEL = 20;
export const BASE_HP = 10;
export const FREE_DEFENSE_PER_LEVEL = 2;
export const FREE_ATTACK_PER_LEVEL = 1;
/** A pool of magic or divine points is `POOL_BASE + POOL_STEP × (1 + 2 + … + L)`: 10 + L(L+1). */
export const POOL_BASE = 10;
export const POOL_STEP = 2;
/** The highest level of a spell, and so of a slot. */
export const MAX_SLOT_LEVEL = 10;
/** A short rest gives back this fraction (1/n) of the hit points and of the pools. */
export const SHORT_REST_DIVISOR = 4;

// ── Vocabularies (internal keys; the labels are in the locales) ────────────
export const CLASS_TYPES = ["warrior", "rogue", "mage", "priest", "custom"] as const;
export const DEFENSES = ["reflex", "will", "fortitude"] as const; // shown as DR, DV, DT
export const ATTACKS = ["physical", "magical", "divine"] as const;
/** The three actions of a round. */
export const ACTIONS = ["standard", "move", "minor"] as const;
/**
 * What an action costs, from the least to the most: an extended standard action is a standard and a
 * minor one, a maximum standard action a standard and a move, a full round all three. A talent can
 * take a step up or down this ladder (`shiftAction`).
 */
export const ACTION_COSTS = ["minor", "move", "standard", "extended", "maxStandard", "fullRound"] as const;
/** What it takes to cast a spell: a step of the ladder, an immediate action, no action, or 5 minutes. */
export const CAST_ACTIONS = [
  ...ACTION_COSTS,
  "immediateReaction",
  "immediateInterrupt",
  "free",
  "turn",
] as const;
/**
 * How a spell comes back after it is cast: with an action of the ladder, at no cost (`free`), in 5
 * minutes (`turn`), or only after a long rest (`day`).
 */
export const RECOVERIES = [...ACTION_COSTS, "free", "turn", "day"] as const;

export type ClassType = (typeof CLASS_TYPES)[number];
export type DefenseKey = (typeof DEFENSES)[number];
export type AttackKey = (typeof ATTACKS)[number];
export type ActionType = (typeof ACTIONS)[number];
export type ActionCost = (typeof ACTION_COSTS)[number];
export type CastAction = (typeof CAST_ACTIONS)[number];
export type Recovery = (typeof RECOVERIES)[number];

/** An action can pay for one of a lower rank: standard › move › minor. */
export const ACTION_RANK: Record<ActionType, number> = { standard: 3, move: 2, minor: 1 };

/** The actions of the round an action of the ladder takes. */
export const ACTION_SLOTS: Record<ActionCost, readonly ActionType[]> = {
  minor: ["minor"],
  move: ["move"],
  standard: ["standard"],
  extended: ["standard", "minor"],
  maxStandard: ["standard", "move"],
  fullRound: ["standard", "move", "minor"],
};

/** A step up (positive) or down (negative) the ladder of actions, never past either end. */
export function shiftAction(cost: ActionCost, steps: number): ActionCost {
  const at = ACTION_COSTS.indexOf(cost) + Math.trunc(steps);
  return ACTION_COSTS[Math.max(0, Math.min(ACTION_COSTS.length - 1, at))] as ActionCost;
}

export const isActionCost = (value: unknown): value is ActionCost =>
  typeof value === "string" && (ACTION_COSTS as readonly string[]).includes(value);

export const isCastAction = (value: unknown): value is CastAction =>
  typeof value === "string" && (CAST_ACTIONS as readonly string[]).includes(value);

export const isRecovery = (value: unknown): value is Recovery =>
  typeof value === "string" && (RECOVERIES as readonly string[]).includes(value);

export const isClassType = (value: unknown): value is ClassType =>
  typeof value === "string" && (CLASS_TYPES as readonly string[]).includes(value);

export const isActionType = (value: unknown): value is ActionType =>
  typeof value === "string" && (ACTIONS as readonly string[]).includes(value);

// ── Purchase catalog ───────────────────────────────────────────────────────
/**
 * `scope: "total"`: the entry asks for a total level (its `minLevel`).
 * `scope: "class"`: it asks for a level in a class (its `minClassLevel`): the class of the
 * `classType` when there is one, else the class the entry names (`class`).
 */
export interface CatalogEntry {
  readonly cost: number; // PL
  readonly scope: "total" | "class";
  readonly classType?: ClassType;
}

export const catalog = {
  feat_general: { cost: 5, scope: "total" },
  feat_race: { cost: 5, scope: "total" },
  feat_class: { cost: 5, scope: "class" },
  style: { cost: 4, scope: "class", classType: "rogue" },
  discipline: { cost: 4, scope: "class", classType: "warrior" },
  domain: { cost: 4, scope: "class", classType: "priest" },
  benefit: { cost: 1, scope: "total" },
} as const satisfies Record<string, CatalogEntry>;

export type PurchaseCategory = keyof typeof catalog;
export const PURCHASE_CATEGORIES = Object.keys(catalog) as PurchaseCategory[];

/** A spell in the spellbook (a mage) costs this, and a slot of the mage costs the other. */
export const SPELL_COST = 1;
export const SLOT_COST = 3;

/** The `category` of a feat entry, and the purchase it is. */
export const FEAT_CATEGORIES: Record<string, PurchaseCategory> = {
  general: "feat_general",
  race: "feat_race",
  class: "feat_class",
  style: "style",
  discipline: "discipline",
  domain: "domain",
  benefit: "benefit",
};

export const purchaseOfCategory = (category: unknown): PurchaseCategory | undefined =>
  typeof category === "string" ? FEAT_CATEGORIES[category] : undefined;

export const costOf = (category: PurchaseCategory): number => catalog[category].cost;

// ── Levels, budget, hit points, pools ──────────────────────────────────────
export interface ClassLevelInput {
  /** The class entry (`gv10:class/mage`). */
  classId: string;
  classType?: ClassType | undefined;
  /**
   * For a prestige class: the base classes (their types) it advances. Its levels count as levels of
   * those classes for powers, disciplines, styles and points, but not for the talents of a class.
   */
  advances?: readonly ClassType[] | undefined;
  /** For a prestige class: the ids of the base classes it asks levels in. */
  requires?: readonly string[] | undefined;
  level: number;
  /** Fixed hit points per level, from the class (`class.data.hpPerLevel`). */
  hpPerLevel: number;
}

const levelOf = (c: ClassLevelInput): number => Math.max(0, Math.trunc(c.level));

export const totalLevelOf = (classes: readonly ClassLevelInput[]): number =>
  classes.reduce((sum, c) => sum + levelOf(c), 0);

/** Levels in a type of class, counting the levels of prestige classes that advance it. */
export const levelInType = (classes: readonly ClassLevelInput[], type: ClassType): number =>
  classes
    .filter((c) => c.classType === type || c.advances?.includes(type))
    .reduce((sum, c) => sum + levelOf(c), 0);

/** The levels it takes in the base classes a prestige class asks for, before its first level. */
export const PRESTIGE_BASE_LEVELS = 3;

/** Whether a prestige class can be taken: levels in the classes it asks for (any mix of them) add up enough. */
export function prestigeOpen(prestige: ClassLevelInput, classes: readonly ClassLevelInput[]): boolean {
  const asked = prestige.requires ?? [];
  const have = classes
    .filter((c) => asked.includes(c.classId))
    .reduce((sum, c) => sum + levelOf(c), 0);
  return have >= PRESTIGE_BASE_LEVELS;
}

export const levelInClass = (classes: readonly ClassLevelInput[], classId: string): number =>
  classes.filter((c) => c.classId === classId).reduce((sum, c) => sum + levelOf(c), 0);

export const calculatePLBudget = (totalLevel: number): number =>
  Math.max(0, totalLevel) * PL_PER_LEVEL;

/** The points spent: from what the character holds, never stored. */
export function calculatePLSpent(held: {
  purchases: readonly PurchaseCategory[];
  bookSpells: number;
  slots: readonly number[];
}): number {
  const bought = held.purchases.reduce((sum, p) => sum + costOf(p), 0);
  const slots = held.slots.reduce((sum, n) => sum + Math.max(0, n), 0);
  return bought + Math.max(0, held.bookSpells) * SPELL_COST + slots * SLOT_COST;
}

/** Hit points: 10 + the fixed points of every level taken in every class. */
export const calculateBaseHP = (classes: readonly ClassLevelInput[]): number =>
  BASE_HP + classes.reduce((sum, c) => sum + levelOf(c) * c.hpPerLevel, 0);

/** Magic or divine points: 0 without levels, else 10 + 2 + 4 + … (level 3 → 22). */
export const calculatePool = (classLevel: number): number =>
  classLevel <= 0 ? 0 : POOL_BASE + (POOL_STEP * classLevel * (classLevel + 1)) / 2;

export const freeDefensePoints = (totalLevel: number): number =>
  Math.max(0, totalLevel) * FREE_DEFENSE_PER_LEVEL;
export const freeAttackPoints = (totalLevel: number): number =>
  Math.max(0, totalLevel) * FREE_ATTACK_PER_LEVEL;

/** What a short rest gives back of a pool or of the hit points: a quarter, at least 1, never more than is missing. */
export function shortRestGain(max: number, missing: number): number {
  if (missing <= 0 || max <= 0) return 0;
  return Math.min(missing, Math.max(1, Math.floor(max / SHORT_REST_DIVISOR)));
}

// ── Level requirements ─────────────────────────────────────────────────────
export interface LevelRequirement {
  /** Total level asked (entries of `total` scope). */
  minLevel?: number | undefined;
  /** Level in the class asked (entries of `class` scope). */
  minClassLevel?: number | undefined;
  /** The class the entry belongs to (class feats). */
  classId?: string | undefined;
}

/** Whether the level that an entry asks for is reached. */
export function meetsLevelRequirement(
  category: PurchaseCategory | "spell",
  req: LevelRequirement,
  classes: readonly ClassLevelInput[],
): boolean {
  if (category === "spell") return levelInType(classes, "mage") >= (req.minClassLevel ?? 1);
  const entry: CatalogEntry = catalog[category];
  if (entry.scope === "total") return totalLevelOf(classes) >= (req.minLevel ?? 1);
  const min = req.minClassLevel ?? 1;
  if (entry.classType) return levelInType(classes, entry.classType) >= min;
  if (!req.classId) return false;
  return levelInClass(classes, req.classId) >= min;
}

// ── Spell slots (a mage) ───────────────────────────────────────────────────
/**
 * `slots[i]` is how many slots of level `i + 1` there are. They form a tree: there cannot be more
 * slots of a level than of the one before (3/2/1 and 3/2/2 are valid, 3/1/2 is not).
 */
export function isValidSlotProfile(slots: readonly number[]): boolean {
  if (slots.length > MAX_SLOT_LEVEL) return false;
  return slots.every(
    (n, i) => Number.isInteger(n) && n >= 0 && (i === 0 || n <= (slots[i - 1] as number)),
  );
}

/** The highest slot level a mage of this level can have: as many levels as the mage has, up to 9. */
export const maxSlotLevel = (mageLevel: number): number =>
  Math.max(0, Math.min(MAX_SLOT_LEVEL, Math.trunc(mageLevel)));

/** True when there is no slot of a level above what the mage level allows. */
export const slotsWithinLevel = (slots: readonly number[], mageLevel: number): boolean =>
  slots.every((n, i) => n <= 0 || i + 1 <= maxSlotLevel(mageLevel));

export const totalSlots = (slots: readonly number[]): number =>
  slots.reduce((sum, n) => sum + Math.max(0, n), 0);

/**
 * Whether spells of these levels fit the slots: a slot holds a spell of its level or lower. Spells
 * of level 0 are not prepared in slots.
 */
export function canPrepare(spellLevels: readonly number[], slots: readonly number[]): boolean {
  const spells = spellLevels.filter((l) => l > 0).sort((a, b) => b - a);
  const holders = slots.flatMap((n, i) => Array.from({ length: Math.max(0, n) }, () => i + 1));
  holders.sort((a, b) => b - a);
  if (spells.length > holders.length) return false;
  return spells.every((level, i) => level <= (holders[i] as number));
}
