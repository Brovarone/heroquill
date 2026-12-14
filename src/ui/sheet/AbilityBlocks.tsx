import { character, content, shownSheet } from "../../app/store";
import { ABILITIES } from "../../data/schema";
import { signed, ui } from "../../i18n/ui";
import { ExplainButton } from "../Explain";
import { ChecksIcon } from "../play/icons";
import { Panel, Pip } from "./parts";

/** The six abilities as a slim column: only the bonus, no saving-throw chip. */
export function AbilityTiles() {
  const c = content.value;
  const s = shownSheet.value;
  const ch = character.value;
  if (!c || !s) return null;
  const ruleset = ch.ruleset;
  return (
    <Panel title={ui("sheet.abilities")} tint="profile">
      <ul class="ability-bonus">
        {ABILITIES.map((a) => {
          const derived = s.abilities[a];
          return (
            <li key={a} data-ability={a}>
              <ExplainButton target={{ kind: "ability", ability: a }}>
                <b>{derived.score}</b>
              </ExplainButton>
              <span>{c.text(`${ruleset}:ability/${a}`, "abbreviation")}</span>
              <span class="ability-mod">{signed(derived.modifier)}</span>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

/** Every skill in one list, each with the colour of its ability, over the passive numbers. */
export function Skills() {
  const c = content.value;
  const s = shownSheet.value;
  const ch = character.value;
  if (!c || !s) return null;
  const insight = s.skills.find((sk) => sk.id === `${ch.ruleset}:skill/insight`);
  const skills = [...s.skills].sort((x, y) => c.name(x.id).localeCompare(c.name(y.id)));

  return (
    <Panel title={ui("sheet.skills")} tint="profile" icon={ChecksIcon} className="skills-panel">
      <ul class="skill-list plain">
        {skills.map((sk) => (
          <li key={sk.id} data-ability={sk.ability} class={sk.proficient ? "proficient" : ""}>
            <ExplainButton target={{ kind: "skill", id: sk.id }}>
              <Pip on={sk.proficient} />
              <span class="skill-name">{c.name(sk.id)}</span>
              <small class="skill-ability">
                {c.text(`${ch.ruleset}:ability/${sk.ability}`, "abbreviation")}
              </small>
              <b class="bonus">{signed(sk.bonus)}</b>
            </ExplainButton>
          </li>
        ))}
      </ul>
      <dl class="senses">
        <div class="only-phone">
          <dt>{ui("sheet.proficiencyBonus")}</dt>
          <dd>{signed(s.proficiencyBonus)}</dd>
        </div>
        <div>
          <dt>{ui("sheet.passivePerception")}</dt>
          <dd>{s.passivePerception}</dd>
        </div>
        <div>
          <dt>{ui("sheet.passiveInsight")}</dt>
          <dd>{10 + (insight?.bonus ?? s.abilities.wis.modifier)}</dd>
        </div>
        <div title={ui("play.martialDc")}>
          <dt>{ui("quick.martialDc")}</dt>
          <dd>{s.martialSaveDc}</dd>
        </div>
      </dl>
    </Panel>
  );
}
