import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { character, content, sheet, updateCharacter } from "../../app/store";
import {
  PURCHASE_CATEGORIES,
  type PurchaseCategory,
  SLOT_COST,
  SPELL_COST,
  levelInType,
  maxSlotLevel,
  purchaseOfCategory,
} from "../../data/gv10";
import type { Entry } from "../../data/schema";
import { adjustSlot } from "../../engine/gv10/allocation";
import { emptyPointBuy } from "../../engine/gv10/pointBuy";
import {
  type Offer,
  buyFeat,
  featOffer,
  refundFeat,
} from "../../engine/gv10/purchase";
import { classLevelInputs } from "../../engine/gv10/sheet";
import { AbilityBenefitRow } from "./AbilityBenefitRow";
import { ABILITY_NAME_TO_KEY } from "./AbilityBenefitStep";
import { offeredIn } from "../../engine/rulesets";
import { ui } from "../../i18n/ui";
import "../gv10.css";
import { DefensesAttacksPanel } from "../sheet/DefensesAttacksPanel";

/** Why something cannot be taken, in words; nothing when it can. */
function reason(o: Offer): string {
  if (o.state === "budget") return ui("gv10.noPL");
  if (o.state !== "level") return "";
  const inClass = o.needs.inClass;
  if (inClass !== undefined || o.needs.total === undefined)
    return ui("gv10.needsClassLevel", { n: inClass ?? 1 });
  return ui("gv10.needsLevel", { n: o.needs.total });
}

/** One thing that can be taken with Level Points: its name and cost, and the button to take it or give it back. */
function OfferRow({
  name,
  level,
  detail,
  offer,
  onBuy,
  onRefund,
  extra,
  refundable,
  abilityKey,
}: {
  name: string;
  /** Livello richiesto, mostrato nel titolo. */
  level?: number;
  detail?: string;
  offer: Offer;
  onBuy: () => void;
  onRefund: () => void;
  extra?: ComponentChildren;
  /** I benefici di caratteristica presi al livello 0 non si possono restituire. */
  refundable?: boolean;
  /** Chiave della caratteristica (str/dex/...) per mostrare il chip della caratteristica invece del costo. */
  abilityKey?: string;
}) {
  const why = reason(offer);
  const meta = [detail, why].filter(Boolean).join(" · ");
  const nameText =
    level !== undefined ? `${name} · ${ui("gv10.slotLevel", { n: level })}` : name;
  const owned = offer.state === "owned";
  const abilityBadge =
    owned && abilityKey ? (
      <span
        class="gv-ability-badge"
        data-ability={abilityKey}
        aria-hidden="true"
      >
        {ABILITY_SHORT[abilityKey]}
      </span>
    ) : (
      offer.cost != null ? (
        <span class={`gv-cost-badge${owned ? " on" : ""}`} aria-hidden="true">
          {ui("gv10.cost", { n: offer.cost })}
        </span>
      ) : null
    );
  return (
    <li class="gv-item" data-state={offer.state}>
      <span>
        <span class="gv-name">{nameText}</span>
        <span class="gv-meta">{meta}</span>
      </span>
      <span class="gv-actions">
        {abilityBadge}
        {extra}
        {offer.state === "owned" ? (
          refundable !== false ? (
            // Giving something back is never blocked, even when no points are left.
            <button type="button" class="secondary" onClick={onRefund}>
              {ui("gv10.refund")}
            </button>
          ) : null
        ) : (
          <button type="button" disabled={offer.state !== "available"} onClick={onBuy}>
            {ui("gv10.buy")}
          </button>
        )}
      </span>
    </li>
  );
}

/** Sigle italiane delle caratteristiche, per il chip dei benefici di caratteristica. */
const ABILITY_SHORT: Record<string, string> = {
  str: "FOR",
  dex: "DES",
  con: "COS",
  int: "INT",
  wis: "SAG",
  cha: "CAR",
};

/** I domini sacerdotali. Ogni dominio ha livelli da 1 a 10. */
export const DOMAINS = [
  { id: "fato", name: "Fato" },
  { id: "guerra", name: "Guerra" },
  { id: "luce", name: "Luce" },
  { id: "morte", name: "Morte" },
  { id: "natura", name: "Natura" },
  { id: "oscurita", name: "Oscurità" },
];

/** The step of the Level Points of a point-buy (gv10) character: what they buy, and where the free points go. */
export function PointBuyStep() {
  const ch = character.value;
  const c = content.value;
  const g = sheet.value?.gv10;
  const sel = ch.selections ?? {};
  if (!c || !g) return <p class="muted">{ui("gv10.noPack")}</p>;

  const classes = classLevelInputs(ch, c.index);
  const mageLevel = levelInType(classes, "mage");
  const priestLevel = levelInType(classes, "priest");
  const mages = classes.filter((cl) => cl.classType === "mage");
  const priests = classes.filter((cl) => cl.classType === "priest");
  const pb = ch.pointBuy ?? emptyPointBuy();
  const [filter, setFilter] = useState("");
  const query = filter.trim().toLowerCase();
  const entries = [...c.index.values()]
    .filter((e) => offeredIn(e, ch))
    .filter((e) => !query || c.name(e.id).toLowerCase().includes(query));
  const byName = (a: Entry, b: Entry) => c.name(a.id).localeCompare(c.name(b.id));

  // Preseleziona l'unica caratteristica per i benefici che ne hanno una sola
  const initialCharSelection: Record<string, string> = {};
  for (const entry of entries) {
    if (entry.kind === "feat" && (entry.data as { panel?: string }).panel === "Caratteristiche") {
      const chars = (entry.data as { caratteristiche?: string[] }).caratteristiche ?? [];
      if (chars.length === 1) {
        const charName = chars[0];
        if (charName) {
          const a = ABILITY_NAME_TO_KEY[charName] ?? charName.toLowerCase();
          initialCharSelection[entry.id] = a;
        }
      }
    }
  }
  const [charSelectionForBuy, setCharSelectionForBuy] = useState<Record<string, string>>(initialCharSelection);

  const totalLevel = g.totalLevel;
  const speciesId = ch.choices.species;
  const classById = new Map(classes.map((cl) => [cl.classId, cl.level]));

  /** Livello a cui un feat diventa disponibile (minClassLevel per i feat di classe, minLevel per gli altri). */
  const featLevel = (entry: Entry): number => {
    const d = entry.data as Record<string, unknown>;
    if (d.category === "class" && typeof d.minClassLevel === "number") return d.minClassLevel;
    if ((d.category === "style" || d.category === "discipline") && typeof d.minClassLevel === "number")
      return d.minClassLevel;
    if (typeof d.minLevel === "number") return d.minLevel;
    return 1;
  };

  /** Un feat è acquistabile solo se la razza/classe del personaggio lo permette e il livello è raggiunto. */
  const isFeatAvailable = (entry: Entry): boolean => {
    const d = entry.data as Record<string, unknown>;
    const cat = d.category as string | undefined;
    if (cat === "race") {
      const race = d.race as string | undefined;
      const min = typeof d.minLevel === "number" ? d.minLevel : 1;
      return race === speciesId && totalLevel >= min;
    }
    if (cat === "class") {
      const classId = d.class as string | undefined;
      const min = typeof d.minClassLevel === "number" ? d.minClassLevel : 1;
      const cl = classId ? classById.get(classId) : undefined;
      return cl !== undefined && cl >= min;
    }
    // Stili (rogue) e Discipline (warrior): disponibili in base al livello nella classe di tipo.
    if (cat === "style" || cat === "discipline") {
      const classType = d.category === "style" ? "rogue" : "warrior";
      const min = typeof d.minClassLevel === "number" ? d.minClassLevel : 1;
      return levelInType(classes, classType) >= min;
    }
    const min = typeof d.minLevel === "number" ? d.minLevel : 1;
    return totalLevel >= min;
  };

  const featsOf = (category: PurchaseCategory) =>
    entries
      .filter((e) => e.kind === "feat" && purchaseOfCategory(e.data.category) === category && isFeatAvailable(e))
      .sort((a, b) => featLevel(a) - featLevel(b) || byName(a, b));
  const nothing = PURCHASE_CATEGORIES.every((category) => featsOf(category).length === 0);

  return (
    <>
      <DefensesAttacksPanel />

      <label class="field">
        <span>{ui("gv10.search")}</span>
        <input type="search" value={filter} onInput={(e) => setFilter(e.currentTarget.value)} />
      </label>

      {PURCHASE_CATEGORIES.map((category) => {
        const feats = featsOf(category);
        // Stili (rogue) e discipline (warrior): mostra solo il gruppo scelto nella crea/classe
        let featsToShow = feats;
        let selectedGroup: string | undefined;
        if (category === "style" || category === "discipline") {
          const classType = category === "style" ? "rogue" : "warrior";
          const typedClass = classes.find((cl) => cl.classType === classType);
          selectedGroup = typedClass ? (ch.selections?.[typedClass.classId] ?? [])[0] : undefined;
          if (selectedGroup) {
            featsToShow = feats.filter((e) => ((e.data.gruppo as string | undefined) ?? "Senza gruppo") === selectedGroup);
          }
        }
        if (featsToShow.length === 0) return null;

        // I feat di razza si raggruppano per singola razza (data.race).
        if (category === "feat_race") {
          const byRace = new Map<string, Entry[]>();
          for (const entry of feats) {
            const raceId = (entry.data.race as string | undefined) ?? "gv10:species/nessuna";
            const list = byRace.get(raceId) ?? [];
            list.push(entry);
            byRace.set(raceId, list);
          }
          return (
          <details class="gv-section" key={category}>
              <summary class="section-title">{ui(`gv10.cat.${category}`)}</summary>
              {[...byRace.entries()].map(([raceId, raceFeats]) => {
                const raceSlug = raceId.split("/").pop() ?? raceId;
                const raceName = raceSlug.charAt(0).toUpperCase() + raceSlug.slice(1);
                return (
                  <section key={raceId} class="gv-race-group">
                    <h5 class="subtitle">{raceName}</h5>
                    <ul class="gv-list">
                      {raceFeats.map((entry) => {
                        const offer = featOffer(entry, ch.feats, classes, g.remaining);
                        if (!offer) return null;
                        return (
                          <OfferRow
                            key={entry.id}
                            name={c.name(entry.id)}
                            level={featLevel(entry)}
                            detail={c.text(entry.id, "desc")}
                            offer={offer}
                            onBuy={() => updateCharacter((d) => buyFeat(d, entry.id))}
                            onRefund={() => updateCharacter((d) => refundFeat(d, entry.id))}
                          />
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
            </details>
          );
        }

        // I feat di classe si raggruppano per singola classe (data.class).
        if (category === "feat_class") {
          const byClass = new Map<string, Entry[]>();
          for (const entry of feats) {
            const classId = (entry.data.class as string | undefined) ?? "gv10:class/nessuna";
            const list = byClass.get(classId) ?? [];
            list.push(entry);
            byClass.set(classId, list);
          }
          return (
          <details class="gv-section" key={category}>
              <summary class="section-title">{ui(`gv10.cat.${category}`)}</summary>
              {[...byClass.entries()].map(([classId, classFeats]) => {
                const className = c.name(classId) ?? classId;
                return (
                  <details key={classId} class="gv-class-group" open>
                    <summary class="subtitle">{className}</summary>
                    <ul class="gv-list">
                      {classFeats.map((entry) => {
                        const offer = featOffer(entry, ch.feats, classes, g.remaining);
                        if (!offer) return null;
                        return (
                          <OfferRow
                            key={entry.id}
                            name={c.name(entry.id)}
                            level={featLevel(entry)}
                            detail={c.text(entry.id, "desc")}
                            offer={offer}
                            onBuy={() => updateCharacter((d) => buyFeat(d, entry.id))}
                            onRefund={() => updateCharacter((d) => refundFeat(d, entry.id))}
                          />
                        );
                      })}
                    </ul>
                  </details>
                );
              })}
            </details>
          );
        }

        // I benefici si dividono per pannello come nell'HTML (Generali / Caratteristiche).
        if (category === ("benefit" as PurchaseCategory)) {
          const byPanel = new Map<string, Entry[]>();
          for (const entry of feats) {
            const panel = (entry.data.panel as string | undefined) ?? "Generali";
            const list = byPanel.get(panel) ?? [];
            list.push(entry);
            byPanel.set(panel, list);
          }
          return (
          <details class="gv-section" key={category}>
              <summary class="section-title">{ui(`gv10.cat.${category}`)}</summary>
              {[...byPanel.entries()].map(([panelName, panelFeats]) => (
                <details key={panelName} class="gv-benefit-group" open>
                  <summary class="subtitle">{panelName}</summary>
                  <ul class="gv-list">
                    {panelFeats.map((entry) => {
                      const offer = featOffer(entry, ch.feats, classes, g.remaining);
                      if (!offer) return null;

                      // Nella sezione Caratteristiche usa il componente dedicato.
                      if (panelName === "Caratteristiche") {
                        return (
                          <AbilityBenefitRow
                            key={entry.id}
                            entry={entry}
                            offer={offer}
                            ch={ch}
                            c={c}
                            sel={sel}
                            charSelectionForBuy={charSelectionForBuy}
                            setCharSelectionForBuy={setCharSelectionForBuy}
                          />
                        );
                      }

                      return (
                        <OfferRow
                          key={entry.id}
                          name={c.name(entry.id)}
                          detail={c.text(entry.id, "desc")}
                          offer={offer}
                          onBuy={() => updateCharacter((d) => buyFeat(d, entry.id))}
                          onRefund={() => updateCharacter((d) => refundFeat(d, entry.id))}
                          refundable={panelName !== "Caratteristiche"}
                          abilityKey={undefined}
                        />
                      );
                    })}
                  </ul>
                </details>
              ))}
            </details>
          );
        }


		return (
          <details class="gv-section" key={category}>
            <summary class="section-title">{ui(`gv10.cat.${category}`)}</summary>
            {category === "style" || category === "discipline" ? (
              <>
                {selectedGroup ? (
                  <>
                    <h5 class="subtitle">{selectedGroup}</h5>
                    <div class="gv-style-group">
                      {(() => {
                        const byAlbero = new Map<number, Entry[]>();
                        for (const entry of featsToShow) {
                          const albero = (entry.data.albero as number | undefined) ?? 1;
                          const list = byAlbero.get(albero) ?? [];
                          list.push(entry);
                          byAlbero.set(albero, list);
                        }
                        return [...byAlbero.entries()]
                          .sort(([a], [b]) => a - b)
                          .map(([albero, alberoFeats]) => (
                            <details key={albero} class="gv-albero-group" open>
                              <summary>{ui("gv10.albero", { n: albero })}</summary>
                              <ul class="gv-list">
                                {alberoFeats.map((entry) => {
                                  const offer = featOffer(
                                    entry,
                                    ch.feats,
                                    classes,
                                    g.remaining
                                  );
                                  if (!offer) return null;
                                  return (
                                    <OfferRow
                                      key={entry.id}
                                      name={c.name(entry.id)}
                                      level={featLevel(entry)}
                                      detail={c.text(entry.id, "desc")}
                                      offer={offer}
                                      onBuy={() =>
                                        updateCharacter((d) =>
                                          buyFeat(d, entry.id)
                                        )
                                      }
                                      onRefund={() =>
                                        updateCharacter((d) =>
                                          refundFeat(d, entry.id)
                                        )
                                      }
                                    />
                                  );
                                })}
                              </ul>
                            </details>
                          ));
                      })()}
                    </div>
                  </>
                ) : (
                  <>
                    {(() => {
                      const byGruppo = new Map<string, Entry[]>();
                      for (const entry of featsToShow) {
                        const gruppo = (entry.data.gruppo as string | undefined) ?? "Senza gruppo";
                        const list = byGruppo.get(gruppo) ?? [];
                        list.push(entry);
                        byGruppo.set(gruppo, list);
                      }
                      return [...byGruppo.entries()].map(([gruppo, gruppoFeats]) => (
                        <details key={gruppo} class="gv-style-group" open>
                          <summary class="subtitle">{gruppo}</summary>
                          {(() => {
                            const byAlbero = new Map<number, Entry[]>();
                            for (const entry of gruppoFeats) {
                              const albero = (entry.data.albero as number | undefined) ?? 1;
                              const list = byAlbero.get(albero) ?? [];
                              list.push(entry);
                              byAlbero.set(albero, list);
                            }
                            return [...byAlbero.entries()]
                              .sort(([a], [b]) => a - b)
                              .map(([albero, alberoFeats]) => (
                                <details key={albero} class="gv-albero-group" open>
                                  <summary>{ui("gv10.albero", { n: albero })}</summary>
                                  <ul class="gv-list">
                                    {alberoFeats.map((entry) => {
                                      const offer = featOffer(
                                        entry,
                                        ch.feats,
                                        classes,
                                        g.remaining
                                      );
                                      if (!offer) return null;
                                      return (
                                        <OfferRow
                                          key={entry.id}
                                          name={c.name(entry.id)}
                                          level={featLevel(entry)}
                                          detail={c.text(entry.id, "desc")}
                                          offer={offer}
                                          onBuy={() =>
                                            updateCharacter((d) =>
                                              buyFeat(d, entry.id)
                                            )
                                          }
                                          onRefund={() =>
                                            updateCharacter((d) =>
                                              refundFeat(d, entry.id)
                                            )
                                          }
                                        />
                                      );
                                    })}
                                  </ul>
                                </details>
                              ));
                          })()}
                        </details>
                      ));
                    })()}
                  </>
                )}
              </>
            ) : (
              <ul class="gv-list">
                {feats.map((entry) => {
                  const offer = featOffer(entry, ch.feats, classes, g.remaining);
                  if (!offer) return null;
                  const showLevel = category !== "benefit";
                  return (
                    <OfferRow
                      key={entry.id}
                      name={c.name(entry.id)}
                      level={showLevel ? featLevel(entry) : undefined}
                      detail={c.text(entry.id, "desc")}
                      offer={offer}
                      onBuy={() => updateCharacter((d) => buyFeat(d, entry.id))}
                      onRefund={() => updateCharacter((d) => refundFeat(d, entry.id))}
                    />
                  );
                })}
              </ul>
            )}
          </details>
        );
      })}
      {nothing && (
        <p class="muted">{query ? ui("gv10.noMatches") : ui("gv10.empty")}</p>
      )}

      {mages.length > 0 && (
        <details class="gv-section">
          <summary class="section-title">{ui("gv10.magic")}</summary>
          {mages.map((mage) => {
            const maxLevel = maxSlotLevel(mageLevel);
            // bookSpellsPerLevel è solo ciò che la persona ha comprato in Punti Livello:
            // non si deve mai derivare dalle magie scelte in Incantesimi.
            const saved: number[] = ch.pointBuy?.bookSpellsPerLevel ?? [];
            // Fallback visivo solo per personaggi vecchi senza il campo: conta da known,
            // ma non salva mai automaticamente.
            const known = ch.spells[mage.classId]?.known ?? [];
            const knownCount = (lv: number) => known.filter((id) => {
              const data = c.index.get(id)?.data ?? {};
              return (data.level as number) === lv;
            }).length;
            return (
              <div key={mage.classId}>
                <details key="book" open>
                  <summary class="subtitle">{ui("gv10.book")}</summary>
                  <p class="gv-note">{ui("gv10.bookHint")}</p>
                  <div class="gv-book-levels">
                    {Array.from({ length: 9 }, (_, i) => i + 1).map((level) => {
                      if (level > maxLevel) return null;
                      const count = saved.length > 0 ? (saved[level - 1] ?? 0) : knownCount(level);
                      return (
                        <div key={level} class="gv-level-box">
                          <span class="gv-level-label">
                            {level === 0 ? ui("spells.cantrip") : ui("spells.level", { level })}
                          </span>
                          <div class="gv-number-controls">
                            <button
                              type="button"
                              class="secondary"
                              onClick={() => updateCharacter((d) => {
                                const current = d.pointBuy ?? emptyPointBuy();
                                const bpl = [...(current.bookSpellsPerLevel ?? Array.from({ length: 9 }, () => 0))] as number[];
                                if ((bpl[level - 1] ?? 0) > 0) bpl[level - 1] = (bpl[level - 1] ?? 0) - 1;
                                d.pointBuy = { ...current, bookSpellsPerLevel: bpl };
                              })}
                              disabled={count <= 0}
                              aria-label={`Rimuovi incantesimo ${level}°`}>
                              −
                            </button>
                            <span class="gv-counter">{count}</span>
                            <button
                              type="button"
                              class="secondary"
                              onClick={() => updateCharacter((d) => {
                                const current = d.pointBuy ?? emptyPointBuy();
                                const bpl = [...(current.bookSpellsPerLevel ?? Array.from({ length: 9 }, () => 0))] as number[];
                                bpl[level - 1] = (bpl[level - 1] ?? 0) + 1;
                                d.pointBuy = { ...current, bookSpellsPerLevel: bpl };
                              })}
                              disabled={g.remaining < SPELL_COST}
                              aria-label={`Aggiungi incantesimo ${level}°`}>
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    <span class="gv-total">{saved.reduce((a, b) => a + b, 0)} totali</span>
                  </div>
                </details>
                <details key="slot" open>
                  <summary class="subtitle">{ui("gv10.slots")}</summary>
                  <p class="gv-note">{ui("gv10.slotsHint")}</p>
                  <div class="gv-slot-levels">
                    {Array.from({ length: 9 }, (_, i) => i + 1).map((level) => {
                      if (level > maxLevel) return null;
                      const count = pb.spellSlots[level - 1] ?? 0;
                      const canAdd = g.remaining >= SLOT_COST && adjustSlot(pb, level, 1, mageLevel) !== pb;
                      return (
                        <div key={level} class="gv-level-box">
                          <span class="gv-level-label">{ui("spells.level", { level })}</span>
                          <div class="gv-number-controls">
                            <button
                              type="button"
                              class="secondary"
                              aria-label={ui("gv10.slotRemove", { n: level })}
                              disabled={count <= 0}
                              onClick={() =>
                                updateCharacter((d) => {
                                  d.pointBuy = adjustSlot(
                                    d.pointBuy ?? emptyPointBuy(),
                                    level,
                                    -1,
                                    mageLevel,
                                  );
                                })
                            }>
                              −
                            </button>
                            <span class="gv-counter">{count}</span>
                            <button
                              type="button"
                              class="secondary"
                              aria-label={ui("gv10.slotAdd", { n: level })}
                              disabled={!canAdd}
                              onClick={() =>
                                updateCharacter((d) => {
                                  d.pointBuy = adjustSlot(
                                    d.pointBuy ?? emptyPointBuy(),
                                    level,
                                    1,
                                    mageLevel,
                                  );
                                })
                            }>
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </details>
              </div>
            );
          })}
        </details>
      )}

      {priests.length > 0 && (
        <details class="gv-section">
          <summary class="section-title">{ui("gv10.cat.domain")}</summary>
          <p class="gv-note">{ui("gv10.domainHint")}</p>
          <div class="gv-domain-grid">
            {DOMAINS.map((domain) => {
            const domainsMap = pb.domains ?? {};
            const level = domainsMap[domain.id] ?? 0;
            // Elenco dei domini aperti in ordine alfabetico: il primo costa 3, il secondo 5, ecc.
            const openDomainIds = Object.entries(domainsMap)
              .filter(([, n]) => typeof n === "number" && n > 0)
              .map(([id]) => id)
              .sort();
            const openDomains = openDomainIds.length;
            // Costo base di questo dominio: se già aperto, è 3 + 2 × (posizione alfabetica).
            // Se nuovo, è 3 + 2 × openDomains (costo del prossimo dominio da aprire).
            const alphaIndex = openDomainIds.indexOf(domain.id);
            const baseCost = level > 0 ? 3 + 2 * alphaIndex : 3 + 2 * openDomains;
            const canAdd = level < 10 && level < priestLevel && g.remaining >= baseCost;
            return (
              <details key={domain.id} class="gv-domain-group" open>
                <summary class="gv-domain-summary">
                  <span class="gv-domain-dot" data-domain={domain.id} aria-hidden="true" />
                  <div class="gv-domain-info">
                    <span class="gv-domain-name">{domain.name}</span>
                    <span class="gv-domain-divider">·</span>
                    <span class="gv-domain-level">{ui("gv10.domainLevel", { n: level })}</span>
                  </div>
                  <span class="gv-cost-badge">{ui("gv10.cost", { n: baseCost })}</span>
                </summary>
                <div class="gv-domain-controls">
                  <button
                    type="button"
                    class="secondary"
                    disabled={!canAdd}
                    onClick={() =>
                      updateCharacter((draft) => {
                        const pbDraft = draft.pointBuy ?? emptyPointBuy();
                        draft.pointBuy = {
                          ...pbDraft,
                          domains: { ...pbDraft.domains, [domain.id]: level + 1 },
                        };
                      })
                    }
                    aria-label={ui("gv10.domainAdd", { n: domain.name })}>
                    +
                  </button>
                  <span class="gv-counter">{level}</span>
                  <button
                    type="button"
                    class="secondary"
                    disabled={level <= 0}
                    onClick={() =>
                      updateCharacter((draft) => {
                        const pbDraft = draft.pointBuy ?? emptyPointBuy();
                        const nextDomains = { ...pbDraft.domains };
                        if ((nextDomains[domain.id] ?? 0) > 0) nextDomains[domain.id] = (nextDomains[domain.id] ?? 0) - 1;
                        draft.pointBuy = {
                          ...pbDraft,
                          domains: nextDomains,
                        };
                      })
                    }
                    aria-label={ui("gv10.domainRemove", { n: domain.name })}>
                    −
                  </button>
                </div>
              </details>
            );
          })}
          </div>
        </details>
      )}

    </>
  );
}
