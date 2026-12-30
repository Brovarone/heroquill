import { character, content } from "../../app/store";
import { purchaseOfCategory, type PurchaseCategory } from "../../data/gv10";
import { ui } from "../../i18n/ui";
import { StarIcon } from "../play/icons";
import { Panel, RulesText } from "./parts";

/** Ordine delle categorie non-legge-di-classe. */
const ORDER: PurchaseCategory[] = [
  "feat_general",
  "feat_race",
  "style",
  "discipline",
  "benefit",
];

/** I talenti e i benefici di un personaggio gv10.
 *
 *  - Talenti generali / di razza: un pannello per categoria.
 *  - Talenti di classe: un pannello per classe del personaggio che li possiede,
 *    così un multiclasse vede i talenti di ogni classe separati.
 *  - Stili e discipline: un pannello per categoria.
 *  - Benefici: si dividono in "di caratteristica" (quelli con il campo
 *    `caratteristiche` nell'entry) e "generali". Non conta come sono
 *    stati ottenuti (comprati o gratis allo step 4).
 *
 *  Ogni gruppo non vuoto ha il suo pannello. Se tutto è vuoto, `null`. */
export function Gv10Features() {
  const c = content.value;
  const ch = character.value;
  if (!c || !ch) return null;

  const feats = (ch.feats ?? []).filter((id): id is string => typeof id === "string");
  if (feats.length === 0) return null;

  /** Un beneficio è "di caratteristica" se la sua entry ha il campo `caratteristiche`. */
  const isAbilityBenefit = (id: string): boolean => {
    const caratteristiche = c.index.get(id)?.data?.caratteristiche;
    return Array.isArray(caratteristiche) && caratteristiche.length > 0;
  };

  /** Raggruppa i feat per categoria d'acquisto (tranne feat_class, gestito a parte). */
  const byCat = new Map<PurchaseCategory, string[]>();
  /** classId -> talenti di classe posseduti. */
  const byClass = new Map<string, string[]>();

  for (const id of feats) {
    const entry = c.index.get(id);
    const cat = purchaseOfCategory(entry?.data?.category);
    if (!cat) continue;
    if (cat === "feat_class") {
      const classId = entry?.data?.class;
      if (typeof classId === "string") {
        const list = byClass.get(classId) ?? [];
        list.push(id);
        byClass.set(classId, list);
      }
      continue;
    }
    const list = byCat.get(cat) ?? [];
    list.push(id);
    byCat.set(cat, list);
  }

  /** Un pannello non vuoto. */
  const panel = (title: string, ids: string[]) => {
    if (!ids || ids.length === 0) return null;
    return (
      <Panel key={title} tint="features" icon={StarIcon} title={title}>
        {ids.map((id) => (
          <RulesText key={id} id={id} name={c.name(id)} text={c.text(id, "desc")} />
        ))}
      </Panel>
    );
  };

  const panels: Array<ReturnType<typeof panel>> = [];

  for (const cat of ORDER) {
    const ids = byCat.get(cat);
    if (!ids || ids.length === 0) continue;
    if (cat === "benefit") {
      const abi = ids.filter((id) => isAbilityBenefit(id));
      const gen = ids.filter((id) => !isAbilityBenefit(id));
      panels.push(panel(ui("gv10.cat.benefitAbility"), abi));
      panels.push(panel(ui("gv10.cat.benefit"), gen));
    } else {
      panels.push(panel(ui(`gv10.cat.${cat}`), ids));
    }
  }

  // Talenti di classe: un pannello per classe del personaggio che li possiede.
  for (const cl of ch.classes) {
    const ids = byClass.get(cl.classId);
    if (!ids || ids.length === 0) continue;
    panels.push(panel(c.name(cl.classId), ids));
  }

  if (panels.length === 0) return null;
  return <div class="gv10-features">{panels}</div>;
}
