import { content } from "../../app/store";
import { ABILITIES } from "../../data/schema";
import { PageFootGV } from "./PageFootGV";
import { useFitFront } from "./frontParts";
import { usePagePart } from "./pagePart";
import { printedCharacter, printedSheet } from "./printSource";

/**
 * Scheda GV10 (Grigio Vecchi 10) front page.
 * Exact 32-column HTML/table reproduction of SchedaEditabileByBro.html
 * (columns 1..32, omitting the right-hand note/password columns 33..41).
 * Keeps FrontPage2024.tsx hooks (useFitFront, usePagePart, PageFootGV).
 */

export function FrontPageGV() {
  const page = useFitFront();
  const part = usePagePart();
  const s = printedSheet.value;
  if (!s) return null;

  const c = content.value;
  const sDef = (s.gv10 as any) ?? {};
  const ch = printedCharacter.value;

  /** Il nome visuale di un'entità (classe, specie…), con fallback sull'id. */
  const entryName = (id: string | undefined) => (id ? (c ? c.name(id) : id) : "");

  // Feat entries with their category (from the content index)
  const featEntries = (s.feats ?? []).map(id => ({
    id,
    entry: c?.index?.get(id),
    category: c?.index?.get(id)?.data?.category,
  }));

  // Header & Level
  const totalLevel = s.level ?? 0;
  const classDetail = ch.classes
    .map((cl) => `${entryName(cl.classId)} ${cl.level}`)
    .join("\n");

  // Training (proficiencies) from the sheet
  const allProficiencies = Object.values(s.proficiencies ?? {}).flat();

  const abilityLabel: Record<string, string> = {
    str: "Forza",
    dex: "Destrezza",
    con: "Costituzione",
    int: "Intelligenza",
    wis: "Saggezza",
    cha: "Carisma",
  };
  const abilities = ABILITIES.map((key) => ({
    key,
    label: abilityLabel[key],
    data: s.abilities[key],
  }));

  const fmtMod = (val: number | undefined) => {
    if (val === undefined || val === null) return "";
    return `${val >= 0 ? "+" : ""}${val}`;
  };

  // Fixed 32 equal columns matching SchedaEditabileByBro.html col1..col32
  const cols32 = Array.from({ length: 32 });

  const allSelectedBenefitIds: string[] = [];
  for (const [key, values] of Object.entries(ch.selections ?? {})) {
    if (key.startsWith("ability-benefit:") && Array.isArray(values)) {
      allSelectedBenefitIds.push(...values.map(String));
    }
  }
  const unselectedBenefitFeatsGlobal = featEntries
    .filter((fe) => fe.category === "benefit" && !allSelectedBenefitIds.includes(fe.id))
    .map((fe) => entryName(String(fe.id)))
    .filter(Boolean);

  const benefitCol2: string[] = [];
  const benefitCol3: string[] = [];
  unselectedBenefitFeatsGlobal.forEach((name, idx) => {
    if (idx < 7) benefitCol2.push(name);
    else if (idx < 14) benefitCol3.push(name);
  });

  return (
    <section class="p-page p-front gv-page" data-edition="gv10" data-part={part} ref={page}>
      <style>{`
        .gv-sheet {
          width: 100%;
          border-collapse: collapse;
          table-layout: fixed;
          font-family: 'Garamond', Georgia, serif;
          color: #000;
          background: #fff;
        }
        .gv-sheet td, .gv-sheet th {
          padding: 1px 2px;
          vertical-align: middle;
          overflow: hidden;
          word-wrap: break-word;
          box-sizing: border-box;
        }
        .gv-sheet tr { height: 12.75pt; }
        .gv-sheet tr.h-tall { height: 15.75pt; }
        .gv-sheet tr.h-mid { height: 13.5pt; }

        /* Section headers */
        .gv-hdr {
          background: #C0C0C0;
          border: 1px solid #000;
          font-weight: bold;
          font-style: italic;
          font-size: 10pt;
          text-align: center;
        }
        .gv-hdr-light {
          background: #D8D8D8;
          border: 1px solid #000;
          font-weight: bold;
          font-style: italic;
          font-size: 10pt;
          text-align: center;
        }

        /* Borders & boxes */
        .b-all { border: 1px solid #000; }
        .b-all-2 { border: 2px solid #000; }
        .b-top { border-top: 1px solid #000; }
        .b-bot { border-bottom: 1px solid #000; }
        .b-left { border-left: 1px solid #000; }
        .b-right { border-right: 1px solid #000; }
        .b-left-2 { border-left: 2px solid #000; }
        .b-right-2 { border-right: 2px solid #000; }
        .b-top-2 { border-top: 2px solid #000; }
        .b-bot-2 { border-bottom: 2px solid #000; }
        .b-none { border: none; }

        /* Fills */
        .bg-d8 { background: #D8D8D8; }
        .bg-f2 { background: #F2F2F2; }

        /* Typography */
        .t-lbl { font-size: 8pt; text-align: left; }
        .t-lbl-b { font-size: 8pt; font-weight: bold; text-align: left; }
        .t-lbl-10 { font-size: 10pt; text-align: left; }
        .t-sub { font-size: 6pt; text-align: center; vertical-align: top; }
        .t-sub-b { font-size: 6pt; font-weight: bold; text-align: center; }
        .t-val { font-size: 8pt; text-align: center; }
        .t-val-10 { font-size: 10pt; text-align: center; }
        .t-val-b { font-size: 8pt; font-weight: bold; text-align: center; }
        .t-italic { font-style: italic; }
        .t-right { text-align: right; }
        .t-left { text-align: left; }
      `}</style>

      <table class="gv-sheet">
        <colgroup>
          {cols32.map((_, i) => (
            <col key={i} style={{ width: "3.125%" }} />
          ))}
        </colgroup>
        <tbody>
          {/* ROW 1: Nome | LIVELLO | STILI / SCUOLE / DOMINI */}
          <tr>
            <td colSpan={3} class="t-lbl-10 b-top b-bot b-left">Nome</td>
            <td colSpan={11} class="t-val-10 b-top b-bot b-right t-left">{ch.name ?? ""}</td>
            <td colSpan={2} class="b-none" />
            <td colSpan={5} class="gv-hdr-light">LIVELLO</td>
            <td colSpan={1} class="b-none" />
            <td colSpan={10} class="gv-hdr-light">STILI / SCUOLE / DOMINI</td>
          </tr>

          {/* ROW 2: Razza | Totale | (stili) */}
          <tr>
            <td colSpan={3} class="t-lbl-10 b-top b-bot b-left">Razza</td>
            <td colSpan={11} class="t-val-10 b-top b-bot b-right t-left">{ entryName(ch.choices.species) }</td>
            <td colSpan={2} class="b-none" />
            <td colSpan={3} class="t-lbl b-bot b-left" style={{ textAlign: "center" }}>Totale</td>
            <td colSpan={2} class="t-val-b b-bot b-right t-left">
              <div>{totalLevel}</div>
            </td>
            <td colSpan={1} class="b-none" />
            <td colSpan={10} rowSpan={5} class="t-val b-all" style={{ verticalAlign: "top", textAlign: "left" }}>
              {sDef.styles ?? sDef.schools ?? sDef.domains ?? ""}
            </td>
          </tr>

          {/* ROW 3: spacer + empty level box */}
          <tr>
            <td colSpan={16} class="b-none" />
            <td colSpan={5} rowSpan={4} class="b-all" style={{ whiteSpace: 'pre-line' }}>
              <div>{classDetail}</div>
            </td>
            <td colSpan={1} class="b-none" />
          </tr>

          {/* ROW 4: MOVIMENTO header */}
          <tr>
            <td colSpan={6} class="gv-hdr-light">MOVIMENTO</td>
            <td colSpan={2} class="t-sub b-top">Base</td>
            <td colSpan={2} class="t-sub b-top">Razza</td>
            <td colSpan={2} class="t-sub b-top">Altro</td>
            <td colSpan={2} class="t-sub b-top b-right">Altro</td>
            <td colSpan={2} class="b-none" />
            <td colSpan={1} class="b-none" />
          </tr>

          {/* ROW 5: Velocità */}
          <tr class="h-tall">
            <td colSpan={4} class="t-lbl b-left">Velocità</td>
            <td colSpan={2} class="t-val-b b-all">{s.speed ?? ""}</td>
            <td colSpan={2} class="t-val-10 t-italic b-all">{s.speed ?? ""}</td>
            <td colSpan={2} class="t-val-10 b-top b-bot">{sDef.speedRace ?? ""}</td>
            <td colSpan={2} class="t-val-10 b-top b-bot">{sDef.speedOther1 ?? ""}</td>
            <td colSpan={2} class="t-val-10 b-all">{sDef.speedOther2 ?? ""}</td>
            <td colSpan={2} class="b-none" />
            <td colSpan={1} class="b-none" />
          </tr>

          {/* ROW 6: Ingaggio */}
          <tr class="h-tall">
            <td colSpan={4} class="t-lbl b-left b-bot">Ingaggio</td>
            <td colSpan={2} class="t-val-b b-all">{sDef.engagement ?? 1}</td>
            <td colSpan={2} class="t-val-10 t-italic b-all">{sDef.engagement ?? 1}</td>
            <td colSpan={2} class="t-val-10 b-top b-bot" />
            <td colSpan={2} class="t-val-10 b-top b-bot" />
            <td colSpan={2} class="t-val-10 b-all" />
            <td colSpan={2} class="b-none" />
            <td colSpan={1} class="b-none" />
          </tr>

          {/* ROW 7: spacer */}
          <tr>
            <td colSpan={32} class="b-none" style={{ height: "6pt" }} />
          </tr>

          {/* ROW 8: DIFESE banner */}
          <tr>
            <td colSpan={32} class="gv-hdr">DIFESE</td>
          </tr>

          {/* ROW 9: Base | Difese | Salvezza */}
          <tr>
            <td colSpan={14} class="t-lbl-b b-all">Base</td>
            <td colSpan={10} class="t-lbl-b b-all">Difese</td>
            <td colSpan={8} class="t-lbl-b b-all">Salvezza</td>
          </tr>

          {/* ROW 10-11: Riflessi */}
          <tr>
            <td colSpan={2} rowSpan={2} class="t-lbl b-left b-bot">Riflessi</td>
            <td colSpan={2} rowSpan={2} class="t-sub-b b-all">{sDef.defenses?.reflex?.defense ?? 0}</td>
            <td colSpan={2} class="t-sub b-left b-right">Livello</td>
            <td colSpan={2} class="t-sub b-left b-right">Armatura</td>
            <td colSpan={2} class="t-sub b-left b-right">Talento</td>
            <td colSpan={2} class="t-sub b-left b-right">Altro</td>
            <td colSpan={2} class="t-sub b-left b-right">Altro</td>
            <td colSpan={2} class="t-sub-b b-left-2 b-right-2 t-left">DR</td>
            <td colSpan={2} class="t-sub b-all b-left b-right">Riflessi</td>
            <td colSpan={2} class="t-sub b-left b-right">Talento</td>
            <td colSpan={2} class="t-sub b-left b-right">Altro</td>
            <td colSpan={2} class="t-sub b-left b-right">Altro</td>
            <td colSpan={2} class="t-sub-b b-left-2 b-right-2 t-left">SR</td>
            <td colSpan={2} class="t-sub b-all b-left b-right">Riflessi</td>
            <td colSpan={2} class="t-sub b-left b-right">Vol/2</td>
            <td colSpan={2} class="t-sub b-left b-right">Altro</td>
          </tr>
          <tr class="h-mid">
            <td colSpan={2} class="t-sub b-bot b-left b-right">{sDef.defenses?.reflex?.base?.total ?? 0}</td>
            <td colSpan={2} class="t-sub b-bot b-left b-right">{sDef.defenses?.reflex?.armor ?? ""}</td>
            <td colSpan={2} class="t-sub b-bot b-left b-right">{sDef.defenses?.reflex?.feat ?? ""}</td>
            <td colSpan={2} class="t-sub b-bot b-left b-right">{sDef.defenses?.reflex?.other1 ?? ""}</td>
            <td colSpan={2} class="t-sub b-bot b-left b-right">{sDef.defenses?.reflex?.other2 ?? ""}</td>
            <td colSpan={2} class="t-sub-b b-bot-2 b-left-2 b-right-2">{sDef.defenses?.reflex?.defense ?? 0}</td>
            <td colSpan={2} class="t-sub b-bot b-left b-right">{sDef.defenses?.reflex?.base?.total ?? 0}</td>
            <td colSpan={2} class="t-sub b-bot b-left b-right">{Math.floor((sDef.defenses?.defenses?.will?.base?.total ?? 0) / 2)}</td>
            <td colSpan={2} class="t-sub b-bot b-left b-right" />
          </tr>

          {/* ROW 12-13: Tempra */}
          <tr>
            <td colSpan={2} rowSpan={2} class="t-lbl b-left b-bot">Tempra</td>
            <td colSpan={2} rowSpan={2} class="t-sub-b b-all">{sDef.defenses?.fortitude?.defense ?? 0}</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Livello</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Talento</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Altro</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Altro</td>
            <td colSpan={2} class="t-sub-b b-top-2 b-left-2 b-right-2 t-left">DT</td>
            <td colSpan={2} class="t-sub b-all b-top b-left b-right">Tempra</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Talento</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Altro</td>
            <td colSpan={2} class="t-sub-b b-top-2 b-left-2 b-right-2 t-left">ST</td>
            <td colSpan={2} class="t-sub b-all b-top b-left b-right">Tempra</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Vol/2</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Altro</td>
          </tr>
          <tr class="h-mid">
            <td colSpan={2} class="t-sub b-bot b-left b-right">{sDef.defenses?.fortitude?.base?.total ?? 0}</td>
            <td colSpan={2} class="t-sub b-bot b-left b-right">{sDef.defenses?.fortitude?.feat ?? ""}</td>
            <td colSpan={2} class="t-sub b-bot b-left b-right">{sDef.defenses?.fortitude?.other1 ?? ""}</td>
            <td colSpan={2} class="t-sub b-bot b-left b-right">{sDef.defenses?.fortitude?.other2 ?? ""}</td>
            <td colSpan={2} class="t-sub b-bot b-left b-right">{sDef.defenses?.fortitude?.other3 ?? ""}</td>
            <td colSpan={2} class="t-sub-b b-bot-2 b-left-2 b-right-2">{sDef.defenses?.fortitude?.defense ?? 0}</td>
            <td colSpan={2} class="t-sub b-bot b-left b-right">{sDef.defenses?.fortitude?.base?.total ?? 0}</td>
            <td colSpan={2} class="t-sub b-bot b-left b-right" />
          </tr>

          {/* ROW 14-15: Volontà */}
          <tr>
            <td colSpan={2} rowSpan={2} class="t-lbl b-left">Volontà</td>
            <td colSpan={2} rowSpan={2} class="t-sub-b b-all">{sDef.defenses?.will?.defense ?? 0}</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Livello</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Talento</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Altro</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Altro</td>
            <td colSpan={2} class="t-sub-b b-top-2 b-left-2 b-right-2 t-left">DV</td>
            <td colSpan={2} class="t-sub b-all b-top b-left b-right">Volontà</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Talento</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Altro</td>
            <td colSpan={2} class="t-sub-b b-top-2 b-left-2 b-right-2 t-left">SV</td>
            <td colSpan={2} class="t-sub b-all b-top b-left b-right">Volontà</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Vol/2</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Altro</td>
          </tr>
          <tr class="h-mid">
            <td colSpan={2} class="t-sub b-bot b-left b-right">{sDef.defenses?.will?.base?.total ?? 0}</td>
            <td colSpan={2} class="t-sub b-bot b-left b-right">{sDef.defenses?.will?.feat ?? ""}</td>
            <td colSpan={2} class="t-sub b-bot b-left b-right">{sDef.defenses?.will?.other1 ?? ""}</td>
            <td colSpan={2} class="t-sub b-bot b-left b-right">{sDef.defenses?.will?.other2 ?? ""}</td>
            <td colSpan={2} class="t-sub b-bot b-left b-right">{sDef.defenses?.will?.other3 ?? ""}</td>
            <td colSpan={2} class="t-sub-b b-bot-2 b-left-2 b-right-2">{sDef.defenses?.will?.defense ?? 0}</td>
            <td colSpan={2} class="t-sub b-bot b-left b-right">{sDef.defenses?.will?.base?.total ?? 0}</td>
            <td colSpan={2} class="t-sub b-bot b-left b-right">{Math.floor((sDef.defenses?.will?.base?.total ?? 0) / 2)}</td>
            <td colSpan={2} class="t-sub b-bot b-left b-right" />
          </tr>

          {/* ROW 16-17: Immunità / Resistenze / Vulnerabilità + CA */}
          <tr>
            <td colSpan={14} class="t-sub b-top b-left b-right-2">Immunità / Resistenze / Vulnerabilità</td>
            <td colSpan={2} class="t-sub-b b-top-2 b-left-2 b-right-2 t-left">CA</td>
            <td colSpan={2} class="t-sub b-all b-left-2">{sDef.ac}</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Rifl/2</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Armatura</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Scudo</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Talento</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Disc./Stile</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Altro</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Altro</td>
            <td colSpan={2} class="t-sub b-top b-left b-right">Altro</td>
          </tr>
          <tr class="h-mid">
            <td colSpan={14} class="t-val b-bot b-left b-right-2 t-left">{sDef.immunities}</td>
            <td colSpan={2} class="t-sub-b b-bot-2 b-left-2 b-right-2">{sDef.ac}</td>
            <td colSpan={2} class="t-sub b-bot b-left-2 b-right">{Math.floor((sDef.defenses?.reflex?.base?.total ?? 0) / 2)}</td>
            <td colSpan={2} class="t-sub b-bot b-left b-right" />
            <td colSpan={2} class="t-sub b-bot b-left b-right" />
            <td colSpan={2} class="t-sub b-bot b-left b-right" />
            <td colSpan={2} class="t-sub b-bot b-left b-right" />
            <td colSpan={2} class="t-sub b-bot b-left b-right" />
            <td colSpan={2} class="t-sub b-bot b-left b-right" />
          </tr>

          {/* ROW 18: spacer */}
          <tr>
            <td colSpan={32} class="b-none" style={{ height: "6pt" }} />
          </tr>

          {/* ROW 19: ATTACCHI banner */}
          <tr>
            <td colSpan={32} class="gv-hdr">ATTACCHI</td>
          </tr>

          {/* ROW 20: Attack column headers */}
          <tr class="h-mid">
            <td colSpan={10} class="t-lbl-b b-left">Base</td>
            <td colSpan={4} class="t-val-b b-bot b-left b-right">Arma/Potere</td>
            <td colSpan={2} class="t-sub b-bot">Base</td>
            <td colSpan={2} class="t-sub b-bot">Arma</td>
            <td colSpan={2} class="t-sub b-bot">Stile</td>
            <td colSpan={2} class="t-sub b-bot">Talenti</td>
            <td colSpan={2} class="t-sub b-bot">Altro</td>
            <td colSpan={2} class="t-sub-b b-left">Tot</td>
            <td colSpan={2} class="t-sub b-bot">Difesa</td>
            <td colSpan={2} class="t-sub b-bot">Danno</td>
            <td colSpan={2} class="t-sub b-bot b-right">Altro</td>
          </tr>

          {/* ROWS 21-26: Fisico, Magico, Divino (each 2 rows tall) */}
          {[{"label": "Fisico", "data": sDef.attacks?.physical}, {"label": "Magico", "data": sDef.attacks?.magical}, {"label": "Divino", "data": sDef.attacks?.divine}].map((atk) => (<>
              <tr key={`${atk.label}-r1`} class="h-mid">
                <td colSpan={2} rowSpan={2} class="t-lbl b-top b-bot b-left">{atk.label}</td>
                <td colSpan={2} rowSpan={2} class="t-sub-b b-top b-bot b-left b-right">{atk.data?.total ?? ""}</td>
                <td colSpan={2} class="t-sub b-top b-left b-right">Livello</td>
                <td colSpan={2} class="t-sub b-top b-left b-right">Arma</td>
                <td colSpan={2} class="t-sub b-top b-left b-right">Stile</td>
                <td colSpan={2} class="t-sub b-top b-left b-right">Talenti</td>
                <td colSpan={2} class="t-sub b-top b-left b-right">Altro</td>
                <td colSpan={4} class="t-val b-top b-left">{atk.data?.weapon ?? ""}</td>
                <td colSpan={2} class="t-val b-all">{atk.data?.allocated ?? ""}</td>
                <td colSpan={2} class="t-val b-all">{atk.data?.arma ?? ""}</td>
                <td colSpan={2} class="t-val b-all">{atk.data?.stile ?? ""}</td>
                <td colSpan={2} class="t-val b-all">{atk.data?.talenti ?? ""}</td>
                <td colSpan={2} class="t-val b-all b-right-2">{atk.data?.altro ?? ""}</td>
                <td colSpan={2} class="t-val-b b-top-2 b-left-2 b-right-2">{atk.data?.total ?? ""}</td>
                <td colSpan={2} class="t-val b-all b-left-2">{atk.data?.defense ?? ""}</td>
                <td colSpan={2} class="t-val b-all">{atk.data?.damage ?? ""}</td>
                <td colSpan={2} class="t-val b-all" />
              </tr>
              <tr key={`${atk.label}-r2`} class="h-mid">
                <td colSpan={2} class="t-sub b-bot b-left b-right">{atk.data?.allocated ?? ""}</td>
                <td colSpan={2} class="t-sub b-bot b-left b-right">{atk.data?.other1 ?? ""}</td>
                <td colSpan={2} class="t-sub b-bot b-left b-right">{atk.data?.other2 ?? ""}</td>
                <td colSpan={4} class="t-val b-bot b-left" />
                <td colSpan={2} class="t-val b-all" />
                <td colSpan={2} class="t-val b-all" />
                <td colSpan={2} class="t-val b-all" />
                <td colSpan={2} class="t-val b-all" />
                <td colSpan={2} class="t-val b-all b-right-2" />
                <td colSpan={2} class="t-val-b b-all-2" />
                <td colSpan={2} class="t-val b-all b-left-2" />
                <td colSpan={2} class="t-val b-all" />
                <td colSpan={2} class="t-val b-all" />
              </tr>
            </>
          ))}

          {/* ROW 27: spacer */}
          <tr>
            <td colSpan={32} class="b-none" style={{ height: "6pt" }} />
          </tr>

          {/* ROW 28: PUNTI FERITA E SOGLIA | ADDESTRAMENTO */}
          <tr class="h-mid">
            <td colSpan={20} class="gv-hdr">PUNTI FERITA E SOGLIA</td>
            <td colSpan={12} class="gv-hdr">ADDESTRAMENTO</td>
          </tr>

          {/* ROWS 29-30: PF */}
          <tr>
            <td colSpan={2} rowSpan={2} class="t-val b-top b-left">PF</td>
            <td colSpan={2} rowSpan={2} class="t-val-b b-top-2 b-left-2 b-right-2">{sDef.hp}</td>
            <td colSpan={2} class="t-sub b-all b-left-2" style={{ textAlign: "center" }}>Sang.</td>
            <td colSpan={12} class="t-sub b-all" style={{ textAlign: "center" }}>Attuale</td>
            <td colSpan={2} class="t-sub b-all b-right" style={{ textAlign: "center" }}>Temp</td>
            <td colSpan={6} class="t-val b-all">{allProficiencies[0] ?? ""}</td>
            <td colSpan={6} class="t-val b-all">{allProficiencies[1] ?? ""}</td>
          </tr>
          <tr class="h-mid">
            <td colSpan={2} class="t-sub b-all b-left-2" style={{ textAlign: "center" }}>{sDef.bloodied}</td>
            <td colSpan={12} class="t-sub b-all" />
            <td colSpan={2} class="t-sub b-all b-right" />
            <td colSpan={6} class="t-val b-all">{allProficiencies[2] ?? ""}</td>
            <td colSpan={6} class="t-val b-all">{allProficiencies[3] ?? ""}</td>
          </tr>

          {/* ROWS 31-32: SM */}
          <tr>
            <td colSpan={2} rowSpan={2} class="t-val b-left">SM</td>
            <td colSpan={2} rowSpan={2} class="t-val-b b-top-2 b-left-2 b-right-2">{sDef.pools?.pm ?? 0}</td>
            <td colSpan={2} rowSpan={2} class="t-sub b-all b-left-2" />
            <td colSpan={12} rowSpan={2} class="t-sub b-all" />
            <td colSpan={2} rowSpan={2} class="t-sub b-all b-right" />
            <td colSpan={6} class="t-val b-all">{allProficiencies[4] ?? ""}</td>
            <td colSpan={6} class="t-val b-all">{allProficiencies[5] ?? ""}</td>
          </tr>
          <tr class="h-mid">
            <td colSpan={6} class="t-val b-all">{allProficiencies[6] ?? ""}</td>
            <td colSpan={6} class="t-val b-all">{allProficiencies[7] ?? ""}</td>
          </tr>

          {/* ROWS 33-34: SD */}
          <tr>
            <td colSpan={2} rowSpan={2} class="t-val b-left b-bot">{sDef.pools?.pd ?? 0}</td>
            <td colSpan={2} rowSpan={2} class="t-val-b b-bot-2 b-left-2 b-right-2">{sDef.pools?.pd ?? 0}</td>
            <td colSpan={2} rowSpan={2} class="t-sub b-all b-left-2" />
            <td colSpan={12} rowSpan={2} class="t-sub b-all" />
            <td colSpan={2} rowSpan={2} class="t-sub b-all b-right" />
            <td colSpan={6} class="t-val b-all">{allProficiencies[8] ?? ""}</td>
            <td colSpan={6} class="t-val b-all">{allProficiencies[9] ?? ""}</td>
          </tr>
          <tr class="h-mid">
            <td colSpan={6} class="t-val b-all">{allProficiencies[10] ?? ""}</td>
            <td colSpan={6} class="t-val b-all">{allProficiencies[11] ?? ""}</td>
          </tr>

          {/* ROW 35: spacer */}
          <tr>
            <td colSpan={32} class="b-left b-right" style={{ height: "6pt" }} />
          </tr>
			
		  {/* ROW 66: CARATTERISTICHE | BENEFICI  */}
          <tr class="h-mid">
            <td colSpan={20} class="gv-hdr">CARATTERISTICHE</td>
            <td colSpan={12} class="gv-hdr">BENEFICI</td>
          </tr>
          
          {/* ROW 37: intestazione colonne caratteristiche */}
          <tr class="h-mid">
            <td colSpan={4} class="t-sub b-all" />
            <td colSpan={2} class="t-sub b-all">Punt</td>
            <td colSpan={2} class="t-sub b-all">Bonus</td>
            <td colSpan={2} class="t-sub b-all">Livello</td>
            <td colSpan={2} class="t-sub b-all">Altro</td>
            <td colSpan={2} class="t-sub b-all">Tot</td>
            <td colSpan={6} class="t-sub b-all">Benefici</td>
            <td colSpan={6} class="t-lbl b-all" style={{ fontSize: '6pt', verticalAlign: 'top', textAlign: 'left', paddingRight: '2px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                {benefitCol2[0] && <span>{benefitCol2[0]}</span>}
              </div>
            </td>
            <td colSpan={6} class="t-lbl b-all" style={{ fontSize: '6pt', verticalAlign: 'top', textAlign: 'left', paddingRight: '2px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                {benefitCol3[0] && <span>{benefitCol3[0]}</span>}
              </div>
            </td>
          </tr>
          
          {/* ROW 38-43: Forza .. Carisma */}
          {abilities.map((ab, i) => {
            const selections = ch.selections?.[`ability-benefit:${ab.key}`] as string[] | undefined;
            // Benefit feats già selezionati: mostrati nella colonna "Abilità" sotto la caratteristica
            const selectedBenefitNames = (selections || []).map((id) => entryName(String(id))).filter(Boolean);
            return (
              <tr key={ab.key} class="h-mid">
                <td colSpan={4} class="t-val b-all">{ab.label}</td>
                <td colSpan={2} class="t-val bg-f2 b-all">{ab.data.score ?? ""}</td>
                <td colSpan={2} class="t-val b-all">{fmtMod(ab.data.modifier)}</td>
                <td colSpan={2} class="t-val b-all">{fmtMod((ab.data as any).levelBonus)}</td>
                <td colSpan={2} class="t-val b-all b-right-2">{fmtMod((ab.data as any).otherBonus)}</td>
                <td colSpan={2} class="t-val-b b-all-2">{fmtMod(ab.data.modifier + ((ab.data as any).levelBonus ?? 0) + ((ab.data as any).otherBonus ?? 0))}</td>
                <td colSpan={6} class="t-lbl b-all" style={{ fontSize: '6pt', verticalAlign: 'top', textAlign: 'left', paddingRight: '2px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                    {selectedBenefitNames.length > 0 && <span>{selectedBenefitNames.join(' · ')}</span>}
                  </div>
                </td>
                <td colSpan={6} class="t-lbl b-all" style={{ fontSize: '6pt', verticalAlign: 'top', textAlign: 'left', paddingRight: '2px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                    {benefitCol2[i + 1] && <span>{benefitCol2[i + 1]}</span>}
                  </div>
                </td>
                <td colSpan={6} class="t-lbl b-all" style={{ fontSize: '6pt', verticalAlign: 'top', textAlign: 'left', paddingRight: '2px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                    {benefitCol3[i + 1] && <span>{benefitCol3[i + 1]}</span>}
                  </div>
                </td>
              </tr>
            );
          })}
          {/* ROW 45: spacer */}
          <tr>
            <td colSpan={32} class="b-none" style={{ height: "6pt" }} />
          </tr>

          {/* ROW 46: TALENTI */}
          <tr>
            <td colSpan={32} class="gv-hdr">TALENTI</td>
          </tr>

          {/* ROWS 47-...: talenti (escludendo i benefit, già mostrati nelle Caratteristiche), uno per riga, con nome risolto */}
          {[...featEntries.filter((fe) => fe.category !== "benefit")].map((fe) => (
            <tr key={fe.id}>
              <td colSpan={32} class="t-lbl b-all">{entryName(fe.id)}</td>
            </tr>
          ))}
          </tbody>
        </table>
        <PageFootGV />
      </section>
    );
  }