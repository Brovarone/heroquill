import type { VNode } from "preact";
import { content } from "../../app/store";
import { type FeatSort } from "../../app/printSettings";
import { activationOf, breathWeaponOf } from "../../engine/actions";
import { resourcesByEntry } from "../../engine/resources";
import { type UiKey, ui } from "../../i18n/ui";
import { distance } from "../../i18n/units";
import { SourceTag } from "../SourceTag";
import { recoveryLabel, resourceLabel } from "../play/ResourceControl";
import { featureValueLabel } from "../sheet/parts";
import { BlankFeatures } from "./BlankPages";
import { type FlowBlock, FlowPages } from "./FlowPages";
import { SpilledPanels } from "./FrontMore";
import { blank, printedCharacter, printedSheet } from "./printSource";

/** CSS inline minimo per la griglia a 2 colonne dentro ogni riga */
const rowStyle = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: "0.75rem 1.25rem",
  alignItems: "start",
  marginBottom: "0.5rem",
  breakInside: "avoid" as const,
};

/** Crea il contenuto di una singola cella (articolo) per un privilegio/talento */
function featureNode(title: VNode, paragraphs: string[], extra: VNode[]): VNode {
  return (
    <article>
      {title}
      {paragraphs.map((p, i) => (
        <p key={`${i}-${p.slice(0, 12)}`}>{p}</p>
      ))}
      {extra}
    </article>
  );
}

/** Raggruppa una lista di nodi in righe da 2 colonne (sx / dx) come FlowBlock */
function pairBlocks(prefix: string, items: { key: string; node: VNode }[]): FlowBlock[] {
  const rows: FlowBlock[] = [];
  for (let i = 0; i < items.length; i += 2) {
    const left = items[i];
    const right = items[i + 1];
    rows.push({
      key: `${prefix}:row-${i / 2}`,
      node: (
        <div class="gv-feature-row" style={rowStyle}>
          <div>{left!.node}</div>
          <div>{right ? right.node : null}</div>
        </div>
      ),
    });
  }
  return rows;
}

/** The full text of species traits and class features, flowing over as many pages as needed. */
export function FeatureTextGV({ sort }: { sort: FeatSort }) {
  const c = content.value;
  const s = printedSheet.value;
  if (blank.value) return <BlankFeatures />;
  const ids = s
    ? [...s.traits, ...s.features, ...s.feats].filter((id) => !s.hiddenFeatures.includes(id))
    : [];

  const masteries = new Map<string, string[]>();
  for (const weapon of s?.weaponMasteries ?? []) {
    const property = (c?.index.get(weapon)?.data as { weapon?: { mastery?: string } } | undefined)
      ?.weapon?.mastery;
    if (property) masteries.set(property, [...(masteries.get(property) ?? []), weapon]);
  }
  if (!c || !s || (ids.length === 0 && masteries.size === 0)) return null;

  const byEntry = resourcesByEntry(s.resources);
  const breath = breathWeaponOf(s, c.index);
  const ruleset = printedCharacter.value.ruleset;

  // I privilegi e i tratti, divisi per categoria in quest'ordine: talenti, benefici, stile, discipline.
  const groupOf = (id: string): "talenti" | "benefici" | "stile" | "discipline" => {
    const category = c.index.get(id)?.data?.category as string | undefined;
    switch (category) {
      case "benefit":
        return "benefici";
      case "style":
        return "stile";
      case "discipline":
        return "discipline";
      default:
        return "talenti";
    }
  };

  const groups: readonly ("talenti" | "benefici" | "stile" | "discipline")[] = [
    "talenti",
    "benefici",
    "stile",
    "discipline",
  ];
  const byGroup = new Map<(typeof groups)[number], string[]>();
  for (const g of groups) byGroup.set(g, []);
  for (const id of ids) byGroup.get(groupOf(id))!.push(id);

  const itemFor = (id: string): { key: string; node: VNode } => {
    const activation = activationOf(c.index.get(id));
    const counters = byEntry.get(id) ?? [];
    const extra: VNode[] = [];
    if (s.featureValues[id])
      extra.push(
        <p class="feature-values" key="values">
          {s.featureValues[id].map(featureValueLabel).join(" · ")}
        </p>,
      );
    if (id === "srd51:trait/breath-weapon" && breath)
      extra.push(
        <p class="feature-values" key="breath">
          {[
            ui("play.spellSave", {
              dc: breath.dc,
              ability: c.name(`${ruleset}:ability/${breath.save}`),
            }),
            `${ui(`spells.area.${breath.area.type}` as UiKey)} ${distance(breath.area.size)}`,
            `${breath.dice} ${ui(`hb.o.${breath.damageType}` as UiKey).toLowerCase()}`,
          ].join(" · ")}
        </p>,
      );
    if (counters.length > 0)
      extra.push(
        <p class="feature-values" key="uses">
          {counters.map((r) => `${resourceLabel(r)}: ${r.max} (${recoveryLabel(r)})`).join(" · ")}
        </p>,
      );
    // Categoria e livello del talento, solo per i feat (es. [generale], [razza], [ranger 1]).
    // Escludi i benefici (category === "benefit"); quelli non mostrano l'etichetta.
    const entry = c.index.get(id);
    const kind = entry?.data?.category ?? "";
    const isBenefit = kind === "benefit";
    let catLevelNode = null;
    if (!isBenefit) {
      let catBrief = "";
      switch (kind) {
        case "general": catBrief = "generale"; break;
        case "race": {
          const raceId = entry?.data?.race as string | undefined;
          catBrief = raceId ? c.name(raceId) ?? raceId.split("/").pop() ?? "razza" : "razza";
          break;
        }
        case "class": {
          const classId = entry?.data?.class as string | undefined;
          catBrief = classId ? c.name(classId) ?? classId.split("/").pop() ?? "classe" : "classe";
          break;
        }
        case "style":   catBrief = "stile";    break;
        case "discipline": catBrief = "disciplina"; break;
        case "domain":  catBrief = "dominio";  break;
        case "origin":  catBrief = "origine";    break;
        default:        catBrief = kind as string;
      }
      const lvl = entry?.data?.minLevel ?? entry?.data?.level ?? entry?.data?.minClassLevel ?? undefined;
      const lvlBrief = lvl !== undefined ? ` ${lvl}` : "";
      catLevelNode = catBrief ? <span class="p-tag">{catBrief} {lvlBrief}</span> : null;
    }
    const title = (
      <h3>
        {c.name(id)}
        <SourceTag id={id} />
        {activation && <span class="p-tag">{ui(`feature.activation.${activation}` as UiKey)}</span>}
        {catLevelNode}
      </h3>
    );
    return {
      key: id,
      node: featureNode(title, c.text(id, "desc")?.split("\n\n") ?? [], extra),
    };
  };

  /** Chiave di ordinamento di un talento: livello, classe e nome. */
  const sortKey = (id: string) => {
    const entry = c.index.get(id);
    const kind = entry?.data?.category ?? "";
    const lvl =
      (entry?.data?.minLevel ??
        entry?.data?.level ??
        entry?.data?.minClassLevel ??
        0) as number;
    let classKey = "";
    if (kind === "class") {
      const classId = entry?.data?.class as string | undefined;
      if (classId) classKey = c.name(classId);
    }
    return { lvl, classKey, name: c.name(id) };
  };

  /** Ordina i talenti: livello-classe, classe-livello o alfabetico. */
  const sortTalents = (ids: string[]): string[] =>
    [...ids].sort((a, b) => {
      const ka = sortKey(a);
      const kb = sortKey(b);
      if (sort === "alpha") return ka.name.localeCompare(kb.name);
      if (sort === "classLevel") {
        if (ka.classKey !== kb.classKey) return ka.classKey.localeCompare(kb.classKey);
        if (ka.lvl !== kb.lvl) return ka.lvl - kb.lvl;
      } else {
        // levelClass: livello, poi classe, poi nome
        if (ka.lvl !== kb.lvl) return ka.lvl - kb.lvl;
        if (ka.classKey !== kb.classKey) return ka.classKey.localeCompare(kb.classKey);
      }
      return ka.name.localeCompare(kb.name);
    });

  /** Un beneficio è "di caratteristica" se l'entry ha il campo `caratteristiche`. */
  const isAbilityBenefit = (id: string) => {
    const caratteristiche = c.index.get(id)?.data?.caratteristiche;
    return Array.isArray(caratteristiche) && caratteristiche.length > 0;
  };

  /** Ordina i benefici in modo fisso: generali, poi di caratteristica, poi alfabetico. */
  const sortBenefits = (ids: string[]): string[] =>
    [...ids].sort((a, b) => {
      const aa = isAbilityBenefit(a) ? 1 : 0;
      const bb = isAbilityBenefit(b) ? 1 : 0;
      if (aa !== bb) return aa - bb;
      return c.name(a).localeCompare(c.name(b));
    });

  const blocks: FlowBlock[] = [];
  const groupLabel: Record<string, string> = {
    talenti: ui("choice.kind.feat"),
    benefici: ui("gv10.cat.benefit"),
    stile: ui("gv10.cat.style"),
    discipline: ui("gv10.cat.discipline"),
  };

  for (const g of groups) {
    let groupIds = byGroup.get(g)!;
    if (groupIds.length === 0) continue;

    // I talenti seguono la scelta dell'utente (livello-classe, classe-livello, alfabetico);
    // i benefici sono ordinati in modo fisso: generali, poi di caratteristica, poi alfabetico.
    if (g === "talenti") groupIds = sortTalents(groupIds);
    else if (g === "benefici") groupIds = sortBenefits(groupIds);

    // Intestazione di gruppo: occupa la cella sinistra, destra vuota (nuova riga garantita)
    blocks.push({
      key: `section:${g}`,
      keep: true,
      node: (
        <div class="gv-feature-row gv-feature-section" style={rowStyle}>
          <div>
            <h2>{groupLabel[g]}</h2>
          </div>
          <div />
        </div>
      ),
    });

    // Righe a 2 colonne (sx / dx) per gli elementi del gruppo
    const items = groupIds.map(itemFor);
    blocks.push(...pairBlocks(g, items));
  }

  if (masteries.size > 0) {
    const masteryItems: { key: string; node: VNode }[] = [];
    for (const [property, weapons] of masteries) {
      const title = (
        <h3>
          {c.name(property)}
          <span class="p-tag">{ui("choice.kind.mastery")}</span>
        </h3>
      );
      masteryItems.push({
        key: `mastery:${property}`,
        node: featureNode(
          title,
          [c.text(property, "desc") ?? ""],
          [
            <p class="feature-values" key="weapons">
              {weapons.map((w) => c.name(w)).join(" · ")}
            </p>,
          ],
        ),
      });
    }
    blocks.push(...pairBlocks("masteries", masteryItems));
  }

  return (
    <FlowPages columns={1}
      class="p-features gv-features-grid"
      head={
        <>
          <h2 class="p-title">{ui("gv10.print.page.features")}</h2>
          <SpilledPanels />
        </>
      }
      blocks={blocks}
    />
  );
}
