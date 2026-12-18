import { character, sheet } from "../../app/store";
import { changePlay } from "../../app/play";
import { setVic } from "../../engine/play";
import { ATTACKS, DEFENSES } from "../../data/gv10";
import type { ExplainTarget } from "../../engine/explain";
import { signed, ui } from "../../i18n/ui";
import { useHoldRepeat } from "../useHoldRepeat";
import { DoubleFaceMaskIcon, GladiusIcon, HolySymbolIcon, WizardStaffIcon, RodOfAsclepiusIcon } from "../play/icons";
import { SaveIcon } from "../play/icons";
import { Stat } from "./Stat";

/** Vantaggio in combattimento: − | valore | +, come sulle monete e sulle difese/attacchi. */
export function VicAdjust() {
  const hold = useHoldRepeat();
  const cur = character.value.play?.vic ?? 0;
  const down = () => {
    if (cur <= 1) changePlay((p) => setVic(p, undefined));
    else changePlay((p) => setVic(p, cur - 1));
  };
  const up = () => changePlay((p) => setVic(p, cur + 1));
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 0.6 }}>
      <button
        type="button"
        class="card-btn hold"
        aria-label={ui("gv10.vicFewer")}
        style={{ padding: "0 0.5rem", minWidth: "2.2rem" }}
        {...hold(down)}
      >
        −
      </button>
      <output style={{ minWidth: "1.4rem", textAlign: "center" }}>{signed(cur)}</output>
      <button
        type="button"
        class="card-btn hold"
        aria-label={ui("gv10.vicMore")}
        style={{ padding: "0 0.5rem", minWidth: "2.2rem" }}
        {...hold(up)}
      >
        +
      </button>
    </div>
  );
}

/** Vantaggio in combattimento di questo bersaglio: mostrato come una difesa, con il link explain. */
export function VicStat() {
  const play = character.value.play;
  const value = play?.vic ?? 0;
  const target: ExplainTarget = { kind: "vic" };
  return (
    <Stat
      icon={<DoubleFaceMaskIcon />}
      short={ui("gv10.vic")}
      full={ui("gv10.vicName")}
      value={value}
      target={target}
      className="gv-vic"
    />
  );
}

/** Priest's holy symbol: icon with how many holy-symbol talents the character has,
 * and an explain link that lists them. Hidden for non-priests and when none is known. */
export function HolySymbolStat() {
  const s = sheet.value;
  const ch = character.value;
  const isPriest = ch.classes.some((cl) => cl.classId.includes("priest"));
  const allIds = [...new Set([...(s?.features ?? []), ...(ch?.feats ?? [])])];
  const symbols = allIds.filter((id) =>
    id.includes("simbolo-sacro") || id.includes("symbol")
  );
  if (!isPriest || symbols.length === 0) return null;
  const target: ExplainTarget = { kind: "holySymbol" };
  return (
    <Stat
      icon={<HolySymbolIcon />}
      short={ui("gv10.holySymbol")}
      full={ui("gv10.holySymbolName")}
      value={symbols.length}
      target={target}
      className="gv-holysymbol"
    />
  );
}

/** All gv10-specific stats: defenses, attacks, saves, and vic. */
export function Gv10Stats() {
  const s = sheet.value;
  if (!s?.gv10) return null;

  return (
    <>
      {/* Defenses panel: base defense (DR/DV/DT) points. */}
      <div class="qs-group">
        {DEFENSES.map((key) => (
          <Stat
            key={key}
            icon={<SaveIcon />}
            short={ui(`gv10.short.${key}`)}
            full={ui(`gv10.defense.${key}`)}
            value={s.gv10?.defenses[key].defense ?? 0}
            className={`gv-${key}`}
            target={{ kind: "gv10Defense", defense: key }}
          />
        ))}
      </div>
      {/* Vic panel: combat advantage. */}
      <div class="qs-group">
        <VicStat />
      </div>
      {/* Holy symbol panel: the priest's holy symbol talents, with an explain link. */}
      <div class="qs-group">
        <HolySymbolStat />
      </div>
      {/* Attacks panel: physical, magical, divine. */}
      <div class="qs-group">
        {ATTACKS.map((key) => {
          // Customize icons based on attack key
          let icon = <GladiusIcon />; // default icon for physical
          if (key === "magical" ) {
            icon = <WizardStaffIcon />;
          }
          if (key === "divine") {
            icon = <RodOfAsclepiusIcon />;
          }

          return (
            <Stat
              key={key}
              icon={icon}
              short={ui(`gv10.short.${key}`)}
              full={ui(`gv10.attack.${key}`)}
              value={signed(s.gv10?.attacks[key].total ?? 0)}
              className={`gv-${key}`}
              target={{ kind: "gv10Attack", attack: key }}
            />
          );
        })}
      </div>
      {/* Saves panel: saving throws (TSR/TST/TSV). */}
      <div class="qs-group">
        {DEFENSES.map((key) => (
          <Stat
            key={`${key}-save`}
            icon={<SaveIcon />}
            short={ui(`gv10.save.${key}`)}
            full={ui(`gv10.save.${key}`)}
            value={s.gv10?.defenses[key].save ?? 0}
            className={`gv-${key}`}
            target={{ kind: "gv10Save", defense: key }}
          />
        ))}
      </div>
    </>
  );
}
