import { readItemData } from "../data/items";
import { BASE_HP, type AttackKey, type DefenseKey } from "../data/gv10";
import type { Ability, Sense } from "../data/schema";
import { beastBase } from "./beastForm";
import type { Character } from "./character";
import type { DerivedSheet, PackIndex } from "./derive";
import { SACRED_WEAPON, allAttacks } from "./equipment";
import type { Movement } from "./movement";
import { OVERRIDE } from "./overrides";
import { ownedBy } from "./rulesets";
import { content } from "../app/store";
import { ui } from "../i18n/ui";

/** A number of the sheet that can be taken apart into what it is made of. */
export type ExplainTarget =
  | { kind: "ac" }
  | { kind: "initiative" }
  | { kind: "speed" }
  | { kind: "passivePerception" }
  | { kind: "spellDc" }
  | { kind: "spellAttack" }
  | { kind: "martialDc" }
  | { kind: "save"; ability: Ability }
  | { kind: "skill"; id: string }
  | { kind: "attack"; itemId: string }
  | { kind: "ability"; ability: Ability }
  /** Hit point maximum: the hit dice with Constitution, plus what features add. */
  | { kind: "hitPoints" }
  /** GV10 defense against attacks (DR, DV, DT): base points plus feature bonuses. */
  | { kind: "gv10Defense"; defense: DefenseKey }
  /** GV10 saving throw (TSR, TSV, TST): base points, half Will, and feature bonuses. */
  | { kind: "gv10Save"; defense: DefenseKey }
  /** GV10 attack bonus (AF, AM, AD): allocated points plus feature bonuses. */
  | { kind: "gv10Attack"; attack: AttackKey }
  /** Vantaggio in combattimento: il bonus che gli avversari ottengono attaccando questo bersaglio. */
  | { kind: "vic" }
  /** I talenti simbolo sacro del sacerdote: quali bonus dà agli alleati entro 10 quadretti. */
  | { kind: "holySymbol" };

/** What a line is: the sheet words it, so this module needs no texts. */
export type ExplainPart =
  | "base"
  | "armor"
  | "shield"
  | "ability"
  | "attackPhysical"
  | "txc"
  | "feature"
  | "proficiency"
  | "expertise"
  | "halfProficiency"
  | "enhancement"
  | "reflex"
  | "halfWill"
  | "fortitude"
  | "benefit"
  | "other"
  /** The written-in combat advantage value. */
  | "vic";

export interface ExplainLine {
  part: ExplainPart;
  value: number;
  /** An entry id (armor, shield, feature) or an ability, for the words of the line. */
  ref?: string;
  /** Optional descriptive text shown instead of/refs the entry name (e.g. "Guerriero 3° (7 pf a livello)"). */
  label?: string;
}

export interface Explained {
  /** The number as the sheet shows it. */
  total: number;
  /** A value forced in Free edit: the lines say what it would have been. */
  forced: boolean;
  lines: ExplainLine[];
  /** The speeds other than walking and the senses, for the number that has them (speed). */
  also?: { movement: Movement; senses: Partial<Record<Sense, number>> };
}

/** Whatever the lines do not account for, so they always add up to the number shown. */
function withRest(total: number, lines: ExplainLine[], rest: ExplainPart = "other"): ExplainLine[] {
  const known = lines.reduce((sum, l) => sum + l.value, 0);
  return known === total ? lines : [...lines, { part: rest, value: total - known }];
}

/** Takes a number of the sheet apart: what each part adds, and where it comes from. */
export function explain(
  target: ExplainTarget,
  sheet: DerivedSheet,
  character: Character,
  index: PackIndex,
): Explained | undefined {
  const pb = sheet.proficiencyBonus;
  switch (target.kind) {
    case "ability": {
      const ability = sheet.abilities[target.ability];
      const lines: ExplainLine[] = [{ part: "base", value: ability.base }];
      // Each source of the bonus (feat, species…) gets its own named line.
      if (ability.bonusSources?.length) {
        for (const { source, value } of ability.bonusSources)
          lines.push({ part: "feature", value, ref: source });
      } else if (ability.bonus !== 0) {
        lines.push({ part: "feature", value: ability.bonus });
      }
      const forced = ability.overridden;
      return {
        total: ability.score,
        forced,
        lines: forced ? lines : withRest(ability.score, lines),
      };
    }

    case "hitPoints": {
      const gv = sheet.gv10;
      const lines: ExplainLine[] = [];
      if (gv) {
        // Point-buy: base HP (il fisso 10) più quanto ogni classe aggiunge per livello.
        lines.push({ part: "base", value: BASE_HP });
        character.classes.forEach((cl) => {
          const entry = index.get(cl.classId);
          const hpPerLevel = (entry?.data as { hpPerLevel?: number } | undefined)?.hpPerLevel;
          if (hpPerLevel) {
            const className = content.value?.name(cl.classId) ?? cl.classId;
            lines.push({
              part: "feature",
              value: hpPerLevel * cl.level,
              ref: cl.classId,
              label: `${className} ${cl.level}° (${hpPerLevel} pf a livello)`,
            });
          }
        });
        // A point of base Fortitude is a hit point more.
        if (gv.fortitudeHp !== 0) lines.push({ part: "fortitude", value: gv.fortitudeHp });
        // Talenti: bonus hpPerLevel da talenti/feat.
        const hpMods = sheet.bonuses.filter((b) => b.target === "hpPerLevel");
        const talentBonus = hpMods.reduce((sum, m) => {
          const owner = index.get(m.source)?.data.class;
          const levels = owner
            ? (character.classes.find((cl) => ownedBy(owner, cl.classId))?.level ?? 0)
            : sheet.level;
          return sum + m.value * levels;
        }, 0);
        // Benefici: bonus hp flat.
        const hpFlat = sheet.bonuses.filter((b) => b.target === "hp");
        const benefitBonus = hpFlat.reduce((sum, b) => sum + b.value, 0);
        if (talentBonus !== 0) lines.push({ part: "feature", value: talentBonus });
        if (benefitBonus !== 0) lines.push({ part: "benefit", value: benefitBonus });
        // Quello che resta.
        const classHp = character.classes.reduce((sum, cl) => {
          const entry = index.get(cl.classId);
          const hpPerLevel = (entry?.data as { hpPerLevel?: number } | undefined)?.hpPerLevel ?? 0;
          return sum + cl.level * hpPerLevel;
        }, 0);
        const extra = gv.hp - BASE_HP - classHp - gv.fortitudeHp - talentBonus - benefitBonus;
        if (extra !== 0) lines.push({ part: "other", value: extra });
      } else {
        // The hit dice as deriveSheet works them out: the full die at the first level of the
        // first class, then the rolled value (or the average), Constitution at every level.
        const conMod = sheet.abilities.con.modifier;
        let dice = 0;
        character.classes.forEach((cl, position) => {
          const die = (index.get(cl.classId)?.data as { hitDie?: number } | undefined)?.hitDie;
          if (!die) return;
          for (let lvl = 1; lvl <= cl.level; lvl++) {
            const first = position === 0 && lvl === 1;
            const roll = first ? die : (cl.hpRolls?.[lvl - 1] ?? Math.floor(die / 2) + 1);
            dice += Math.max(1, roll + conMod);
          }
        });
        lines.push({ part: "base", value: dice });
        // shortcut: sheet.bonuses is deduped by source, so two identical bonuses from one
        // source count once here; withRest below absorbs any difference.
        const added = sheet.bonuses
          .filter((b) => b.target === "hpPerLevel" || b.target === "hp")
          .reduce((sum, b) => {
            if (b.target === "hp") return sum + b.value;
            const owner = index.get(b.source)?.data.class;
            const levels = owner
              ? (character.classes.find((cl) => ownedBy(owner, cl.classId))?.level ?? 0)
              : sheet.level;
            return sum + b.value * levels;
          }, 0);
        if (added !== 0) lines.push({ part: "feature", value: added });
      }
      const forced = sheet.hitPoints.overridden;
      // Whatever the lines miss (the 2014 exhaustion halving) joins them as "other".
      return {
        total: sheet.hitPoints.max,
        forced,
        lines: forced ? lines : withRest(sheet.hitPoints.max, lines),
      };
    }

    case "ac": {
      const armored = character.inventory
        .filter((i) => i.equipped)
        .flatMap((i) => {
          const entry = index.get(i.itemId);
          const armor = readItemData(entry)?.armor;
          return armor ? [{ id: i.itemId, shield: armor.category === "shield" }] : [];
        });
      const body = armored.find((a) => !a.shield)?.id;
      const shield = armored.find((a) => a.shield)?.id;
      const lines: ExplainLine[] = sheet.armorClass.parts.map((p) => {
        if (p.source === "armor") return { part: "armor", value: p.value, ref: body };
        if (p.source === "shield") return { part: "shield", value: p.value, ref: shield };
        if (p.source === "dex") return { part: "ability", value: p.value, ref: "dex" };
        if (p.source === "feature") return { part: "feature", value: p.value, ref: p.feature };
        return { part: "base", value: p.value };
      });
      // G.V. punto-buy: la CA è metà dei Riflessi (arrotondato per difetto) più armatura e scudo.
      // La voce "Riflessi" spiega la differenza tra la somma delle parti e il totale.
      if (character.system === "gv10") {
        const reflexTotal = sheet.gv10?.defenses?.reflex?.base?.total ?? 0;
        const reflexContribution =
          reflexTotal >= 0 ? Math.floor(reflexTotal / 2) : reflexTotal;
        if (reflexContribution !== 0) {
          lines.push({ part: "reflex", value: reflexContribution });
        }
      }
      return { total: sheet.armorClass.value, forced: sheet.armorClass.overridden, lines };
    }

    case "initiative": {
      const dex = sheet.abilities.dex.modifier;
      const bonuses = sheet.bonuses.filter((b) => b.target === "initiative");
      const lines: ExplainLine[] = [
        { part: "ability", value: dex, ref: "dex" },
        ...bonuses.map((b) => ({ part: "feature" as const, value: b.value, ref: b.source })),
      ];
      const forced = typeof character.overrides[OVERRIDE.initiative] === "number";
      return {
        total: sheet.initiative,
        forced,
        lines: forced ? lines : withRest(sheet.initiative, lines, "halfProficiency"),
      };
    }

    case "speed": {
      const beast = index.get(character.play.wildShape?.monster ?? "");
      const walk = beast && beastBase(beast).walk;
      const base = sheet.baseSpeed;
      const bonuses = sheet.bonuses.filter((b) => b.target === "speed");
      const lines: ExplainLine[] = [
        { part: "base", value: typeof base === "number" ? base : 0 },
        ...bonuses.map((b) => ({ part: "feature" as const, value: b.value, ref: b.source })),
      ];
      const forced = walk === undefined && typeof character.overrides[OVERRIDE.speed] === "number";
      const total = sheet.speed ?? 0;
      // G.V. punto-buy: oltre alla camminata, si può correre (+2 velocità) e strisciare
      // (rallentati 3); nuotare e scalare sono già a metà velocità in sheet.movement.
      // Correre e strisciare si calcolano sul totale (bonus velocità inclusi), non sulla sola base.
      let movement: Movement = sheet.movement;
      if (character.system === "gv10") {
        movement = {
          ...sheet.movement,
          run: { feet: total + 2 },
          crawl: { feet: Math.max(0, total - 3) },
        } as Movement;
      }
      return {
        total,
        forced,
        lines: forced ? lines : withRest(total, lines),
        also: { movement, senses: sheet.senses },
      };
    }

    case "passivePerception": {
      // 10 and what the Perception check adds.
      const skill = explain(
        { kind: "skill", id: `${character.ruleset}:skill/perception` },
        sheet,
        character,
        index,
      );
      if (!skill) return undefined;
      return {
        total: sheet.passivePerception,
        forced: skill.forced,
        lines: [{ part: "base", value: 10 }, ...skill.lines],
      };
    }

    case "spellDc":
    case "spellAttack": {
      const caster = sheet.spellcasters[0];
      if (!caster) return undefined;
      const total = target.kind === "spellDc" ? caster.saveDc : caster.attackBonus;
      // G.V.: il bonus di competenza non si applica ai tiri salvezza e agli attacchi di incantesimo
      const addProficiency = character.system !== "gv10";
      const lines: ExplainLine[] = [
        ...(target.kind === "spellDc" ? [{ part: "base" as const, value: 8 }] : []),
        { part: "ability" as const, value: sheet.abilities[caster.ability].modifier, ref: caster.ability },
        ...(addProficiency ? [{ part: "proficiency" as const, value: pb }] : []),
      ];
      return { total, forced: false, lines: withRest(total, lines) };
    }

    case "martialDc": {
      const better = sheet.abilities.dex.modifier > sheet.abilities.str.modifier ? "dex" : "str";
      const lines: ExplainLine[] = [
        { part: "base", value: 8 },
        { part: "ability", value: sheet.abilities[better].modifier, ref: better },
        { part: "proficiency", value: pb },
      ];
      const forced = typeof character.overrides[OVERRIDE.martialSaveDc] === "number";
      return { total: sheet.martialSaveDc, forced, lines };
    }

    case "save": {
      const save = sheet.saves[target.ability];
      // G.V.: il bonus di competenza non si applica ai tiri salvezza
      const addProficiency = character.system !== "gv10" && save.proficient;
      const lines: ExplainLine[] = [
        { part: "ability", value: sheet.abilities[target.ability].modifier, ref: target.ability },
        ...(addProficiency ? [{ part: "proficiency" as const, value: pb }] : []),
        // What features add to every saving throw (an aura of protection).
        ...sheet.bonuses
          .filter((m) => m.target === "save")
          .map((m) => ({ part: "feature" as const, value: m.value, ref: m.source })),
      ];
      const forced = typeof character.overrides[OVERRIDE.save(target.ability)] === "number";
      return { total: save.bonus, forced, lines: forced ? lines : withRest(save.bonus, lines) };
    }

    case "skill": {
      const skill = sheet.skills.find((s) => s.id === target.id);
      if (!skill) return undefined;
      const mod = sheet.abilities[skill.ability].modifier;
      const lines: ExplainLine[] = [{ part: "ability", value: mod, ref: skill.ability }];
      const rest = skill.bonus - mod;
      // G.V.: il bonus di competenza non si applica alle competenze
      const addProficiency = character.system !== "gv10" && skill.proficient;
      if (addProficiency) {
        lines.push({ part: "proficiency", value: pb });
        if (rest === 2 * pb) lines.push({ part: "expertise", value: pb });
      } else if (rest > 0) {
        lines.push({ part: "halfProficiency", value: rest });
      }
      const slug = target.id.split("/")[1] ?? "";
      const forced = typeof character.overrides[OVERRIDE.skill(slug)] === "number";
      return { total: skill.bonus, forced, lines: forced ? lines : withRest(skill.bonus, lines) };
    }

    case "attack": {
      const attack = allAttacks(sheet).find((a) => a.itemId === target.itemId);
      if (!attack) return undefined;
      const mods = (attack.modifiers ?? []).filter((m) => m.target === "attack");
      const lines: ExplainLine[] = [
        ...(attack.proficient ? [{ part: "proficiency" as const, value: pb }] : []),
        ...(attack.enhancement > 0
          ? [{ part: "enhancement" as const, value: attack.enhancement }]
          : []),
        // The Channel Divinity: Sacred Weapon, while it is on the weapon.
        ...(attack.sacredWeapon
          ? [
              {
                part: "feature" as const,
                value: attack.sacredWeapon,
                ref:
                  sheet.features.find((f) => SACRED_WEAPON.test(f)) ??
                  "channel-divinity-sacred-weapon",
              },
            ]
          : []),
        ...mods.map((m) => ({ part: "feature" as const, value: m.value, ref: m.source })),
      ];
      // The weapon's TXC (tiro per colpire) is added in deriveAttacks but is not one of the
      // attack modifiers, so pull it out of the rest and give it its own line.
      const txc =
        (index.get(attack.itemId)?.data as { weapon?: { txc?: number } })?.weapon?.txc ?? 0;
      // G.V. punto-buy: l'attacco fisico (AF) ha una voce propria, non la caratteristica.
      const rest = attack.attackBonus - lines.reduce((sum, l) => sum + l.value, 0) - txc;
      return {
        total: attack.attackBonus,
        forced: false,
        lines: [
          ...(txc !== 0 ? [{ part: "txc" as const, value: txc, ref: attack.itemId }] : []),
          { part: character.system === "gv10" ? "attackPhysical" : "ability", value: rest },
          ...lines,
        ],
      };
    }

    case "gv10Defense": {
      const gv = sheet.gv10;
      if (!gv) return undefined;
      const d = gv.defenses[target.defense];
      const lines: ExplainLine[] = [{ part: "base", value: d.base.allocated }];
      // Il bonus al punteggio base viene da talenti/oggetti: ogni fonte ha la sua riga.
      for (const [source, value] of Object.entries(d.baseBonusBySource ?? {})) {
        if (value === 0) continue;
        const entry = index.get(source);
        lines.push({
          part: entry?.data?.category === "armor" ? ("armor" as const) : ("feature" as const),
          value,
          ref: source,
        });
      }
      // Ogni fonte del bonus alla difesa (armatura, talento…) ha la sua riga.
      for (const [source, value] of Object.entries(d.defenseBonusBySource ?? {})) {
        if (value === 0) continue;
        const entry = index.get(source);
        lines.push({
          part: entry?.data?.category === "armor" ? ("armor" as const) : ("feature" as const),
          value,
          ref: source,
        });
      }
      return { total: d.defense, forced: false, lines: withRest(d.defense, lines) };
    }

    case "gv10Save": {
      const gv = sheet.gv10;
      if (!gv) return undefined;
      const d = gv.defenses[target.defense];
      const halfWill = Math.floor(gv.defenses.will.base.total / 2);
      const lines: ExplainLine[] = [{ part: "base", value: d.base.allocated }];
      // Il bonus al punteggio base viene da talenti/oggetti: ogni fonte ha la sua riga.
      for (const [source, value] of Object.entries(d.baseBonusBySource ?? {})) {
        if (value === 0) continue;
        const entry = index.get(source);
        lines.push({
          part: entry?.data?.category === "armor" ? ("armor" as const) : ("feature" as const),
          value,
          ref: source,
        });
      }
      if (halfWill > 0) lines.push({ part: "halfWill", value: halfWill, ref: "will" });
      // Il bonus al tiro salvezza viene da talenti/oggetti: ogni fonte ha la sua riga.
      for (const [source, value] of Object.entries(d.saveBonusBySource ?? {})) {
        if (value === 0) continue;
        const entry = index.get(source);
        lines.push({
          part: entry?.data?.category === "armor" ? ("armor" as const) : ("feature" as const),
          value,
          ref: source,
        });
      }
      const rest = d.save - d.base.total - halfWill;
      if (rest !== 0) lines.push({ part: "feature", value: rest });
      return { total: d.save, forced: false, lines: withRest(d.save, lines) };
    }

    case "gv10Attack": {
      const gv = sheet.gv10;
      if (!gv) return undefined;
      const a = gv.attacks[target.attack];
      const lines: ExplainLine[] = [{ part: "base", value: a.allocated }];
      if (a.bonus !== 0) lines.push({ part: "feature", value: a.bonus });
      return { total: a.total, forced: false, lines: withRest(a.total, lines) };
    }

    case "vic": {
      const play = character.play;
      const value = play.vic ?? 0;
      const lines: ExplainLine[] = [
        { part: "vic" as const, value, label: ui("gv10.vic") },
      ];
      // Le condizioni attive che concedono vantaggio in combattimento verso questo personaggio.
      for (const id of play.conditions) {
        const granted = vicGrantedBy(id);
        if (granted !== undefined) {
          lines.push({
            part: "feature" as const,
            value: granted,
            ref: id,
            label: content.value?.name(id) ?? id,
          });
        }
      }
      return { total: value, forced: false, lines };
    }

    case "holySymbol": {
      const allIds = [...new Set([...(sheet.features ?? []), ...(character.feats ?? [])])];
      const symbols = allIds.filter((id) =>
        id.includes("simbolo-sacro") || id.includes("symbol")
      );
      const lines: ExplainLine[] = symbols.map((id) => {
        const name = content.value?.name(id) ?? id;
        const desc = content.value?.text(id, "desc");
        const label = desc ? `${name} — ${desc}` : name;
        return {
          part: "feature" as const,
          value: 0,
          ref: id,
          label,
        };
      });
      return { total: 0, forced: false, lines };
    }
  }
}

/** The combat advantage a condition in force grants toward whoever has it: `2` for the standard ones. */
function vicGrantedBy(id: string): number | undefined {
  const slug = id.split("/").pop() ?? "";
  if (slug === "prone" || slug === "stunned") return 2;
  return undefined;
}
