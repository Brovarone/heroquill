import { language } from "../../app/language";
import en from "../../../locales/en/gv10/ui.json";
import it from "../../../locales/it/gv10/ui.json";
import de from "../../../locales/de/gv10/ui.json";
import es from "../../../locales/es/gv10/ui.json";
import fr from "../../../locales/fr/gv10/ui.json";

const TEXTS: Record<string, Record<string, string>> = { en, it, de, es, fr };

/** The line at the foot of every GV10 page: the edition and what made the sheet. */
export function PageFootGV() {
  const texts = TEXTS[language.value] ?? en;
  return (
    <footer class="p-foot">
      <span>{texts["gv10.print.credit"]}</span>
      <span class="p-foot-app">{texts["gv10.print.madeWith"]}</span>
    </footer>
  );
}
