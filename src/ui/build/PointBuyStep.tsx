import { character, content, sheet, updateCharacter } from "../../app/store";
import {
  costOf,
  calculatePLBudget,
  calculatePLSpent,
  freeDefensePoints,
  freeAttackPoints,
  type PurchaseCategory,
  type ClassType,
} from "../../data/customRules";
import { checkPrerequisites } from "../../engine/gv10/prereq";

/** Step per acquisti Point-Buy (gv10) */
export function PointBuyStep() {
  const ch = character.value;
  const c = content.value;
  const s = sheet.value;
  if (!c || !s || ch.system !== "gv10") return null;

  const totalLevel = ch.classes.reduce((sum, cl) => sum + cl.level, 0);
  const budget = calculatePLBudget(totalLevel);
  const pb = ch.pointBuy ?? {
    defense: { reflex: 0, will: 0, fortitude: 0 },
    attack: { physical: 0, magical: 0, divine: 0 },
    purchases: [],
    spellSlots: 0,
  };
  const spent = calculatePLSpent(pb.purchases as readonly { category: PurchaseCategory }[], pb.spellSlots);
  const remaining = budget - spent;

  // Mappa classId -> classType per prerequisiti
  const classTypeMap = new Map<string, "warrior" | "rogue" | "mage" | "priest">();
  for (const cl of ch.classes) {
    const entry = c.index.get(cl.classId);
    if (entry?.data?.classType) classTypeMap.set(cl.classId, entry.data.classType as ClassType);
  }

  const categories: { id: PurchaseCategory; label: string; icon: string }[] = [
    { id: "feat_general", label: "Talento Generale", icon: "✨" },
    { id: "feat_race", label: "Talento di Razza", icon: "🧬" },
    { id: "feat_class", label: "Talento di Classe", icon: "🎓" },
    { id: "style", label: "Stile (Ladro)", icon: "🗡️" },
    { id: "discipline", label: "Disciplina (Guerriero)", icon: "🛡️" },
    { id: "domain", label: "Dominio (Sacerdote)", icon: "✝️" },
    { id: "benefit", label: "Beneficio", icon: "💎" },
    { id: "spell", label: "Incantesimo nel Libro", icon: "📜" },
    { id: "spell_slot", label: "Slot Mago", icon: "🔮" },
  ];

  const freeDef = freeDefensePoints(totalLevel);
  const freeAtk = freeAttackPoints(totalLevel);
  const defSum = pb.defense.reflex + pb.defense.will + pb.defense.fortitude;
  const atkSum = pb.attack.physical + pb.attack.magical + pb.attack.divine;

  const incDef = (def: "reflex" | "will" | "fortitude") => {
    if (defSum >= freeDef) return;
    updateCharacter((d) => {
      const next = d.pointBuy ?? {
        defense: { reflex: 0, will: 0, fortitude: 0 },
        attack: { physical: 0, magical: 0, divine: 0 },
        purchases: [],
        spellSlots: 0,
      };
      next.defense[def]++;
      d.pointBuy = next;
    });
  };
  const decDef = (def: "reflex" | "will" | "fortitude") => {
    if (pb.defense[def] <= 0) return;
    updateCharacter((d) => {
      const next = d.pointBuy ?? {
        defense: { reflex: 0, will: 0, fortitude: 0 },
        attack: { physical: 0, magical: 0, divine: 0 },
        purchases: [],
        spellSlots: 0,
      };
      next.defense[def]--;
      d.pointBuy = next;
    });
  };
  const incAtk = (atk: "physical" | "magical" | "divine") => {
    if (atkSum >= freeAtk) return;
    updateCharacter((d) => {
      const next = d.pointBuy ?? {
        defense: { reflex: 0, will: 0, fortitude: 0 },
        attack: { physical: 0, magical: 0, divine: 0 },
        purchases: [],
        spellSlots: 0,
      };
      next.attack[atk]++;
      d.pointBuy = next;
    });
  };
  const decAtk = (atk: "physical" | "magical" | "divine") => {
    if (pb.attack[atk] <= 0) return;
    updateCharacter((d) => {
      const next = d.pointBuy ?? {
        defense: { reflex: 0, will: 0, fortitude: 0 },
        attack: { physical: 0, magical: 0, divine: 0 },
        purchases: [],
        spellSlots: 0,
      };
      next.attack[atk]--;
      d.pointBuy = next;
    });
  };

  const purchaseCategory = (category: PurchaseCategory) => {
    const cost = costOf(category);
    if (remaining < cost) return;
    const prereq = checkPrerequisites(category, 1, ch.classes, classTypeMap);
    if (!prereq.ok) return;
    updateCharacter((d) => {
      const next = d.pointBuy ?? {
        defense: { reflex: 0, will: 0, fortitude: 0 },
        attack: { physical: 0, magical: 0, divine: 0 },
        purchases: [],
        spellSlots: 0,
      };
      if (category === "spell_slot") {
        next.spellSlots++;
      } else {
        next.purchases.push({ category, entry: `${category}:${next.purchases.length}` });
      }
      d.pointBuy = next;
    });
  };

  const refundCategory = (category: PurchaseCategory, index: number) => {
    updateCharacter((d) => {
      const next = d.pointBuy ?? {
        defense: { reflex: 0, will: 0, fortitude: 0 },
        attack: { physical: 0, magical: 0, divine: 0 },
        purchases: [],
        spellSlots: 0,
      };
      if (category === "spell_slot") {
        if (next.spellSlots > 0) next.spellSlots--;
      } else {
        if (index >= 0 && index < next.purchases.length) next.purchases.splice(index, 1);
      }
      d.pointBuy = next;
    });
  };

  return (
    <div class="pointbuy-step">
      {/* Budget Bar */}
      <div class="pb-budget-bar">
        <div class="pb-budget-label">PL Budget</div>
        <div class="pb-budget-value">
          <span class={remaining < 0 ? "pb-over" : ""}>{spent} / {budget} PL</span>
          <div class="pb-budget-bar-bg">
            <div class="pb-budget-bar-fill" style={{ width: `${Math.min(100, (spent / budget) * 100)}%` }} />
          </div>
        </div>
      </div>

      {/* Free Points Allocation */}
      <div class="pb-free-points">
        <div class="pb-section">
          <h4>Difese</h4>
          <p class="pb-muted">{freeDef - defSum} punti liberi</p>
          <div class="pb-alloc-row">
            <AllocationControl label="DR (Riflessi)" value={pb.defense.reflex} max={freeDef} onInc={() => incDef("reflex")} onDec={() => decDef("reflex")} disabled={defSum >= freeDef} />
            <AllocationControl label="DV (Volontà)" value={pb.defense.will} max={freeDef} onInc={() => incDef("will")} onDec={() => decDef("will")} disabled={defSum >= freeDef} />
            <AllocationControl label="DT (Tempra)" value={pb.defense.fortitude} max={freeDef} onInc={() => incDef("fortitude")} onDec={() => decDef("fortitude")} disabled={defSum >= freeDef} />
          </div>
        </div>
        <div class="pb-section">
          <h4>Attacchi</h4>
          <p class="pb-muted">{freeAtk - atkSum} punti liberi</p>
          <div class="pb-alloc-row">
            <AllocationControl label="Fisico" value={pb.attack.physical} max={freeAtk} onInc={() => incAtk("physical")} onDec={() => decAtk("physical")} disabled={atkSum >= freeAtk} />
            <AllocationControl label="Magico" value={pb.attack.magical} max={freeAtk} onInc={() => incAtk("magical")} onDec={() => decAtk("magical")} disabled={atkSum >= freeAtk} />
            <AllocationControl label="Divino" value={pb.attack.divine} max={freeAtk} onInc={() => incAtk("divine")} onDec={() => decAtk("divine")} disabled={atkSum >= freeAtk} />
          </div>
        </div>
      </div>

      {/* Catalog Purchases */}
      <div class="pb-catalog">
        <h4>Catalogo Acquisti</h4>
        <div class="pb-categories">
          {categories.map((cat) => {
            const cost = costOf(cat.id);
            const prereq = checkPrerequisites(cat.id, 1, ch.classes, classTypeMap);
            const count = pb.purchases.filter((p) => p.category === cat.id).length;
            const canBuy = remaining >= cost && prereq.ok;
            return (
              <div key={cat.id} class={`pb-category${!canBuy ? " pb-disabled" : ""}`}>
                <span class="pb-cat-icon">{cat.icon}</span>
                <span class="pb-cat-label">{cat.label}</span>
                <span class="pb-cat-cost">{cost} PL</span>
                <span class="pb-cat-count">×{count}</span>
                {!prereq.ok && <span class="pb-prereq" title={prereq.unmet.map((u) => u.description).join(", ")}>🔒</span>}
                <button class="pb-btn" disabled={!canBuy} onClick={() => purchaseCategory(cat.id)}>
                  Acquista
                </button>
                <button class="pb-btn pb-btn-refund" disabled={count === 0 || !canBuy} onClick={() => refundCategory(cat.id, count - 1)}>
                  −
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function AllocationControl({ label, value, max, onInc, onDec, disabled }: { label: string; value: number; max: number; onInc: () => void; onDec: () => void; disabled: boolean }) {
  const canInc = value < max;
  return (
    <div class="pb-alloc">
      <span class="pb-alloc-label">{label}</span>
      <button class="pb-btn-small" onClick={onDec} disabled={disabled || value <= 0}>
        −
      </button>
      <span class="pb-alloc-value">{value}</span>
      <button class="pb-btn-small" onClick={onInc} disabled={disabled || !canInc}>
        +
      </button>
    </div>
  );
}