import type { ComponentChildren } from "preact";
import { character, content, sheet, updateCharacter } from "../../app/store";
import {
  PURCHASE_CATEGORIES,
  type PurchaseCategory,
  SLOT_COST,
  canPrepare,
  levelInType,
  maxSlotLevel,
  purchaseOfCategory,
  totalSlots,
} from "../../data/customRules";
import type { Entry } from "../../data/schema";
import { adjustSlot } from "../../engine/gv10/allocation";
import { emptyPointBuy } from "../../engine/gv10/pointBuy";
import {
  type Offer,
  buyFeat,
  buySpell,
  featOffer,
  refundFeat,
  refundSpell,
  spellOffer,
  togglePrepared,
} from "../../engine/gv10/purchase";
import { classLevelInputs } from "../../engine/gv10/sheet";
import { inSystem } from "../../engine/rulesets";
import { ui } from "../../i18n/ui";
import "../gv10.css";
import { DefensesAttacksPanel } from "../sheet/DefensesAttacksPanel";
import { SlotPreparation } from "../sheet/SlotPreparation";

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
  detail,
  offer,
  onBuy,
  onRefund,
  extra,
}: {
  name: string;
  detail?: string;
  offer: Offer;
  onBuy: () => void;
  onRefund: () => void;
  extra?: ComponentChildren;
}) {
  const why = reason(offer);
  const meta = [detail, ui("gv10.cost", { n: offer.cost }), why].filter(Boolean).join(" · ");
  return (
    <li class="gv-item" data-state={offer.state}>
      <span>
        <span class="gv-name">{name}</span>
        <span class="gv-meta">{meta}</span>
      </span>
      <span class="gv-actions">
        {extra}
        {offer.state === "owned" ? (
          // Giving something back is never blocked, even when no points are left.
          <button type="button" class="secondary" onClick={onRefund}>
            {ui("gv10.refund")}
          </button>
        ) : (
          <button type="button" disabled={offer.state !== "available"} onClick={onBuy}>
            {ui("gv10.buy")}
          </button>
        )}
      </span>
    </li>
  );
}

/** The step of the Level Points of a point-buy (gv10) character: what they buy, and where the free points go. */
export function PointBuyStep() {
  const ch = character.value;
  const c = content.value;
  const g = sheet.value?.gv10;
  if (!c || !g) return <p class="muted">{ui("gv10.noPack")}</p>;

  const classes = classLevelInputs(ch, c.index);
  const mageLevel = levelInType(classes, "mage");
  const mages = classes.filter((cl) => cl.classType === "mage");
  const pb = ch.pointBuy ?? emptyPointBuy();
  const entries = [...c.index.values()].filter((e) => inSystem(e, ch));
  const byName = (a: Entry, b: Entry) => c.name(a.id).localeCompare(c.name(b.id));

  const totalLevel = g.totalLevel;
  const speciesId = ch.choices.species;
  const classById = new Map(classes.map((cl) => [cl.classId, cl.level]));

  /** Livello a cui un feat diventa disponibile (minClassLevel per i feat di classe, minLevel per gli altri). */
  const featLevel = (entry: Entry): number => {
    const d = entry.data as Record<string, unknown>;
    if (d.category === "class" && typeof d.minClassLevel === "number") return d.minClassLevel;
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
    const min = typeof d.minLevel === "number" ? d.minLevel : 1;
    return totalLevel >= min;
  };

  const featsOf = (category: PurchaseCategory) =>
    entries
      .filter((e) => e.kind === "feat" && purchaseOfCategory(e.data.category) === category && isFeatAvailable(e))
      .sort((a, b) => featLevel(a) - featLevel(b) || byName(a, b));
  const percent = g.budget > 0 ? Math.min(100, (g.spent.total / g.budget) * 100) : 0;
  const slotsUsedBy = (classId: string) => ch.spells[classId]?.prepared.length ?? 0;

  return (
    <>
      <div class="gv-summary">
        <div class="gv-row">
          <span>{ui("gv10.totalLevel")}</span>
          <b>{g.totalLevel}</b>
        </div>
        <div class="gv-row">
          <span>{ui("gv10.pl")}</span>
          <b>{ui("gv10.plSpent", { spent: g.spent.total, budget: g.budget })}</b>
        </div>
        <div class="gv-bar" aria-hidden="true">
          <div class="gv-bar-fill" data-over={g.overspent} style={{ width: `${percent}%` }} />
        </div>
        <div class="gv-row">
          <span>{ui("gv10.hp")}</span>
          <b>{g.hp}</b>
        </div>
      </div>

      <DefensesAttacksPanel />

      {PURCHASE_CATEGORIES.map((category) => {
        const feats = featsOf(category);
        if (feats.length === 0) return null;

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
            <section class="gv-section" key={category}>
              <h4>{ui(`gv10.cat.${category}`)}</h4>
              {[...byRace.entries()].map(([raceId, raceFeats]) => {
                const raceSlug = raceId.split("/").pop() ?? raceId;
                const raceName = raceSlug.charAt(0).toUpperCase() + raceSlug.slice(1);
                return (
                  <section key={raceId} class="gv-race-group">
                    <h5>{raceName}</h5>
                    <ul class="gv-list">
                      {raceFeats.map((entry) => {
                        const offer = featOffer(entry, ch.feats, classes, g.remaining);
                        if (!offer) return null;
                        return (
                          <OfferRow
                            key={entry.id}
                            name={c.name(entry.id)}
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
            </section>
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
            <section class="gv-section" key={category}>
              <h4>{ui(`gv10.cat.${category}`)}</h4>
              {[...byClass.entries()].map(([classId, classFeats]) => {
                const classSlug = classId.split("/").pop() ?? classId;
                const className = classSlug.charAt(0).toUpperCase() + classSlug.slice(1);
                return (
                  <section key={classId} class="gv-class-group">
                    <h5>{className}</h5>
                    <ul class="gv-list">
                      {classFeats.map((entry) => {
                        const offer = featOffer(entry, ch.feats, classes, g.remaining);
                        if (!offer) return null;
                        return (
                          <OfferRow
                            key={entry.id}
                            name={c.name(entry.id)}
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
            </section>
          );
        }

        return (
          <section class="gv-section" key={category}>
            <h4>{ui(`gv10.cat.${category}`)}</h4>
            <ul class="gv-list">
              {feats.map((entry) => {
                const offer = featOffer(entry, ch.feats, classes, g.remaining);
                if (!offer) return null;
                return (
                  <OfferRow
                    key={entry.id}
                    name={c.name(entry.id)}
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
      {PURCHASE_CATEGORIES.every((category) => featsOf(category).length === 0) && (
        <p class="muted">{ui("gv10.empty")}</p>
      )}

      <section class="gv-section">
        <h4>{ui("gv10.book")}</h4>
        {mages.length === 0 ? (
          <p class="muted">{ui("gv10.noMage")}</p>
        ) : (
          <p class="gv-note">{ui("gv10.bookHint")}</p>
        )}
        {mages.map((mage) => {
          const book = ch.spells[mage.classId]?.known ?? [];
          const prepared = ch.spells[mage.classId]?.prepared ?? [];
          const spells = entries
            .filter(
              (e) =>
                e.kind === "spell" &&
                Array.isArray(e.data.classes) &&
                e.data.classes.includes(mage.classId),
            )
            .sort((a, b) => Number(a.data.level) - Number(b.data.level) || byName(a, b));
          const levelOf = (id: string) => Number(c.index.get(id)?.data.level ?? 0);
          return (
            <ul class="gv-list" key={mage.classId}>
              {spells.map((entry) => {
                const offer = spellOffer(entry, book, classes, g.remaining);
                const isPrepared = prepared.includes(entry.id);
                const fits =
                  isPrepared ||
                  (prepared.length < totalSlots(pb.spellSlots) &&
                    canPrepare([...prepared.map(levelOf), levelOf(entry.id)], pb.spellSlots));
                return (
                  <OfferRow
                    key={entry.id}
                    name={c.name(entry.id)}
                    detail={ui("gv10.slotLevel", { n: levelOf(entry.id) })}
                    offer={offer}
                    onBuy={() => updateCharacter((d) => buySpell(d, mage.classId, entry.id))}
                    onRefund={() => updateCharacter((d) => refundSpell(d, mage.classId, entry.id))}
                    extra={
                      offer.state === "owned" && (
                        <button
                          type="button"
                          class="secondary"
                          disabled={!fits}
                          title={fits ? undefined : ui("gv10.noSlot")}
                          onClick={() =>
                            updateCharacter((d) => togglePrepared(d, mage.classId, entry.id))
                          }
                        >
                          {isPrepared ? ui("gv10.putAway") : ui("gv10.prepare")}
                        </button>
                      )
                    }
                  />
                );
              })}
            </ul>
          );
        })}
      </section>

      {mages.length > 0 && (
        <section class="gv-section">
          <h4>{ui("gv10.slots")}</h4>
          <p class="gv-note">{ui("gv10.slotsHint")}</p>
          <p class="gv-note">
            {ui("gv10.slotsFree", {
              used: mages.reduce((sum, m) => sum + slotsUsedBy(m.classId), 0),
              total: totalSlots(pb.spellSlots),
            })}
          </p>
          <ul class="gv-list">
            {Array.from({ length: maxSlotLevel(mageLevel) }, (_, i) => i + 1).map((level) => {
              const count = pb.spellSlots[level - 1] ?? 0;
              const canAdd = g.remaining >= SLOT_COST && adjustSlot(pb, level, 1, mageLevel) !== pb;
              return (
                <li class="gv-item" key={level}>
                  <span class="gv-name">{ui("gv10.slotLevel", { n: level })}</span>
                  <span class="gv-actions">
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
                      }
                    >
                      −
                    </button>
                    <b class="gv-counter">{count}</b>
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
                      }
                    >
                      +
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
          {mages.map((mage) => (
            <SlotPreparation key={mage.classId} classId={mage.classId} showBook={false} />
          ))}
        </section>
      )}
    </>
  );
}
