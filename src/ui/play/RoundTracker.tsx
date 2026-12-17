import { signal } from "@preact/signals";
import { changePlay } from "../../app/play";
import { character, content, sheet } from "../../app/store";
import { ACTIONS, ACTION_SLOTS } from "../../data/gv10";
import {
  type SpellActions,
  canPayAll,
  confirmMaintenance,
  dropMaintenance,
  keptUp,
  spellActions,
  startRound,
  toggleAction,
} from "../../engine/gv10/round";
import { ui } from "../../i18n/ui";
import { StoneBadge } from "../gv10/StoneBadge";
import "../gv10.css";

/** The spells the person is choosing to keep up at the start of a round, when the actions cannot pay for all. */
const choosing = signal<{ character: string; keep: string[] } | undefined>(undefined);

/** The three actions of the round, the spells kept up, and the button that starts the next round. */
export function RoundTracker() {
  const s = sheet.value;
  const c = content.value;
  if (!s?.gv10 || !c) return null;
  const id = character.value.id;
  const play = character.value.play;
  const actionsOf = (spell: string): SpellActions | undefined =>
    spellActions(c.index.get(spell)?.data);
  const kept = keptUp(play, actionsOf);
  const asking = choosing.value?.character === id ? choosing.value : undefined;

  const newRound = () => {
    const next = startRound(character.value.play, actionsOf);
    changePlay(() => next.play, { undo: false });
    choosing.value = next.needsChoice ? { character: id, keep: [] } : undefined;
  };
  const picked = kept.filter((m) => asking?.keep.includes(m.spell));
  const payable = canPayAll(picked.flatMap((m) => ACTION_SLOTS[m.action]));

  return (
    <section class="gv-round" aria-label={ui("gv10.round")}>
      <div class="gv-round-actions">
        {ACTIONS.map((action) => {
          const state = play.actions?.[action] ?? "free";
          const stoneState = state === "free" ? "intact" : "cracked";
          return (
            <StoneBadge
              key={action}
              kind={action}
              state={stoneState}
              disabled={state === "reserved"}
              ariaPressed={state !== "free"}
              onClick={() => changePlay((p) => toggleAction(p, action), { undo: false })}
            >
              {ui(`gv10.action.${action}`)} · {ui(`gv10.state.${state}`)}
            </StoneBadge>
          );
        })}
        <button type="button" onClick={newRound}>
          {ui("gv10.newRound")}
        </button>
      </div>

      {asking && (
        <fieldset class="gv-choose">
          <legend>{ui("gv10.chooseKeep")}</legend>
          {kept.map((m) => (
            <label key={m.spell}>
              <input
                type="checkbox"
                checked={asking.keep.includes(m.spell)}
                onChange={() => {
                  const keep = asking.keep.includes(m.spell)
                    ? asking.keep.filter((x) => x !== m.spell)
                    : [...asking.keep, m.spell];
                  choosing.value = { character: id, keep };
                }}
              />
              <span>
                {c.name(m.spell)} · {ui(`gv10.action.${m.action}`)}
              </span>
            </label>
          ))}
          <button
            type="button"
            disabled={!payable}
            onClick={() => {
              const result = confirmMaintenance(character.value.play, asking.keep, actionsOf);
              if ("play" in result) changePlay(() => result.play, { undo: false });
              choosing.value = undefined;
            }}
          >
            {ui("gv10.confirm")}
          </button>
        </fieldset>
      )}

      {!asking && kept.length > 0 && (
        <>
          <p class="gv-note">{ui("gv10.keptUp")}</p>
          <ul class="gv-list">
            {kept.map((m) => (
              <li class="gv-item" key={m.spell}>
                <span>
                  <span class="gv-name">{c.name(m.spell)}</span>
                  <span class="gv-meta">{ui(`gv10.action.${m.action}`)}</span>
                </span>
                <button
                  type="button"
                  class="secondary"
                  onClick={() =>
                    changePlay((p) => dropMaintenance(p, m.spell, actionsOf), { undo: false })
                  }
                >
                  {ui("gv10.drop")}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
