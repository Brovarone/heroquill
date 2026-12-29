import { character, content, updateCharacter } from "../../app/store";
import { ui } from "../../i18n/ui";

/** Scelta competenze armi/armature/strumenti per G.V. (scheda propria, non dentro la classe). */
export function ProficiencyStep() {
  const ch = character.value;
  const c = content.value;
  if (!c || !ch || ch.system !== "gv10") return null;

  // Solo la classe iniziale: la prima scelta fatta nel passo "Class" precedente.
  // Le classi aggiunte dopo (multiclasse/level-up) non aggiungono competenze qui.
  const initialClassId = ch.classes[0]?.classId;
  const entry = initialClassId ? c.index.get(initialClassId) : undefined;
  const prof = (entry?.data as { proficiency?: ProficiencyRule } | undefined)?.proficiency;
  const wpGroups = prof?.weaponGroups ?? 0;
  const wpSingles = prof?.weaponSingles ?? 0;
  const apSingles = prof?.armorSingles ?? 0;
  const toolsN = prof?.tools ?? 0;
  // G.V. mago: 1 scelta totale tra un'arma semplice e uno strumento, non una per sezione.
  const wpOrTool = prof?.weaponOrTool ?? 0;
  const allSimple = prof?.allSimpleWeapons === true;

  const sel = ch.selections ?? {};
  const wpSel = new Set<string>((sel["proficiency:weapon"] as string[] | undefined) ?? []);
  const apSel = new Set<string>((sel["proficiency:armor"] as string[] | undefined) ?? []);
  const toolSel = new Set<string>((sel["proficiency:tool"] as string[] | undefined) ?? []);
  // Benefici "Addestramento in ..." posseduti: ognuno concede 1 scelta nella sua tabella,
  // salvata sotto benefit:* così non consuma il budget di classe (es. mago arma-o-strumento).
  const benefitWpSel = new Set<string>((sel["benefit:weapon"] as string[] | undefined) ?? []);
  const benefitApSel = new Set<string>((sel["benefit:armor"] as string[] | undefined) ?? []);
  const benefitToolSel = new Set<string>((sel["benefit:tool"] as string[] | undefined) ?? []);
  const benefitN = (id: string) => ch.feats.filter((f) => f === id).length;
  const wpBenefitN = benefitN("gv10:feat/addestramento-in-un-arma");
  const apBenefitN = benefitN("gv10:feat/addestramento-in-un-armatura");
  const toolBenefitN = benefitN("gv10:feat/addestramento-in-uno-strumento");
  // Le armi/armature esotiche richiedono il talento dedicato (o Conoscenze esotiche: tutte).
  const knowsExotic = benefitN("gv10:feat/conoscenze-esotiche") > 0;
  const canExoticWeapon = knowsExotic || benefitN("gv10:feat/addestramento-in-un-arma-esotica") > 0;
  const canExoticArmor =
    knowsExotic || benefitN("gv10:feat/addestramento-in-un-armatura-esotica") > 0;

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
  const sharedCount = wpCount + toolCount;
  const canPickTool =
    wpOrTool > 0 ? sharedCount < wpOrTool : toolsN > 0 && toolCount < toolsN;

  const limitWp = allSimple ? 99 : Math.max(wpGroups, wpSingles);
  // Con budget condiviso la tabella mostra solo le armi semplici (più un'eventuale scelta legacy già fatta);
  // le esotiche si mostrano solo con il talento dedicato (o già scelte in precedenza).
  const singleWeaponEntries = weaponEntries.filter((e) => {
    const w = (e.data as { weapon?: { simple?: boolean; exotic?: boolean } }).weapon;
    if (w?.exotic === true && !canExoticWeapon && !wpSel.has(e.id)) return false;
    return wpOrTool === 0 || w?.simple === true || wpSel.has(e.id);
  });
  // Stesso filtro esotici per la tabella armature di classe.
  const classArmorEntries = armorEntries.filter(
    (e) =>
      (e.data as { armor?: { exotic?: boolean } }).armor?.exotic !== true ||
      canExoticArmor ||
      apSel.has(e.id),
  );
  // I benefici di addestramento scelgono tra armi/armature non esotiche
  // e non già possedute come competenza di classe (non si raddoppia).
  // Per le armi si escludono anche le armi singole di un gruppo già scelto (es. "Asce").
  const benefitWeaponEntries = weaponEntries.filter((e) => {
    const w = (e.data as { weapon?: { exotic?: boolean; group?: string } }).weapon;
    if (w?.exotic === true) return false;
    if (wpSel.has(e.id)) return false;
    if (w?.group && wpSel.has(w.group)) return false;
    return true;
  });
  const benefitArmorEntries = armorEntries.filter(
    (e) =>
      (e.data as { armor?: { exotic?: boolean } }).armor?.exotic !== true &&
      !apSel.has(e.id),
  );
  const benefitToolEntries = toolEntries.filter((e) => !toolSel.has(e.id));

  return (
    <>
      <fieldset class="proficiency-step">
      <legend>{ui("build.proficiency")}</legend>
      {initialClassId && (
        <h3 class="cls-title">{c.name(initialClassId) ?? initialClassId}</h3>
      )}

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

      {/* Armi singole (mago: 1 arma semplice o 1 strumento; sacerdote: 2 armi) */}
      {(wpSingles > 0 || wpOrTool > 0) && (
        <section>
          <h4>
            {wpOrTool > 0
              ? ui("build.proficiencyWeaponOrTool")
              : ui("build.proficiencyWeaponSingles")}
            <span class="muted">
              {" "}
              ({wpOrTool > 0 ? sharedCount : wpCount}/{wpOrTool > 0 ? wpOrTool : limitWp})
            </span>
          </h4>
          <div class="prof-table-wrap"><table class="prof-table">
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
              {singleWeaponEntries.map((e) => {
                const w = (e.data as { weapon?: ProfWeapon }).weapon!;
                const on = wpSel.has(e.id);
                const canPick =
                  wpOrTool > 0
                    ? sharedCount < wpOrTool
                    : allSimple
                      ? wpCount < 99
                      : wpCount < limitWp;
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
          </table></div>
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
          <div class="prof-table-wrap"><table class="prof-table">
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
              {classArmorEntries.map((e) => {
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
          </table></div>
        </section>
      )}

      {/* Strumenti: stessa tabella delle armi (flag, poi nome). Con budget condiviso
          il contatore sta solo nell'intestazione armi: 1 scelta in tutto, non 1 e 1. */}
      {(toolsN > 0 || wpOrTool > 0) && (
        <section>
          <h4>
            {ui("build.proficiencyTools")}
            {wpOrTool === 0 && (
              <span class="muted"> ({toolCount}/{toolsN})</span>
            )}
          </h4>
          <div class="prof-table-wrap"><table class="prof-table">
            <thead>
              <tr>
                <th>{ui("table.pick")}</th>
                <th>{ui("table.name")}</th>
                <th>{ui("table.group")}</th>
                <th>{ui("table.notes")}</th>
              </tr>
            </thead>
            <tbody>
              {toolEntries.map((e) => {
                const on = toolSel.has(e.id);
                return (
                  <tr key={e.id}>
                    <td>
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
                    </td>
                    <td>{c.name(e.id)}</td>
                    <td>{(e.data as { group?: string }).group}</td>
                    <td>{c.text(e.id, "desc") ?? ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        </section>
      )}
    </fieldset>

    <fieldset class="proficiency-step proficiency-step-benefits">
      <legend>Competenze dai talenti (feat)</legend>
      <h3 class="cls-title" style={{ paddingTop: "8px" }}>Competenze da talenti e benefici</h3>

      {/* Beneficio addestramento in un'arma: 1 arma non esotica a scelta */}
      {wpBenefitN > 0 && (
        <section>
          <h4>
            {c.name("gv10:feat/addestramento-in-un-arma")}
            <span class="muted">
              {" "}
              ({benefitWpSel.size}/{wpBenefitN})
            </span>
          </h4>
          <div class="prof-table-wrap"><table class="prof-table">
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
                <th>{ui("table.notes")}</th>
              </tr>
            </thead>
            <tbody>
              {benefitWeaponEntries.map((e) => {
                const w = (e.data as { weapon?: ProfWeapon }).weapon!;
                const on = benefitWpSel.has(e.id);
                return (
                  <tr key={e.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={on}
                        disabled={!on && benefitWpSel.size >= wpBenefitN}
                        onChange={() => {
                          const next = new Set<string>(benefitWpSel);
                          if (on) next.delete(e.id);
                          else next.add(e.id);
                          setSel("benefit:weapon", Array.from(next));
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
                    <td>{w.note}</td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        </section>
      )}

      {/* Beneficio addestramento in un'armatura: 1 armatura non esotica a scelta */}
      {apBenefitN > 0 && (
        <section>
          <h4>
            {c.name("gv10:feat/addestramento-in-un-armatura")}
            <span class="muted">
              {" "}
              ({benefitApSel.size}/{apBenefitN})
            </span>
          </h4>
          <div class="prof-table-wrap"><table class="prof-table">
            <thead>
              <tr>
                <th>{ui("table.pick")}</th>
                <th>{ui("table.name")}</th>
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
              {benefitArmorEntries.map((e) => {
                const a = (e.data as { armor?: ProfArmor }).armor!;
                const on = benefitApSel.has(e.id);
                return (
                  <tr key={e.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={on}
                        disabled={!on && benefitApSel.size >= apBenefitN}
                        onChange={() => {
                          const next = new Set<string>(benefitApSel);
                          if (on) next.delete(e.id);
                          else next.add(e.id);
                          setSel("benefit:armor", Array.from(next));
                        }}
                      />
                    </td>
                    <td>{c.name(e.id)}</td>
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
          </table></div>
        </section>
      )}

      {/* Beneficio addestramento in uno strumento: 1 strumento a scelta */}
      {toolBenefitN > 0 && (
        <section>
          <h4>
            {c.name("gv10:feat/addestramento-in-uno-strumento")}
            <span class="muted">
              {" "}
              ({benefitToolSel.size}/{toolBenefitN})
            </span>
          </h4>
          <div class="prof-table-wrap"><table class="prof-table">
            <thead>
              <tr>
                <th>{ui("table.pick")}</th>
                <th>{ui("table.name")}</th>
                <th>{ui("table.group")}</th>
                <th>{ui("table.notes")}</th>
              </tr>
            </thead>
            <tbody>
              {benefitToolEntries.map((e) => {
                const on = benefitToolSel.has(e.id);
                return (
                  <tr key={e.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={on}
                        disabled={!on && benefitToolSel.size >= toolBenefitN}
                        onChange={() => {
                          const next = new Set<string>(benefitToolSel);
                          if (on) next.delete(e.id);
                          else next.add(e.id);
                          setSel("benefit:tool", Array.from(next));
                        }}
                      />
                    </td>
                    <td>{c.name(e.id)}</td>
                    <td>{(e.data as { group?: string }).group}</td>
                    <td>{c.text(e.id, "desc") ?? ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        </section>
      )}
    </fieldset>
    </>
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
  /** Scelte totali tra armi semplici e strumenti (es. mago G.V.: 1 in tutto). */
  weaponOrTool?: number;
  allSimpleWeapons: boolean;
}
