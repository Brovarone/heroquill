import type { ComponentChildren } from "preact";
import { useEffect } from "preact/hooks";
import { type StepId, openStep } from "../../app/buildState";
import { rulesChoiceOf } from "../../app/edition";
import { showView } from "../../app/navigation";
import { hpUndo } from "../../app/play";
import { character, content, rulesChoices, rulesOpen, setRules, sheet } from "../../app/store";
import {
  assignAbilitiesForMe,
  classPriority,
  fillChoicesForMe,
  fillSpellsForMe,
  fillableCount,
  spellsLeft,
} from "../../app/suggestions";
import type { PendingChoice } from "../../engine/choices";
import { abilityModifier } from "../../engine/abilities";
import { countOverrides } from "../../engine/overrides";
import { classesNeedingSubclass } from "../../engine/subclass";
import { type UiKey, signed, ui } from "../../i18n/ui";
import { AbilityScores } from "../AbilityScores";
import { Choices } from "../Choices";
import { SpellPicker } from "../SpellPicker";
import { Welcome } from "../Welcome";
import { type ChoiceOrigin, characterOrigins, choiceOrigin } from "../choiceOrigin";
import { classColor } from "../classColor";
import { ClassStep } from "./ClassStep";
import { FeaturesStep } from "./FeaturesStep";
import { FreeEditStep } from "./FreeEditStep";
import { LevelUpButton } from "./LevelUp";
import { PointBuyStep } from "./PointBuyStep";
import { ProficiencyStep } from "./ProficiencyStepGV";
import { AbilityBenefitStep } from "./AbilityBenefitStep";
import { GvSummary } from "../sheet/GvSummary";
import { RulesStep, pickedRules } from "./RulesStep";
import { StoryStep } from "./StoryStep";
import { BackgroundStep, EquipmentStep, SpeciesStep } from "./steps";
import { BookmarkletIcon } from "../play/icons";

interface StepInfo {
  id: StepId;
  title: UiKey;
  /** A sign for the step: its number among the basics, an icon (text or icon component) among the rest. */
  icon: string | ComponentChildren;
  /** Short state shown next to the title, e.g. "Wizard 5" or "2 left". */
  status: string;
  /** True when there is nothing left to do in this step. */
  done: boolean;
  /** One or two lines that say what the step is for. */
  hint: string;
  body: ComponentChildren;
}

const ABILITY_ORDER = ["str", "dex", "con", "int", "wis", "cha"] as const;

/** The choices that come from these origins (the species, the class...), for a "Choose for me" of one step. */
function fromOrigins(origins: ChoiceOrigin[]) {
  const c = content.value;
  const ch = character.value;
  if (!c) return () => false;
  const owners = characterOrigins(c.index, ch);
  return (choice: PendingChoice) => origins.includes(choiceOrigin(c.index, choice.source, owners));
}

/** "Choose for me" for the open choices of a step, when there is something it can fill. */
function FillChoices({ origins }: { origins?: ChoiceOrigin[] }) {
  const only = origins ? fromOrigins(origins) : undefined;
  const n = fillableCount(only);
  if (n === 0) return null;
  return (
    <div class="bld-assist">
      <button type="button" class="bld-assist-btn" onClick={() => fillChoicesForMe(only)}>
        ✦ {ui("build.chooseForMe")}
      </button>
      <span class="muted">{ui("build.chooseForMeHint", { n })}</span>
    </div>
  );
}

/** "Assign for me" over the ability scores: the class's order with the values of the method. */
function AssignAbilities() {
  const c = content.value;
  const ch = character.value;
  if (!c) return null;
  const order = classPriority();
  const names = order.slice(0, 2).map((a) => c.name(`${ch.ruleset}:ability/${a}`));
  return (
    <div class="bld-assist">
      <button type="button" class="bld-assist-btn" onClick={assignAbilitiesForMe}>
        ✦ {ui("build.assign")}
      </button>
      <span class="muted">
        {ch.abilityMethod === "manual"
          ? ui("build.assignHintManual", { first: names[0] ?? "", second: names[1] ?? "" })
          : ui("build.assignHint", { first: names[0] ?? "", second: names[1] ?? "" })}
      </span>
    </div>
  );
}

/** "Choose for me" for the spells, while some list is not full. */
function FillSpells() {
  const n = spellsLeft();
  if (n === 0) return null;
  return (
    <div class="bld-assist">
      <button type="button" class="bld-assist-btn" onClick={fillSpellsForMe}>
        ✦ {ui("build.chooseForMe")}
      </button>
      <span class="muted">{ui("build.spellsForMeHint", { n })}</span>
    </div>
  );
}

/** The steps: the basics, after which the sheet can be played, and what can be refined at any time. */
function buildPlan(): { basics: StepInfo[]; refine: StepInfo[] } {
  const ch = character.value;
  const s = sheet.value;
  const c = content.value;
  const name = (id: string | undefined) => (id && c ? c.name(id) : "");

  const first = ch.classes[0];
  const needsSubclass = c ? classesNeedingSubclass(ch, c.index).length > 0 : false;
  const owners = c ? characterOrigins(c.index, ch) : undefined;
  const pendingOf = (origins: ChoiceOrigin[]) =>
    s && c
      ? s.choices
          .filter((choice) => origins.includes(choiceOrigin(c.index, choice.source, owners)))
          .reduce((sum, choice) => sum + choice.remaining, 0)
      : 0;
  const speciesLeft = pendingOf(["species"]);
  const backgroundLeft = pendingOf(["background"]);
  const classLeft = pendingOf(["class"]);
  const otherLeft = pendingOf(["other"]);
  // A point-buy (gv10) character: the Level Points and the free points are in its sheet.
  const gv = s?.gv10;
  const asiLeft = s ? s.asi.available - s.asi.used : 0;
  const spells = spellsLeft();
  const left = (n: number) => (n > 0 ? ui("build.left", { n }) : "");
  const join = (...parts: string[]) => parts.filter(Boolean).join(" · ");
  const order = classPriority();
  const abilityName = (a: string) => (c ? c.name(`${ch.ruleset}:ability/${a}`) : a);

  // `done` di benefici/competenze va calcolato prima dei push: nello StepInfo il boolean
  // è copiato per valore, quindi assegnarlo dopo lo lasciava sempre false. `picked`
  // ignora valori sporchi non-array e deduplica con un Set, come negli step stessi.
  const picked = (key: string) =>
    new Set<string>(Array.isArray(ch.selections?.[key]) ? ch.selections[key] : []);
  const benefitsDone = gv
    ? ABILITY_ORDER.every(
        (a) =>
          picked(`ability-benefit:${a}`).size >=
          Math.max(0, abilityModifier(ch.abilityBase[a] ?? 10)),
      )
    : false;
  const prof = (
    first && c
      ? (c.index.get(first.classId)?.data as
          | {
              proficiency?: {
                weaponGroups?: number;
                weaponSingles?: number;
                armorSingles?: number;
                tools?: number;
                weaponOrTool?: number;
                allSimpleWeapons?: boolean;
              };
            }
          | undefined)?.proficiency
      : undefined
  );
  const wpOrTool: number = prof?.weaponOrTool ?? 0;
  const featN = (id: string) => ch.feats.filter((f) => f === id).length;
  const proficiencyDone =
    Boolean(first) &&
    (prof?.allSimpleWeapons
      ? true
      : wpOrTool > 0
        ? picked("proficiency:weapon").size + picked("proficiency:tool").size >= wpOrTool
        : picked("proficiency:weapon").size >=
          Math.max(prof?.weaponGroups ?? 0, prof?.weaponSingles ?? 0)) &&
    picked("proficiency:armor").size >= (prof?.armorSingles ?? 0) &&
    (wpOrTool > 0 || picked("proficiency:tool").size >= (prof?.tools ?? 0)) &&
    picked("benefit:weapon").size >= featN("gv10:feat/addestramento-in-un-arma") &&
    picked("benefit:armor").size >= featN("gv10:feat/addestramento-in-un-armatura") &&
    picked("benefit:tool").size >= featN("gv10:feat/addestramento-in-uno-strumento");

  const basics: StepInfo[] = [];

  // With both editions in the app, the rules come first: every later step depends on them.
  if (rulesChoices.value.length > 1)
    basics.push({
      id: "rules",
      title: "build.rules",
      icon: "",
      status: rulesOpen.value ? "" : ui(`edition.${rulesChoiceOf(ch)}.name`),
      done: !rulesOpen.value,
      hint: ui(rulesOpen.value ? "edition.hint" : "build.hint.rules"),
      body: <RulesStep />,
    });

  // Punteggi di caratteristica subito dopo le regole: servono per i benefici di caratteristica.
  basics.push({
    id: "abilities",
    title: "build.abilities",
    icon: "",
    status: asiLeft > 0 ? left(asiLeft) : ui(`abilities.method.${ch.abilityMethod}` as UiKey),
    // The scores of a new character are only placeholders until a class says what matters.
    done: asiLeft === 0 && first !== undefined,
    hint: first
      ? ui("build.hint.abilities", {
          cls: name(first.classId),
          first: abilityName(order[0] ?? "con"),
          second: abilityName(order[1] ?? "dex"),
        })
      : ui("build.hint.abilitiesNoClass"),
    body: (
      <>
        <AssignAbilities />
        <AbilityScores />
      </>
    ),
  });

  // Origine (specie) prima dei benefici di caratteristica, come richiesto.
  basics.push({
    id: "origin",
    title: "form.species",
    icon: "",
    status: join(name(ch.choices.subspecies) || name(ch.choices.species), left(speciesLeft)),
    done: Boolean(ch.choices.species) && speciesLeft === 0,
    hint: ui("build.hint.origin"),
    body: (
      <>
        <SpeciesStep />
        <FillChoices origins={["species"]} />
      </>
    ),
  });

  // Benefici di caratteristica: uno per ogni punto bonus di ciascuna caratteristica (solo gv10).
  if (gv)
    basics.push({
      id: "abilityBenefits",
      title: "build.abilityBenefits",
      icon: "",
      status: "",
      done: benefitsDone,
      hint: ui("build.hint.abilityBenefits"),
      body: <AbilityBenefitStep />,
    });

  basics.push({
    id: "class",
    title: "build.class",
    icon: "",
    status: join(
      ch.classes.map((cl) => `${name(cl.classId)} ${cl.level}`).join(" / "),
      needsSubclass ? ui("build.needsSubclass") : "",
      left(classLeft),
    ),
    done: Boolean(first) && !needsSubclass && classLeft === 0,
    hint: ui("build.hint.class"),
    body: (
      <>
        <ClassStep />
        <FillChoices origins={["class"]} />
      </>
    ),
  });

  // Competenze
  if (gv) {
    basics.push({
      id: "proficiency",
      title: "build.proficiency" as const,
      icon: "",
      status: "",
      done: proficiencyDone,
      hint: ui("build.hint.proficiency"),
      body: (
        <>
          <ProficiencyStep />
        </>
      ),
    } satisfies StepInfo);
    // The point-buy system: what the Level Points buy and where the free points go.
	basics.push({
      id: "pointbuy" as const,
      title: "build.pointbuy" as const,
      icon: "",
      status: gv.overspent ? ui("gv10.overspent") : ui("gv10.plLeft", { n: gv.remaining }),
      done: !gv.overspent && gv.free.defense.left === 0 && gv.free.attack.left === 0,
      hint: ui("build.hint.pointbuy"),
      body: <PointBuyStep />,
    });
  }

  // equipment: 🛠️ U+1F9F0 TOOLBOX (vedi: https://unicode.org/emoji/charts/full-emoji-list.html#1f9f0)
  // Per un personaggio a punti (gv10) il background non serve: lo salto.
  if (!gv)
    basics.push({
      id: "background",
      title: "form.background",
      icon: "",
      status: join(name(ch.choices.background), left(backgroundLeft)),
      done: Boolean(ch.choices.background) && backgroundLeft === 0,
      hint: ui("build.hint.background"),
      body: (
        <>
          <BackgroundStep />
          <FillChoices origins={["background"]} />
        </>
      ),
    });
  const refine: StepInfo[] = [];
  if (otherLeft > 0 || (s?.choices.some((choice) => choice.remaining === 0) ?? false))
    refine.push({
      id: "choices",
      title: "build.choices",
      icon: "◆",
      status: left(otherLeft),
      done: otherLeft === 0,
      hint: ui("build.hint.choices"),
      body: (
        <>
          <FillChoices origins={["other"]} />
          <Choices />
        </>
      ),
    });
  // A point-buy character buys its spells in its own step.
  if (s && s.spellcasters.length > 0)
    refine.push({
      id: "spells",
      title: "build.spells",
      icon: <BookmarkletIcon />,
      status: left(spells),
      done: spells === 0,
      hint: ui("build.hint.spells"),
      body: (
        <>
          <FillSpells />
          <SpellPicker />
        </>
      ),
    });
  // equipment: ⚔ U+2694 CROSSED SWORDS (vedi: https://unicode.org/emoji/charts/full-emoji-list.html#2694) - icona equipaggiamento/arme (line art, stile grigio)
  refine.push({
    id: "equipment",
    title: "build.equipment",
    icon: "\u{2694}",
    status: ch.inventory.length > 0 ? ui("build.items", { n: ch.inventory.length }) : "",
    done: ch.inventory.length > 0,
    hint: ui("build.hint.equipment"),
    body: <EquipmentStep />,
  });
  const story = ch.story;
  const written = [story.personalityTraits, story.ideals, story.bonds, story.flaws].filter(
    (text) => text.trim() !== "",
  ).length;
  refine.push({
    id: "story",
    title: "build.story",
    icon: "✎",
    status: `${written}/4`,
    done: written === 4,
    hint: ui("build.hint.story"),
    body: <StoryStep />,
  });
  const customCount = ch.custom?.length ?? 0;
  refine.push({
    id: "features",
    title: "build.features",
    icon: "★",
    status: customCount > 0 ? String(customCount) : "",
    done: false,
    hint: ui("build.hint.features"),
    body: <FeaturesStep />,
  });
  const forcedCount = countOverrides(ch.overrides);
  refine.push({
    id: "freeEdit",
    title: "build.freeEdit",
    icon: "⚙",
    status: forcedCount > 0 ? ui("freeEdit.count", { n: forcedCount }) : "",
    done: false,
    hint: ui("build.hint.freeEdit"),
    body: <FreeEditStep />,
  });
  // Auto-number the step icons to match their position in the build flow.
  basics.forEach((step, i) => {
    if (!step.icon) step.icon = String(i + 1);
  });

  return { basics, refine };
}

/** Brings the top of the build screen into view when another step opens. */
function showTop() {
  requestAnimationFrame(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    document
      .querySelector(".bld")
      ?.scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" });
  });
}

/** The character the open step was chosen for: another one starts again from its own first step. */
let stepCharacter: string | undefined;

function go(id: StepId | "ready") {
  openStep.value = id;
  showTop();
}

/** The character as it grows: the class's colour, the key numbers, the abilities and how far the basics are. */
function Preview({ doneCount, total }: { doneCount: number; total: number }) {
  const basicsDone = doneCount === total;
  const s = sheet.value;
  const ch = character.value;
  const c = content.value;
  if (!s || !c) return null;
  const first = ch.classes[0];
  const classes = ch.classes.map((cl) => `${c.name(cl.classId)} ${cl.level}`).join(" / ");
  const species = c.name(ch.choices.subspecies ?? ch.choices.species ?? "");
  const label = ch.name.trim() || ui("sheet.unnamed");
  return (
    <aside class="bld-preview" aria-label={ui("build.summary")}>
      <div class="bld-band" style={{ "--cls": classColor(first?.classId) }}>
        <span class="bld-mark" aria-hidden="true">
          {label.charAt(0).toUpperCase()}
        </span>
        <div class="bld-who">
          <b>{label}</b>
          <span>{[species, classes].filter(Boolean).join(" · ") || "—"}</span>
        </div>
      </div>
      <div class="bld-preview-body">
        <div class="bld-tiles">
          <div>
            <small>{ui("dm.col.ac")}</small>
            <b>{s.armorClass.value}</b>
          </div>
          <div>
            <small>{ui("dm.col.hp")}</small>
            <b>{s.hitPoints.max}</b>
          </div>
          <div>
            <small>{ui("dm.col.init")}</small>
            <b>{signed(s.initiative)}</b>
          </div>
        </div>
        <ul class="plain bld-abilities">
          {ABILITY_ORDER.map((a) => (
            <li key={a} data-ability={a}>
              <b>{signed(s.abilities[a].modifier)}</b>
              <span>{c.text(`${ch.ruleset}:ability/${a}`, "abbreviation")}</span>
            </li>
          ))}
        </ul>
        <GvSummary />
        {basicsDone ? (
          <>
            <LevelUpButton />
            <button type="button" class="secondary" onClick={() => showView("sheet")}>
              {ui("build.viewSheet")}
            </button>
          </>
        ) : (
          <div class="bld-progress">
            <span
              class="bld-ring"
              style={{ "--p": `${(doneCount / total) * 100}%` }}
              aria-hidden="true"
            />
            <span>{ui("build.progress", { n: doneCount, total })}</span>
          </div>
        )}
      </div>
    </aside>
  );
}

/** The basics are done: the sheet can be played, and what is left to refine is a set of cards. */
function Ready({ refine }: { refine: StepInfo[] }) {
  const ch = character.value;
  const name = ch.name.trim();
  return (
    <div class="bld-ready">
      <section class="card bld-ready-hero">
        <span class="bld-ready-badge">✓ {ui("build.ready.badge")}</span>
        <h2>{name ? ui("build.ready.title", { name }) : ui("build.ready.titleNoName")}</h2>
        <p class="muted">{ui("build.ready.body")}</p>
        <div class="bld-ready-actions">
          <button type="button" class="primary" onClick={() => showView("play")}>
            {ui("build.ready.play")}
          </button>
          <button type="button" onClick={() => showView("sheet")}>
            {ui("build.viewSheet")}
          </button>
          <button type="button" class="secondary" onClick={() => showView("print")}>
            {ui("build.ready.print")}
          </button>
        </div>
      </section>
      <h3 class="bld-group-title">
        {ui("build.refineTitle")} <small class="muted">{ui("build.refineNote")}</small>
      </h3>
      <ul class="plain bld-refine">
        {refine.map((step) => (
          <li key={step.id} class="bld-refine-card" data-step={step.id}>
            <div class="bld-refine-head">
              <span class="bld-refine-icon" aria-hidden="true">
                {step.icon}
              </span>
              <div>
                <b>{ui(step.title)}</b>
                <small class="muted">{step.status || (step.done ? "✓" : "")}</small>
              </div>
            </div>
            <p>{step.hint}</p>
            <div class="bld-refine-actions">
              <button type="button" onClick={() => go(step.id)}>
                {ui("build.open")}
              </button>
              {step.id === "spells" && spellsLeft() > 0 && (
                <button type="button" class="secondary" onClick={fillSpellsForMe}>
                  ✦ {ui("build.chooseForMe")}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Guided building: the basics one at a time, then a sheet ready to play and what can be refined. */
export function BuildTab() {
  const { basics, refine } = buildPlan();
  const all = [...basics, ...refine];
  const doneCount = basics.filter((step) => step.done).length;
  const basicsDone = doneCount === basics.length;
  // The rules shut every other step until they are chosen.
  const locked = rulesOpen.value;
  const wanted = locked ? "rules" : openStep.value;
  const auto = basicsDone ? "ready" : (basics.find((step) => !step.done)?.id ?? "origin");
  // A step that is not in the list (the spells of a class that does not cast) falls back to the screen's choice.
  // The finished screen only exists once the basics are done.
  const current: StepId | "ready" =
    (wanted === "ready" && basicsDone) ||
    (wanted && wanted !== "ready" && all.some((step) => step.id === wanted))
      ? wanted
      : auto;
  const step = all.find((x) => x.id === current);
  // The screen picks the step once, then keeps it: finishing a step (picking a species) must not
  // jump to the next one while its sub-choices are still to be seen. "Continue" moves on.
  const characterId = character.value.id;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the step is chosen per character, not on every change of it.
  useEffect(() => {
    const switched = stepCharacter !== undefined && stepCharacter !== characterId;
    stepCharacter = characterId;
    if (switched || openStep.value === undefined) openStep.value = auto;
  }, [characterId]);
  // The row of steps scrolls sideways when it is a strip: the step in use comes into view.
  useEffect(() => {
    document
      .getElementById(`step-head-${current}`)
      ?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [current]);
  const inBasics = basics.findIndex((x) => x.id === current);
  const inRefine = refine.findIndex((x) => x.id === current);

  const finish: StepId | "ready" = basicsDone ? "ready" : auto;
  const next = (): StepId | "ready" => {
    if (inBasics >= 0) return basics[inBasics + 1]?.id ?? finish;
    return refine[inRefine + 1]?.id ?? finish;
  };
  const back = (): StepId | "ready" | undefined => {
    if (inBasics > 0) return basics[inBasics - 1]?.id;
    if (inRefine > 0) return refine[inRefine - 1]?.id;
    if (inRefine === 0) return finish;
    return undefined;
  };
  const nextId = next();
  const nextStep = all.find((x) => x.id === nextId);
  const backId = back();

  const navItem = (x: StepInfo, numbered: boolean) => (
    <li key={x.id}>
      <button
        type="button"
        id={`step-head-${x.id}`}
        class="bld-nav-item"
        aria-current={x.id === current ? "step" : undefined}
        data-done={x.done || undefined}
        data-numbered={numbered || undefined}
        disabled={locked && x.id !== "rules"}
        onClick={() => go(x.id)}
      >
        <span class="bld-nav-mark" aria-hidden="true">
          {x.done && numbered ? "✓" : x.icon}
        </span>
        <span class="bld-nav-text">
          <b>{ui(x.title)}</b>
          {x.status && <small>{x.status}</small>}
        </span>
      </button>
    </li>
  );

  return (
    <>
      <Welcome />
      <div class="bld">
        <nav class="bld-nav" aria-label={ui("build.steps")}>
          <h3 class="bld-group-title">{ui("build.basicsTitle")}</h3>
          <ol class="plain">{basics.map((x) => navItem(x, true))}</ol>
          <h3 class="bld-group-title">{ui("build.refineTitle")}</h3>
          <ul class="plain">
            {basicsDone && (
              <li>
                <button
                  type="button"
                  class="bld-nav-item bld-nav-ready"
                  aria-current={current === "ready" ? "step" : undefined}
                  onClick={() => go("ready")}
                >
                  <span class="bld-nav-mark" aria-hidden="true">
                    ✓
                  </span>
                  <span class="bld-nav-text">
                    <b>{ui("build.ready.nav")}</b>
                  </span>
                </button>
              </li>
            )}
            {refine.map((x) => navItem(x, false))}
          </ul>
        </nav>

        <div class="bld-main">
          {current === "ready" || !step ? (
            <Ready refine={refine} />
          ) : (
            <section class="card bld-step" aria-labelledby="bld-step-title">
              <header class="bld-step-head">
                {inBasics >= 0 ? (
                  <div class="bld-stepbar">
                    <small>{ui("build.stepOf", { n: inBasics + 1, total: basics.length })}</small>
                    <span class="bld-stepbar-track" aria-hidden="true">
                      {basics.map((x, i) => (
                        <span
                          key={x.id}
                          data-done={x.done || undefined}
                          data-current={i === inBasics || undefined}
                        />
                      ))}
                    </span>
                  </div>
                ) : (
                  <div class="bld-stepbar">
                    <small>{ui("build.refineTitle")}</small>
                  </div>
                )}
                <h2 id="bld-step-title">{ui(step.title)}</h2>
                <p class="muted bld-hint">{step.hint}</p>
              </header>
              <div class="bld-step-body step-body">{step.body}</div>
              <footer class="bld-step-foot">
                {backId && (
                  <button
                    type="button"
                    class="secondary bld-back"
                    onClick={() => go(backId)}
                    aria-label={ui("build.back")}
                  >
                    ‹{" "}
                    <span class="bld-back-label">
                      {backId === "ready"
                        ? ui("build.ready.nav")
                        : ui(all.find((x) => x.id === backId)?.title ?? "build.back")}
                    </span>
                  </button>
                )}
                <span class="bld-foot-gap" />
                {inBasics === basics.length - 1 && !basicsDone && (
                  <span class="muted bld-foot-note">{ui("build.lastBasic")}</span>
                )}
                <button
                  type="button"
                  class="primary"
                  disabled={locked && !pickedRules()}
                  onClick={() => {
                    const rules = pickedRules();
                    if (locked && rules) {
                      hpUndo.value = undefined;
                      setRules(rules);
                    }
                    go(nextId);
                  }}
                >
                  {nextStep
                    ? ui("build.continueTo", { step: ui(nextStep.title) })
                    : ui("build.toReady")}{" "}
                  ›
                </button>
              </footer>
            </section>
          )}
        </div>

        <Preview doneCount={doneCount} total={basics.length} />
      </div>
    </>
  );
}
