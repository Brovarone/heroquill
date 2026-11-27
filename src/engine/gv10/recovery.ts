/**
 * gv10 — Recupero PM/PD per incantesimo (funzioni pure, TDD).
 * MOTIVAZIONE: Recupero = spendi azione per riavere PM/PD di *quell'incantesimo* (non pool intero).
 * Basato su 02_RULES_SPEC.md §5: castLedger per spell, recover(spellId).
 */

import type { GV10PlayState } from "./round";

/** Risultato tentativo recupero */
export interface RecoverResult {
  ok: boolean;
  error?: string;
  /** PM/PD recuperati */
  amount?: number;
}

/** Verifica se un incantesimo può essere recuperato */
export const canRecover = (state: GV10PlayState, spellId: string): RecoverResult => {
  const spent = state.castLedger[spellId];
  if (!spent || spent <= 0) return { ok: false, error: "Nessun PM/PD da recuperare per questo incantesimo" };

  const maintained = state.maintained.find((m) => m.spellId === spellId);
  if (maintained) return { ok: false, error: "Impossibile recuperare mentre l'incantesimo è mantenuto" };

  return { ok: true };
};

/** Recupera PM/PD per un incantesimo: azzera castLedger[spellId], torna amount recuperato */
export const recover = (state: GV10PlayState, spellId: string): { state: GV10PlayState; result: RecoverResult } => {
  const check = canRecover(state, spellId);
  if (!check.ok) return { state, result: check };

  const amount = state.castLedger[spellId];
  const newLedger = { ...state.castLedger, [spellId]: 0 };

  return {
    state: { ...state, castLedger: newLedger },
    result: { ok: true, amount },
  };
};

/** Recupera TUTTI i PM/PD (riposo lungo): azzera castLedger, maintained, round n=0 */
export const longRest = (_state: GV10PlayState): GV10PlayState => ({
  round: { n: 0, actions: { standard: "free", move: "free", minor: "free" }, maintained: [] },
  castLedger: {},
  maintained: [],
});

/** Verifica se c'è qualcosa da recuperare per qualsiasi incantesimo */
export const hasRecoverable = (state: GV10PlayState): boolean =>
  Object.entries(state.castLedger).some(([spellId, amount]) => amount > 0 && !state.maintained.some((m) => m.spellId === spellId));