import { type Signal, signal } from "@preact/signals";
import {
  addLog,
  changePlay,
  concentrationAlert,
  rollCheck,
  rollDiceText,
  vitals,
} from "../../app/play";
import { character, content, sheet } from "../../app/store";
import { offerUndo } from "../../app/undo";
import { type CastSources, castOptions, payCast, planCast, refundCast } from "../../engine/casting";
import type { PlayState } from "../../engine/character";
import type { DerivedSheet } from "../../engine/derive";
import { durationRounds } from "../../engine/durations";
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
import { startCast } from "../play/CastDialog";
import { ChecksIcon, FocusIcon, HealIcon, MagicSwirlIcon, RapidshareArrowIcon, RodOfAsclepiusIcon, SaveIcon } from "../play/icons";
import { reserveName } from "../reserveName";
import { StoneBadge, type StoneKind } from "./StoneBadge";
import { damageLabel } from "../rules/ActionButtons";
import { Panel } from "../sheet/parts";
import type { SpellRow } from "../spellRows";
import { spellDetail } from "../spells/SpellInfo";
import { spellActionLabel } from "../spells/spellFacts";

/** The powers whose last attack was a critical hit: its damage rolls the dice twice, once. */
const criticalPower = signal<string | undefined>(undefined);

/** Per power: has the damage already been spent this cast cycle (reset at recovery). */
const damageUsed = new Map<string, Signal<boolean>>();
function damageUsedSignal(id: string): Signal<boolean> {
  let s = damageUsed.get(id);
  if (!s) {
    s = signal(false);
    damageUsed.set(id, s);
  }
  return s;
}

/** The powers of a priest: the domain powers of a priest caster, always available. */
export function priestPowers(s: DerivedSheet): SpellRow[] {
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
  return rows.sort(
    (a, b) =>
      a.level - b.level ||
      (content.value?.name(a.id)?.localeCompare(content.value?.name(b.id)) ?? 0),
  );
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
    castAction?: string;
    recoveryAction?: string;
    maintainAction?: string;
  };
  const name = c.name(id);
  const caster = s.spellcasters.find((x) => data.classes?.includes(x.classId)) ?? s.spellcasters[0];
  const modifier = caster ? s.abilities[caster.ability].modifier : 0;
  // Un potere del sacerdote tira con l'attacco divino, quello del mago con l'attacco magico.
  const attackLabel: string = caster?.classId?.includes("priest")
    ? ui("play.spellAttackDivine")
    : ui("play.spellAttack");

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
  // Il potere porta la scuola = id del dominio (es. "natura" o "natura:sottoscuola"): ne riprende il colore a schermo.
  const domainId = (data.school ?? "").split(":")[0];

  const hasEffects = (c.index.get(id)?.effects.length ?? 0) > 0;
  const active = (play.activeSpells ?? []).includes(id);

  // Infervorato: Punti Divini a metà o meno; entra ed esce automaticamente al varcare la soglia, come il sanguinante.
  const pdReserve = sources.points;
  const pdLeft = pdReserve ? resourceLeftNow(play, pdReserve.id, pdReserve.max) : 0;
  const infervorato = Boolean(pdReserve && pdLeft <= Math.floor(pdReserve.max / 2));

  const canCast = plan.type !== "none" && pdLeft >= pointCost;
  const toRecover = (play.toRecover ?? []).includes(id);
  const sa = s.gv10 ? spellActions(c.index.get(id)?.data) : undefined;
  const gate = sa ? castSpell(play, id, sa) : undefined;
  const blocked = gate && "refused" in gate ? gate.refused : undefined;
  const hasAttack = rolls.attack && caster;
  const hasHeal = rolls.heal;
  const hasDamage = rolls.damage.length > 0;
  // Si può lanciare solo se non è già in recupero e si possono pagare i PD.
  const canLaunch = !toRecover && canCast && options.length > 0;
  const damageDisabled = !toRecover || damageUsedSignal(id).value || !hasDamage;
  const castDisabled = blocked !== undefined || plan.type !== "spend";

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
          changePlay(
            (_) => {
              const r = castSpell(_, id, sa);
              return "refused" in r ? _ : r.play;
            },
            { undo: false },
          );
        }
      },
      onUndo: () => {
        if (sa) changePlay((_) => restoreCast(_, before), { undo: false });
      },
    });
  };

  const recover = () => {
    const r = sa ? recoverSpell(play, id, sa) : undefined;
    if (r && "play" in r) {
      changePlay((_) => r.play, { undo: false });
      damageUsedSignal(id).value = false;
    }
  };

  // Spende i PD, mette il potere in recupero, poi esegue l'atto (attacco / cura / nulla).
  // Dopo il lancio il danno si può tirare finché non viene usato.
  const castAndAct = (act: () => void) => {
    if (blocked !== undefined) return;
    if (plan.type !== "spend") return;
    if (sa) {
      const cd = armorConcentrationCd(character.value, content.value?.index, id);
      if (cd !== undefined && !window.confirm(ui("play.concentrationArmor", { dc: cd }))) return;
    }
    const p = character.value.play;
    const paid = payCast(p, plan.option);
    if (paid === p) return;
    let next: PlayState = paid;
    if (sa) {
      const r = castSpell(paid, id, sa);
      if ("refused" in r) return;
      next = r.play;
    }
    const before = snapshotOf(p);
    changePlay(() => next, { undo: false });
    offerUndo(`${name}: ${ui("play.cast")}`, () => {
      changePlay((pp) => refundCast(restoreCast(pp, before), plan.option), { undo: false });
    });
    damageUsedSignal(id).value = false;
    act();
  };

  const actionsOf = (spell: string) => spellActions(c.index.get(spell)?.data);

  return (
    <li class="play-card power-card" data-focus={concentrating ? "on" : undefined}>
      <span class="card-badge" aria-hidden="true" data-domain={domainId || undefined}>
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
          {pdReserve && (
            <span class="stone-action-line">
              <span class="stone-action-icon"><RodOfAsclepiusIcon /></span>
              <StoneBadge
                kind={(data.castAction ?? "standard") as StoneKind}
                state="intact"
                label={spellActionLabel(data.castAction ?? "standard")}
                className="stone-badge--compact"
              />
            </span>
          )}
          {pdReserve && data.recoveryAction && <span class="stone-gap" />}
          {data.recoveryAction && (
            <span class="stone-action-line">
              <span class="stone-action-icon"><RapidshareArrowIcon /></span>
              <StoneBadge
                kind={data.recoveryAction as StoneKind}
                state="intact"
                label={spellActionLabel(data.recoveryAction)}
                className="stone-badge--compact"
              />
            </span>
          )}
          {data.recoveryAction && data.maintainAction && <span class="stone-gap" />}
          {data.maintainAction && (
            <span class="stone-action-line">
              <span class="stone-action-icon"><MagicSwirlIcon /></span>
              <StoneBadge
                kind={data.maintainAction as StoneKind}
                state="intact"
                label={spellActionLabel(data.maintainAction)}
                className="stone-badge--compact"
              />
            </span>
          )}
          {infervorato && c.text(id, "infervorato") && (
            <span class="infervorato-row">{c.text(id, "infervorato")}</span>
          )}
        </span>
      </div>

      {pdReserve && (
        <span
          class={`money-bag${infervorato ? " infervorato" : ""}`}
          data-reserve={caster?.reserve ?? ""}
          title={reserveName(caster?.reserve ?? "")}
          aria-label={`${reserveName(caster?.reserve ?? "")} ${pointCost}`}
        >
          {pointCost}
        </span>
      )}

      <div class="card-actions">
        {canLaunch && (
          <>
            {hasAttack ? (
              <button
                type="button"
                class="card-btn card-primary card-roll card-attack"
                disabled={castDisabled}
                onClick={() => {
                  castAndAct(() => {
                    const roll = rollCheck(
                      `${name} - ${attackLabel}`,
                      caster.attackBonus,
                      undefined,
                      undefined,
                      "attack",
                    );
                    criticalPower.value = roll.critical ? id : undefined;
                  });
                }}
              >
                <ChecksIcon />
                <span>{attackLabel}</span>
                <b>{signed(caster.attackBonus)}</b>
              </button>
            ) : hasHeal ? (
              <button
                type="button"
                class="card-btn card-primary card-roll card-heal"
                disabled={castDisabled}
                onClick={() => {
                  castAndAct(() => {
                    const label = `${name} - ${ui("play.spellHeal")}`;
                    let total: number | undefined;
                    if (rolls.healFixed !== undefined) {
                      total = rolls.healFixed;
                      addLog({ label, detail: rolls.heal ?? "", total });
                    } else if (rolls.heal) {
                      const roll = rollDiceText(label, rolls.heal);
                      total = roll?.total;
                    }
                    if (total !== undefined) {
                      const v = vitals();
                      if (v) changePlay((p) => applyHealing(p, v.max, total));
                    }
                  });
                }}
              >
                <HealIcon />
                <span>
                  {ui("play.spellHealDice", { dice: String(rolls.healFixed ?? rolls.heal ?? "") })}
                </span>
              </button>
            ) : hasDamage ? (
              <button
                type="button"
                class="card-btn card-primary"
                disabled={castDisabled}
                onClick={() => castAndAct(() => {})}
              >
                {ui("play.cast")}
              </button>
            ) : (
              <button
                type="button"
                class="card-btn card-primary"
                disabled={castDisabled}
                onClick={cast}
              >
                {ui("play.cast")}
              </button>
            )}
          </>
        )}
        {blocked === "toRecover" && <small class="card-warn">{ui("gv10.toRecover")}</small>}
        {blocked === "noAction" && <small class="card-warn">{ui("gv10.noAction")}</small>}
        {toRecover && (
          <button type="button" class="card-btn" onClick={recover}>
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
        {rolls.damage.map((part) => {
          const dice = critical ? doubleDice(part.dice) : part.dice;
          // Il danno si tira solo dopo aver lanciato il potere, poi si disattiva fino al recupero.
          return (
            <button
              key={`${part.type}${part.dice}`}
              type="button"
              class="card-btn card-roll card-damage"
              data-damage={part.type}
              disabled={damageDisabled}
              onClick={() => {
                rollDiceText(`${name} (${damageLabel(part, dice)})`, dice);
                criticalPower.value = undefined;
                damageUsedSignal(id).value = true;
              }}
            >
              {damageLabel(part, dice)}
            </button>
          );
        })}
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
