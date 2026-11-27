/**
 * gv10 — Punti Ferita (PF) (funzioni pure, TDD).
 * MOTIVAZIONE: PF = 10 + Σ(livello × hpPerLevel) + modifier.
 * hpPerLevel viene dal pack (class.data.hpPerLevel), non da hitDie.
 */



/** Mappa classId → hpPerLevel (derivata dal pack all'avvio) */
export type HpPerLevelMap = Map<string, number>;

/** Calcola PF base = 10 + Σ(livello × hpPerLevel) */
export const calculateBaseHP = (classes: readonly { classId: string; level: number }[], hpPerLevelMap: HpPerLevelMap): number => {
  let hp = 10;
  for (const c of classes) {
    const hpPerLevel = hpPerLevelMap.get(c.classId);
    if (hpPerLevel !== undefined) {
      hp += Math.max(0, c.level) * hpPerLevel;
    }
  }
  return hp;
}

/** Calcola PF con modifier (da equipaggiamento, talenti, etc.) */
export const calculateHP = (
  classes: readonly { classId: string; level: number }[],
  hpPerLevelMap: Map<string, number>,
  hpModifier: number = 0,
): number => calculateBaseHP(classes, hpPerLevelMap) + hpModifier;

/** Crea mappa hpPerLevel dal pack (classi gv10 hanno class.data.hpPerLevel) */
export const createHpPerLevelMap = (classes: readonly { classId: string; level: number }[], packEntries: Map<string, any>): Map<string, number> => {
  const map = new Map<string, number>();
  for (const c of classes) {
    const entry = packEntries.get(c.classId);
    if (entry?.data?.hpPerLevel !== undefined) {
      map.set(c.classId, entry.data.hpPerLevel);
    }
  }
  return map;
};