import { character, content, updateCharacter } from "../../app/store";
import { ui } from "../../i18n/ui";

/** Scelta competenze armi/armature/strumenti per G.V. (scheda propria, non dentro la classe). */
export function ProficiencyStep() {
  const ch = character.value;
  const c = content.value;
  if (!c || !ch || ch.system !== "gv10") return null;

  const clsId = ch.classes[0]?.classId;
  const entry = clsId ? c.index.get(clsId) : undefined;
  const prof = (entry?.data as { proficiency?: ProficiencyRule } | undefined)?.proficiency;
  const wpGroups = prof?.weaponGroups ?? 0;
  const wpSingles = prof?.weaponSingles ?? 0;
  const apSingles = prof?.armorSingles ?? 0;
  const toolsN = prof?.tools ?? 0;
  const allSimple = prof?.allSimpleWeapons === true;

  const sel = ch.selections ?? {};
  const wpSel = new Set<string>((sel["proficiency:weapon"] as string[] | undefined) ?? []);
  const apSel = new Set<string>((sel["proficiency:armor"] as string[] | undefined) ?? []);
  const toolSel = new Set<string>((sel["proficiency:tool"] as string[] | undefined) ?? []);

  const setSel = (key: string, ids: string[]) => {
    updateCharacter((d) => {
      d.selections = { ...d.selections, [key]: ids };
    });
  };

  // Dati dal pack gv10, ordinati per gruppo poi nome.
  const weaponEntries = [...c.index.values()]
    .filter((e) => e.kind === "item" && e.id.startsWith("gv10:") && e.data.weapon)
    .sort((a, b) => {
      const wa = (a.data as { weapon?: { group?: string } }).weapon!;
      const wb = (b.data as { weapon?: { group?: string } }).weapon!;
      const ga = wa.group ?? "";
      const gb = wb.group ?? "";
      if (ga !== gb) return ga.localeCompare(gb);
      return c.name(a.id).localeCompare(c.name(b.id));
    });

  const armorEntries = [...c.index.values()]
    .filter((e) => e.kind === "item" && e.id.startsWith("gv10:") && e.data.armor)
    .sort((a, b) => {
      const aa = (a.data as { armor?: { group?: string } }).armor!;
      const ab = (b.data as { armor?: { group?: string } }).armor!;
      const ga = aa.group ?? "";
      const gb = ab.group ?? "";
      if (ga !== gb) return ga.localeCompare(gb);
      return c.name(a.id).localeCompare(c.name(b.id));
    });

  const toolEntries = [...c.index.values()]
    .filter((e) => e.kind === "item" && e.id.startsWith("gv10:") && e.data.category === "gear" && e.data.group === "Strumenti")
    .sort((a, b) => c.name(a.id).localeCompare(c.name(b.id)));

  const wpCount = wpSel.size;
  const apCount = apSel.size;
  const toolCount = toolSel.size;
  const canPickTool = toolsN > 0 && toolCount < toolsN;

  const limitWp = allSimple ? 99 : Math.max(wpGroups, wpSingles);

  return (
    <fieldset class="proficiency-step">
      <legend>{ui("build.proficiency")}</legend>

      {/* Armi per gruppo (guerriero: 3 gruppi a scelta) */}
      {wpGroups > 0 && (
        <section>
          <h4>
            {ui("build.proficiencyWeaponGroups")}
            <span class="muted"> ({wpCount}/{wpGroups})</span>
          </h4>
          <ul class="pick-list">
            {groupOptions(weaponEntries).map((g) => {
              const on = wpSel.has(g);
              return (
                <li key={g} class={on ? "on" : ""}>
                  <label>
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={!on && wpCount >= wpGroups}
                      onChange={() => {
                        const next = new Set<string>(wpSel);
                        if (on) next.delete(g);
                        else next.add(g);
                        setSel("proficiency:weapon", Array.from(next));
                      }}
                    />
                    {g}
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Armi singole (mago: 1 arma; sacerdote: 2 armi) */}
      {wpSingles > 0 && (
        <section>
          <h4>
            {ui("build.proficiencyWeaponSingles")}
            <span class="muted"> ({wpCount}/{limitWp})</span>
          </h4>
          <table class="prof-table">
            <thead>
              <tr>
                <th>{ui("table.pick")}</th>
                <th>{ui("table.name")}</th>
                <th>{ui("table.group")}</th>
                <th>{ui("table.txc")}</th>
                <th>{ui("table.dmg1")}</th>
                <th>{ui("table.dmg3")}</th>
                <th>{ui("table.dmg6")}</th>
                <th>{ui("table.dmg9")}</th>
                <th>{ui("table.exotic")}</th>
                <th>{ui("table.notes")}</th>
              </tr>
            </thead>
            <tbody>
              {weaponEntries.map((e) => {
                const w = (e.data as { weapon?: ProfWeapon }).weapon!;
                const on = wpSel.has(e.id);
                const canPick = allSimple ? wpCount < 99 : wpCount < limitWp;
                return (
                  <tr key={e.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={on}
                        disabled={!on && !canPick}
                        onChange={() => {
                          const next = new Set<string>(wpSel);
                          if (on) next.delete(e.id);
                          else next.add(e.id);
                          setSel("proficiency:weapon", Array.from(next));
                        }}
                      />
                    </td>
                    <td>{c.name(e.id)}</td>
                    <td>{w.group}</td>
                    <td>{w.txc}</td>
                    <td>{w.dmg1}</td>
                    <td>{w.dmg3}</td>
                    <td>{w.dmg6}</td>
                    <td>{w.dmg9}</td>
                    <td>{w.exotic ? ui("proficiency.exotic") : ""}</td>
                    <td>{w.note}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      {allSimple && (
        <p class="muted">{ui("proficiency.allSimpleWeapons")}</p>
      )}

      {/* Armature singole (tabella con bonus/malus) */}
      {apSingles > 0 && (
        <section>
          <h4>
            {ui("build.proficiencyArmors")}
            <span class="muted"> ({apCount}/{apSingles})</span>
          </h4>
          <table class="prof-table">
            <thead>
              <tr>
                <th>{ui("table.pick")}</th>
                <th>{ui("table.name")}</th>
                <th>{ui("table.exotic")}</th>
                <th>{ui("table.group")}</th>
                <th>{ui("table.ca")}</th>
                <th>{ui("table.rd")}</th>
                <th>{ui("table.dr")}</th>
                <th>{ui("table.movement")}</th>
                <th>{ui("table.abilities")}</th>
                <th>{ui("table.powers")}</th>
              </tr>
            </thead>
            <tbody>
              {armorEntries.map((e) => {
                const a = (e.data as { armor?: ProfArmor }).armor!;
                const on = apSel.has(e.id);
                const limit = apCount < apSingles;
                return (
                  <tr key={e.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={on}
                        disabled={!on && !limit}
                        onChange={() => {
                          const next = new Set<string>(apSel);
                          if (on) next.delete(e.id);
                          else next.add(e.id);
                          setSel("proficiency:armor", Array.from(next));
                        }}
                      />
                    </td>
                    <td>{c.name(e.id)}</td>
                    <td>{a.exotic ? ui("proficiency.exotic") : ""}</td>
                    <td>{a.group}</td>
                    <td>{a.ca}</td>
                    <td>{a.rd}</td>
                    <td>{a.dr}</td>
                    <td>{a.movement}</td>
                    <td>{a.abilities}</td>
                    <td>{a.powers}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      {/* Strumenti */}
      {toolsN > 0 && (
        <section>
          <h4>
            {ui("build.proficiencyTools")}
            <span class="muted"> ({toolCount}/{toolsN})</span>
          </h4>
          <ul class="pick-list">
            {toolEntries.map((e) => {
              const on = toolSel.has(e.id);
              return (
                <li key={e.id} class={on ? "on" : ""}>
                  <label>
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={!on && !canPickTool}
                      onChange={() => {
                        const next = new Set<string>(toolSel);
                        if (on) next.delete(e.id);
                        else next.add(e.id);
                        setSel("proficiency:tool", Array.from(next));
                      }}
                    />
                    {c.name(e.id)}
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </fieldset>
  );
}

function groupOptions(entries: Array<{ data: { weapon?: { group?: string } } }>): string[] {
  return Array.from(
    new Set(entries.map((e) => (e.data.weapon?.group ?? "")).filter(Boolean)),
  ).sort();
}

interface ProfWeapon {
  group: string;
  txc: number;
  dmg1: string;
  dmg3: string;
  dmg6: string;
  dmg9: string;
  exotic: boolean;
  note: string;
}

interface ProfArmor {
  group: string;
  ca: number;
  rd: number;
  dr: number;
  movement: number;
  abilities: number;
  powers: number;
  exotic: boolean;
}

interface ProficiencyRule {
  weaponGroups: number;
  weaponSingles: number;
  armorSingles: number;
  tools: number;
  allSimpleWeapons: boolean;
}
