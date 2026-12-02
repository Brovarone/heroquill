import { describe, expect, it } from "vitest";
import type { PlayState } from "../character";
import {
  type SpellActions,
  canPayAll,
  castSpell,
  spendFor,
  slotsOf,
  confirmMaintenance,
  dropMaintenance,
  freeAction,
  gv10ShortRest,
  payingAction,
  recoverSpell,
  restoreCast,
  snapshotOf,
  toggleAction,
  shortRestSpells,
  spellActions,
  spendAction,
  startRound,
} from "./round";

const play = (over: Partial<PlayState> = {}): PlayState => ({
  tempHp: 0,
  hitDiceUsed: {},
  slotsUsed: [],
  deathSaves: { successes: 0, failures: 0 },
  conditions: [],
  inspiration: false,
  ...over,
});

// Magic missile: standard, recovered with a minor action. Mage armor: standard, kept up with a minor, recovered with a standard.
const SPELLS: Record<string, SpellActions> = {
  dart: { cast: "standard", recovery: "minor" },
  armor: { cast: "standard", recovery: "standard", maintain: "minor" },
  shield: { cast: "minor", recovery: "minor", maintain: "minor" },
  bolt: { cast: "standard", recovery: "day" },
};
const actionsOf = (spell: string) => SPELLS[spell];

/** The result of an operation that was not refused. */
function done<T extends object>(r: T): Exclude<T, { refused: string }> {
  if ("refused" in r) throw new Error(`refused: ${String(r.refused)}`);
  return r as Exclude<T, { refused: string }>;
}

describe("gv10 round: reading a spell", () => {
  it("reads the actions from the entry", () => {
    expect(
      spellActions({ castAction: "standard", recoveryAction: "minor", maintainAction: "minor" }),
    ).toEqual({ cast: "standard", recovery: "minor", maintain: "minor" });
    expect(spellActions({ recoveryAction: "day" }).recovery).toBe("day");
    expect(spellActions({})).toEqual({ cast: "standard", recovery: "standard" });
    expect(spellActions(undefined).cast).toBe("standard");
    expect(spellActions({ castAction: "nonsense" }).cast).toBe("standard");
  });
});

describe("gv10 round: actions and conversion", () => {
  it("a higher action pays for a lower one, the lowest that is enough first", () => {
    expect(payingAction(undefined, "minor")).toBe("minor");
    expect(payingAction({ minor: "spent" }, "minor")).toBe("move");
    expect(payingAction({ minor: "spent", move: "spent" }, "minor")).toBe("standard");
    expect(payingAction({ move: "spent" }, "move")).toBe("standard");
    expect(payingAction({ standard: "spent" }, "standard")).toBeUndefined();
    expect(payingAction({ minor: "reserved" }, "minor")).toBe("move");
  });

  it("three minor actions are possible", () => {
    let p = play();
    for (let i = 0; i < 3; i++) p = spendAction(p, "minor").play;
    expect(p.actions).toEqual({ minor: "spent", move: "spent", standard: "spent" });
    expect(spendAction(p, "minor").paidWith).toBeUndefined();
  });

  it("an action given back is free again", () => {
    const p = spendAction(play(), "standard").play;
    expect(freeAction(p, "standard").actions).toBeUndefined();
    expect(freeAction(play(), "move").actions).toBeUndefined();
  });

  it("the maintenance that three actions can pay", () => {
    expect(canPayAll(["minor", "minor", "minor"])).toBe(true);
    expect(canPayAll(["standard", "move", "minor"])).toBe(true);
    expect(canPayAll(["move", "move", "minor"])).toBe(true);
    expect(canPayAll(["standard", "standard"])).toBe(false);
    expect(canPayAll(["move", "move", "move"])).toBe(false);
    expect(canPayAll(["minor", "minor", "minor", "minor"])).toBe(false);
  });
});

describe("gv10 round: magic missile (recovered with a minor action)", () => {
  it("cannot be cast again until it is recovered", () => {
    const cast = done(castSpell(play(), "dart", SPELLS.dart as SpellActions));
    expect(cast.paidWith).toEqual(["standard"]);
    expect(cast.play.toRecover).toEqual(["dart"]);
    expect(cast.play.actions).toEqual({ standard: "spent" });
    expect("refused" in castSpell(cast.play, "dart", SPELLS.dart as SpellActions)).toBe(true);

    const back = done(recoverSpell(cast.play, "dart", SPELLS.dart as SpellActions));
    expect(back.paidWith).toEqual(["minor"]);
    expect(back.play.toRecover).toBeUndefined();
    expect(back.play.actions).toEqual({ standard: "spent", minor: "spent" });
    const again = castSpell(
      startRound(back.play, actionsOf).play,
      "dart",
      SPELLS.dart as SpellActions,
    );
    expect("refused" in again).toBe(false);
  });

  it("is refused without the action, and recovering what was not cast is refused", () => {
    const busy = play({ actions: { standard: "spent" } });
    expect(castSpell(busy, "dart", SPELLS.dart as SpellActions)).toEqual({ refused: "noAction" });
    expect(recoverSpell(play(), "dart", SPELLS.dart as SpellActions)).toEqual({
      refused: "notCast",
    });
  });

  it("recovery needs a free action", () => {
    const cast = done(castSpell(play(), "dart", SPELLS.dart as SpellActions));
    const full = { ...cast.play, actions: { standard: "spent", move: "spent", minor: "spent" } } as PlayState;
    expect(recoverSpell(full, "dart", SPELLS.dart as SpellActions)).toEqual({ refused: "noAction" });
  });

  it("a spell that comes back only after a long rest cannot be recovered with an action", () => {
    const cast = done(castSpell(play(), "bolt", SPELLS.bolt as SpellActions));
    expect(recoverSpell(cast.play, "bolt", SPELLS.bolt as SpellActions)).toEqual({ refused: "day" });
  });
});

describe("gv10 round: mage armor (kept up with a minor action)", () => {
  const A = SPELLS.armor as SpellActions;

  it("costs nothing to keep in the round it is cast, and a minor action from the next", () => {
    const cast = done(castSpell(play(), "armor", A));
    expect(cast.play.activeSpells).toEqual(["armor"]);
    expect(cast.play.actions).toEqual({ standard: "spent" }); // nothing reserved yet

    const next = startRound(cast.play, actionsOf);
    expect(next.needsChoice).toBe(false);
    expect(next.play.actions).toEqual({ minor: "reserved" });
    expect(next.kept).toEqual([{ spell: "armor", action: "minor" }]);
  });

  it("the person can let it go: the action is free again", () => {
    const started = startRound(done(castSpell(play(), "armor", A)).play, actionsOf).play;
    const dropped = dropMaintenance(started, "armor", actionsOf);
    expect(dropped.activeSpells).toBeUndefined();
    expect(dropped.actions).toBeUndefined();
    expect(dropped.toRecover).toEqual(["armor"]); // it can be recovered now
  });

  it("can be recovered while it is kept up, and the new cast replaces the effect", () => {
    const started = startRound(done(castSpell(play(), "armor", A)).play, actionsOf).play;
    const back = done(recoverSpell(started, "armor", A));
    expect(back.paidWith).toEqual(["standard"]);
    expect(back.play.activeSpells).toEqual(["armor"]);
    const again = done(castSpell(startRound(back.play, actionsOf).play, "armor", A));
    expect(again.play.activeSpells).toEqual(["armor"]); // one effect, not two
  });
});

describe("gv10 round: the start of a round", () => {
  const kept = (...spells: string[]) => play({ activeSpells: spells });

  it("two kept up with a minor action take a minor and a move action", () => {
    SPELLS.shield2 = { cast: "minor", recovery: "minor", maintain: "minor" };
    const r = startRound(kept("armor", "shield2"), actionsOf);
    expect(r.needsChoice).toBe(false);
    expect(r.play.actions).toEqual({ minor: "reserved", move: "reserved" });
  });

  it("the person can leave one out and its action stays free", () => {
    SPELLS.shield2 = { cast: "minor", recovery: "minor", maintain: "minor" };
    const r = done(confirmMaintenance(kept("armor", "shield2"), ["armor"], actionsOf));
    expect(r.play.activeSpells).toEqual(["armor"]);
    expect(r.play.actions).toEqual({ minor: "reserved" });
  });

  it("more kept than actions: the person must choose which stays", () => {
    SPELLS.m1 = { cast: "minor", maintain: "minor" };
    SPELLS.m2 = { cast: "minor", maintain: "minor" };
    SPELLS.m3 = { cast: "minor", maintain: "minor" };
    SPELLS.m4 = { cast: "minor", maintain: "minor" };
    const state = kept("m1", "m2", "m3", "m4");
    const r = startRound(state, actionsOf);
    expect(r.needsChoice).toBe(true);
    expect(r.play.actions).toBeUndefined();
    expect("refused" in confirmMaintenance(state, ["m1", "m2", "m3", "m4"], actionsOf)).toBe(true);
    const chosen = done(confirmMaintenance(state, ["m1", "m3", "m4"], actionsOf));
    expect(chosen.play.activeSpells).toEqual(["m1", "m3", "m4"]);
    expect(chosen.play.actions).toEqual({ minor: "reserved", move: "reserved", standard: "reserved" });
  });

  it("a round without anything kept up gives three free actions", () => {
    const r = startRound(play({ actions: { standard: "spent" } }), actionsOf);
    expect(r.play.actions).toBeUndefined();
    expect(r.needsChoice).toBe(false);
  });
});

describe("gv10 round: rests", () => {
  it("a short rest brings back the spells to recover except those of the day", () => {
    const state = play({ toRecover: ["dart", "bolt"], actions: { minor: "spent" } });
    const rested = shortRestSpells(state, actionsOf);
    expect(rested.toRecover).toEqual(["bolt"]);
    expect(rested.actions).toBeUndefined();
    expect(shortRestSpells(play({ toRecover: ["dart"] }), actionsOf).toRecover).toBeUndefined();
  });
});

describe("gv10 round: a short rest of the character", () => {
  it("gives back a quarter of the hit points and of the pool", () => {
    const state = play({ hp: 10, resourcesUsed: { "reserve:pm": 12 }, toRecover: ["dart"] });
    const rested = gv10ShortRest(
      state,
      { hpMax: 40, pools: [{ id: "reserve:pm", max: 22 }] },
      actionsOf,
    );
    expect(rested.hp).toBe(20);
    expect(rested.resourcesUsed).toEqual({ "reserve:pm": 7 }); // 22 / 4 = 5 back
    expect(rested.toRecover).toBeUndefined();
  });

  it("never gives more than is missing and leaves full hit points alone", () => {
    const rested = gv10ShortRest(
      play({ hp: 39, resourcesUsed: { "reserve:pm": 2 } }),
      { hpMax: 40, pools: [{ id: "reserve:pm", max: 22 }] },
      actionsOf,
    );
    expect(rested.hp).toBe(40);
    expect(rested.resourcesUsed).toEqual({ "reserve:pm": 0 });
    const full = gv10ShortRest(play(), { hpMax: 40, pools: [] }, actionsOf);
    expect(full.hp).toBeUndefined();
  });

  it("a character at 0 hit points is no longer dying", () => {
    const rested = gv10ShortRest(
      play({ hp: 0, deathSaves: { successes: 1, failures: 2 } }),
      { hpMax: 8, pools: [] },
      actionsOf,
    );
    expect(rested.hp).toBe(2);
    expect(rested.deathSaves).toEqual({ successes: 0, failures: 0 });
  });
});

describe("gv10 round: by hand", () => {
  it("taps an action: a free one is spent, a spent one is free, a kept-up one stays", () => {
    const spent = toggleAction(play(), "move");
    expect(spent.actions).toEqual({ move: "spent" });
    expect(toggleAction(spent, "move").actions).toBeUndefined();
    const reserved = play({ actions: { minor: "reserved" } });
    expect(toggleAction(reserved, "minor")).toBe(reserved);
  });

  it("taking a cast back puts the state of play as it was", () => {
    const before = play({ activeSpells: ["shield"] });
    const snap = snapshotOf(before);
    const cast = done(castSpell(before, "armor", SPELLS.armor as SpellActions));
    expect(cast.play.toRecover).toEqual(["armor"]);
    const back = restoreCast(cast.play, snap);
    expect(back.toRecover).toBeUndefined();
    expect(back.actions).toBeUndefined();
    expect(back.activeSpells).toEqual(["shield"]);
  });
});

describe("gv10 round: the ladder of actions", () => {
  it("an extended action is a standard and a minor one, a maximum one a standard and a move", () => {
    expect(slotsOf("extended")).toEqual(["standard", "minor"]);
    expect(slotsOf("maxStandard")).toEqual(["standard", "move"]);
    expect(slotsOf("fullRound")).toEqual(["standard", "move", "minor"]);
    const extended = spendFor(play(), "extended");
    expect(extended.play.actions).toEqual({ standard: "spent", minor: "spent" });
    expect(extended.paidWith).toEqual(["standard", "minor"]);
    const full = spendFor(play(), "fullRound");
    expect(full.play.actions).toEqual({ standard: "spent", move: "spent", minor: "spent" });
  });

  it("a higher action stands for the lower one an action takes", () => {
    // The minor action is spent: an extended action takes a standard and a move in its place.
    const busy = play({ actions: { minor: "spent" } });
    const paid = spendFor(busy, "extended");
    expect(paid.play.actions).toEqual({ minor: "spent", standard: "spent", move: "spent" });
  });

  it("an action that cannot be paid in full changes nothing", () => {
    const busy = play({ actions: { move: "spent", minor: "spent" } });
    const refused = spendFor(busy, "extended");
    expect(refused.paidWith).toBeUndefined();
    expect(refused.play).toBe(busy);
  });

  it("an immediate action is one a round and takes none of the three", () => {
    const first = spendFor(play(), "immediateReaction");
    expect(first.play.actions).toEqual({ immediate: "spent" });
    expect(first.paidWith).toEqual([]);
    expect(spendFor(first.play, "immediateInterrupt").paidWith).toBeUndefined();
    expect(spendFor(first.play, "standard").paidWith).toEqual(["standard"]);
  });

  it("a spell cast with an immediate action, or for free, or in five minutes, takes no round action", () => {
    const reaction: SpellActions = { cast: "immediateReaction", recovery: "free" };
    const cast = done(castSpell(play(), "shield", reaction));
    expect(cast.play.actions).toEqual({ immediate: "spent" });
    // Recovered at no cost, it is there to cast again... but not with the reaction already used.
    const back = done(recoverSpell(cast.play, "shield", reaction));
    expect(back.paidWith).toEqual([]);
    expect(castSpell(back.play, "shield", reaction)).toEqual({ refused: "noAction" });
    const slow: SpellActions = { cast: "turn", recovery: "turn" };
    expect(done(castSpell(play(), "ward", slow)).play.actions).toBeUndefined();
  });

  it("a new round gives the immediate action back", () => {
    const state = play({ actions: { immediate: "spent", standard: "spent" } });
    expect(startRound(state, actionsOf).play.actions).toBeUndefined();
  });

  it("the immediate action can be tapped by hand", () => {
    const tapped = toggleAction(play(), "immediate");
    expect(tapped.actions).toEqual({ immediate: "spent" });
    expect(toggleAction(tapped, "immediate").actions).toBeUndefined();
  });

  it("what is kept up with an extended action takes a standard and a minor one each round", () => {
    SPELLS.aura = { cast: "standard", recovery: "standard", maintain: "extended" };
    const r = startRound(play({ activeSpells: ["aura"] }), actionsOf);
    expect(r.needsChoice).toBe(false);
    expect(r.play.actions).toEqual({ standard: "reserved", minor: "reserved" });
    const dropped = dropMaintenance(r.play, "aura", actionsOf);
    expect(dropped.activeSpells).toBeUndefined();
    expect(dropped.actions).toBeUndefined();
  });
});
