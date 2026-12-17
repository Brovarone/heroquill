import { ui } from "../../i18n/ui";
import type { UiKey } from "../../i18n/ui";
import { distance } from "../../i18n/units";

interface SpellData {
  castAction?: string;
  recoveryAction?: string;
  maintainAction?: string;
  attackType?: string;
  damage?: {
    damageType?: { index: string };
    damageAtSlotLevel?: Record<string, string>;
    damageAtCharacterLevel?: Record<string, string>;
  }[];
  healAtSlotLevel?: Record<string, string>;
  dc?: { dcType: { index: string }; dcSuccess?: string };
  areaOfEffect?: { type: string; size: number };
}

/** "8d6 (14d6 with a level 9 slot)": what a spell does at first and how far it grows. */
function scaled(table: Record<string, string>, byCharacter: boolean): string {
  const levels = Object.keys(table).sort((a, b) => Number(a) - Number(b));
  const first = levels[0];
  const last = levels[levels.length - 1];
  if (first === undefined || last === undefined) return "";
  const from = table[first] ?? "";
  const to = table[last] ?? "";
  if (from === to) return from;
  const note = ui(byCharacter ? "spells.atCharacterLevel" : "spells.atSlotLevel", { level: last });
  return `${from} (${to} ${note})`;
}

const ACTION_LABEL: Record<string, UiKey> = {
  standard: "gv10.action.standard",
  move: "gv10.action.move",
  minor: "gv10.action.minor",
  extended: "gv10.action.extended",
  maxStandard: "gv10.action.maxStandard",
  fullRound: "gv10.action.fullRound",
  free: "gv10.action.free",
  turn: "gv10.action.turn",
  day: "gv10.action.day",
  immediateReaction: "gv10.action.immediateReaction",
  immediateInterrupt: "gv10.action.immediateInterrupt",
};

/** The words for an action of the round (`standard`, `minor`, `move`, `day`): undefined for anything else. */
export function spellActionLabel(action: string | undefined): string | undefined {
  const key = action ? ACTION_LABEL[action] : undefined;
  return key ? ui(key) : undefined;
}

/**
 * Targets and descriptors of a spell, as its pack writes them (texts, not data: the engine does not
 * read them, but the player does, so the sheet shows them like the other meta texts).
 */
export interface SpellTexts {
  targets?: string;
  descriptors?: string;
}

/** Attack, damage, healing, saving throw and area of a spell, as rows for its details (SRD data). */
export function spellFacts(
  data: SpellData,
  abilityName: (index: string) => string,
  texts?: SpellTexts,
): [string, string][] {
  const rows: [string, string][] = [];
  if (texts?.descriptors) rows.push([ui("spells.descriptors"), texts.descriptors]);
  if (texts?.targets) rows.push([ui("spells.targets"), texts.targets]);
  const recovery = spellActionLabel(data.recoveryAction);
  if (recovery) rows.push([ui("spells.recovery"), recovery]);
  const maintain = spellActionLabel(data.maintainAction);
  if (maintain) rows.push([ui("spells.maintain"), maintain]);
  if (data.attackType)
    rows.push([
      ui("spells.attack"),
      ui(data.attackType === "melee" ? "spells.attackMelee" : "spells.attackRanged"),
    ]);
  for (const part of data.damage ?? []) {
    const table = part.damageAtSlotLevel ?? part.damageAtCharacterLevel;
    if (!table) continue;
    const type = part.damageType?.index;
    const typeName = type ? (ui(`hb.o.${type}` as UiKey) ?? type).toLowerCase() : "";
    rows.push([
      ui("spells.damage"),
      `${scaled(table, !part.damageAtSlotLevel).replaceAll("MOD", ui("spells.mod"))}${typeName ? ` ${typeName}` : ""}`,
    ]);
  }
  if (data.healAtSlotLevel)
    rows.push([
      ui("spells.healing"),
      scaled(data.healAtSlotLevel, false).replaceAll("MOD", ui("spells.mod")),
    ]);
  if (data.dc) {
    const success = data.dc.dcSuccess;
    const effect =
      success === "half" ? ui("spells.saveHalf") : success === "none" ? ui("spells.saveNone") : "";
    rows.push([
      ui("spells.save"),
      `${abilityName(data.dc.dcType.index)}${effect ? ` · ${effect}` : ""}`,
    ]);
  }
  if (data.areaOfEffect) {
    const { type, size } = data.areaOfEffect;
    rows.push([ui("spells.area"), `${ui(`spells.area.${type}` as UiKey)} ${distance(size)}`]);
  }
  return rows;
}

