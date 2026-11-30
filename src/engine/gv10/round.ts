import {
  ACTIONS,
  ACTION_RANK,
  type ActionType,
  type Recovery,
  shortRestGain,
} from "../../data/customRules";
import type { PlayState } from "../character";

/**
 * The round of the homebrew system, as functions on the state of play (`PlayState`): three actions
 * (standard, move, minor) that a higher one can pay for a lower one, spells that are cast, kept up and
 * recovered, and the rests. Nothing here touches the points of the pools: those are spent and given
 * back by `engine/casting.ts` and `engine/play.ts`, as hit points are.
 *
 * What a spell asks is read from its entry by `spellActions`; the state keeps only what changes.
 */

export interface SpellActions {
  /** The action it takes to cast. */
  cast: ActionType;
  /** What it takes to cast it again (a standard action when the spell does not say); `day` is only after a long rest. */
  recovery?: Recovery;
  /** The action it takes every round to keep it up (absent: it is not kept up). */
  maintain?: ActionType;
}

/** What a spell entry says about its actions (`castAction`, `recoveryAction`, `maintainAction`). */
export function spellActions(data: Record<string, unknown> | undefined): SpellActions {
  const action = (v: unknown): ActionType | undefined =>
    typeof v === "string" && (ACTIONS as readonly string[]).includes(v)
      ? (v as ActionType)
      : undefined;
  const recovery = data?.recoveryAction;
  const maintain = action(data?.maintainAction);
  return {
    cast: action(data?.castAction) ?? "standard",
    // A spell that does not say how it comes back is recovered with a standard action.
    recovery: recovery === "day" ? "day" : (action(recovery) ?? "standard"),
    ...(maintain && { maintain }),
  };
}

type Actions = NonNullable<PlayState["actions"]>;
type Slot = "free" | "spent" | "reserved";

const slotOf = (actions: PlayState["actions"], a: ActionType): Slot => actions?.[a] ?? "free";

/** With what to pay: the free action of the lowest rank that is enough (a minor action is paid by a minor, else a move, else a standard). */
export function payingAction(
  actions: PlayState["actions"],
  needed: ActionType,
): ActionType | undefined {
  return [...ACTIONS]
    .filter((a) => ACTION_RANK[a] >= ACTION_RANK[needed] && slotOf(actions, a) === "free")
    .sort((a, b) => ACTION_RANK[a] - ACTION_RANK[b])[0];
}

export interface Spent {
  play: PlayState;
  /** The action that paid, or undefined when there was none free (and the state is the same). */
  paidWith?: ActionType | undefined;
}

const withAction = (play: PlayState, a: ActionType, state: "spent" | "reserved"): PlayState => ({
  ...play,
  actions: { ...play.actions, [a]: state },
});

/** Spends an action (or a higher one in its place). */
export function spendAction(play: PlayState, needed: ActionType): Spent {
  const paid = payingAction(play.actions, needed);
  return paid ? { play: withAction(play, paid, "spent"), paidWith: paid } : { play };
}

/** Gives an action back (a mistake, or an action that was not needed after all). */
export function freeAction(play: PlayState, action: ActionType): PlayState {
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
 * Casts a spell: the action is spent and the spell waits to be recovered. A spell that is kept up
 * takes the place of the one already in effect, and costs nothing more until the next round. The
 * points of the pool are spent apart (`payCast`).
 */
export function castSpell(
  play: PlayState,
  spell: string,
  actions: SpellActions,
): { play: PlayState; paidWith: ActionType } | { refused: CastRefusal } {
  if (!canCastAgain(play, spell)) return { refused: "toRecover" };
  const paid = spendAction(play, actions.cast);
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
): { play: PlayState; paidWith: ActionType } | { refused: RecoverRefusal } {
  if (!(play.toRecover ?? []).includes(spell)) return { refused: "notCast" };
  if (actions.recovery === "day") return { refused: "day" };
  const paid = spendAction(play, actions.recovery ?? "standard");
  if (!paid.paidWith) return { refused: "noAction" };
  const toRecover = (paid.play.toRecover ?? []).filter((s) => s !== spell);
  const { toRecover: _old, ...rest } = paid.play;
  return {
    paidWith: paid.paidWith,
    play: toRecover.length > 0 ? { ...rest, toRecover } : rest,
  };
}

// ── The round ──────────────────────────────────────────────────────────────
/** A spell kept up and the action it asks every round. */
export interface Maintained {
  spell: string;
  action: ActionType;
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
 * Starts a round: the three actions are free again, and what is kept up is proposed to the person,
 * who may let any of it go. When all of it can be paid it is reserved as it is; when it cannot, the
 * person has to choose (`needsChoice`) and nothing is reserved yet.
 */
export function startRound(
  play: PlayState,
  actionsOf: (spell: string) => SpellActions | undefined,
): { play: PlayState; kept: Maintained[]; needsChoice: boolean } {
  const { actions: _old, ...fresh } = play;
  const kept = keptUp(play, actionsOf);
  if (!canPayAll(kept.map((m) => m.action))) return { play: fresh, kept, needsChoice: true };
  return { play: reserveAll(fresh, kept), kept, needsChoice: false };
}

/** Reserves an action for each, the highest first, each on the free action of the lowest rank that is enough. */
function reserveAll(play: PlayState, kept: readonly Maintained[]): PlayState {
  let state = play;
  const byRank = [...kept].sort((a, b) => ACTION_RANK[b.action] - ACTION_RANK[a.action]);
  for (const { action } of byRank) {
    const paid = payingAction(state.actions, action);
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
  if (!canPayAll(kept.map((m) => m.action))) return { refused: "tooMany" };
  const ending = all.filter((m) => !keep.includes(m.spell)).map((m) => m.spell);
  const { actions: _old, ...fresh } = play;
  const active = (fresh.activeSpells ?? []).filter((s) => !ending.includes(s));
  const { activeSpells: _ended, ...rest } = fresh;
  const state: PlayState = active.length > 0 ? { ...rest, activeSpells: active } : rest;
  return { play: reserveAll(state, kept) };
}

/** Lets one spell go during the round: its effect ends and the action it was keeping goes back to being free. */
export function dropMaintenance(
  play: PlayState,
  spell: string,
  actionsOf: (spell: string) => SpellActions | undefined,
): PlayState {
  if (!(play.activeSpells ?? []).includes(spell)) return play;
  const action = actionsOf(spell)?.maintain;
  const active = (play.activeSpells ?? []).filter((s) => s !== spell);
  const { activeSpells: _old, ...rest } = play;
  let next: PlayState = active.length > 0 ? { ...rest, activeSpells: active } : rest;
  // The action it kept: the one that was reserved of the lowest rank that stood for it.
  if (action) {
    const held = [...ACTIONS]
      .filter(
        (a) => ACTION_RANK[a] >= ACTION_RANK[action] && slotOf(next.actions, a) === "reserved",
      )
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

/** Taps an action by hand (a move made, a minor action used): a free one is spent, a spent one is free again. What a spell keeps up stays. */
export function toggleAction(play: PlayState, action: ActionType): PlayState {
  const state = slotOf(play.actions, action);
  if (state === "reserved") return play;
  return state === "spent" ? freeAction(play, action) : withAction(play, action, "spent");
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
