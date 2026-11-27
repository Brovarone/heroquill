/**
 * Configurazione del motore Homebrew Point-Buy d20 "gv10" (build time).
 * Solo numeri e chiavi: i testi mostrati (nomi, "DR/DV/DT") stanno nei locales.
 * Il contenuto (classi, incantesimi, talenti) sta nei pack, non qui.
 *
 * MOTIVAZIONE: Costanti in TS (non JSON) per:
 * - Type safety completa senza loader/valibot
 * - Tree-shaking: importa solo ciò che serve
 * - Niente I/O build-time; il JSON serve per i pack utente (public/packs/)
 */

// ── Costanti di regola ─────────────────────────────────────────────────────
export const PL_PER_LEVEL = 20;
export const BASE_HP = 10;
export const FREE_DEFENSE_PER_LEVEL = 1;
export const FREE_ATTACK_PER_LEVEL = 1;
/** Pool PM/PD = POOL_BASE + POOL_STEP × (1 + 2 + … + L) = 10 + L(L+1) con STEP = 2 */
export const POOL_BASE = 10;
export const POOL_STEP = 2;

// ── Vocabolari (chiavi interne; le etichette UI sono nei locales) ──────────
export const CLASS_TYPES = ["warrior", "rogue", "mage", "priest"] as const;
export const DEFENSES = ["reflex", "will", "fortitude"] as const; // UI: DR, DV, DT
export const ATTACKS = ["physical", "magical", "divine"] as const; // UI: Fisico, Magico, Divino
export const ACTIONS = ["standard", "move", "minor"] as const;

export type ClassType = (typeof CLASS_TYPES)[number];
export type DefenseKey = (typeof DEFENSES)[number];
export type AttackKey = (typeof ATTACKS)[number];
export type ActionType = (typeof ACTIONS)[number];

// ── Catalogo acquisti ──────────────────────────────────────────────────────
/**
 * `scope: "total"`  → la voce richiede Livello Totale >= minLevel (minLevel è nella voce del pack).
 * `scope: "class"`  → richiede il livello nella classe: quella del `classType` se indicato,
 *                     altrimenti la classe a cui la voce appartiene (talenti di classe).
 * `countable`       → non è una voce del pack ma un contatore (gli slot del Mago).
 */
export interface CatalogEntry {
  readonly cost: number; // PL
  readonly scope: "total" | "class";
  readonly classType?: ClassType;
  readonly countable?: boolean;
}

export const catalog = {
  feat_general: { cost: 5, scope: "total" },
  feat_race: { cost: 5, scope: "total" },
  feat_class: { cost: 5, scope: "class" },
  style: { cost: 4, scope: "class", classType: "rogue" },
  discipline: { cost: 4, scope: "class", classType: "warrior" },
  domain: { cost: 4, scope: "class", classType: "priest" },
  spell_slot: { cost: 3, scope: "class", classType: "mage", countable: true },
  benefit: { cost: 2, scope: "total" },
  spell: { cost: 1, scope: "class", classType: "mage" },
} as const satisfies Record<string, CatalogEntry>;

export type PurchaseCategory = keyof typeof catalog;
export const PURCHASE_CATEGORIES = Object.keys(catalog) as PurchaseCategory[];

export const costOf = (category: PurchaseCategory): number => catalog[category].cost;

// ── Formule pure ───────────────────────────────────────────────────────────
export interface ClassLevelInput {
  /** Id della voce di classe nel pack (es. "homebrewcore:class/mage") */
  classId: string;
  classType: ClassType;
  level: number;
  /** PF fissi per livello, dalla classe (`class.data.hpPerLevel`) */
  hpPerLevel: number;
}

export const totalLevelOf = (classes: readonly ClassLevelInput[]): number =>
  classes.reduce((sum, c) => sum + Math.max(0, c.level), 0);

export const levelInType = (classes: readonly ClassLevelInput[], type: ClassType): number =>
  classes.filter((c) => c.classType === type).reduce((sum, c) => sum + Math.max(0, c.level), 0);

export const calculatePLBudget = (totalLevel: number): number =>
  Math.max(0, totalLevel) * PL_PER_LEVEL;

/** PL spesi: derivati dalle selezioni, mai memorizzati. */
export function calculatePLSpent(
  purchases: readonly { category: PurchaseCategory }[],
  spellSlots: number,
): number {
  const bought = purchases.reduce((sum, p) => sum + costOf(p.category), 0);
  return bought + Math.max(0, spellSlots) * costOf("spell_slot");
}

/** PF = 10 + Σ (livello × PF fissi della classe) */
export const calculateBaseHP = (classes: readonly ClassLevelInput[]): number =>
  BASE_HP + classes.reduce((sum, c) => sum + Math.max(0, c.level) * c.hpPerLevel, 0);

/** PM (Mago) o PD (Sacerdote): 0 senza livelli, altrimenti 10 + 2·(1+…+L). L=3 → 22. */
export const calculatePool = (classLevel: number): number =>
  classLevel <= 0 ? 0 : POOL_BASE + (POOL_STEP * classLevel * (classLevel + 1)) / 2;

/** Punti gratuiti da assegnare: 1 difesa e 1 attacco per livello totale (incluso il 1°). */
export const freeDefensePoints = (totalLevel: number): number =>
  Math.max(0, totalLevel) * FREE_DEFENSE_PER_LEVEL;
export const freeAttackPoints = (totalLevel: number): number =>
  Math.max(0, totalLevel) * FREE_ATTACK_PER_LEVEL;

/**
 * Il prerequisito di livello di una voce è soddisfatto?
 * @param minLevel  il minimo dichiarato dalla voce nel pack
 * @param classId   per `feat_class`: la classe a cui il talento appartiene
 */
export function meetsLevelRequirement(
  category: PurchaseCategory,
  minLevel: number,
  classes: readonly ClassLevelInput[],
  classId?: string,
): boolean {
  const entry: CatalogEntry = catalog[category];
  if (entry.scope === "total") return totalLevelOf(classes) >= minLevel;
  if (entry.classType) return levelInType(classes, entry.classType) >= minLevel;
  if (!classId) return false;
  return classes.filter((c) => c.classId === classId).reduce((s, c) => s + c.level, 0) >= minLevel;
}