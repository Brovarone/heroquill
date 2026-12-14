import type { ComponentChildren } from "preact";
import { rollCheck } from "../../app/play";
import { character, content, sheet } from "../../app/store";
import { ATTACKS, DEFENSES } from "../../data/gv10";
import type { ExplainTarget } from "../../engine/explain";
import { signed, ui } from "../../i18n/ui";
import { distance } from "../../i18n/units";
import { ExplainButton } from "../Explain";
import "../gv10.css";
import { beastArmorClass } from "./beastArmorClass";
import { BootIcon, EyeIcon, FocusIcon, MagicIcon, SaveIcon, StarIcon, SwordIcon } from "./icons";

/** One number: a small icon and a short name above the value. The full name is in the tooltip. */
function Stat({
  icon,
  short,
  full,
  value,
  target,
  onRoll,
  className,
}: {
  icon: ComponentChildren;
  short: string;
  full: string;
  value: string | number;
  target?: ExplainTarget;
  onRoll?: () => void;
  className?: string;
}) {
  const inside = (
    <>
      <small>
        {icon}
        {short}
      </small>
      <b>{value}</b>
    </>
  );
  const cls = className ? `qs-stat ${className}` : "qs-stat";
  if (onRoll)
    return (
      <button type="button" class={cls} title={full} onClick={onRoll}>
        {inside}
      </button>
    );
  if (target)
    return (
      <ExplainButton class={cls} target={target}>
        {inside}
      </ExplainButton>
    );
  return (
    <span class={cls} title={full}>
      {inside}
    </span>
  );
}

/**
 * The numbers a player looks for all the time, in a strip that stays under the tabs on a wide
 * screen. Armor class is the crest; the rest are in groups by meaning, with a thin line between:
 * moving (initiative, speed), noticing and training (passive Perception, proficiency bonus) and
 * the numbers others roll against or that the character rolls (the martial save DC and, for a
 * caster, the spell save DC and attack bonus), and at the far end what the caller puts there
 * (the button that arranges the panels). Every number but the proficiency bonus and the
 * initiative opens how it adds up; the initiative rolls when tapped. On a phone the bar of the
 * play head has the armor class and the initiative, and this strip is not shown.
 */
export function QuickStats({ children }: { children?: ComponentChildren }) {
  const s = sheet.value;
  const c = content.value;
  const play = character.value.play;
  if (!s || !c) return null;
  // In the shape of a beast the armor class is the beast's.
  const beastAc = beastArmorClass(c, play);
  const caster = s.spellcasters[0];
  const crest = (
    <>
      <b>{beastAc ?? s.armorClass.value}</b>
      <small>{ui("play.ac")}</small>
    </>
  );

  return (
    <div class="play-quick">
      <div class="qs-group">
        {beastAc !== undefined ? (
          <span class="qs-crest" title={ui("sheet.armorClass")}>
            {crest}
          </span>
        ) : (
          <ExplainButton class="qs-crest" target={{ kind: "ac" }}>
            {crest}
          </ExplainButton>
        )}
        <Stat
          icon={<FocusIcon />}
          short={ui("quick.initiative")}
          full={ui("sheet.initiative")}
          value={signed(s.initiative)}
          onRoll={() =>
            rollCheck(ui("play.initiative"), s.initiative, undefined, undefined, "check", "dex")
          }
        />
        <Stat
          icon={<BootIcon />}
          short={ui("quick.speed")}
          full={ui("sheet.speed")}
          value={s.speed === undefined ? "—" : s.gv10 ? String(s.speed) : distance(s.speed)}
          target={{ kind: "speed" }}
        />
      </div>
      <div class="qs-group">
        <Stat
          icon={<EyeIcon />}
          short={ui("quick.perception")}
          full={ui("sheet.passivePerception")}
          value={s.passivePerception}
          target={{ kind: "passivePerception" }}
        />
        {s.gv10 ? null : (
          <Stat
            icon={<StarIcon />}
            short={ui("quick.proficiency")}
            full={ui("sheet.proficiencyBonus")}
            value={signed(s.proficiencyBonus)}
          />
        )}
      </div>
      <div class="qs-group">
        <Stat
          icon={<SwordIcon />}
          short={ui("quick.martialDc")}
          full={ui("play.martialDc")}
          value={s.martialSaveDc}
          target={{ kind: "martialDc" }}
        />
        {caster && (
          <>
            <Stat
              icon={<MagicIcon />}
              short={ui("quick.spellDc")}
              full={ui("sheet.spellSaveDc")}
              value={caster.saveDc}
              target={{ kind: "spellDc" }}
            />
            <Stat
              icon={<MagicIcon />}
              short={ui("quick.spellAttack")}
              full={ui("sheet.spellAttack")}
              value={signed(caster.attackBonus)}
              target={{ kind: "spellAttack" }}
            />
          </>
        )}
      </div>
      {s.gv10 && (
        <>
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
          <div class="qs-group">
			  {ATTACKS.map((key) => {
				// Customize icons based on attack key
				let icon = <SwordIcon />; // default icon
				if (key === "magical") {
				  icon = <MagicIcon />; // custom icon for magic attacks
				} else if (key === "divine") {
				  icon = <MagicIcon />; // custom icon for divine attacks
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
        </>
      )}
      {/* What is not a number (the button that arranges the panels) sits at the far end. */}
      <div class="qs-tools">{children}</div>
    </div>
  );
}
