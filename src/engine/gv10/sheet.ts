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
  prestigeOpen,
  purchaseOfCategory,
  slotsWithinLevel,
  totalLevelOf,
  totalSlots,
} from "../../data/gv10";
import { ABILITIES } from "../../data/schema";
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
    const { classType, hpPerLevel, prestige, baseClasses } = entry.data;
    // A prestige class names the base classes it asks levels in; it advances their types too.
    const requires = prestige === true && Array.isArray(baseClasses) ? (baseClasses as string[]) : [];
    const advances = requires.flatMap((id) => {
      const type = index.get(id)?.data.classType;
      return isClassType(type) ? [type] : [];
    });
    return [
      {
        classId: cl.classId,
        classType: isClassType(classType) ? classType : undefined,
        level: cl.level,
        hpPerLevel: typeof hpPerLevel === "number" ? hpPerLevel : 0,
        ...(requires.length > 0 && { requires, advances }),
      },
    ];
  });
}

/** What the character has bought: feats of every category (from `feats`) and the spells of the spellbook. */
export function heldPurchases(
  character: Pick<Character, "classes" | "feats" | "spells" | "selections" | "pointBuy">,
  index: Index,
): { purchases: PurchaseCategory[]; bookSpells: number } {
  const purchases = (character.feats ?? []).flatMap((id) => {
    // I benefici di caratteristica presi gratis allo step 4 (in selections["ability-benefit:<abilità>"])
    // non decurtano i Punti Livello.
    const isFreeAbilityBenefit = ABILITIES.some(
      (a) =>
        (character.selections?.[`ability-benefit:${a}`] as string[] | undefined)?.includes(id),
    );
    if (isFreeAbilityBenefit) return [];
    const purchase = purchaseOfCategory(index.get(id)?.data.category);
    return purchase ? [purchase] : [];
  });
  let bookSpells = 0;
  for (const cl of character.classes) {
    const casting = index.get(cl.classId)?.data.spellcasting as
      | { preparation?: { type?: string; mode?: string } }
      | undefined;
    if (casting?.preparation?.type === "purchased" && casting.preparation.mode === "book") {
      const bpl = character.pointBuy?.bookSpellsPerLevel ?? [];
      // bookSpellsPerLevel è solo ciò che la persona ha comprato in Punti Livello:
      // non si deve mai derivare dalle magie scelte in Incantesimi.
      // Se il campo manca (personaggi vecchi), fallback sul numero di magie conosciute.
      const bought = bpl.some((n) => n > 0) ? bpl.reduce((a, b) => a + b, 0) : character.spells[cl.classId]?.known.length ?? 0;
      bookSpells += bought;
    }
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

/**
 * Armor class: half the base Reflex (rounded down; a negative base counts whole), plus armor, shield
 * and what features add. There is no 10 to start from, Dexterity does not count and it does not grow
 * with the level.
 */
export function calculateArmorClass(
  armor: {
    value: number;
    overridden: boolean;
    parts: readonly { source: string; value: number }[];
  },
  baseReflex: number,
): number {
  if (armor.overridden) return armor.value;
  const reflex = baseReflex >= 0 ? Math.floor(baseReflex / 2) : baseReflex;
  const worn = armor.parts
    .filter((p) => p.source !== "base" && p.source !== "dex")
    .reduce((sum, p) => sum + p.value, 0);
  return reflex + worn;
}

// ── The sheet ──────────────────────────────────────────────────────────────
export interface Gv10Number {
  /** Points the person gave. */
  allocated: number;
  /** What features and items add. */
  bonus: number;
  total: number;
}

/** The three defenses of the sheet: the base ones, the defenses against attacks, and the saving throws. */
export interface Gv10Defense {
  /** The base defense (Reflex, Will or Fortitude): points given plus what features and items add. */
  base: Gv10Number;
  /** The defense against attacks (DR, DV or DT): the base one plus what features add to it. */
  defense: number;
  /** The saving throw (TSR, TST or TSV): the base one plus half the base Will plus what features add. */
  save: number;
  /** The defense bonus split by source entry, so the explain can name each source (armor, feature…). */
  defenseBonusBySource: Record<string, number>;
  /** The base-score bonus split by source entry. */
  baseBonusBySource: Record<string, number>;
  /** The saving-throw bonus split by source entry. */
  saveBonusBySource: Record<string, number>;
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
  /** The hit points a point of base Fortitude gives. */
  fortitudeHp: number;
  hp: number;
  /** Armor class: half the base Reflex, armor and shield, and what features add. */
  ac: number;
  defenses: Record<DefenseKey, Gv10Defense>;
  attacks: Record<AttackKey, Gv10Number>;
  /** The free points: two defense points and one attack point per level. */
  free: {
    defense: { total: number; allocated: number; left: number };
    attack: { total: number; allocated: number; left: number };
  };
  /** Magic points of a mage and divine points of a priest (0 without levels). */
  pools: { pm: number; pd: number };
  slots: { profile: number[]; total: number; valid: boolean; withinLevel: boolean; maxLevel: number };
  /** Prestige classes taken without the levels they ask for in the base classes. */
  prestigeClosed: string[];
}

export interface Gv10Input {
  character: Pick<Character, "classes" | "feats" | "spells" | "pointBuy" | "selections">;
  index: Index;
  /** The bonuses that features and items give (`modifier` effects on the targets of the system). */
  bonus: Record<"baseReflex" | "baseWill" | "baseFortitude", number> &
    Record<"defenseReflex" | "defenseWill" | "defenseFortitude", number> &
    Record<"saveReflex" | "saveWill" | "saveFortitude", number> &
    Record<"attackPhysical" | "attackMagical" | "attackDivine", number>;
  /** Hit points that features add to the base. */
  hpExtra: number;
  armorClass: Parameters<typeof calculateArmorClass>[0];
  /** Per ogni difesa, il bonus alla difesa (DR/DV/DT) suddiviso per fonte entry. */
  defenseBonusBySource?: Record<DefenseKey, Record<string, number>>;
  /** Per ogni difesa, il bonus al punteggio base suddiviso per fonte entry. */
  baseBonusBySource?: Record<DefenseKey, Record<string, number>>;
  /** Per ogni difesa, il bonus al tiro salvezza suddiviso per fonte entry. */
  saveBonusBySource?: Record<DefenseKey, Record<string, number>>;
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

  // I domini del sacerdote: il primo livello di un dominio costa 3, 5, 7… (3 + 2 × altri aperti).
  // I livelli successivi di un dominio già aperto costano lo stesso del primo livello.
  // L'ordine di apertura si deduce dall'ordine alfabetico degli ID di dominio: il primo dominio
  // alfabeticamente costa 3, il secondo 5, il terzo 7, ecc. Deterministico, non richiede dati salvati.
  const domainSelections = character.pointBuy?.domains ?? {};
  const domainLevels = Object.entries(domainSelections)
    .filter(([, n]) => typeof n === "number" && n > 0)
    .sort(([a], [b]) => a.localeCompare(b)) as [string, number][];
  let domainSpent = 0;
  domainLevels.forEach(([, level], index) => {
    const baseCost = 3 + 2 * index;
    domainSpent += baseCost * level;
  });

  const total = feats + spells + slots + domainSpent;

  const defenseBase = calculateBaseDefenses(character);
  const attackBase = calculateBaseAttacks(character);
  const baseBonus: Record<DefenseKey, number> = {
    reflex: bonus.baseReflex,
    will: bonus.baseWill,
    fortitude: bonus.baseFortitude,
  };
  const defenseBonus: Record<DefenseKey, number> = {
    reflex: bonus.defenseReflex,
    will: bonus.defenseWill,
    fortitude: bonus.defenseFortitude,
  };
  const saveBonus: Record<DefenseKey, number> = {
    reflex: bonus.saveReflex,
    will: bonus.saveWill,
    fortitude: bonus.saveFortitude,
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
  const base = Object.fromEntries(
    DEFENSES.map((k) => [k, number(defenseBase[k], baseBonus[k])]),
  ) as Record<DefenseKey, Gv10Number>;
  const halfWill = Math.floor(base.will.total / 2);
  const defenses = Object.fromEntries(
    DEFENSES.map((k) => [
      k,
      {
        base: base[k],
        defense: base[k].total + defenseBonus[k],
        save: base[k].total + halfWill + saveBonus[k],
        defenseBonusBySource: input.defenseBonusBySource?.[k] ?? {},
        baseBonusBySource: input.baseBonusBySource?.[k] ?? {},
        saveBonusBySource: input.saveBonusBySource?.[k] ?? {},
      },
    ]),
  ) as Record<DefenseKey, Gv10Defense>;
  const attacks = Object.fromEntries(
    ATTACKS.map((k) => [k, number(attackBase[k], attackBonus[k])]),
  ) as Record<AttackKey, Gv10Number>;

  const freeDef = freeDefensePoints(totalLevel);
  const freeAtt = freeAttackPoints(totalLevel);
  const defAllocated = SUM(Object.values(pointBuy.defense));
  const attAllocated = SUM(Object.values(pointBuy.attack));
  const mageLevel = levelInType(classes, "mage");
  const baseHp = calculateBaseHP(classes);
  // A point of base Fortitude is a hit point more.
  const fortitudeHp = base.fortitude.total;

  return {
    totalLevel,
    budget,
    spent: { feats, spells, slots, total },
    remaining: budget - total,
    overspent: total > budget,
    baseHp,
    fortitudeHp,
    hp: baseHp + fortitudeHp + input.hpExtra,
    ac: calculateArmorClass(input.armorClass, base.reflex.total),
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
    prestigeClosed: classes
      .filter((c) => c.requires !== undefined && c.level > 0 && !prestigeOpen(c, classes))
      .map((c) => c.classId),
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
