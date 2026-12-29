import { character, content, updateCharacter } from "../../app/store";
import { classData } from "../../data/progression";
import { DOMAINS } from "./PointBuyStep";
import { Select } from "./fields";

/** Scelta iniziale delle classi GV10: dominio (sacerdote), disciplina (guerriero), stile (rogue).
 * Si salva in `character.selections[classId]`. */
export function Gv10ClassChoice({ classId }: { classId: string }) {
  const ch = character.value;
  const c = content.value;
  const entry = c?.index.get(classId);
  if (!c || !entry) return null;
  const type = classData(entry).classType;

  let label = "";
  let options: { id: string; label: string }[] = [];
  if (type === "priest") {
    label = "Dominio";
    options = DOMAINS.map((d) => ({ id: d.id, label: d.name }));
  } else if (type === "warrior") {
    label = "Disciplina";
    options = [...new Set(
      [...c.index.values()]
        .filter((e) => e.kind === "feat" && (e.data as { category?: string }).category === "discipline")
        .map((e) => (e.data as { gruppo?: string }).gruppo ?? "Senza gruppo")
    )].sort().map((gruppo) => ({ id: gruppo, label: gruppo }));
  } else if (type === "rogue") {
    label = "Stile";
    options = [...new Set(
      [...c.index.values()]
        .filter((e) => e.kind === "feat" && (e.data as { category?: string }).category === "style")
        .map((e) => (e.data as { gruppo?: string }).gruppo ?? "Senza gruppo")
    )].sort().map((gruppo) => ({ id: gruppo, label: gruppo }));
  } else {
    return null;
  }

  const current = ch.selections?.[classId]?.[0];

  return (
    <Select
      label={label}
      value={current}
      options={options}
      onChange={(id) =>
        updateCharacter((d) => {
          d.selections = { ...d.selections, [classId]: id ? [id] : [] };
        })
      }
    />
  );
}
