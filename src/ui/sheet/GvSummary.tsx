import { sheet } from "../../app/store";
import { ui } from "../../i18n/ui";
import "../gv10.css";

/** Totale livello, punti spesi e barra d'avanzamento del sistema a punti (gv10). */
export function GvSummary() {
  const g = sheet.value?.gv10;
  if (!g) return null;
  const percent = g.budget > 0 ? Math.min(100, (g.spent.total / g.budget) * 100) : 0;
  return (
    <div class="gv-summary">
      <div class="gv-row">
        <span>{ui("gv10.totalLevel")}</span>
        <b>{g.totalLevel}</b>
      </div>
      <div class="gv-row">
        <span>{ui("gv10.pl")}</span>
        <b>{ui("gv10.plSpent", { spent: g.spent.total, budget: g.budget })}</b>
      </div>
      <div class="gv-bar" aria-hidden="true">
        <div class="gv-bar-fill" data-over={g.overspent} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
