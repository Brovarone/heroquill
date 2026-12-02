import {
  ACTIONS,
  ACTION_RANK,
  ACTION_SLOTS,
  type ActionCost,
  type ActionType,
  type CastAction,
  type Recovery,
  isActionCost,
  isCastAction,
  isRecovery,
  shortRestGain,
} from "../../data/customRules";
import type { PlayState } from "../character";

/**
 * The round of the homebrew system, as functions on the state of play (`PlayState`): three actions
 * (standard, move, minor) that a higher one can pay for a lower one, one immediate action (a
 * reaction or an interruption), spells that are cast, kept up and recovered, and the rests. Nothing
 * here touches the points of the pools: those are spent and given back by `engine/casting.ts` and
 * `engine/play.ts`, as hit points are.
 *
 * What a spell asks is read from its entry by `spellActions`; the state keeps only what changes.
 */

export interface SpellActions {
  /** What it takes to cast it. */
  cast: CastAction;
  /** What it takes to cast it again (a standard action when the spell does not say); `day` is only after a long rest. */
  recovery?: Recovery;
  /** What it takes every round to keep it up (absent: it is not kept up). */
  maintain?: ActionCost;
}

/** What a spell entry says about its actions (`castAction`, `recoveryAction`, `maintainAction`). */
export function spellActions(data: Record<string, unknown> | undefined): SpellActions {
  const maintain = data?.maintainAction;
  const recovery = data?.recoveryAction;
  return {
    cast: isCastAction(data?.castAction) ? data.castAction : "standard",
    // A spell that does not say how it comes back is recovered with a standard action.
    recovery: isRecovery(recovery) ? recovery : "standard",
    ...(isActionCost(maintain) && { maintain }),
  };
}

type Actions = NonNullable<PlayState["actions"]>;
type Slot = "free" | "spent" | "reserved";

/** The three actions of the round, and the immediate one. */
export type ActionKey = ActionType | "immediate";

const slotOf = (actions: PlayState["actions"], a: ActionKey): Slot => actions?.[a] ?? "free";

/** With what to pay: the free action of the lowest rank that is enough (a minor action is paid by a minor, else a move, else a standard). */
export function payingAction(
  actions: PlayState["actions"],
  needed: ActionType,
): ActionType | undefined {
  return [...ACTIONS]
    .filter((a) => ACTION_RANK[a] >= ACTION_RANK[needed] && slotOf(actions, a) === "free")
    .sort((a, b) => ACTION_RANK[a] - ACTION_RANK[b])[0];
}

const withAction = (play: PlayState, a: ActionType, state: "spent" | "reserved"): PlayState => ({
  ...play,
  actions: { ...play.actions, [a]: state },
});

/** The actions an action of the ladder takes, the highest first. */
export const slotsOf = (cost: ActionCost): ActionType[] =>
  [...ACTION_SLOTS[cost]].sort((a, b) => ACTION_RANK[b] - ACTION_RANK[a]);

export interface Spent {
  play: PlayState;
  /** The actions that paid, or undefined when there were not enough free (and the state is the same). */
  paidWith?: ActionType[] | undefined;
}

/** Spends an action of the ladder: one or more of the three, a higher one standing for a lower one. */
export function spendCost(play: PlayState, cost: ActionCost): Spent {
  let state = play;
  const paidWith: ActionType[] = [];
  for (const needed of slotsOf(cost)) {
    const paid = payingAction(state.actions, needed);
    if (!paid) return { play };
    state = withAction(state, paid, "spent");
    paidWith.push(paid);
  }
  return { play: state, paidWith };
}

/** Spends one action of the round (or a higher one in its place). */
export const spendAction = (play: PlayState, needed: ActionType): Spent => spendCost(play, needed);

/** Spends what a cast or a recovery takes: actions of the ladder, the immediate action, nothing (free, 5 minutes). */
export function spendFor(play: PlayState, what: CastAction | Recovery): Spent {
  if (what === "immediateReaction" || what === "immediateInterrupt") {
    if (slotOf(play.actions, "immediate") !== "free") return { play };
    return {
      play: { ...play, actions: { ...play.actions, immediate: "spent" } },
      paidWith: [],
    };
  }
  if (what === "free" || what === "turn" || what === "day") return { play, paidWith: [] };
  return spendCost(play, what);
}

/** Gives an action back (a mistake, or an action that was not needed after all). */
export function freeAction(play: PlayState, action: ActionKey): PlayState {
  if (!play.actions?.[action]) return play;
  const { [action]: _, ...rest } = play.actions;
  const { actions: _old, ...others } = play;
  return Object.keys(rest).length > 0 ? { ...others, actions: rest as Actions } : others;
}

// ── Casting and recovering ─────────────────────────────────────────────────
/** A spell that was cast cannot be cast again until it is recovered. */
export const canCastAgain = (play: PlayState, spell: string): boolean =>
  !(play.toRecover ?? []).includes(spell);

export type CastRefusal = "toRecover" | "noAction";

/**
 * Casts a spell: what it takes is spent and the spell waits to be recovered. A spell that is kept up
 * takes the place of the one already in effect, and costs nothing more until the next round. The
 * points of the pool are spent apart (`payCast`).
 */
export function castSpell(
  play: PlayState,
  spell: string,
  actions: SpellActions,
): { play: PlayState; paidWith: ActionType[] } | { refused: CastRefusal } {
  if (!canCastAgain(play, spell)) return { refused: "toRecover" };
  const paid = spendFor(play, actions.cast);
  if (!paid.paidWith) return { refused: "noAction" };
  const toRecover = [...(paid.play.toRecover ?? []), spell];
  const active = paid.play.activeSpells ?? [];
  const keepsUp = actions.maintain !== undefined;
  return {
    paidWith: paid.paidWith,
    play: {
      ...paid.play,
      toRecover,
      ...(keepsUp && { activeSpells: active.includes(spell) ? active : [...active, spell] }),
    },
  };
}

export type RecoverRefusal = "notCast" | "day" | "noAction";

/** Recovers a spell with its action, so it can be cast again. It can be done while the spell is kept up. */
export function recoverSpell(
  play: PlayState,
  spell: string,
  actions: SpellActions,
): { play: PlayState; paidWith: ActionType[] } | { refused: RecoverRefusal } {
  if (!(play.toRecover ?? []).includes(spell)) return { refused: "notCast" };
  const how = actions.recovery ?? "standard";
  if (how === "day") return { refused: "day" };
  const paid = spendFor(play, how);
  if (!paid.paidWith) return { refused: "noAction" };
  const toRecover = (paid.play.toRecover ?? []).filter((s) => s !== spell);
  const { toRecover: _old, ...rest } = paid.play;
  return {
    paidWith: paid.paidWith,
    play: toRecover.length > 0 ? { ...rest, toRecover } : rest,
  };
}

// ── The round ──────────────────────────────────────────────────────────────
/** A spell kept up and what it takes every round. */
export interface Maintained {
  spell: string;
  action: ActionCost;
}

/**
 * Whether these can all be paid with three actions, a higher one standing for a lower one. With
 * the ranks sorted from the top, no more than one needs a standard, two a standard or a move, and
 * three in all.
 */
export function canPayAll(needs: readonly ActionType[]): boolean {
  const atLeast = (rank: number) => needs.filter((n) => ACTION_RANK[n] >= rank).length;
  return atLeast(3) <= 1 && atLeast(2) <= 2 && atLeast(1) <= 3;
}

/** The actions of the round that all of these take together. */
const needsOf = (kept: readonly Maintained[]): ActionType[] =>
  kept.flatMap((m) => [...ACTION_SLOTS[m.action]]);

/** Spells kept up (`activeSpells`) that ask for an action every round, in the order they were cast. */
export function keptUp(
  play: PlayState,
  actionsOf: (spell: string) => SpellActions | undefined,
): Maintained[] {
  return (play.activeSpells ?? []).flatMap((spell) => {
    const action = actionsOf(spell)?.maintain;
    return action ? [{ spell, action }] : [];
  });
}

/**
 * Starts a round: the actions are free again, and what is kept up is proposed to the person, who
 * may let any of it go. When all of it can be paid it is reserved as it is; when it cannot, the
 * person has to choose (`needsChoice`) and nothing is reserved yet.
 */
export function startRound(
  play: PlayState,
  actionsOf: (spell: string) => SpellActions | undefined,
): { play: PlayState; kept: Maintained[]; needsChoice: boolean } {
  const { actions: _old, ...fresh } = play;
  const kept = keptUp(play, actionsOf);
  if (!canPayAll(needsOf(kept))) return { play: fresh, kept, needsChoice: true };
  return { play: reserveAll(fresh, kept), kept, needsChoice: false };
}

/** Reserves the actions each takes, the highest first, each on the free action of the lowest rank that is enough. */
function reserveAll(play: PlayState, kept: readonly Maintained[]): PlayState {
  let state = play;
  const needs = needsOf(kept).sort((a, b) => ACTION_RANK[b] - ACTION_RANK[a]);
  for (const need of needs) {
    const paid = payingAction(state.actions, need);
    if (paid) state = withAction(state, paid, "reserved");
  }
  return state;
}

/**
 * The person's choice at the start of a round: these spells stay in effect, the others end (they
 * stay to be recovered). Refused when the ones kept cannot be paid with the actions there are.
 */
export function confirmMaintenance(
  play: PlayState,
  keep: readonly string[],
  actionsOf: (spell: string) => SpellActions | undefined,
): { play: PlayState } | { refused: "tooMany" } {
  const all = keptUp(play, actionsOf);
  const kept = all.filter((m) => keep.includes(m.spell));
  if (!canPayAll(needsOf(kept))) return { refused: "tooMany" };
  const ending = all.filter((m) => !keep.includes(m.spell)).map((m) => m.spell);
  const { actions: _old, ...fresh } = play;
  const active = (fresh.activeSpells ?? []).filter((s) => !ending.includes(s));
  const { activeSpells: _ended, ...rest } = fresh;
  const state: PlayState = active.length > 0 ? { ...rest, activeSpells: active } : rest;
  return { play: reserveAll(state, kept) };
}

/** Lets one spell go during the round: its effect ends and the actions it was keeping go back to being free. */
export function dropMaintenance(
  play: PlayState,
  spell: string,
  actionsOf: (spell: string) => SpellActions | undefined,
): PlayState {
  if (!(play.activeSpells ?? []).includes(spell)) return play;
  const cost = actionsOf(spell)?.maintain;
  const active = (play.activeSpells ?? []).filter((s) => s !== spell);
  const { activeSpells: _old, ...rest } = play;
  let next: PlayState = active.length > 0 ? { ...rest, activeSpells: active } : rest;
  // The actions it kept: for each, the reserved one of the lowest rank that stood for it.
  if (cost)
    for (const need of slotsOf(cost)) {
      const held = [...ACTIONS]
        .filter((a) => ACTION_RANK[a] >= ACTION_RANK[need] && slotOf(next.actions, a) === "reserved")
        .sort((a, b) => ACTION_RANK[a] - ACTION_RANK[b])[0];
      if (held) next = freeAction(next, held);
    }
  return next;
}

// ── Rests ──────────────────────────────────────────────────────────────────
/**
 * A short rest: the spells to recover can be cast again, except those that come back only after a
 * long rest (`day`). Hit points and pools come back by a quarter (`shortRestGain`), done where they are kept.
 */
export function shortRestSpells(
  play: PlayState,
  actionsOf: (spell: string) => SpellActions | undefined,
): PlayState {
  const stay = (play.toRecover ?? []).filter((s) => actionsOf(s)?.recovery === "day");
  const { toRecover: _old, actions: _a, ...rest } = play;
  return stay.length > 0 ? { ...rest, toRecover: stay } : rest;
}

/**
 * A short rest of a gv10 character, on top of what `shortRest` does: a quarter of the hit points and
 * of each pool comes back (at least 1, never more than is missing), and the spells to recover can
 * be cast again, except those of the day.
 */
export function gv10ShortRest(
  play: PlayState,
  input: { hpMax: number; pools: readonly { id: string; max: number }[] },
  actionsOf: (spell: string) => SpellActions | undefined,
): PlayState {
  let next = shortRestSpells(play, actionsOf);
  const hp = Math.max(0, Math.min(next.hp ?? input.hpMax, input.hpMax));
  const hpGain = shortRestGain(input.hpMax, input.hpMax - hp);
  if (hpGain > 0)
    next = {
      ...next,
      hp: hp + hpGain,
      ...(hp === 0 && { deathSaves: { successes: 0, failures: 0 } }),
    };
  for (const { id, max } of input.pools) {
    const used = Math.min(next.resourcesUsed?.[id] ?? 0, max);
    const gain = shortRestGain(max, used);
    if (gain > 0) next = { ...next, resourcesUsed: { ...next.resourcesUsed, [id]: used - gain } };
  }
  return next;
}

/** Taps an action by hand (a move made, a reaction used): a free one is spent, a spent one is free again. What a spell keeps up stays. */
export function toggleAction(play: PlayState, action: ActionKey): PlayState {
  const state = slotOf(play.actions, action);
  if (state === "reserved") return play;
  if (state === "spent") return freeAction(play, action);
  return action === "immediate"
    ? { ...play, actions: { ...play.actions, immediate: "spent" } }
    : withAction(play, action, "spent");
}

/** What a cast changes in the state of play, to put back when the cast is taken back. */
export interface CastSnapshot {
  actions: PlayState["actions"];
  toRecover: PlayState["toRecover"];
  activeSpells: PlayState["activeSpells"];
}

export const snapshotOf = (play: PlayState): CastSnapshot => ({
  actions: play.actions,
  toRecover: play.toRecover,
  activeSpells: play.activeSpells,
});

export function restoreCast(play: PlayState, before: CastSnapshot): PlayState {
  const { actions: _a, toRecover: _t, activeSpells: _s, ...rest } = play;
  return {
    ...rest,
    ...(before.actions && { actions: before.actions }),
    ...(before.toRecover && { toRecover: before.toRecover }),
    ...(before.activeSpells && { activeSpells: before.activeSpells }),
  };
}
