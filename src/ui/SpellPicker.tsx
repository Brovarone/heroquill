import { useState } from "preact/hooks";
import { customSpellFor } from "../app/customSpell";
import { character, content, sheet, updateCharacter } from "../app/store";
import type { Content } from "../content/browser";
import type { ClassSpells } from "../engine/character";
import type { SpellcastingResult } from "../engine/derive";
import { spellFor2024 } from "../engine/rulesets";
import type { SpellPick } from "../engine/spells";
import { heldOutsideList } from "../engine/spellsHeld";
import { ui } from "../i18n/ui";
import { SpellInfoButton } from "./spells/SpellInfo";

type ListName = keyof ClassSpells;

interface ListProps {
  classId: string;
  list: ListName;
  title: string;
  pick: SpellPick;
  /** Preparation mode: "known" | "prepared" | "spellbook" | "purchased". */
  preparation: "known" | "prepared" | "spellbook" | "purchased";
  /** GV10 purchased: per-level max count (index level-1). For "known" it's bookSpellsPerLevel, for "prepared" it's slots. */
  levelLimits?: readonly number[];
  filter: string;
  c: Content;
}

const levelOf = (c: Content, id: string) => (c.index.get(id)?.data.level as number) ?? 0;

export function SpellList({ classId, list, title, pick, preparation, levelLimits, filter, c }: ListProps) {
  const query = filter.trim().toLowerCase();
  const matches = pick.pool.filter((id) => !query || c.name(id).toLowerCase().includes(query));
  // Ordina sempre per livello (poi nome): il pool di "prepared" è la lista già scelta, non ordinata.
  matches.sort((a, b) => levelOf(c, a) - levelOf(c, b) || c.name(a).localeCompare(c.name(b)));
  const levels = [...new Set(matches.map((id) => levelOf(c, id)))].sort((a, b) => a - b);
  // GV10 "purchased" mode: known spells are chosen from the pool (up to per-level book limit),
  // prepared spells are chosen from known spells (up to per-level slot limit). Nothing is pre-checked.
  const isGV10Book = preparation === "purchased";
  // Per-level max count: for "known" it's bookSpellsPerLevel, for "prepared" it's slots.
  // Block checking a new spell of this level when the per-level limit is reached (GV10 only).
  const fullFor = (level: number) => {
    if (level === 0) return pick.chosen.length >= pick.allowed;
    if (!isGV10Book || !levelLimits) return false;
    const n = matches.filter((id) => levelOf(c, id) === level).filter((id) => pick.chosen.includes(id)).length;
    return n >= (levelLimits[level - 1] ?? 0);
  };
  const full = pick.chosen.length >= pick.allowed;
  // Limited to some schools: only a few picks may come from the others.
  const limit = pick.restriction;
  const schoolOf = (id: string) => String(c.index.get(id)?.data.school ?? "");
  const outsideLeft = pick.freeLeft ?? 0;
  const barred = (id: string) =>
    Boolean(limit && outsideLeft <= 0 && !limit.schools.includes(schoolOf(id)));

  // A spell the character has from a feat, the species or another class would be a wasted pick.
  const elsewhere = sheet.value
    ? heldOutsideList(sheet.value, c.index, classId, list)
    : new Set<string>();

  const toggle = (spell: string, on: boolean) => {
    // A 2014 spell that a 2024 character picked before is shown as the 2024 one, and goes with it.
    const others = (ids: string[]) =>
      ids.filter((s) => s !== spell && spellFor2024(s, c.index) !== spell);
    updateCharacter((d) => {
      const entry = d.spells[classId] ?? { cantrips: [], known: [], prepared: [] };
      d.spells[classId] = entry;
      if (isGV10Book && list === "known") {
        // Known spells: choosing adds to the book, up to per-level limit.
        if (on) {
          if (!entry.known.includes(spell)) entry.known = [...entry.known, spell];
        } else {
          entry.known = entry.known.filter((s) => s !== spell);
          entry.prepared = entry.prepared.filter((s) => s !== spell);
        }
      } else if (isGV10Book && list === "prepared") {
        // Prepared: choosing adds to prepared, only spells already in the book.
        if (on) {
          if (entry.known.includes(spell) && !entry.prepared.includes(spell))
            entry.prepared = [...entry.prepared, spell];
        } else {
          entry.prepared = entry.prepared.filter((s) => s !== spell);
        }
      } else {
        entry[list] = on ? [...entry[list], spell] : others(entry[list]);
        // Dropping a spell from the spellbook also un-prepares it.
        if (list === "known" && !on) entry.prepared = others(entry.prepared);
      }
    });
  };

  return (
    <fieldset class="spell-list">
      <legend>{title}</legend>
      <p class={pick.chosen.length < pick.allowed ? "note" : "muted"}>
        {ui("spells.count", { n: pick.chosen.length, allowed: pick.allowed })}
      </p>
      {limit && (
        <p class="muted">
          {pick.bonus
            ? ui("spells.schoolBonus", {
                bonus: pick.bonus,
                schools: limit.schools
                  .map((s) => c.name(`${character.value.ruleset}:school/${s}`))
                  .join(", "),
                free: Math.max(0, outsideLeft),
              })
            : ui("spells.schoolLimit", {
                schools: limit.schools
                  .map((s) => c.name(`${character.value.ruleset}:school/${s}`))
                  .join(", "),
                free: Math.max(0, outsideLeft),
              })}
        </p>
      )}
      {matches.length === 0 && <p class="muted">{ui("spells.noMatches")}</p>}
      {levels.map((level) => {
        const levelSpells = matches.filter((id) => levelOf(c, id) === level);
        const levelChosen = levelSpells.filter((id) => pick.chosen.includes(id)).length;
        // Per-level limit shown in the summary for GV10 (book/known and prepared).
        const levelLimit = levelLimits?.[level - 1] ?? 0;
        const summary = levelLimit > 0
          ? `${levelChosen}/${levelLimit}`
          : String(levelChosen);
        return (
          <details key={level} open={Boolean(query) || level <= 1}>
            <summary>{level === 0 ? ui("spells.cantrip") : `${ui("spells.level", { level })} · ${summary}`}</summary>
          <ul class="options">
            {levelSpells.map((id) => {
              const checked = pick.chosen.includes(id);
              const held = !checked && elsewhere.has(id);
              const blocked = held || (!checked && (full || fullFor(level) || barred(id)));
              return (
                <li key={id}>
                  <label class={blocked ? "disabled" : ""}>
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={blocked}
                      onChange={(e) => toggle(id, e.currentTarget.checked)}
                    />
                      <span>
                      {c.name(id)}
                        {held && <span class="muted"> ({ui("choice.alreadyHave")})</span>}
                      </span>
                  </label>
                  <SpellInfoButton id={id} />
                </li>
              );
            })}
          </ul>
        </details>
      )})}
    </fieldset>
  );
}

/** The lists of one spellcasting class: cantrips, known or prepared spells, always prepared ones. */
function CasterSpells({
  caster,
  filter,
  c,
  heading,
}: {
  caster: SpellcastingResult;
  filter: string;
  c: Content;
  heading?: string;
}) {
  const { classId, lists } = caster;
  return (
    <div class="spell-class">
      {heading && <h4>{heading}</h4>}
      {lists.cantrips && (
        <SpellList
          classId={classId}
          list="cantrips"
          title={ui("spells.cantrips")}
          pick={lists.cantrips}
          preparation={lists.preparation}
          filter={filter}
          c={c}
        />
      )}
      {lists.known && (
        <SpellList
          classId={classId}
          list="known"
          title={ui(lists.preparation === "spellbook" ? "spells.spellbook" : "spells.known")}
          pick={lists.known}
          preparation={lists.preparation}
          levelLimits={lists.bookSpellsPerLevel}
          filter={filter}
          c={c}
        />
      )}
      {lists.prepared && (
        <SpellList
          classId={classId}
          list="prepared"
          title={ui("spells.prepared")}
          pick={lists.prepared}
          preparation={lists.preparation}
          // GV10 purchased: gli slot sono in pointBuy.spellSlots, non in caster.spellSlots (che per
          // GV10 è sempre [0,...,0] perché le classi GV10 non hanno spellSlots nella tabella).
          levelLimits={lists.preparation === "purchased" ? (character.value.pointBuy?.spellSlots ?? []) : caster.spellSlots}
          filter={filter}
          c={c}
        />
      )}
      <button
        type="button"
        class="secondary"
        onClick={() => {
          customSpellFor.value = `${classId}|${lists.preparation === "prepared" ? "prepared" : "known"}`;
        }}
      >
        {ui("spells.create")}
      </button>
      {lists.alwaysPrepared.length > 0 && (
        <p class="muted">
          {ui("spells.alwaysPrepared")}: {lists.alwaysPrepared.map((id) => c.name(id)).join(", ")}
        </p>
      )}
    </div>
  );
}

/** Spell picks for every spellcasting class, one block each. */
export function SpellPicker() {
  const [filter, setFilter] = useState("");
  const c = content.value;
  const casters = sheet.value?.spellcasters ?? [];
  if (!c || casters.length === 0) return null;

  return (
    <fieldset class="spell-picker">
      <legend>{ui("spells.title")}</legend>
      <label class="field">
        <span>{ui("spells.filter")}</span>
        <input type="search" value={filter} onInput={(e) => setFilter(e.currentTarget.value)} />
      </label>
      {casters.map((caster) => (
        <CasterSpells
          key={caster.classId}
          caster={caster}
          filter={filter}
          c={c}
          heading={casters.length > 1 ? c.name(caster.classId) : undefined}
        />
      ))}
    </fieldset>
  );
}
