import { character, content, sheet, shownSheet, updateCharacter } from "../../app/store";
import type { Character } from "../../engine/character";
import { ui } from "../../i18n/ui";
import { togglePrepared } from "../../engine/gv10/purchase";
import { assignSlots } from "../../engine/gv10/spellbook";
import { canPrepare } from "../../data/gv10";
import { useState } from "preact/hooks";
import "../gv10.css";

/** Il componente originale per la preparazione degli incantesimi (retained for backward compat). */
export function SlotPreparation({
  classId,
  showBook,
  filter = "",
  slotLevel,
  columns = false,
}: {
  classId: string;
  showBook: boolean;
  filter?: string;
  slotLevel?: number;
  columns?: boolean;
}) {
  const c = content.value;
  const g = sheet.value?.gv10;
  if (!c || !g) return null;
  const picks = character.value.spells[classId];
  const book = picks?.known ?? [];
  const prepared = picks?.prepared ?? [];
  const slots = g.slots.profile;
  const levelOf = (id: string) => Number(c.index.get(id)?.data.level ?? 0);
  const allRows = assignSlots(
    prepared.map((id) => ({ id, level: levelOf(id) })),
    slots,
  );
  const rows = slotLevel === undefined ? allRows.rows : allRows.rows.filter((r) => r.level === slotLevel);
  const wanted = filter.trim().toLowerCase();
  const shown = book
    .filter((id) => !wanted || c.name(id).toLowerCase().includes(wanted))
    .sort((a, b) => levelOf(a) - levelOf(b) || c.name(a).localeCompare(c.name(b)));
  const toggle = (id: string) => updateCharacter((d) => togglePrepared(d, classId, id));
  const [changing, setChanging] = useState<number | null>(null);

  if (rows.length === 0) return <p class="muted">{ui("gv10.noSlot")}</p>;

  return (
    <>
      <ul class={`gv-list${columns ? " gv-slot-columns" : ""}`}>
        {rows.map((row, i) => {
          const occupied = Boolean(row.spell);
          const isChanging = changing === i;
          const compatible = book
            .filter((id) => levelOf(id) <= row.level)
            .sort((a, b) => levelOf(a) - levelOf(b) || c.name(a).localeCompare(c.name(b)));
          const assign = (spellId: string) => {
            const old = row.spell;
            if (old) updateCharacter((d) => togglePrepared(d, classId, old as string));
            updateCharacter((d) => togglePrepared(d, classId, spellId));
            setChanging(null);
          };
          const spellName = occupied ? c.name(row.spell as string) : "";
          const badgeLetter = (occupied ? spellName : ui("gv10.slotLevel", { n: row.level })).charAt(0).toUpperCase();
          return (
            <li class="gv-item equip-tile" key={i} data-state={occupied ? "on" : "empty"}>
              <span class="equip-icon" aria-hidden="true">
                <span class="slot-badge">{badgeLetter}</span>
              </span>
              {isChanging ? (
                <>
                  <span class="equip-text">
                    <span class="equip-slot">{ui("gv10.slotLevel", { n: row.level })}</span>
                    <span class="equip-detail">{ui("gv10.slotEmpty")}</span>
                  </span>
                  <span class="equip-actions">
                    <ul class="gv-list slot-pick-list">
                      {compatible.map((id) => (
                        <li class="gv-item" key={id}>
                          <span class="equip-text">
                            <span class="equip-slot">{c.name(id)}</span>
                          </span>
                          <span class="equip-actions">
                            <button
                              type="button"
                              class="slot-btn"
                              onClick={() => assign(id)}
                            >
                              {ui("gv10.prepare")}
                            </button>
                          </span>
                        </li>
                      ))}
                    </ul>
                    <button type="button" class="slot-btn slot-btn-cancel" onClick={() => setChanging(null)}>
                      {ui("confirm.cancel")}
                    </button>
                  </span>
                </>
              ) : occupied ? (
                <>
                  <span class="equip-text">
                    <span class="equip-slot">{spellName}</span>
                    <span class="equip-detail">
                      {ui("gv10.slotLevel", { n: row.level })} · {levelOf(row.spell as string)}°
                    </span>
                  </span>
                  <span class="equip-actions">
                    <button type="button" class="slot-btn slot-btn-putaway" onClick={() => toggle(row.spell as string)}>
                      {ui("gv10.putAway")}
                    </button>
                    <button type="button" class="slot-btn slot-btn-change" onClick={() => setChanging(i)}>
                      {ui("gv10.change")}
                    </button>
                  </span>
                </>
              ) : (
                <>
                  <span class="equip-text">
                    <span class="equip-slot">{ui("gv10.slotLevel", { n: row.level })}</span>
                    <span class="equip-detail">{ui("gv10.slotEmpty")}</span>
                  </span>
                  <span class="equip-actions">
                    <button type="button" class="slot-btn slot-btn-prepare" onClick={() => setChanging(i)}>
                      {ui("gv10.prepare")}
                    </button>
                  </span>
                </>
              )}
            </li>
          );
        })}
      </ul>
      {allRows.unplaced.length > 0 && (
        <p class="card-warn">{ui("warning.spellSlotLevel", { class: c.name(classId) })}</p>
      )}

      {showBook && (
        <>
          <h4 class="gv-section-head">{ui("gv10.book")}</h4>
          <ul class="gv-list book-list">
            {shown.map((id) => {
              const isPrepared = prepared.includes(id);
              const fits = isPrepared || canPrepare([...prepared.map(levelOf), levelOf(id)], slots);
              return (
                <li class="gv-item book-row" key={id}>
                  <span class="equip-text">
                    <span class="equip-slot">{c.name(id)}</span>
                    <span class="equip-detail">{ui("gv10.slotLevel", { n: levelOf(id) })}</span>
                  </span>
                  <button
                    type="button"
                    class={`slot-btn${isPrepared ? " slot-btn-on" : ""}`}
                    disabled={!fits}
                    title={fits ? undefined : ui("gv10.noSlot")}
                    onClick={() => toggle(id)}
                  >
                    {isPrepared ? ui("gv10.putAway") : ui("gv10.prepare")}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}

export default SlotPreparation;

/** Calcola il livello massimo di incantesimo accessibile per un personaggio. */
function maxAccessibleLevel(g: { slots?: { profile?: number[] } } | undefined): number {
  if (!g?.slots?.profile) return 0;
  const slots = g.slots.profile;
  return Math.min(9, slots.length);
}

/** Gestione libro incantesimi: 9 caselle (1 per livello) con interi e frecce su/giù.
 *  Mostra solo fino al livello accessibile. Nessuna sottosezione, nessun flag "fino al livello".
 */
export function SpellBookPoints({
  classId,
}: {
  classId: string;
}) {
  const c = content.value;
  const g = sheet.value?.gv10;
  const s = shownSheet.value;
  if (!c || !g || !s) return null;

  const accessibleLevel = maxAccessibleLevel(g);
  if (accessibleLevel <= 0) return null;

  const picks = character.value.spells[classId];
  const knownPerLevel: number[] = [];
  for (let lvl = 1; lvl <= 9; lvl++) {
    knownPerLevel[lvl - 1] = (picks?.known?.filter((id) => {
      const data = c.index.get(id)?.data ?? {};
      return (data.level as number) === lvl;
    }).length) ?? 0;
  }

  return (
    <div class="spell-book-section">
      <h4>{ui("gv10.book")}</h4>
      <div class="spell-book-row">
        {Array.from({ length: 9 }, (_, i) => i + 1).map((level) => {
          if (level > accessibleLevel) return null;
          const current = knownPerLevel[level - 1] || 0;
          return (
            <div key={level} class="spell-point-box">
              <NumberBox
                value={current}
                label={level === 0 ? ui("spells.cantrip") : ui("spells.level", { level })}
                onChange={(_n) => {
                  updateCharacter((d: Character) => {
                    const currentPicks = d.spells?.[classId] ?? { cantrips: [], known: [], prepared: [] };
                    const known = new Set(currentPicks.known ?? []);
                    const filtered = Array.from(known).filter((id: string) => {
                      const data = c.index.get(id)?.data ?? {};
                      return (data.level as number) !== level;
                    });
                    d.spells = {
                      ...d.spells,
                      [classId]: {
                        cantrips: currentPicks.cantrips,
                        known: Array.from(filtered),
                        prepared: currentPicks.prepared,
                      },
                    };
                  });
                }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Gestione slot incantesimo: fino a 9 caselle, niente tabs prepara. */
export function SpellSlots() {
  const c = content.value;
  const g = sheet.value?.gv10;
  if (!c || !g) return null;

  const slots = g.slots.profile ?? [0, 0, 0, 0, 0, 0, 0, 0, 0];
  const accessibleLevel = maxAccessibleLevel(g);
  if (accessibleLevel <= 0) return null;

  return (
    <div class="spell-slots-section">
      <h4>{ui("sheet.spellSlots")}</h4>
      <div class="spell-slots-row">
        {Array.from({ length: 9 }, (_, i) => i + 1).map((level) => {
          if (level > accessibleLevel) return null;
          const current = slots[level - 1] ?? 0;
          const maxForLevel = Math.min(level, accessibleLevel);
          return (
            <div key={level} class="spell-slot-box">
              <span class="slot-label">{level === 0 ? ui("spells.cantrip") : ui("spells.level", { level })}</span>
              <span class="slot-current">{current}</span>
              <span class="slot-max">{maxForLevel}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Un numero con frecce su/giù per modificarlo. */
function NumberBox({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (n: number) => void;
  label?: string;
}) {
  return (
    <div class="number-box" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
      {label !== undefined && <span class="number-label">{label}</span>}
      <div class="number-controls" style={{ display: "flex", gap: "4px" }}>
        <button
          type="button"
          class="num-btn"
          onClick={() => onChange(Math.max(0, value - 1))}
          aria-label="Diminuisci">
          ▲
        </button>
        <span class="number-value">{value}</span>
        <button
          type="button"
          class="num-btn"
          onClick={() => onChange(value + 1)}
          aria-label="Aumenta">
          ▼
        </button>
      </div>
    </div>
  );
}