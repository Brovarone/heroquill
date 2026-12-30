import { sheet } from "../../app/store";
import { ATTACKS, type AttackKey, DEFENSES, type DefenseKey } from "../../data/gv10";
import { signed, ui } from "../../i18n/ui";
import "../gv10.css";
import { ExplainButton } from "../Explain";
import type { ExplainTarget } from "../../engine/explain";
import { CombatIcon } from "../play/icons";
import { Panel } from "./parts";

/** One defense or attack shown on the character sheet: name and the calculated value,
 * no +/- buttons (the sheet is read-only). */
function PointRow({
  name,
  value,
  kind,
  target,
}: {
  name: string;
  value: number;
  kind: DefenseKey | AttackKey;
  /** Tap the name to see how the number adds up. */
  target?: ExplainTarget;
}) {
  const nameEl = target ? (
    <ExplainButton class="gv-name" target={target}>
      {name}
    </ExplainButton>
  ) : (
    <span class="gv-name">{name}</span>
  );
  return (
    <li class={`gv-item gv-${kind} gv-da-item`}>
      <span class="gv-da-head">{nameEl}</span>
      <span class="gv-actions gv-da-actions">
        {value !== 0 && <span class="gv-meta">{signed(value)}</span>}
      </span>
    </li>
  );
}

/** Read-only view of the defenses and attacks on the character sheet.
 * Shows the calculated defense (DR/DV/DT) and attack values, not the point-buy base. */
export function DefensesAttacksPanelGVSheet() {
  const g = sheet.value?.gv10;
  if (!g) return null;

  return (
    <Panel title={ui("gv10.defensesAndAttacks")} tint="combat" icon={CombatIcon} className="gv-panel">
      <ul class="gv-list gv-da-grid">
        {DEFENSES.map((key) => {
          const name = ui(`gv10.defense.${key}`);
          // Calculated defense against attacks (DR/DV/DT), not the point-buy base.
          const value = g.defenses[key].defense;
          return (
            <PointRow
              key={key}
              kind={key}
              name={name}
              value={value}
              target={{ kind: "gv10Defense", defense: key }}
            />
          );
        })}
        {ATTACKS.map((key) => {
          // Short label like the coins (Fisico/Magico/Divino).
          const name = ui(`gv10.short.${key}`);
          const value = g.attacks[key].total;
          return (
            <PointRow
              key={key}
              kind={key}
              name={name}
              value={value}
              target={{ kind: "gv10Attack", attack: key }}
            />
          );
        })}
      </ul>
    </Panel>
  );
}
