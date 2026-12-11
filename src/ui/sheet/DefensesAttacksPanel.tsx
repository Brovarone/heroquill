import { sheet, updateCharacter } from "../../app/store";
import { ATTACKS, type AttackKey, DEFENSES, type DefenseKey } from "../../data/customRules";
import { adjustPoint } from "../../engine/gv10/allocation";
import { emptyPointBuy } from "../../engine/gv10/pointBuy";
import type { Gv10Number } from "../../engine/gv10/sheet";
import { signed, ui } from "../../i18n/ui";
import "../gv10.css";
import { useHoldRepeat } from "../useHoldRepeat";
import { ExplainButton } from "../Explain";
import type { ExplainTarget } from "../../engine/explain";
import { Panel } from "./parts";

/** One defense or attack: what it is worth and the two buttons that move a free point in or out of it. */
function PointRow({
  name,
  value,
  kind,
  canGive,
  onGive,
  onTake,
  target,
}: {
  name: string;
  value: Gv10Number;
  kind: DefenseKey | AttackKey;
  canGive: boolean;
  onGive: () => void;
  onTake: () => void;
  /** Tap the name to see how the number adds up. */
  target?: ExplainTarget;
}) {
  const hold = useHoldRepeat();
  const nameEl = target ? (
    <ExplainButton class="gv-name" target={target}>
      {name}
    </ExplainButton>
  ) : (
    <span class="gv-name">{name}</span>
  );
  return (
    <li class={`gv-item gv-${kind} gv-da-item`}>
      <span class="gv-da-head">
        {nameEl}
        {value.bonus !== 0 && <span class="gv-meta">{signed(value.bonus)}</span>}
      </span>
      <span class="gv-actions gv-da-actions">
        <button
          type="button"
          class="hold"
          aria-label={ui("gv10.take", { name })}
          // Taking a point back is always possible while there is one to take.
          disabled={value.allocated <= 0}
          {...hold(() => onTake())}
        >
          −
        </button>
        <b class="gv-counter">{value.total}</b>
        <button
          type="button"
          class="hold"
          aria-label={ui("gv10.give", { name })}
          disabled={!canGive}
          {...hold(() => onGive())}
        >
          +
        </button>
      </span>
    </li>
  );
}

/** The free points of a point-buy (gv10) character: two defense points and one attack point
 * per level, given as the person likes. All six (three defenses, three attacks) sit in one 2×3 grid. */
export function DefensesAttacksPanel() {
  const g = sheet.value?.gv10;
  if (!g) return null;

  const moveDefense = (key: DefenseKey, delta: 1 | -1) =>
    updateCharacter((d) => {
      d.pointBuy = adjustPoint(
        d.pointBuy ?? emptyPointBuy(),
        "defense",
        key,
        delta,
        g.free.defense.left,
      );
    });
  const moveAttack = (key: AttackKey, delta: 1 | -1) =>
    updateCharacter((d) => {
      d.pointBuy = adjustPoint(
        d.pointBuy ?? emptyPointBuy(),
        "attack",
        key,
        delta,
        g.free.attack.left,
      );
    });

  const left = (n: number) => (n > 0 ? ui("gv10.freeLeft", { n }) : ui("gv10.freeNone"));

  const freeDef = g.free.defense.left;
  const freeAtt = g.free.attack.left;
  const freeNote =
    freeDef > 0 || freeAtt > 0
      ? ui("gv10.freeLeftAttack", {
          defense: left(freeDef),
          attack: left(freeAtt),
        })
      : ui("gv10.freeNone");

  // One row per entry, three columns: defenses and attacks share the same 2×3 grid.
  return (
    <Panel title={ui("gv10.defensesAndAttacks")} className="gv-panel">
      <p class="gv-note">{freeNote}</p>
      <ul class="gv-list gv-da-grid">
        {DEFENSES.map((key) => {
          const name = ui(`gv10.defense.${key}`);
          const value = g.defenses[key].base;
          return (
            <PointRow
              key={key}
              kind={key}
              name={name}
              value={value}
              canGive={g.free.defense.left > 0}
              onGive={() => moveDefense(key, 1)}
              onTake={() => moveDefense(key, -1)}
              target={{ kind: "gv10Defense", defense: key }}
            />
          );
        })}
        {ATTACKS.map((key) => {
          // Short label like the coins (Fisico/Magico/Divino): the full name stays in the
          // explain dialog title; defenses keep the full base name (their short key is DR/DV/DT,
          // which is the defense against attacks, not the base value shown here).
          const name = ui(`gv10.short.${key}`);
          const value = g.attacks[key];
          return (
            <PointRow
              key={key}
              kind={key}
              name={name}
              value={value}
              canGive={g.free.attack.left > 0}
              onGive={() => moveAttack(key, 1)}
              onTake={() => moveAttack(key, -1)}
              target={{ kind: "gv10Attack", attack: key }}
            />
          );
        })}
      </ul>
    </Panel>
  );
}
