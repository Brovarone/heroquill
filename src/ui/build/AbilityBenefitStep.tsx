import { character, content, updateCharacter } from "../../app/store";
import { useState } from "preact/hooks";
import { ui } from "../../i18n/ui";
import type { Entry } from "../../data/schema";
import { abilityModifier } from "../../engine/abilities";

/** Le sei caratteristiche, nell'ordine usato ovunque nell'app. */
export const ABILITY_ORDER = ["str", "dex", "con", "int", "wis", "cha"] as const;

/** Nomi delle caratteristiche come appaiono nell'HTML di Benefici.html → chiave inglese. */
export const ABILITY_NAME_TO_KEY: Record<string, string> = {
  Forza: "str",
  Destrezza: "dex",
  Costituzione: "con",
  Intelligenza: "int",
  Saggezza: "wis",
  Carisma: "cha",
};

/** Scelta dei benefici di caratteristica per G.V.: uno per ogni punto bonus di ogni caratteristica. */
export function AbilityBenefitStep() {
  const ch = character.value;
  const c = content.value;
  if (!c || !ch || ch.system !== "gv10") return null;

  const sel = ch.selections ?? {};

  const initialOpen = new Set<string>();
  for (const a of ABILITY_ORDER) {
    if (Math.max(0, abilityModifier(ch.abilityBase[a] ?? 10)) > 0) initialOpen.add(a);
  }
  const [openAbilities, setOpenAbilities] = useState<Set<string>>(initialOpen);

  const setSelection = (key: string, ids: string[], addFeat: string | null, removeFeat: string | null) => {
    updateCharacter((d) => {
      d.selections = { ...d.selections, [key]: ids };
      if (addFeat && !d.feats.includes(addFeat)) d.feats = [...d.feats, addFeat];
      if (removeFeat) d.feats = d.feats.filter((f) => f !== removeFeat);
    });
  };

  // Benefici di caratteristica dal pack gv10 (pannello "Caratteristiche" di Benefici.html).
  const benefitEntries = [...c.index.values()]
    .filter(
      (e) =>
        e.kind === "feat" &&
        e.id.startsWith("gv10:") &&
        (e.data as { category?: string; panel?: string }).category === "benefit" &&
        (e.data as { panel?: string }).panel === "Caratteristiche",
    )
    .sort((a, b) => c.name(a.id).localeCompare(c.name(b.id)));

  // Raggruppa per caratteristica richiesta (data.caratteristiche).
  // Un beneficio con più caratteristiche (es. Cavalcare: Forza+Destrezza) appare in entrambe le liste.
  const byAbility = new Map<string, Entry[]>();
  for (const e of benefitEntries) {
    const chars = (e.data as { caratteristiche?: string[] }).caratteristiche ?? [];
    for (const char of chars) {
      const key = ABILITY_NAME_TO_KEY[char] ?? char.toLowerCase();
      const list = byAbility.get(key) ?? [];
      list.push(e);
      byAbility.set(key, list);
    }
  }

  // Tutti i feat già assegnati a una caratteristica (con la caratteristica effettiva).
  const featToAbility = new Map<string, string>();
  for (const a of ABILITY_ORDER) {
    for (const id of (sel[`ability-benefit:${a}`] as string[] | undefined) ?? []) {
      featToAbility.set(id, a);
    }
  }

  return (
    <fieldset class="ability-benefit-step">
      <legend>{ui("build.abilityBenefits")}</legend>
      <p class="muted">{ui("build.hint.abilityBenefits")}</p>
      {ABILITY_ORDER.map((ability) => {
        const bonus = Math.max(0, abilityModifier(ch.abilityBase[ability] ?? 10));
        const entries = byAbility.get(ability) ?? [];
        const key = `ability-benefit:${ability}`;
        const chosen = new Set<string>((sel[key] as string[] | undefined) ?? []);
        const canPick = chosen.size < bonus;
        const abilityName = c.name(`${ch.ruleset}:ability/${ability}`);
        const isOpen = openAbilities.has(ability);

        return (
          <details
            key={ability}
            class="ability-group"
            open={isOpen}
            onToggle={(e: Event) => {
              const next = new Set<string>(openAbilities);
              const target = e.target as HTMLDetailsElement;
              if (target.open) next.add(ability);
              else next.delete(ability);
              setOpenAbilities(next);
            }}
          >
            <summary>
              {abilityName}
              <span class="muted"> ({chosen.size}/{bonus})</span>
            </summary>
            {bonus === 0 && (
              <p class="muted">{ui("build.abilityBenefitNone", { ability: abilityName })}</p>
            )}
            <ul class="pick-list">
              {entries.map((e) => {
                const chars = (e.data as { caratteristiche?: string[] }).caratteristiche ?? [];
                const on = chosen.has(e.id);
                const takenElsewhere = featToAbility.has(e.id) && featToAbility.get(e.id) !== ability;
                const disabled = !on && (!canPick || takenElsewhere);
                return (
                  <li key={e.id} class={on ? "on" : takenElsewhere ? "taken" : ""}>
                    <label>
                      <input
                        type="checkbox"
                        checked={on}
                        disabled={disabled}
                        onChange={() => {
                          if (on) {
                            const next = new Set<string>(chosen);
                            next.delete(e.id);
                            setSelection(key, Array.from(next), null, e.id);
                          } else if (takenElsewhere) {
                            // Già preso in un'altra caratteristica: non si può riassegnare da qui.
                            return;
                          } else {
                            const next = new Set<string>(chosen);
                            next.add(e.id);
                            setSelection(key, Array.from(next), e.id, null);
                          }
                        }}
                      />
                      {c.name(e.id)}
                      {chars.length > 1 && (
                        <small class="muted"> ({chars.join(" / ")})</small>
                      )}
                    </label>
                  </li>
                );
              })}
            </ul>
          </details>
        );
      })}
    </fieldset>
  );
}
