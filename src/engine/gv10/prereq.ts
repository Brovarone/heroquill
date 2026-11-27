/**
 * gv10 — Prerequisiti acquisti catalogo (funzioni pure, TDD).
 * MOTIVAZIONE: Centralizzare logica prerequisiti per PointBuyStep e validazione engine.
 * Usa customRules.catalog per costo e scope (totalLevel vs classLevel).
 */

import { catalog, type PurchaseCategory, type ClassType } from "../../data/customRules";
import type { Entry } from "../../data/schema";

/** Rappresenta un prerequisito non soddisfatto */
export interface UnmetPrereq {
  /** Tipo di prerequisito mancante */
  type: "totalLevel" | "classLevel";
  /** Livello richiesto */
  required: number;
  /** Livello attuale */
  current: number;
  /** Descrizione leggibile (es. "Ladro 3", "Livello totale 5") */
  description: string;
  /** Categoria d'acquisto che ha generato il prerequisito */
  purchaseCategory: PurchaseCategory;
}

/** Risultato controllo prerequisiti */
export interface PrereqResult {
  ok: boolean;
  unmet: UnmetPrereq[];
}

/** Mappa classId → classType (derivata dal pack all'avvio) */
export type ClassTypeMap = Map<string, ClassType>;

/**
 * Controlla se i prerequisiti di una categoria d'acquisto sono soddisfatti.
 * @param category Categoria d'acquisto (es. "style", "discipline", "feat_general")
 * @param minLevel Livello minimo richiesto dalla voce del pack (default 1)
 * @param classes Livelli classi del personaggio
 * @param classTypeMap Mappa classId → classType (dal pack)
 * @param classId Per feat_class: la classe specifica a cui il talento appartiene
 */
export const checkPrerequisites = (
  category: PurchaseCategory,
  minLevel: number,
  classes: readonly { classId: string; level: number }[],
  classTypeMap: ClassTypeMap,
  classId?: string,
): PrereqResult => {
  const entry = catalog[category];
  if (!entry) return { ok: false, unmet: [{ type: "totalLevel", required: 1, current: 0, description: `Categoria sconosciuta: ${category}`, purchaseCategory: category }] };

  const unmet: UnmetPrereq[] = [];
  const totalLevel = classes.reduce((sum, c) => sum + Math.max(0, c.level), 0);

  if (entry.scope === "total") {
    // Prerequisito: Livello Totale >= minLevel
    if (totalLevel < minLevel) {
      unmet.push({
        type: "totalLevel",
        required: minLevel,
        current: totalLevel,
        description: `Livello totale ${minLevel}`,
        purchaseCategory: category,
      });
    }
  } else if (entry.scope === "class") {
    // Prerequisito: Livello in classe specifica
    let currentLevel = 0;
    let description = "";

    // Type guard: classType exists only for scope "class" entries that specify it
    if ("classType" in entry && entry.classType && (entry.classType === "warrior" || entry.classType === "rogue" || entry.classType === "mage" || entry.classType === "priest")) {
      // Stile/Disciplina/Dominio/Incantesimo/Slot: richiede livello nel classType
      currentLevel = classes
        .filter((c) => classTypeMap.get(c.classId) === entry.classType)
        .reduce((sum, c) => sum + Math.max(0, c.level), 0);
      const typeNames: Record<ClassType, string> = { warrior: "Guerriero", rogue: "Ladro", mage: "Mago", priest: "Sacerdote" };
      description = `${typeNames[entry.classType]} ${minLevel}`;
    } else if (classId) {
      // Talento di classe: richiede livello in quella specifica classe
      currentLevel = classes.find((c) => c.classId === classId)?.level ?? 0;
      description = `${classId.split("/").pop() ?? classId} ${minLevel}`;
    } else {
      // Fallback: qualsiasi classe
      currentLevel = Math.max(0, ...classes.map((c) => c.level));
      description = `Qualsiasi classe ${minLevel}`;
    }

    if (currentLevel < minLevel) {
      unmet.push({
        type: "classLevel",
        required: minLevel,
        current: currentLevel,
        description,
        purchaseCategory: category,
      });
    }
  }

  return { ok: unmet.length === 0, unmet };
};

/**
 * Verifica prerequisiti per una voce del pack (spell, feat, style, etc.).
 * La voce deve avere `data.prerequisites` con array di oggetti { type: "totalLevel"|"classLevel", level?, classType?, classId? }.
 */
export const checkEntryPrerequisites = (
  entry: Entry,
  classes: readonly { classId: string; level: number }[],
  classTypeMap: ClassTypeMap,
): PrereqResult => {
  const prereqs = entry.data?.prerequisites;
  if (!prereqs || !Array.isArray(prereqs) || prereqs.length === 0) return { ok: true, unmet: [] };

  const unmet: UnmetPrereq[] = [];
  const totalLevel = classes.reduce((sum, c) => sum + Math.max(0, c.level), 0);

  for (const p of prereqs) {
    if (p.type === "totalLevel") {
      const required = p.level ?? 1;
      if (totalLevel < required) {
        unmet.push({
          type: "totalLevel",
          required,
          current: totalLevel,
          description: `Livello totale ${required}`,
          purchaseCategory: "feat_general" as const, // fallback
        });
      }
    } else if (p.type === "classLevel") {
      let currentLevel = 0;
      let description = "";

      if (p.classType && (p.classType === "warrior" || p.classType === "rogue" || p.classType === "mage" || p.classType === "priest")) {
        const classType: ClassType = p.classType;
        currentLevel = classes
          .filter((c) => classTypeMap.get(c.classId) === classType)
          .reduce((sum, c) => sum + Math.max(0, c.level), 0);
        const typeNames: Record<ClassType, string> = { warrior: "Guerriero", rogue: "Ladro", mage: "Mago", priest: "Sacerdote" };
        description = `${typeNames[classType]} ${p.level ?? 1}`;
      } else if (p.classId) {
        currentLevel = classes.find((c) => c.classId === p.classId)?.level ?? 0;
        description = `${p.classId.split("/").pop() ?? p.classId} ${p.level ?? 1}`;
      } else {
        currentLevel = Math.max(0, ...classes.map((c) => c.level));
        description = `Qualsiasi classe ${p.level ?? 1}`;
      }

      const required = p.level ?? 1;
      if (currentLevel < required) {
        unmet.push({
          type: "classLevel",
          required,
          current: currentLevel,
          description,
          purchaseCategory: "feat_general" as const,
        });
      }
    }
  }

  return { ok: unmet.length === 0, unmet };
};