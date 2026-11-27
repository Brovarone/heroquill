/**
 * gv10 — Macchina stati Round (funzioni pure, TDD).
 * MOTIVAZIONE: 3 azioni/round (standard, move, minor), mantenimento incantesimi, conferma inizio round.
 * Basato su 02_RULES_SPEC.md §5.
 */

export type ActionType = "standard" | "move" | "minor";

/** Stato di un'azione nel round */
export type ActionState = "free" | "spent" | "reserved";

/** Stato completo del round */
export interface RoundState {
  /** Numero round (incrementa a ogni startRound) */
  n: number;
  /** Stato delle 3 azioni */
  actions: Record<ActionType, ActionState>;
  /** Incantesimi mantenuti in questo round (spellId) */
  maintained: string[];
}

/** Stato incantesimo mantenuto */
export interface MaintainedSpell {
  spellId: string;
  /** Azione richiesta per mantenere (standard/move/minor) */
  maintainAction: ActionType;
}

/** Stato completo gv10 per Play */
export interface GV10PlayState {
  round: RoundState;
  /** Registro lanci: spellId → PM/PD consumati non recuperati */
  castLedger: Record<string, number>;
  /** Incantesimi mantenuti con info azione mantenimento */
  maintained: MaintainedSpell[];
}

/** Stato iniziale round 0 */
export const initialRoundState: RoundState = {
  n: 0,
  actions: { standard: "free", move: "free", minor: "free" },
  maintained: [],
};

/** Inizia nuovo round: n+1, azioni libere → free, mantenuti → reserved (azioni di mantenimento) */
export const startRound = (prev: GV10PlayState): GV10PlayState => {
  // Azioni di mantenimento degli incantesimi mantenuti diventano reserved
  const reservedActions: Record<ActionType, boolean> = { standard: false, move: false, minor: false };
  for (const m of prev.maintained) {
    reservedActions[m.maintainAction] = true;
  }

  const newActions: Record<ActionType, ActionState> = {
    standard: reservedActions.standard ? "reserved" : "free",
    move: reservedActions.move ? "reserved" : "free",
    minor: reservedActions.minor ? "reserved" : "free",
  };

  return {
    round: {
      n: prev.round.n + 1,
      actions: newActions,
      maintained: [...prev.round.maintained],
    },
    castLedger: prev.castLedger,
    maintained: prev.maintained.map((m) => ({ ...m })),
  };
};

/** Spesa azione: richiede "free", diventa "spent" */
export const spendAction = (state: GV10PlayState, type: ActionType): GV10PlayState => {
  if (state.round.actions[type] !== "free") return state; // già spesa o reserved
  return {
    ...state,
    round: {
      ...state.round,
      actions: { ...state.round.actions, [type]: "spent" },
    },
  };
};

/** Conferma mantenimento a inizio round */
export const confirmMaintenance = (
  state: GV10PlayState,
  spellId: string,
  keep: boolean,
): GV10PlayState => {
  const maintained = state.maintained.find((m) => m.spellId === spellId);
  if (!maintained) return state;

  if (keep) {
    // "reserved" → "spent" (l'azione di mantenimento è spesa)
    return {
      ...state,
      round: {
        ...state.round,
        actions: {
          ...state.round.actions,
          [maintained.maintainAction]: "spent",
        },
      },
      maintained: state.maintained.map((m) =>
        m.spellId === spellId ? { ...m } : m // kept, già reserved
      ),
    };
  } else {
    // Mantenimento interrotto: effetto termina, azione torna free, castLedger resta (recuperabile)
    return {
      ...state,
      round: {
        ...state.round,
        actions: { ...state.round.actions, [maintained.maintainAction]: "free" },
      },
      maintained: state.maintained.filter((m) => m.spellId !== spellId),
    };
  }
};

/** Fine round: niente automatismi (le azioni tornano free a startRound) */
export const endRound = (state: GV10PlayState): GV10PlayState => state;

/** Aggiunge incantesimo ai mantenuti dopo lancio: azione di mantenimento → reserved */
export const addMaintained = (state: GV10PlayState, spellId: string, maintainAction: ActionType): GV10PlayState => {
  if (state.maintained.some((m) => m.spellId === spellId)) return state;
  return {
    ...state,
    maintained: [...state.maintained, { spellId, maintainAction }],
    round: {
      ...state.round,
      maintained: [...state.round.maintained, spellId],
      actions: { ...state.round.actions, [maintainAction]: "reserved" },
    },
  };
};

/** Rimuove incantesimo dai mantenuti (fine concentrazione, dispell, etc.) */
export const removeMaintained = (state: GV10PlayState, spellId: string): GV10PlayState => {
  const maintained = state.maintained.find((m) => m.spellId === spellId);
  if (!maintained) return state;

  // Se l'azione di mantenimento era reserved, torna free
  const actionState = state.round.actions[maintained.maintainAction];
  const newActions = { ...state.round.actions };
  if (actionState === "reserved") newActions[maintained.maintainAction] = "free";

  return {
    ...state,
    round: { ...state.round, actions: newActions, maintained: state.round.maintained.filter((s) => s !== spellId) },
    maintained: state.maintained.filter((m) => m.spellId !== spellId),
  };
};