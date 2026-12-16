import { signal } from "@preact/signals";
import {
  addLog,
  changePlay,
  concentrationAlert,
  rollCheck,
  rollDiceText,
  vitals,
} from "../../app/play";
import { character, content, sheet } from "../../app/store";
import { type CastSources, castOptions, planCast } from "../../engine/casting";
import { durationRounds } from "../../engine/durations";
import type { DerivedSheet } from "../../engine/derive";
import type { PlayState } from "../../engine/character";
import {
  castSpell,
  dropMaintenance,
  recoverSpell,
  restoreCast,
  snapshotOf,
  spellActions,
} from "../../engine/gv10/round";
import { armorConcentrationCd } from "../../engine/gv10/weapons";
import { doubleDice } from "../../engine/monsterRolls";
import {
  applyHealing,
  endConcentration,
  setSpellActive,
  startConcentration,
} from "../../engine/play";
import { type SpellRollData, spellRolls } from "../../engine/spellRolls";
import { signed, ui } from "../../i18n/ui";
import { Panel } from "../sheet/parts";
import { type SpellRow } from "../spellRows";
import { spellDetail } from "../spells/SpellInfo";
import { damageLabel } from "../rules/ActionButtons";
import { spellActionLabel } from "../spells/spellFacts";
import { startCast } from "../play/CastDialog";
import { ChecksIcon, FocusIcon, HealIcon, SaveIcon } from "../play/icons";

/** The powers whose last attack was a critical hit: its damage rolls the dice twice, once. */
const criticalPower = signal<string | undefined>(undefined);

/** The powers of a priest: the domain powers of a priest caster, always available. */
function priestPowers(s: DerivedSheet): SpellRow[] {
  const rows: SpellRow[] = [];
  const seen = new Set<string>();
  for (const caster of s.spellcasters) {
    // Solo il sacerdote spende Punti Divini (reserve definito, es. "pd");
    // il mago usa gli slot o i Punti Magici.
    if (!caster.lists || caster.reserve === undefined) continue;
    for (const id of caster.lists.domainPowers ?? []) {
      if (seen.has(id)) continue;
      seen.add(id);
      const entry = content.value?.index.get(id);
      const level = (entry?.data as SpellRollData & { level?: number }).level ?? 0;
      rows.push({ id, level, alwaysPrepared: false, atWill: false });
    }
  }
  return rows.sort((a, b) => a.level - b.level || (content.value?.name(a.id)?.localeCompare(content.value?.name(b.id)) ?? 0));
}

/** One power: name, PD cost, buttons to cast it and roll it. */
function PowerCard({ row, s }: { row: SpellRow; s: DerivedSheet }) {
  const c = content.value;
  if (!c) return null;
  const { id, level } = row;
  const play = character.value.play;
  const data = (c.index.get(id)?.data ?? {}) as SpellRollData & {
    classes?: string[];
    school?: string;
    concentration?: boolean;
    ritual?: boolean;
    pointCost?: number;
  };
  const name = c.name(id);
  const caster = s.spellcasters.find((x) => data.classes?.includes(x.classId)) ?? s.spellcasters[0];
  const modifier = caster ? s.abilities[caster.ability].modifier : 0;

  const reserveCounter = caster?.reserve
    ? s.resources.find((r) => r.id === `reserve:${caster.reserve}`)
    : undefined;
  const pointCost = typeof data.pointCost === "number" ? data.pointCost : level;
  const sources: CastSources = {
    spellSlots: [],
    ...(caster?.reserve && {
      points: {
        id: `reserve:${caster.reserve}`,
        max: reserveCounter?.max ?? 0,
        cost: pointCost,
        limit: caster.spellLimit,
      },
    }),
  };
  const options = castOptions(play, { id, level }, sources);
  const plan = planCast(options);

  const rollsAt = (at: number) =>
    spellRolls(data, {
      slotLevel: at,
      characterLevel: s.level,
      modifier,
      bonuses: s.spellDamage,
      spellId: id,
      healing: s.spellHealing,
    });
  const rolls = rollsAt(level);
  const concentrating = play.concentration === id;
  const critical = criticalPower.value === id;
  const school = data.school ? c.name(`${character.value.ruleset}:school/${data.school}`) : "";
  // Il potere porta la scuola = id del dominio (es. "natura" o "natura:sottoscuola"): ne riprende il colore a schermo.
  const domainId = (data.school ?? "").split(":")[0];
  const time = c.text(id, "castingTime")?.split(",")[0];

  const hasEffects = (c.index.get(id)?.effects.length ?? 0) > 0;
  const active = (play.activeSpells ?? []).includes(id);

  // Infervorato: divine points at or below half max before spending.
  const pdReserve = sources.points;
  const pdLeft = pdReserve ? resourceLeftNow(play, pdReserve.id, pdReserve.max) : 0;
  const infervorato = Boolean(
    pdReserve && pdLeft <= Math.floor(pdReserve.max / 2) && pdLeft >= pdReserve.cost,
  );

  const canCast = plan.type !== "none" && pdLeft >= pointCost;
  const toRecover = (play.toRecover ?? []).includes(id);
  const sa = s.gv10 ? spellActions(c.index.get(id)?.data) : undefined;
  const gate = sa ? castSpell(play, id, sa) : undefined;
  const blocked = gate && "refused" in gate ? gate.refused : undefined;

  const before = snapshotOf(play);
  const cast = () => {
    if (sa) {
      const cd = armorConcentrationCd(character.value, content.value?.index, id);
      if (cd !== undefined && !window.confirm(ui("play.concentrationArmor", { dc: cd }))) return;
    }
    startCast({
      name,
      spell: { id, level },
      sources,
      onCast: () => {
        if (sa) {
          changePlay((_) => {
            const r = castSpell(_, id, sa);
            return "refused" in r ? _ : r.play;
          }, { undo: false });
        }
      },
      onUndo: () => {
        if (sa) changePlay((_) => restoreCast(_, before), { undo: false });
      },
    });
  };

  const recover = () => {
    const r = sa ? recoverSpell(play, id, sa) : undefined;
    if (r && "play" in r) changePlay((_) => r.play, { undo: false });
  };

  const actionsOf = (spell: string) => spellActions(c.index.get(spell)?.data);

  return (
    <li class="play-card power-card" data-focus={concentrating ? "on" : undefined}>
      <span
        class="card-badge"
        aria-hidden="true"
        data-domain={domainId || undefined}
      >
        {level === 0 ? "✦" : level}
      </span>
      <div class="card-head">
        <button
          type="button"
          class="link card-name"
          aria-label={`${ui("spells.info")}: ${name}`}
          onClick={() => {
            spellDetail.value = id;
          }}
        >
          {name}
        </button>
        <span class="card-meta">
          {[school, time, sa?.recovery && `${ui("spells.recovery")} ${spellActionLabel(sa.recovery)}`]
            .filter(Boolean)
            .join(" · ")}
          {data.concentration && <abbr title={ui("spells.concentration")}>C</abbr>}
          {infervorato && <abbr title={ui("gv10.infervorato")}>✦</abbr>}
        </span>
      </div>

      <div class="card-actions">
        {canCast && options.length > 0 && (
          <button
            type="button"
            class="card-btn card-primary"
            disabled={blocked !== undefined}
            onClick={cast}
          >
            {ui("play.cast")}
            {pdReserve && <small> −{pointCost}</small>}
          </button>
        )}
        {blocked === "toRecover" && <small class="card-warn">{ui("gv10.toRecover")}</small>}
        {blocked === "noAction" && <small class="card-warn">{ui("gv10.noAction")}</small>}
        {toRecover && (
          <button
            type="button"
            class="card-btn"
            onClick={recover}
          >
            {ui("gv10.recover")}
          </button>
        )}
        {sa?.maintain && active && (
          <button
            type="button"
            class="card-btn"
            onClick={() => changePlay((p) => dropMaintenance(p, id, actionsOf), { undo: false })}
          >
            {ui("gv10.drop")}
          </button>
        )}
        {rolls.attack && caster && (
          <button
            type="button"
            class="card-btn card-roll card-attack"
            onClick={() => {
              const roll = rollCheck(
                `${name} - ${ui("play.spellAttack")}`,
                caster.attackBonus,
                undefined,
                undefined,
                "attack",
              );
              criticalPower.value = roll.critical ? id : undefined;
            }}
          >
            <ChecksIcon />
            <span>{ui("play.spellAttack")}</span>
            <b>{signed(caster.attackBonus)}</b>
          </button>
        )}
        {rolls.damage.map((part) => {
          const dice = critical ? doubleDice(part.dice) : part.dice;
          return (
            <button
              key={`${part.type}${part.dice}`}
              type="button"
              class="card-btn card-roll card-damage"
              data-damage={part.type}
              onClick={() => {
                rollDiceText(`${name} (${damageLabel(part, dice)})`, dice);
                criticalPower.value = undefined;
              }}
            >
              {damageLabel(part, dice)}
            </button>
          );
        })}
        {rolls.heal && (
          <button
            type="button"
            class="card-btn card-roll card-heal"
            onClick={() => {
              const label = `${name} - ${ui("play.spellHeal")}`;
              if (rolls.healFixed !== undefined)
                addLog({ label, detail: rolls.heal ?? "", total: rolls.healFixed });
              else if (rolls.heal) rollDiceText(label, rolls.heal);
            }}
          >
            <HealIcon />
            <span>{ui("play.spellHealDice", { dice: String(rolls.healFixed ?? rolls.heal ?? "") })}</span>
          </button>
        )}
        {rolls.selfHeal !== undefined && (
          <button
            type="button"
            class="card-btn card-roll card-heal"
            onClick={() => {
              const v = vitals();
              const amount = rolls.selfHeal ?? 0;
              if (!v) return;
              changePlay((p) => applyHealing(p, v.max, amount));
              addLog({
                label: `${name} - ${ui("play.spellHealSelf", { n: amount })}`,
                detail: "",
                total: amount,
              });
            }}
          >
            <HealIcon />
            <span>{ui("play.spellHealSelf", { n: rolls.selfHeal })}</span>
          </button>
        )}
        {rolls.save && caster && (
          <span class="spell-save">
            <SaveIcon />
            {ui("play.spellSave", {
              dc: caster.saveDc,
              ability: c.name(`${character.value.ruleset}:ability/${rolls.save}`),
            })}
          </span>
        )}
        {data.concentration === true && (
          <button
            type="button"
            class="card-btn spell-focus-btn"
            aria-pressed={concentrating}
            onClick={() => {
              concentrationAlert.value = undefined;
              changePlay((p) =>
                concentrating
                  ? endConcentration(p)
                  : startConcentration(p, id, durationRounds(c.text(id, "duration"))),
              );
            }}
          >
            <FocusIcon />
            <span>{ui("play.concentrate")}</span>
          </button>
        )}
        {hasEffects && (
          <button
            type="button"
            class="card-btn spell-effect-btn"
            aria-pressed={active}
            title={ui("play.spellEffectHint")}
            onClick={() => changePlay((p) => setSpellActive(p, id, !active))}
          >
            <span>{ui("play.spellEffect")}</span>
          </button>
        )}
      </div>
    </li>
  );
}

/** How many of a reserve are left now. */
function resourceLeftNow(play: PlayState, id: string, max: number): number {
  const used = play.resourcesUsed?.[id] ?? 0;
  return Math.max(0, max - used);
}

/** The powers the priest can cast, as cards with what to tap at the table. */
export function PlayPowers() {
  const c = content.value;
  const s = sheet.value;
  if (!c || !s) return null;
  const rows = priestPowers(s);

  return (
    <Panel title={ui("play.powers")} className="powers-panel">
      {rows.length === 0 ? (
        <p class="note">{ui("play.powersNone")}</p>
      ) : (
        <ul class="plain power-cards">
          {rows.map((row) => (
            <PowerCard key={row.id} row={row} s={s} />
          ))}
        </ul>
      )}
    </Panel>
  );
}
