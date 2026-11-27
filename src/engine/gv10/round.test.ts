/**
 * Test TDD per round.ts — macchine stati da 02_RULES_SPEC.md §5
 */

import { describe, expect, it } from "vitest";
import {
  startRound,
  spendAction,
  confirmMaintenance,
  endRound,
  addMaintained,
  removeMaintained,
  initialRoundState,
} from "./round";
import type { GV10PlayState } from "./round";

describe("gv10 round — Macchina stati", () => {
  const baseState: GV10PlayState = {
    round: initialRoundState,
    castLedger: {},
    maintained: [],
  };

  it("startRound: n+1, azioni free, mantenuti → reserved", () => {
    const state = startRound(baseState);
    expect(state.round.n).toBe(1);
    expect(state.round.actions).toEqual({ standard: "free", move: "free", minor: "free" });
    expect(state.round.maintained).toEqual([]);
  });

  it("spendAction: free → spent", () => {
    const state = spendAction(baseState, "standard");
    expect(state.round.actions.standard).toBe("spent");
    expect(state.round.actions.move).toBe("free");
    expect(state.round.actions.minor).toBe("free");
  });

  it("spendAction: già spent → invariato", () => {
    const state1 = spendAction(baseState, "standard");
    const state2 = spendAction(state1, "standard");
    expect(state2.round.actions.standard).toBe("spent");
  });

  it("spendAction: reserved → invariato (non si può spendere reserved)", () => {
    const stateWithReserved: GV10PlayState = { ...baseState, round: { ...initialRoundState, actions: { standard: "reserved", move: "free", minor: "free" } } };
    const state = spendAction(stateWithReserved, "standard");
    expect(state.round.actions.standard).toBe("reserved");
  });

  it("confirmMaintenance(keep=true): reserved → spent, mantenuto resta", () => {
    const start: GV10PlayState = {
      round: { n: 1, actions: { standard: "free", move: "free", minor: "reserved" }, maintained: ["spell1"] },
      castLedger: {},
      maintained: [{ spellId: "spell1", maintainAction: "minor" }],
    };
    const state = confirmMaintenance(start, "spell1", true);
    expect(state.round.actions.minor).toBe("spent");
    expect(state.maintained).toHaveLength(1);
  });

  it("confirmMaintenance(keep=false): effetto termina, azione → free, castLedger resta", () => {
    const start: GV10PlayState = {
      round: { n: 1, actions: { standard: "free", move: "free", minor: "reserved" }, maintained: ["spell1"] },
      castLedger: { spell1: 2 },
      maintained: [{ spellId: "spell1", maintainAction: "minor" }],
    };
    const state = confirmMaintenance(start, "spell1", false);
    expect(state.round.actions.minor).toBe("free");
    expect(state.maintained).toHaveLength(0);
    // castLedger NON azzerato → recuperabile con recover
    expect(state.castLedger.spell1).toBe(2);
  });

  it("endRound: nessuna azione automatica", () => {
    const state = endRound(baseState);
    expect(state).toEqual(baseState);
  });

  it("addMaintained: aggiunge spell a mantenuti, azione → reserved", () => {
    const state = addMaintained(baseState, "spell1", "minor");
    expect(state.maintained).toHaveLength(1);
    expect(state.maintained[0]).toEqual({ spellId: "spell1", maintainAction: "minor" });
    expect(state.round.maintained).toEqual(["spell1"]);
    expect(state.round.actions.minor).toBe("reserved");
  });

  it("addMaintained: spell già mantenuta → invariato", () => {
    const state1 = addMaintained(baseState, "spell1", "minor");
    const state2 = addMaintained(state1, "spell1", "standard"); // diverso maintainAction, ma stessa spell
    expect(state2.maintained).toHaveLength(1);
    const first = state2.maintained[0];
    expect(first).toBeDefined();
    if (first) expect(first.maintainAction).toBe("minor"); // mantiene il primo
  });

  it("removeMaintained: rimuove spell, azione reserved → free", () => {
    const start: GV10PlayState = {
      round: { n: 1, actions: { standard: "free", move: "free", minor: "reserved" }, maintained: ["spell1"] },
      castLedger: {},
      maintained: [{ spellId: "spell1", maintainAction: "minor" }],
    };
    const state = removeMaintained(start, "spell1");
    expect(state.maintained).toHaveLength(0);
    expect(state.round.maintained).toEqual([]);
    expect(state.round.actions.minor).toBe("free");
  });

  it("removeMaintained: spell non mantenuta → invariato", () => {
    const state = removeMaintained(baseState, "spell1");
    expect(state).toEqual(baseState);
  });

  it("Sequenza completa: startRound → cast (spesa standard) → addMaintained (minor reserved) → startRound (minor reserved) → confirmMaintenance(keep) → minor spent", () => {
    let state: GV10PlayState = baseState;

    // Round 1 inizia
    state = startRound(state);
    expect(state.round.n).toBe(1);

    // Lancia incantesimo: spende standard
    state = spendAction(state, "standard");
    expect(state.round.actions.standard).toBe("spent");

    // Incantesimo ha maintainAction=minor → addMaintained
    state = addMaintained(state, "spell1", "minor");
    expect(state.round.actions.minor).toBe("reserved");
    expect(state.round.maintained).toEqual(["spell1"]);

    // Round 2 inizia: minor diventa reserved (già lo era), n=2
    state = startRound(state);
    expect(state.round.n).toBe(2);
    expect(state.round.actions.minor).toBe("reserved");

    // Conferma mantenimento
    state = confirmMaintenance(state, "spell1", true);
    expect(state.round.actions.minor).toBe("spent");
    expect(state.maintained).toHaveLength(1);
  });
});