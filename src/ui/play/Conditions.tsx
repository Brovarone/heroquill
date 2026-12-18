import { houseRules } from "../../app/houseRules";
import { addLog, changePlay } from "../../app/play";
import { tintOf } from "../../app/playStates";
import { character, content, offerCharacterUndo, sheet } from "../../app/store";
import {
  MAX_EXHAUSTION,
  exhaustionLevel,
  isExhaustionCondition,
  setExhaustion,
} from "../../engine/exhaustion";
import { exhaustionRuleset } from "../../engine/houseRules";
import {
  MAX_ROUNDS,
  advanceRound,
  changedParts,
  endConcentration,
  endRage,
  endSacredWeapon,
  endShillelagh,
  roundsLeft,
  setConditionValue,
  setRounds,
  toggleCondition,
  withParts,
} from "../../engine/play";
import { offeredIn } from "../../engine/rulesets";
import { type UiKey, ui } from "../../i18n/ui";
import { distance } from "../../i18n/units";
import { Panel, Paragraphs } from "../sheet/parts";
import { useHoldRepeat } from "../useHoldRepeat";
import { ActiveEffectsList, AddEffectButton } from "./ActiveEffects";
import { ConditionIcon, ResourcesIcon } from "./icons";

/** The slug of a condition: `srd51:condition/blinded` is `blinded`. */
const slugOf = (id: string) => id.split("/")[1] ?? "";

/** Nome dell'icona (scritto in conditions.json nel campo `data.icon`) → componente React. */
const ICON_BY_NAME: Record<string, typeof ConditionIcon> = {
  resources: ResourcesIcon,
};

/** How many rounds a condition has left: a number to type, with buttons to change it; nothing is no limit. */
function RoundsField({ id, name }: { id: string; name: string }) {
  const hold = useHoldRepeat();
  const left = roundsLeft(character.value.play, id) ?? 0;
  const set = (n: number) => changePlay((p) => setRounds(p, id, n), { undo: false });
  return (
    <div class="cond-rounds">
      <span>{ui("play.conditionRounds")}</span>
      <button
        type="button"
        class="card-btn hold"
        aria-label={ui("play.roundsFewer", { name })}
        disabled={left === 0}
        {...hold(() => set(Math.max(0, (roundsLeft(character.value.play, id) ?? 0) - 1)))}
      >
        −
      </button>
      <input
        type="number"
        min={0}
        max={MAX_ROUNDS}
        inputMode="numeric"
        placeholder="—"
        aria-label={`${ui("play.conditionRounds")}: ${name}`}
        value={left === 0 ? "" : left}
        onInput={(e) => set(Number.parseInt(e.currentTarget.value, 10) || 0)}
      />
      <button
        type="button"
        class="card-btn hold"
        aria-label={ui("play.roundsMore", { name })}
        {...hold(() => set(Math.min(MAX_ROUNDS, (roundsLeft(character.value.play, id) ?? 0) + 1)))}
      >
        +
      </button>
    </div>
  );
}

/** The number written on a condition that carries one (the “x” in rallentato-x, scosso-x…). */
function XField({ id, name }: { id: string; name: string }) {
  const hold = useHoldRepeat();
  const value = character.value.play.conditionValues?.[id] ?? 0;
  const set = (n: number) =>
    changePlay((p) => setConditionValue(p, id, n), { undo: false });
  const current = character.value.play.conditionValues?.[id] ?? 0;
  return (
    <div class="cond-rounds">
      <span>{ui("play.conditionX")}</span>
      <button
        type="button"
        class="card-btn hold"
        aria-label={ui("play.xFewer", { name })}
        disabled={value === 0}
        {...hold(() => set(Math.max(0, current - 1)))}
      >
        −
      </button>
      <input
        type="number"
        min={0}
        max={MAX_ROUNDS}
        inputMode="numeric"
        placeholder="—"
        aria-label={`${ui("play.conditionX")}: ${name}`}
        value={value === 0 ? "" : value}
        onInput={(e) => set(Number.parseInt(e.currentTarget.value, 10) || 0)}
      />
      <button
        type="button"
        class="card-btn hold"
        aria-label={ui("play.xMore", { name })}
        {...hold(() => set(Math.min(MAX_ROUNDS, current + 1)))}
      >
        +
      </button>
    </div>
  );
}

/**
 * Exhaustion is not a switch like the other conditions: it has levels (1 to 6), each with its effects, that a long rest
 * takes off one at a time. Its button in the list gives the first level and shows this card, with the level to change
 * and what the level does; taking off the first level (or a long rest) removes the card.
 */
function Exhaustion() {
  const play = character.value.play;
  const ruleset = exhaustionRuleset(character.value.ruleset, houseRules.value);
  const level = exhaustionLevel(play);
  const set = (n: number) => changePlay((p) => setExhaustion(p, n), { undo: false });
  const lines =
    ruleset === "srd52"
      ? level > 0
        ? [ui("play.exhaustion24", { d20: 2 * level, distance: distance(5 * level) })]
        : []
      : Array.from({ length: level }, (_, i) => ui(`play.exhaustion14.${i + 1}` as UiKey));
  return (
    <ul class="plain card-list">
      <li
        class="play-card cond-card exhaustion-card"
        data-condition="exhaustion"
        data-level={level}
      >
        <span class="card-badge" aria-hidden="true">
          <ConditionIcon />
        </span>
        <div class="card-head">
          <b class="feat-name">{ui("play.exhaustion")}</b>
          <span class="card-meta">
            {ui("play.exhaustionLevel", { n: level, max: MAX_EXHAUSTION })}
          </span>
        </div>
        <div class="cond-rounds">
          <button
            type="button"
            class="card-btn"
            aria-label={ui("play.exhaustionFewer")}
            disabled={level === 0}
            onClick={() => set(level - 1)}
          >
            −
          </button>
          <output>{level}</output>
          <button
            type="button"
            class="card-btn"
            aria-label={ui("play.exhaustionMore")}
            disabled={level >= MAX_EXHAUSTION}
            onClick={() => set(level + 1)}
          >
            +
          </button>
        </div>
        <ul class="plain exhaustion-effects">
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
          {level >= MAX_EXHAUSTION && <li>{ui("play.exhaustionDead")}</li>}
        </ul>
        <p class="muted">{ui("play.exhaustionRest")}</p>
      </li>
    </ul>
  );
}

/** Infervorato: entra in vigore da solo quando il sacerdote ha i Punti Divini a metà o meno,
   come il sanguinante. Non si toglie a mano: sparisce da solo quando si risale sopra la metà. */
function Infervorato() {
  const c = content.value;
  const play = character.value.play;
  const s = sheet.value;
  if (!c || !play || !s) return null;
  const pd = s.resources.find((r) => r.id === "reserve:pd");
  if (!pd) return null;
  const left = Math.max(0, pd.max - (play.resourcesUsed?.[pd.id] ?? 0));
  if (left > Math.floor(pd.max / 2)) return null;
  const name = c.name("gv10:condition/infervorato");
  const desc = c.text("gv10:condition/infervorato", "desc");
  const entry = c.index.get("gv10:condition/infervorato");
  const icon = typeof entry?.data?.icon === "string" ? entry.data.icon : undefined;
  const Icon = icon ? (ICON_BY_NAME[icon] ?? ConditionIcon) : ConditionIcon;
  return (
    <ul class="plain card-list">
      <li class="play-card cond-card" data-condition="infervorato">
        <span class="card-badge" aria-hidden="true">
          <Icon />
        </span>
        <div class="card-head">
          <b class="feat-name">{name}</b>
          <span class="card-meta">{ui("play.conditionActive")}</span>
        </div>
        <details class="cond-rules">
          <summary>{ui("play.conditionRules")}</summary>
          <Paragraphs text={desc} />
        </details>
      </li>
    </ul>
  );
}

/**
 * The conditions of the rules: the ones in force first, as cards with their rules and a button that
 * removes them; the list of all of them stays folded until a new one is wanted.
 */
export function Conditions() {
  const c = content.value;
  const play = character.value.play;
  if (!c) return null;
  const gv10 = character.value.system === "gv10";
  // Per gv10 il contatore dei round di una condizione attiva si vede solo se la
  // condizione lo dichiara con `data.countdown: true` in conditions.json.
  const countsRounds = (e: { data?: Record<string, unknown> }) =>
    !gv10 || (e.data as { countdown?: boolean })?.countdown !== false;
  const conditions = [...c.index.values()]
    .filter((e) => e.kind === "condition" && offeredIn(e, character.value))
    .sort((a, b) => c.name(a.id).localeCompare(c.name(b.id)));
  // Exhaustion has its own card, which is there from the first level on; the button of the list gives that level.
  const tired = exhaustionLevel(play) > 0;
  const active = conditions.filter(
    (e) => play.conditions.includes(e.id) && !isExhaustionCondition(e.id),
  );
  const others = conditions.filter(
    (e) =>
      !active.includes(e) &&
      !(isExhaustionCondition(e.id) && tired) &&
      e.id !== "gv10:condition/infervorato",
  );
  const toggle = (id: string) =>
    changePlay((p) => (isExhaustionCondition(id) ? setExhaustion(p, 1) : toggleCondition(p, id)));
  const immune = sheet.value?.conditionImmunities ?? [];
  // What else runs by rounds: the concentration, the rage and the cantrip Shillelagh.
  const running = (["concentration", "rage", "shillelagh", "sacredWeapon"] as const).filter(
    (id) => roundsLeft(play, id) !== undefined,
  );
  const timed = Object.keys(play.rounds ?? {}).length > 0;
  // The button is there whenever something is in force, and greyed while nothing counts rounds: it
  // does not appear under the finger of someone who is still setting the first number.
  const showRound = timed || active.length > 0 || running.length > 0;
  const stop = (id: "concentration" | "rage" | "shillelagh" | "sacredWeapon") =>
    changePlay(
      (p) =>
        id === "concentration"
          ? endConcentration(p)
          : id === "rage"
            ? endRage(p)
            : id === "sacredWeapon"
              ? endSacredWeapon(p)
              : endShillelagh(p),
      { undo: false },
    );
  const nameOf = (id: string): string =>
    id.startsWith("custom:effect/")
      ? ((play.customEffects ?? []).find((e) => `custom:effect/${e.id}` === id)?.name ?? c.name(id))
      : id === "concentration"
        ? ui("play.concentrating", { spell: c.name(play.concentration ?? "") })
        : id === "rage"
          ? c.name(
              character.value.ruleset === "srd52"
                ? "srd52:feature/barbarian-rage"
                : "srd51:feature/rage",
            )
          : id === "shillelagh"
            ? ui("play.shillelagh")
            : id === "sacredWeapon"
              ? ui("play.sacredWeapon")
              : c.name(id);
  // Passing the round takes one off every condition that has a limit, and ends those that run out.
  const passRound = () => {
    const before = structuredClone(character.value.play);
    const { play: after, ended } = advanceRound(before);
    changePlay(() => after, { undo: false });
    const parts = changedParts(before, after);
    const names = ended.map(nameOf).join(", ");
    for (const id of ended) addLog({ label: nameOf(id), detail: ui("play.conditionEnded") });
    offerCharacterUndo(
      names ? ui("play.roundPassedEnded", { names }) : ui("play.roundPassed"),
      () => changePlay((p) => withParts(p, parts), { undo: false }),
    );
  };

  return (
    <Panel title={ui("play.activeEffects")} className="conditions-panel">
      <AddEffectButton />
      <ActiveEffectsList />
      <hr class="effects-rule" />
      {immune.length > 0 && (
        <p class="muted">
          {ui("sheet.immunities")}: {immune.map((id) => c.name(id)).join(", ")}
        </p>
      )}
      {showRound && (
        <button
          type="button"
          class="card-btn card-primary next-round"
          disabled={!timed}
          title={timed ? undefined : ui("play.nextRoundHint")}
          onClick={passRound}
        >
          {ui("play.nextRound")}
        </button>
      )}
      {running.length > 0 && (
        <ul class="plain round-strip">
          {running.map((id) => {
            const n = roundsLeft(play, id) ?? 0;
            return (
              <li key={id} data-timer={id}>
                <b>{nameOf(id)}</b>
                <span>{ui(n === 1 ? "play.roundsLeftOne" : "play.roundsLeft", { n })}</span>
                <button
                  type="button"
                  class="card-btn cond-remove"
                  aria-label={`${ui("play.conditionRemove")}: ${nameOf(id)}`}
                  title={ui("play.conditionRemove")}
                  onClick={() => stop(id)}
                >
                  ✕
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {tired && <Exhaustion />}
      <Infervorato />
      {active.length > 0 && (
        <ul class="plain card-list">
          {active.map((e) => {
            const tint = tintOf((e.data as { color?: string })?.color);
            return (
              <li
                class="play-card cond-card"
                data-condition={slugOf(e.id)}
                key={e.id}
                style={tint ? { "--hue": tint } : undefined}
              >
              <span class="card-badge" aria-hidden="true">
                <ConditionIcon />
              </span>
              <div class="card-head">
                <b class="feat-name">{c.name(e.id)}</b>
                <span class="card-meta">
                  {ui("play.conditionActive")}
                  {countsRounds(e) && roundsLeft(play, e.id) !== undefined &&
                    ` · ${ui(roundsLeft(play, e.id) === 1 ? "play.roundsLeftOne" : "play.roundsLeft", { n: roundsLeft(play, e.id) ?? 0 })}`}
                </span>
              </div>
              <button
                type="button"
                class="card-btn cond-remove"
                aria-label={`${ui("play.conditionRemove")}: ${c.name(e.id)}`}
                title={ui("play.conditionRemove")}
                onClick={() => toggle(e.id)}
              >
                ✕
              </button>
              {countsRounds(e) && <RoundsField id={e.id} name={c.name(e.id)} />}
              {/-x$/.test(slugOf(e.id)) && <XField id={e.id} name={c.name(e.id)} />}
              <details class="cond-rules">
                <summary>{ui("play.conditionRules")}</summary>
                <Paragraphs text={c.text(e.id, "desc")} />
              </details>
            </li>
            );
          })}
        </ul>
      )}
      <details class="add-condition" open={active.length === 0}>
        <summary>{ui("play.addCondition")}</summary>
        <div class="cond-picks">
          {others.map((e) => {
            const tint = tintOf((e.data as { color?: string })?.color);
            return (
              <button
                type="button"
                key={e.id}
                class="card-btn cond-pick"
                data-condition={slugOf(e.id)}
                aria-pressed={false}
                style={tint ? { "--cond-hue": tint } : undefined}
                onClick={() => toggle(e.id)}
              >
                {c.name(e.id)}
              </button>
            );
          })}
        </div>
      </details>
    </Panel>
  );
}
