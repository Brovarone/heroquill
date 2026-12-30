import type { UiKey } from "../../i18n/ui";

/** Chiave ui del tipo da mostrare per una voce delle regole.
 * Per gv10 divide le magie per classe (incantesimo / potere) e i talenti per categoria
 * (stile / disciplina), invece del kind generico ("incantesimo" / "talento"). */
export function entryKindLabelKey(
  kind: string,
  data: { category?: string; classes?: string[] } | undefined,
  ruleset: string,
): UiKey {
  if (ruleset === "gv10") {
    if (kind === "spell") {
      const classes = data?.classes;
      if (Array.isArray(classes) && classes.includes("gv10:class/priest"))
        return "search.kind.potere" as UiKey;
      return "search.kind.spell" as UiKey;
    }
    if (kind === "feat") {
      if (data?.category === "style") return "search.kind.stile" as UiKey;
      if (data?.category === "discipline") return "search.kind.disciplina" as UiKey;
    }
  }
  return `search.kind.${kind}` as UiKey;
}
