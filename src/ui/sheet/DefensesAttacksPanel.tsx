import { character, content, sheet, updateCharacter } from "../../app/store";
import { Panel } from "./parts";

/** Pannello per allocare punti difesa (DR/DV/DT) e attacchi (Fisico/Magico/Divino) - sistema gv10 */
export function DefensesAttacksPanel() {
  const ch = character.value;
  const c = content.value;
  const s = sheet.value;
  if (!c || !s || ch.system !== "gv10") return null;

  const pb = ch.pointBuy ?? { defense: { reflex: 0, will: 0, fortitude: 0 }, attack: { physical: 0, magical: 0, divine: 0 }, purchases: [], spellSlots: 0 };
  const freeDef = s.level - (pb.defense.reflex + pb.defense.will + pb.defense.fortitude);
  const freeAtk = s.level - (pb.attack.physical + pb.attack.magical + pb.attack.divine);

  const incDef = (k: "reflex" | "will" | "fortitude") => {
    if (freeDef <= 0) return;
    updateCharacter((d) => {
      const pb = d.pointBuy ?? { defense: { reflex: 0, will: 0, fortitude: 0 }, attack: { physical: 0, magical: 0, divine: 0 }, purchases: [], spellSlots: 0 };
      pb.defense[k]++;
      d.pointBuy = pb;
    });
  };
  const decDef = (k: "reflex" | "will" | "fortitude") => {
    if (pb.defense[k] <= 0) return;
    updateCharacter((d) => {
      const pb = d.pointBuy ?? { defense: { reflex: 0, will: 0, fortitude: 0 }, attack: { physical: 0, magical: 0, divine: 0 }, purchases: [], spellSlots: 0 };
      pb.defense[k]--;
      d.pointBuy = pb;
    });
  };
  const incAtk = (k: "physical" | "magical" | "divine") => {
    if (freeAtk <= 0) return;
    updateCharacter((d) => {
      const pb = d.pointBuy ?? { defense: { reflex: 0, will: 0, fortitude: 0 }, attack: { physical: 0, magical: 0, divine: 0 }, purchases: [], spellSlots: 0 };
      pb.attack[k]++;
      d.pointBuy = pb;
    });
  };
  const decAtk = (k: "physical" | "magical" | "divine") => {
    if (pb.attack[k] <= 0) return;
    updateCharacter((d) => {
      const pb = d.pointBuy ?? { defense: { reflex: 0, will: 0, fortitude: 0 }, attack: { physical: 0, magical: 0, divine: 0 }, purchases: [], spellSlots: 0 };
      pb.attack[k]--;
      d.pointBuy = pb;
    });
  };

  return (
    <Panel title="Difese e Attacchi" tint="combat">
      <div class="pb-da-panel">
        <div class="pb-da-section">
          <h4>Difese (DR / DV / DT)</h4>
          <p class="pb-muted">{freeDef} punti liberi</p>
          <div class="pb-da-row">
            <DefControl label="DR (Riflessi)" value={pb.defense.reflex} onInc={() => incDef("reflex")} onDec={() => decDef("reflex")} disabled={freeDef <= 0} />
            <DefControl label="DV (Volontà)" value={pb.defense.will} onInc={() => incDef("will")} onDec={() => decDef("will")} disabled={freeDef <= 0} />
            <DefControl label="DT (Tempra)" value={pb.defense.fortitude} onInc={() => incDef("fortitude")} onDec={() => decDef("fortitude")} disabled={freeDef <= 0} />
          </div>
        </div>
        <div class="pb-da-section">
          <h4>Attacchi (Fisico / Magico / Divino)</h4>
          <p class="pb-muted">{freeAtk} punti liberi</p>
          <div class="pb-da-row">
            <DefControl label="Fisico" value={pb.attack.physical} onInc={() => incAtk("physical")} onDec={() => decAtk("physical")} disabled={freeAtk <= 0} />
            <DefControl label="Magico" value={pb.attack.magical} onInc={() => incAtk("magical")} onDec={() => decAtk("magical")} disabled={freeAtk <= 0} />
            <DefControl label="Divino" value={pb.attack.divine} onInc={() => incAtk("divine")} onDec={() => decAtk("divine")} disabled={freeAtk <= 0} />
          </div>
        </div>
      </div>
    </Panel>
  );
}

function DefControl({ label, value, onInc, onDec, disabled }: { label: string; value: number; onInc: () => void; onDec: () => void; disabled: boolean }) {
  return (
    <div class="pb-def-control">
      <span class="pb-def-label">{label}</span>
      <button class="pb-btn-small" onClick={onDec} disabled={disabled || value <= 0}>−</button>
      <span class="pb-def-value">{value}</span>
      <button class="pb-btn-small" onClick={onInc} disabled={disabled}>+</button>
    </div>
  );
}