import { sheet, updateCharacter } from "../../app/store";
import { ATTACKS, type AttackKey, DEFENSES, type DefenseKey } from "../../data/customRules";
import { adjustPoint } from "../../engine/gv10/allocation";
import { emptyPointBuy } from "../../engine/gv10/pointBuy";
import type { Gv10Number } from "../../engine/gv10/sheet";
import { signed, ui } from "../../i18n/ui";
import "../gv10.css";
import { Panel } from "./parts";

/** One defense or attack: what it is worth and the two buttons that move a free point in or out of it. */
function PointRow({
  name,
  value,
  canGive,
  onGive,
  onTake,
}: {
  name: string;
  value: Gv10Number;
  canGive: boolean;
  onGive: () => void;
  onTake: () => void;
}) {
  return (
    <li class="gv-item">
      <span>
        <span class="gv-name">{name}</span>
        {value.bonus !== 0 && <span class="gv-meta">{signed(value.bonus)}</span>}
      </span>
      <span class="gv-actions">
        <button
          type="button"
          class="secondary"
          aria-label={ui("gv10.take", { name })}
          // Taking a point back is always possible while there is one to take.
          disabled={value.allocated <= 0}
          onClick={onTake}
        >
          −
        </button>
        <b class="gv-counter">{value.total}</b>
        <button
          type="button"
          class="secondary"
          aria-label={ui("gv10.give", { name })}
          disabled={!canGive}
          onClick={onGive}
        >
          +
        </button>
      </span>
    </li>
  );
}

/** The free points of a point-buy (gv10) character: one defense and one attack per level, given as the person likes. */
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

  return (
    <Panel title={ui("gv10.defenses")} className="gv-panel">
      <p class="gv-note">{left(g.free.defense.left)}</p>
      <ul class="gv-list">
        {DEFENSES.map((key) => (
          <PointRow
            key={key}
            name={ui(`gv10.defense.${key}`)}
            value={g.defenses[key]}
            canGive={g.free.defense.left > 0}
            onGive={() => moveDefense(key, 1)}
            onTake={() => moveDefense(key, -1)}
          />
        ))}
      </ul>
      <h4>{ui("gv10.attacks")}</h4>
      <p class="gv-note">{left(g.free.attack.left)}</p>
      <ul class="gv-list">
        {ATTACKS.map((key) => (
          <PointRow
            key={key}
            name={ui(`gv10.attack.${key}`)}
            value={g.attacks[key]}
            canGive={g.free.attack.left > 0}
            onGive={() => moveAttack(key, 1)}
            onTake={() => moveAttack(key, -1)}
          />
        ))}
      </ul>
    </Panel>
  );
}
