import { content } from "../app/store";
import { itemData, type ArmorData, type WeaponData } from "../data/items";
import { type UiKey, signed, ui } from "../i18n/ui";
import { distance } from "../i18n/units";
import { damageName } from "./damageName";

/** What kind of armor or weapon an item is ("Light armor", "Martial weapon · Melee"), if it is one. */
export function itemTag(id: string): string | undefined {
  const entry = content.value?.index.get(id);
  if (!entry) return undefined;
  try {
    const data = itemData(entry);
    if (data.armor) {
      const a = data.armor as { category?: string; group?: string };
      return ui(`item.tag.${a.group ?? a.category}` as UiKey);
    }
    if (data.weapon) {
      const w = data.weapon as { simple?: boolean; exotic?: boolean; kind: string };
      const tag = w.simple ? "simple" : w.exotic ? "exotic" : "martial";
      return `${ui(`item.tag.${tag}` as UiKey)} · ${ui(`hb.o.${w.kind}` as UiKey)}`;
    }
  } catch {
    // An item the engine cannot read has no tag.
  }
  return undefined;
}

/** An item's name followed by its kind in brackets, for lists where the name alone says little. */
export function itemLabel(id: string): string {
  const name = content.value?.name(id) ?? id;
  const tag = itemTag(id);
  return tag ? `${name} [${tag}]` : name;
}

/** The kind of an item, as a small note after its name. */
export function ItemTag({ id }: { id: string }) {
  const tag = itemTag(id);
  return tag ? <span class="item-tag">[{tag}]</span> : null;
}

/** The numbers of a weapon or armor on one line: damage and properties, or armor class and needs. */
export function itemFacts(id: string): string | undefined {
  const c = content.value;
  const entry = c?.index.get(id);
  if (!c || !entry) return undefined;
  try {
    // G.V. weapons/armors carry their own fields (txc, dmg1..., ca, rd, dr...).
    const w = entry.data.weapon as { txc?: number; dmg1?: string; group?: string } | undefined;
    if (w && typeof w.txc === "number") {
      const parts: string[] = [];
      parts.push(`${ui("item.facts.group", { value: w.group ?? "" })}`);
      parts.push(`${ui("item.facts.txc", { value: signed(w.txc as number) })}`);
      parts.push(`${ui("item.facts.dmg1", { value: w.dmg1 ?? "" })}`);
      return parts.join(" · ");
    }
    const a = entry.data.armor as { ca?: number; rd?: number; dr?: number; movement?: number; group?: string } | undefined;
    if (a && typeof a.ca === "number") {
      const parts: string[] = [];
      parts.push(ui(`item.tag.${a.group}` as UiKey));
      parts.push(`${ui("item.facts.ac", { value: a.ca })}`);
      parts.push(`${ui("item.facts.rd", { value: a.rd ?? 0 })}`);
      parts.push(`${ui("item.facts.dr", { value: a.dr ?? 0 })}`);
      if (a.movement && a.movement !== 0)
        parts.push(`${ui("item.facts.movement", { value: a.movement })}`);
      return parts.join(" · ");
    }
    // 5e weapons
    const w5e = entry.data.weapon as WeaponData | undefined;
    if (w5e) {
      const parts: string[] = [];
      if (w5e.damage)
        parts.push(
          `${w5e.damage.dice}${entry.data.enhancement ? ` +${entry.data.enhancement}` : ""} ${damageName(w5e.damage.type)}`.trim(),
        );
      if (w5e.twoHandedDamage) parts.push(`${ui("sheet.twoHanded")} ${w5e.twoHandedDamage.dice}`);
      for (const p of w5e.properties) if (c.index.has(p)) parts.push(c.name(p));
      if (w5e.kind === "ranged" && w5e.range.long)
        parts.push(`${distance(w5e.range.normal)} / ${distance(w5e.range.long)}`);
      return parts.join(" · ") || undefined;
    }
    // 5e armor
    const a5e = entry.data.armor as ArmorData | undefined;
    if (a5e) {
      const parts: string[] = [];
      if (a5e.category === "shield") parts.push(ui("item.facts.shieldAc", { value: a5e.base }));
      else {
        let ac = ui("item.facts.ac", { value: a5e.base });
        if (a5e.dexBonus)
          ac += ` ${a5e.maxDexBonus === undefined ? ui("item.facts.dex") : ui("item.facts.dexMax", { max: a5e.maxDexBonus })}`;
        parts.push(ac);
      }
      if (a5e.strengthMinimum > 0) parts.push(ui("item.facts.str", { n: a5e.strengthMinimum }));
      if (a5e.stealthDisadvantage) parts.push(ui("item.facts.stealth"));
      for (const p of a5e.properties ?? []) if (c.index.has(p)) parts.push(c.name(p));
      return parts.join(" · ");
    }
  } catch {
    // An item the engine cannot read has no facts.
  }
  return undefined;
}
