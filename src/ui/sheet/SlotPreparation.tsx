import { character, content, sheet, updateCharacter } from "../../app/store";
import { canPrepare } from "../../data/customRules";
import { togglePrepared } from "../../engine/gv10/purchase";
import { assignSlots } from "../../engine/gv10/spellbook";
import { ui } from "../../i18n/ui";
import "../gv10.css";

/**
 * The slots of a point-buy mage with the spell that is prepared in each, and, when asked, the spells
 * of its book with the button to prepare them or put them away. A spell is only offered when a slot of
 * its level or higher is free.
 */
export function SlotPreparation({
  classId,
  showBook,
  filter = "",
}: {
  classId: string;
  /** The spells of the book to prepare, as well as the slots. */
  showBook: boolean;
  /** Words the names of the spells of the book must have. */
  filter?: string;
}) {
  const c = content.value;
  const g = sheet.value?.gv10;
  if (!c || !g) return null;
  const picks = character.value.spells[classId];
  const book = picks?.known ?? [];
  const prepared = picks?.prepared ?? [];
  const slots = g.slots.profile;
  const levelOf = (id: string) => Number(c.index.get(id)?.data.level ?? 0);
  const { rows, unplaced } = assignSlots(
    prepared.map((id) => ({ id, level: levelOf(id) })),
    slots,
  );
  const wanted = filter.trim().toLowerCase();
  const shown = book
    .filter((id) => !wanted || c.name(id).toLowerCase().includes(wanted))
    .sort((a, b) => levelOf(a) - levelOf(b) || c.name(a).localeCompare(c.name(b)));
  const toggle = (id: string) => updateCharacter((d) => togglePrepared(d, classId, id));

  return (
    <>
      {rows.length === 0 ? (
        <p class="muted">{ui("gv10.noSlot")}</p>
      ) : (
        <ul class="gv-list">
          {rows.map((row, i) => (
            // The slots have no identity of their own: their place in the list is what they are.
            // biome-ignore lint/suspicious/noArrayIndexKey: see above
            <li class="gv-item" key={i}>
              <span>
                <span class="gv-name">{ui("gv10.slotLevel", { n: row.level })}</span>
                <span class="gv-meta">{row.spell ? c.name(row.spell) : ui("gv10.slotEmpty")}</span>
              </span>
              {row.spell && (
                <button type="button" class="secondary" onClick={() => toggle(row.spell as string)}>
                  {ui("gv10.putAway")}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {unplaced.length > 0 && (
        <p class="card-warn">{ui("warning.spellSlotLevel", { class: c.name(classId) })}</p>
      )}

      {showBook && (
        <>
          <h4>{ui("gv10.book")}</h4>
          <ul class="gv-list">
            {shown.map((id) => {
              const isPrepared = prepared.includes(id);
              const fits = isPrepared || canPrepare([...prepared.map(levelOf), levelOf(id)], slots);
              return (
                <li class="gv-item" key={id}>
                  <span>
                    <span class="gv-name">{c.name(id)}</span>
                    <span class="gv-meta">{ui("gv10.slotLevel", { n: levelOf(id) })}</span>
                  </span>
                  <button
                    type="button"
                    class={isPrepared ? "secondary" : undefined}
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
