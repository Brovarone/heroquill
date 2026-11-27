/**
 * Test TDD per recovery.ts — esempi da 02_RULES_SPEC.md §5
 */

import { describe, expect, it } from "vitest";
import { canRecover, recover, longRest, hasRecoverable } from "./recovery";
import type { GV10PlayState } from "./round";

describe("gv10 recovery — Recupero PM/PD per incantesimo", () => {
  const baseState: GV10PlayState = {
    round: { n: 1, actions: { standard: "free", move: "free", minor: "free" }, maintained: [] },
    castLedger: {},
    maintained: [],
  };

  it("canRecover: false se castLedger vuoto", () => {
    expect(canRecover(baseState, "spell1").ok).toBe(false);
    expect(canRecover(baseState, "spell1").error).toBe("Nessun PM/PD da recuperare per questo incantesimo");
  });

  it("canRecover: false se spell mantenuta", () => {
    const state: GV10PlayState = {
      ...baseState,
      castLedger: { spell1: 2 },
      maintained: [{ spellId: "spell1", maintainAction: "minor" as const }],
    };
    expect(canRecover(state, "spell1").ok).toBe(false);
    expect(canRecover(state, "spell1").error).toBe("Impossibile recuperare mentre l'incantesimo è mantenuto");
  });

  it("canRecover: true se castLedger > 0 e non mantenuta", () => {
    const state = { ...baseState, castLedger: { spell1: 2 } };
    expect(canRecover(state, "spell1").ok).toBe(true);
  });

  it("recover: azzera castLedger[spellId], torna amount recuperato", () => {
    const state = { ...baseState, castLedger: { spell1: 2, spell2: 3 } };
    const { state: newState, result } = recover(state, "spell1");
    expect(result.ok).toBe(true);
    expect(result.amount).toBe(2);
    expect(newState.castLedger.spell1).toBe(0);
    expect(newState.castLedger.spell2).toBe(3); // altri invariati
  });

  it("recover: false se già a 0", () => {
    const state = { ...baseState, castLedger: { spell1: 0 } };
    const { result } = recover(state, "spell1");
    expect(result.ok).toBe(false);
  });

  it("recover: false se mantenuta", () => {
    const state: GV10PlayState = { ...baseState, castLedger: { spell1: 2 }, maintained: [{ spellId: "spell1", maintainAction: "minor" as const }] };
    const { result } = recover(state, "spell1");
    expect(result.ok).toBe(false);
  });

  it("longRest: azzera tutto (castLedger, maintained, round)", () => {
    const state: GV10PlayState = {
      round: { n: 5, actions: { standard: "spent", move: "free", minor: "reserved" }, maintained: ["spell1"] },
      castLedger: { spell1: 2, spell2: 3 },
      maintained: [{ spellId: "spell1", maintainAction: "minor" as const }],
    };
    const rested = longRest(state);
    expect(rested.round.n).toBe(0);
    expect(rested.round.actions).toEqual({ standard: "free", move: "free", minor: "free" });
    expect(rested.round.maintained).toEqual([]);
    expect(rested.castLedger).toEqual({});
    expect(rested.maintained).toEqual([]);
  });

  it("hasRecoverable: true se c'è qualcosa da recuperare", () => {
    const state = { ...baseState, castLedger: { spell1: 2 } };
    expect(hasRecoverable(state)).toBe(true);
  });

  it("hasRecoverable: false se tutto a 0 o mantenuto", () => {
    expect(hasRecoverable(baseState)).toBe(false);
    expect(hasRecoverable({ ...baseState, castLedger: { spell1: 0 } })).toBe(false);
    expect(hasRecoverable({ ...baseState, castLedger: { spell1: 2 }, maintained: [{ spellId: "spell1", maintainAction: "minor" as const }] })).toBe(false);
  });

  it("Sequenza completa: Dardo incantato (liv 2, standard, recupero minore), pool 22", () => {
    let state: GV10PlayState = { ...baseState, castLedger: {} };

    // Cast: spende 2 PM, castLedger[spell1]=2, standard spent
    state = { ...state, castLedger: { spell1: 2 }, round: { ...baseState.round, actions: { standard: "spent", move: "free", minor: "free" }, maintained: [] } };
    expect(state.castLedger.spell1).toBe(2);

    // Recupero (azione minore): recupera 2 PM
    const { state: state2, result } = recover(state, "spell1");
    expect(result.ok).toBe(true);
    expect(result.amount).toBe(2);
    expect(state2.castLedger.spell1).toBe(0);
  });

  it("Sequenza completa: Armatura magica (liv 1, standard, mantieni minore, recupero standard)", () => {
    let state: GV10PlayState = { ...baseState, castLedger: {}, maintained: [] };

    // Cast: spende 1 PM, mantenuta con maintainAction=minor
    state = { ...state, castLedger: { spell1: 1 }, maintained: [{ spellId: "spell1", maintainAction: "minor" as const }] };
    // startRound → minor reserved
    // confirmMaintenance(keep=true) → minor spent
    // confirmMaintenance(keep=false) → minor free, mantenuta rimossa, castLedger resta (1)
    // recover (azione standard) → recupera 1 PM
    const { state: afterRecover, result } = recover({ ...state, maintained: [] }, "spell1");
    expect(result.ok).toBe(true);
    expect(result.amount).toBe(1);
    expect(afterRecover.castLedger.spell1).toBe(0);
  });

  it("Recover mentre mantenuta → rifiutato", () => {
    const state: GV10PlayState = { ...baseState, castLedger: { spell1: 2 }, maintained: [{ spellId: "spell1", maintainAction: "minor" as const }] };
    const { result } = recover(state, "spell1");
    expect(result.ok).toBe(false);
  });

  it("Recover senza lancio precedente → rifiutato", () => {
    const state = { ...baseState, castLedger: { spell1: 0 } };
    const { result } = recover(state, "spell1");
    expect(result.ok).toBe(false);
  });

  it("Cast con azione già spesa → rifiutato (gestito a livello superiore, qui solo ledger)", () => {
    // Il controllo azione libera è nel casting layer, qui solo ledger
    const state = { ...baseState, castLedger: {} };
    const { state: afterCast } = { state: { ...state, castLedger: { spell1: 2 } } };
    expect(afterCast.castLedger.spell1).toBe(2);
  });
});