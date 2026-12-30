import { useEffect, useRef, useState } from "preact/hooks";
import { rulesChoiceOf } from "../../app/edition";
import { isHomebrewId } from "../../app/homebrew";
import {
  rulesEdition,
  rulesFocus,
    rulesKind,
  rulesQuery,
  rulesSubkind,
  showRulesKind,
} from "../../app/rulesView";
import { type SearchHit, type SearchKind, browse, kindsOf, search } from "../../app/search";
import { GROUP_PREFIX, groupHits } from "../../app/searchGroups";
import { character, content, editionsAvailable, gv10Available } from "../../app/store";
import { type UiKey, ui } from "../../i18n/ui";
import { EntryDetail } from "./EntryDetail";
import { VariantsDetail } from "./Variants";
import { entryKindLabelKey } from "./entryKindLabel";

const STEP = 150;

/** What is shown: the matches of what is typed, or the whole kind to read through. */
function listed(query: string, ruleset: string): { hits: SearchHit[]; searching: boolean } {
  const c = content.value;
  const kind = rulesKind.value;
  const sub = rulesSubkind.value;
  if (!c) return { hits: [], searching: false };
  let hits: SearchHit[];
  if (query.trim().length >= 2) {
    hits = search(c, query, kind, 300, ruleset);
  } else {
    hits = kind ? browse(c, kind, ruleset) : [];
  }
  const entryOf = (id: string) =>
    c.index.get(id)?.data as { category?: string; classes?: string[] } | undefined;
  if (sub) {
    hits = hits.filter((h) => {
      const e = entryOf(h.id);
      // gv10: le magie si dividono per classe (mago / sacerdote), non per categoria.
      if (kind === "spell") return e?.classes?.includes(sub);
      return e?.category === sub;
    });
  } else if (kind === "feat") {
    // Il chip "Talento" esclude i benefici; per gv10 esclude anche stili e discipline: hanno voce a sé.
    const exclude = ruleset === "gv10" ? ["benefit", "style", "discipline"] : ["benefit"];
    hits = hits.filter((h) => {
      const e = entryOf(h.id);
      return e ? !exclude.some((x) => x === e.category) : true;
    });
  } else if (kind === "item") {
    // Il chip "Oggetto" esclude armi e armature: hanno voce a sé.
    hits = hits.filter((h) => {
      const cat = entryOf(h.id)?.category;
      return cat !== "weapon" && cat !== "armor";
    });
  }
  return { hits, searching: query.trim().length >= 2 };
}

/** The rules, to look up by a word or to read through by kind: spells, items, feats, conditions... */
export function RulesPage() {
  const c = content.value;
  const field = useRef<HTMLInputElement>(null);
  const query = rulesQuery.value;
  const [picked, setPicked] = useState<string | undefined>();
  const [shown, setShown] = useState(STEP);
  const focus = rulesFocus.value;

  useEffect(() => {
    if (focus > 0) field.current?.focus();
  }, [focus]);

  if (!c) return null;
  const ruleset = rulesEdition.value ?? rulesChoiceOf(character.value);
  const editionList = [
    ...editionsAvailable.value,
    ...(gv10Available.value ? (["gv10"] as const) : []),
  ];
  const both = editionList.length > 1;
  const present = kindsOf(c, ruleset);
  // The monsters are a large pack: their button is there before they are loaded, and loads them.
  const kinds = present.includes("monster") ? present : [...present, "monster" as const];
  const loading = rulesKind.value === "monster" && !c.monsters;
  const index = c.index;
  /** One chip per readable slice: feats split into benefit/talent (and style/discipline for gv10),
   *  items into weapon/armor/item, gv10 spells into incantesimi (mage) and poteri (priest). */
  const kindChips = (): Array<{
    label: UiKey;
    kind: SearchKind | undefined;
    sub: string | undefined;
  }> => {
    const chips: Array<{ label: UiKey; kind: SearchKind | undefined; sub: string | undefined }> = [
      { label: "rules.all", kind: undefined, sub: undefined },
    ];
    const categoriesOf = (entryKind: "feat" | "item") =>
      [...new Set([...index.values()]
        .filter((e) => e.kind === entryKind && typeof e.data.category === "string")
        .map((e) => e.data.category))];
    // gv10: quali classi hanno incantesimi, per dividere la magia per classe (mago / sacerdote).
    const spellClasses = new Set<string>();
    if (ruleset === "gv10")
      for (const e of index.values())
        if (e.kind === "spell") {
          const classes = (e.data as { classes?: string[] }).classes;
          if (Array.isArray(classes)) for (const cl of classes) spellClasses.add(cl);
        }
    for (const k of kinds) {
      if (k === "spell" && ruleset === "gv10") {
        // Le magie del mago (incantesimi) e del sacerdote (poteri) stanno divise per classe.
        if (spellClasses.has("gv10:class/mage"))
          chips.push({ label: "search.kind.spell", kind: "spell", sub: "gv10:class/mage" });
        if (spellClasses.has("gv10:class/priest"))
          chips.push({ label: "search.kind.potere", kind: "spell", sub: "gv10:class/priest" });
        continue;
      }
      if (k === "feat") {
        const cats = categoriesOf("feat");
        if (cats.includes("benefit")) chips.push({ label: "search.kind.benefit", kind: "feat", sub: "benefit" });
        if (ruleset === "gv10") {
          if (cats.includes("style"))
            chips.push({ label: "search.kind.stile", kind: "feat", sub: "style" });
          if (cats.includes("discipline"))
            chips.push({ label: "search.kind.disciplina", kind: "feat", sub: "discipline" });
          // Il resto sono i talenti propriamente detti (generali, di classe, di razza): hanno voce a sé.
          if (cats.some((c) => c !== "benefit" && c !== "style" && c !== "discipline"))
            chips.push({ label: "search.kind.feat", kind: "feat", sub: undefined });
        } else if (cats.some((c) => c !== "benefit")) {
          chips.push({ label: "search.kind.feat", kind: "feat", sub: undefined });
        }
      } else if (k === "item") {
        const cats = categoriesOf("item");
        if (cats.includes("weapon")) chips.push({ label: "search.kind.weapon", kind: "item", sub: "weapon" });
        if (cats.includes("armor")) chips.push({ label: "search.kind.armor", kind: "item", sub: "armor" });
        if (cats.some((c) => c !== "weapon" && c !== "armor")) chips.push({ label: "search.kind.item", kind: "item", sub: undefined });
      } else {
        chips.push({ label: (`search.kind.${k}` as UiKey), kind: k, sub: undefined });
      }
    }
    return chips;
  };
  const { hits, searching } = listed(query, ruleset);
  const groups = groupHits(hits);
  const visible = groups.slice(0, shown);
  const pickedGroup = picked?.startsWith(GROUP_PREFIX)
    ? groups.find((g) => g.key === picked)
    : undefined;
  const showing = picked?.startsWith(GROUP_PREFIX)
    ? pickedGroup !== undefined
    : picked !== undefined;

  return (
    <div class={`rules-page${showing ? " has-detail" : ""}`}>
      <div class="rules-top">
        <input
          ref={field}
          type="search"
          class="search-field"
          value={query}
          placeholder={ui("search.placeholder")}
          aria-label={ui("search.title")}
          autoComplete="off"
          onInput={(e) => {
            rulesQuery.value = e.currentTarget.value;
            setShown(STEP);
          }}
        />
        {both && (
          <fieldset class="segmented rules-edition">
            <legend class="sr-only">{ui("edition.label")}</legend>
            {editionList.map((e) => (
              <button
                type="button"
                key={e}
                class={`chip${ruleset === e ? " on" : ""}`}
                aria-pressed={ruleset === e}
                onClick={() => {
                  rulesEdition.value = e;
                  setPicked(undefined);
                  setShown(STEP);
                }}
              >
                {ui(`edition.${e}.name` as UiKey)}
              </button>
            ))}
          </fieldset>
        )}
        <fieldset class="rules-kinds">
          <legend class="sr-only">{ui("rules.kinds")}</legend>
          {kindChips().map((chip) => {
            const active =
              chip.kind === undefined
                ? !rulesKind.value
                : rulesKind.value === chip.kind && rulesSubkind.value === chip.sub;
            return (
              <button
                type="button"
                key={chip.label}
                class={`chip${active ? " on" : ""}`}
                aria-pressed={active}
                onClick={() => {
                  showRulesKind(chip.kind, chip.sub);
                  setShown(STEP);
                  setPicked(undefined);
                }}
              >
                {ui(chip.label)}
              </button>
            );
          })}
        </fieldset>
      </div>

      <div class="rules-body">
        <div class="rules-list">
          {loading ? (
            <p class="muted">{ui("rules.loading")}</p>
          ) : !searching && !rulesKind.value ? (
            <p class="muted">{ui("rules.hint")}</p>
          ) : hits.length === 0 ? (
            <p class="muted">{ui("search.none")}</p>
          ) : (
            <>
              <ul class="search-results">
                {visible.map((group) => {
                  const hit = group.hits[0] as SearchHit;
                  const several = group.hits.length > 1;
                  const key = several ? group.key : hit.id;
                  return (
                    <li key={key}>
                      <button
                        type="button"
                        class={picked === key ? "on" : ""}
                        aria-current={picked === key ? "true" : undefined}
                        onClick={() => setPicked(key)}
                      >
                        <span class="search-name">{group.name}</span>
                        {!several && isHomebrewId(hit.id) && (
                          <small class="card-tag">{ui("tag.homebrew")}</small>
                        )}
                        {!rulesKind.value && (
                          <small class="muted">
                            {ui(
                              entryKindLabelKey(
                                hit.kind,
                                c.index.get(hit.id)?.data as {
                                  category?: string;
                                  classes?: string[];
                                },
                                ruleset,
                              ),
                            )}
                          </small>
                        )}
                        {several && (
                          <small class="muted search-variants">
                            {ui("rules.variants", { n: group.hits.length })}
                          </small>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {groups.length > visible.length && (
                <button type="button" class="secondary" onClick={() => setShown(shown + STEP)}>
                  {ui("rules.more", { n: groups.length - visible.length })}
                </button>
              )}
            </>
          )}
        </div>

        <div class="rules-detail" aria-live="polite">
          {showing && picked ? (
            <>
              <button type="button" class="link rules-back" onClick={() => setPicked(undefined)}>
                {"← "}
                {ui("search.back")}
              </button>
              {pickedGroup ? <VariantsDetail group={pickedGroup} /> : <EntryDetail id={picked} />}
            </>
          ) : (
            <p class="muted rules-pick">{ui("rules.pick")}</p>
          )}
        </div>
      </div>
    </div>
  );
}
