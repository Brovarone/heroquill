import { content } from "../../app/store";
import { ABILITIES } from "../../data/schema";
import { PageFootGV } from "./PageFootGV";
import { useFitFront } from "./frontParts";
import { usePagePart } from "./pagePart";
import { printedCharacter, printedSheet } from "./printSource";
import { explain, type Explained } from "../../engine/explain";
import { lineLabel } from "../Explain";
import { signed } from "../../i18n/ui";
import { damageTitle } from "../damageName";
import { reductionLabel } from "../damageReduction";

type Gv10DefenseData = {
  base?: { total?: number };
  armor?: string | number;
  feat?: string | number;
  other1?: string | number;
  other2?: string | number;
  other3?: string | number;
  defense?: number;
  save?: number;
};

type Gv10AttackData = {
  total?: number;
  allocated?: number;
  weapon?: string;
  arma?: string;
  stile?: string;
  talenti?: string;
  altro?: string | number;
  defense?: number;
  damage?: number;
};

type Gv10Print = {
  styles?: string;
  schools?: string;
  domains?: string;
  speedRace?: string | number;
  speedOther1?: string | number;
  speedOther2?: string | number;
  engagement?: number;
  immunities?: string;
  ac?: number;
  hp?: number | string;
  bloodied?: number | string;
  pools?: { pm?: number; pd?: number };
  defenses?: Record<string, Gv10DefenseData>;
  attacks?: Record<string, Gv10AttackData>;
};

/** Scheda GV10 front page: stile D&D moderno su A4. Sviluppo visibile di ogni valore. */
export function FrontPageGV() {
  const page = useFitFront();
  const part = usePagePart();
  const s = printedSheet.value;
  if (!s) return null;
  const c = content.value;
  if (!c) return null;
  const sDef = (s.gv10 ?? {}) as Gv10Print;
  const ch = printedCharacter.value;

  const entryName = (id: string | undefined) => (id ? (c.name(id) ?? id) : "");
  const fmtMod = (val: number | undefined) => {
    if (val === undefined || val === null) return "";
    return `${val >= 0 ? "+" : ""}${val}`;
  };

  const totalLevel = s.level ?? 0;
  const classDetail = ch.classes
    .map((cl) => `${entryName(cl.classId)} ${cl.level}`)
    .join("\n");

  // ── Velocità: base 6 + modificatori ──
  const speedBase = 6;
  const speedBonuses = (s.bonuses ?? []).filter((b) => b.target === "speed");
  const speedTotal = typeof s.speed === "number" ? s.speed : 0;
  const speedBonusSum = speedBonuses.reduce((sum, b) => sum + b.value, 0);
  const speedRest = speedTotal - speedBase - speedBonusSum;

  // ── Scomposizioni dal motore (stessa logica di Explain.tsx) ──
  const explained = {
    reflexDef: explain({ kind: "gv10Defense", defense: "reflex" }, s, ch, c.index),
    fortDef: explain({ kind: "gv10Defense", defense: "fortitude" }, s, ch, c.index),
    willDef: explain({ kind: "gv10Defense", defense: "will" }, s, ch, c.index),
    reflexSave: explain({ kind: "gv10Save", defense: "reflex" }, s, ch, c.index),
    fortSave: explain({ kind: "gv10Save", defense: "fortitude" }, s, ch, c.index),
    willSave: explain({ kind: "gv10Save", defense: "will" }, s, ch, c.index),
    atkPhysical: explain({ kind: "gv10Attack", attack: "physical" }, s, ch, c.index),
    atkMagical: explain({ kind: "gv10Attack", attack: "magical" }, s, ch, c.index),
    atkDivine: explain({ kind: "gv10Attack", attack: "divine" }, s, ch, c.index),
    ac: explain({ kind: "ac" }, s, ch, c.index),
  };

  const val = (e: Explained | undefined) => (e ? e.total : 0);
  const linesOf = (e: Explained | undefined) =>
    e ? e.lines.filter((l) => l.value !== 0).map((l) => ({ label: lineLabel(l), value: l.value })) : [];

  const acTotal = sDef.ac ?? val(explained.ac);

  const defenseColor = {
    reflex: "#7aa082",
    will: "#a898c6",
    fortitude: "#b29070",
  } as const;
  const attackColor = {
    physical: "#b03a3a",
    magical: "#4a6fa5",
    divine: "#c9a227",
  } as const;

  // Righe della card Difese: riduzioni danno + resistenze / immunità / vulnerabilità
  const defenseRows: string[] = [];
  for (const r of s.damageReductions) defenseRows.push(reductionLabel(r));
  if (s.defenses.resistance.length > 0)
    defenseRows.push(`Resistenza: ${s.defenses.resistance.map(damageTitle).join(", ")}`);
  if (s.defenses.immunity.length > 0)
    defenseRows.push(`Immunità: ${s.defenses.immunity.map(damageTitle).join(", ")}`);
  if (s.defenses.vulnerability.length > 0)
    defenseRows.push(`Vulnerabilità: ${s.defenses.vulnerability.map(damageTitle).join(", ")}`);
  const defenseText = defenseRows.join(" · ");

  const DefenseCard = ({
    id,
    label,
    color,
    defExp,
    saveExp,
  }: {
    id: string;
    label: string;
    color: string;
    defExp: Explained | undefined;
    saveExp: Explained | undefined;
  }) => {
    const dLines = linesOf(defExp);
    const sLines = linesOf(saveExp);
    const dTotal = defExp ? defExp.total : 0;
    const sTotal = saveExp ? saveExp.total : 0;
    return (
      <div key={id} class="gv-card gv-def-card" style={{ borderLeftColor: color }}>
        <div class="gv-stat-head">
          <span class="gv-label">Difesa {label}</span>
          <span class="gv-big">{dTotal}</span>
        </div>
        <div class="gv-dev">
          {dLines.map((l, i) => (
            <span key={i}>{i === 0 ? "" : " + "}{l.label} {signed(l.value)}</span>
          ))}
          <b>= {dTotal}</b>
        </div>
        <div class="gv-h-divider" />
        <div class="gv-stat-head">
          <span class="gv-label">Tiro Salvezza</span>
          <span class="gv-big">{sTotal}</span>
        </div>
        <div class="gv-dev">
          {sLines.map((l, i) => (
            <span key={i}>{i === 0 ? "" : " + "}{l.label} {signed(l.value)}</span>
          ))}
          <b>= {sTotal}</b>
        </div>
      </div>
    );
  };

  const AttackCard = ({
    id,
    label,
    color,
    exp,
  }: {
    id: string;
    label: string;
    color: string;
    exp: Explained | undefined;
  }) => {
    const lines = linesOf(exp);
    const total = exp ? exp.total : 0;
    const atkData = sDef.attacks?.[id];
    return (
      <div key={id} class="gv-card gv-atk-card" style={{ borderLeftColor: color }}>
        <div class="gv-stat-head">
          <span class="gv-label">{label}</span>
          <span class="gv-big">{total}</span>
        </div>
        {atkData?.weapon && (
          <div class="gv-sub-row" style={{ fontSize: "7.5pt", color: "var(--gv-dark)", marginBottom: "4px" }}>
            {atkData.weapon}
          </div>
        )}
        <div class="gv-dev">
          {lines.map((l, i) => (
            <span key={i}>{i === 0 ? "" : " + "}{l.label} {signed(l.value)}</span>
          ))}
          <b>= {total}</b>
        </div>
        <div class="gv-atk-meta" style={{ marginTop: "4px", fontSize: "7.5pt", color: "var(--gv-dark)" }}>
          <span>Difesa {atkData?.defense ?? ""}</span>
          <span>Danno {atkData?.damage ?? ""}</span>
        </div>
      </div>
    );
  };

  const Abilities = ABILITIES.map((key) => {
    const label = {
      str: "Forza",
      dex: "Destrezza",
      con: "Costituzione",
      int: "Intelligenza",
      wis: "Saggezza",
      cha: "Carisma",
    }[key];
    const data = (s.abilities[key] as unknown as Record<string, unknown>) ?? {};
    const score = (data.score as number | undefined) ?? 0;
    const modifier = (data.modifier as number | undefined) ?? 0;
    const levelBonus = (data.levelBonus as number | undefined) ?? 0;
    const otherBonus = (data.otherBonus as number | undefined) ?? 0;
    const tot = modifier + levelBonus + otherBonus;
    const selections = ch.selections?.[`ability-benefit:${key}`] as string[] | undefined;
    const selectedBenefitNames = (selections || []).map((id) => entryName(String(id))).filter(Boolean);
    return { key, label, score, modifier, levelBonus, otherBonus, tot, selectedBenefitNames };
  });

  return (
    <section class="p-page p-front gv-page" data-edition="gv10" data-part={part} ref={page}>
      <style>{`
        :root {
          --gv-bg: #fdfaf0;
          --gv-card: #fffdf7;
          --gv-border: #c9b18a;
          --gv-accent: #c9a227;
          --gv-text: #3a2f24;
          --gv-muted: #6b5b4b;
          --gv-dark: #2d241f;
        }
        .gv-sheet {
          font-family: 'EB Garamond', Georgia, serif;
          color: var(--gv-text);
          background: var(--gv-bg);
          padding: 14px;
          line-height: 1.4;
          min-height: 100%;
        }
        .gv-sheet * { box-sizing: border-box; }
        .gv-header-one {
          display: grid;
          grid-template-columns: 1.6fr 1.4fr 1fr 1.4fr 1fr;
          gap: 10px;
          margin-bottom: 14px;
          padding-bottom: 10px;
          border-bottom: 3px double #8b6b4f;
        }
        .gv-cell-one { display: flex; flex-direction: column; gap: 3px; }
        .gv-label-one {
          font-size: 6.5pt;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: var(--gv-muted);
          font-weight: 700;
        }
        .gv-value-one {
          font-size: 11pt;
          font-weight: 800;
          color: var(--gv-dark);
          font-family: 'Cinzel', 'EB Garamond', serif;
        }
        .gv-value-one.big { font-size: 17pt; line-height: 1; }
        .gv-sub-one {
          font-size: 6.5pt;
          color: var(--gv-muted);
          font-style: italic;
          margin-top: 2px;
          white-space: pre-line;
        }
        .gv-speed-cell .gv-dev-one {
          font-size: 6pt;
          color: var(--gv-muted);
          margin-top: 3px;
          line-height: 1.3;
        }
        .gv-speed-cell .gv-dev-one .lbl { font-weight: 800; color: var(--gv-dark); margin-right: 3px; }
        .gv-speed-cell .gv-dev-one b { color: var(--gv-dark); font-weight: 900; }
        .gv-section { margin-bottom: 14px; page-break-inside: avoid; }
        .gv-section-title {
          font-family: 'Cinzel', serif;
          font-size: 10.5pt;
          text-transform: uppercase;
          letter-spacing: 0.14em;
          color: #5d4037;
          border-bottom: 2px solid var(--gv-accent);
          padding-bottom: 4px;
          margin-bottom: 8px;
          display: flex;
          align-items: center;
          gap: 5px;
        }
        .gv-section-title::before {
          content: "";
          display: inline-block;
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: var(--gv-accent);
        }
        .gv-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        .gv-grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
        .gv-grid-6 { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; }
        .gv-card {
          background: var(--gv-card);
          border: 1px solid var(--gv-border);
          border-radius: 7px;
          padding: 9px;
          box-shadow: 0 2px 6px rgba(60, 45, 30, 0.06);
        }
        .gv-def-card { border-left-width: 5px; }
        .gv-atk-card { border-left-width: 5px; }
        .gv-compact-card { padding: 7px; font-size: 8pt; }
        .gv-stat-head {
          display: flex;
          justify-content: space-between;
          align-items: baseline;
          margin-bottom: 4px;
        }
        .gv-label {
          font-size: 9pt;
          text-transform: uppercase;
          letter-spacing: 0.1em;
          color: var(--gv-dark);
          font-weight: 700;
        }
        .gv-label-small {
          font-size: 6.5pt;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: var(--gv-muted);
          font-weight: 700;
        }
        .gv-row {
          display: flex;
          gap: 6px;
          font-size: 7.5pt;
          color: var(--gv-muted);
          margin-top: 3px;
        }
        .gv-big {
          font-size: 17pt;
          font-weight: 900;
          font-family: 'Cinzel', 'EB Garamond', serif;
          letter-spacing: 0.02em;
        }
        .gv-sub-row {
          font-size: 7pt;
          color: var(--gv-muted);
          margin-bottom: 4px;
          font-style: italic;
        }
        .gv-dev {
          font-size: 7pt;
          color: var(--gv-dark);
          margin-top: 4px;
          padding-top: 4px;
          border-top: 1px dashed #ddcfa2;
          line-height: 1.45;
        }
        .gv-dev b { color: var(--gv-dark); font-weight: 800; }
        .gv-h-divider {
          height: 2px;
          background: var(--gv-border);
          margin: 8px 0;
        }
        .gv-atk-meta { display: flex; gap: 10px; }
        .gv-res-card { text-align: center; }
        .gv-res-val {
          font-size: 8pt;
          font-weight: 700;
          color: var(--gv-dark);
          font-family: 'Cinzel', 'EB Garamond', serif;
          white-space: nowrap;
        }
        .gv-abil-card { padding: 6px; text-align: center; font-size: 7pt; }
        .gv-abil-score {
          font-size: 7pt;
          font-weight: 600;
          font-family: 'Cinzel', 'EB Garamond', serif;
          color: var(--gv-muted);
        }
        .gv-abil-bonus {
          font-size: 17pt;
          font-weight: 900;
          font-family: 'Cinzel', 'EB Garamond', serif;
          color: var(--gv-dark);
          margin-top: 1px;
        }
        .gv-abil-dev {
          font-size: 6.5pt;
          color: var(--gv-muted);
          margin-top: 3px;
          padding-top: 3px;
          border-top: 1px dashed #e4d8bd;
        }
        .gv-abil-dev b { color: var(--gv-dark); font-weight: 800; }
        .gv-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
          gap: 3px;
        }
        .gv-list li {
          font-size: 8pt;
          padding: 2px 6px;
          border: 1px solid var(--gv-border);
          border-radius: 4px;
          background: #fff;
        }
        .gv-muted-text { color: var(--gv-muted); font-size: 7.5pt; }
        @media (max-width: 48rem) {
          .gv-header-one { grid-template-columns: 1fr; }
          .gv-grid-3, .gv-grid-6 { grid-template-columns: 1fr 1fr; }
        }
      `}</style>

      <div class="gv-sheet">
        {/* ── HEADER UNA RIGA ── */}
        <header class="gv-header-one">
          <div class="gv-cell-one">
            <span class="gv-label-one">Nome</span>
            <span class="gv-value-one">{ch.name ?? ""}</span>
          </div>
          <div class="gv-cell-one">
            <span class="gv-label-one">Classe / Livello</span>
            <span class="gv-value-one big">{totalLevel}</span>
            <span class="gv-sub-one">{classDetail}</span>
          </div>
          <div class="gv-cell-one">
            <span class="gv-label-one">Razza</span>
            <span class="gv-value-one">{entryName(ch.choices.species)}</span>
          </div>
          <div class="gv-cell-one gv-speed-cell">
            <span class="gv-label-one">Velocità</span>
            <span class="gv-value-one big">{speedTotal}</span>
            <div class="gv-dev-one">
              <span class="lbl">Base {speedBase}</span>
              {speedBonuses.map((b) => ` + ${c.name(b.source) ?? b.source} ${fmtMod(b.value)}`)}
              {speedRest !== 0 ? ` + Altro ${fmtMod(speedRest)}` : ""}
              <b> = {speedTotal}</b>
            </div>
          </div>
          <div class="gv-cell-one">
            <span class="gv-label-one">Ingaggio</span>
            <span class="gv-value-one">{sDef.engagement ?? 1}</span>
          </div>
        </header>

        {/* ── DIFESE E TIRI SALVEZZA ── */}
        <div class="gv-section">
          <div class="gv-section-title">Difese e Tiri Salvezza</div>
          <div class="gv-grid-3">
            <DefenseCard
              id="reflex"
              label="Riflessi"
              color={defenseColor.reflex}
              defExp={explained.reflexDef}
              saveExp={explained.reflexSave}
            />
            <DefenseCard
              id="fortitude"
              label="Tempra"
              color={defenseColor.fortitude}
              defExp={explained.fortDef}
              saveExp={explained.fortSave}
            />
            <DefenseCard
              id="will"
              label="Volontà"
              color={defenseColor.will}
              defExp={explained.willDef}
              saveExp={explained.willSave}
            />
          </div>
          <div class="gv-grid-2" style={{ marginTop: "8px" }}>
            <div class="gv-card gv-ac-card">
              <div class="gv-stat-head">
                <span class="gv-label">Classe Armatura</span>
                <span class="gv-big">{acTotal}</span>
              </div>
              <div class="gv-dev">
                {linesOf(explained.ac).map((l, i) => (
                  <span key={i}>{i === 0 ? "" : " + "}{l.label} {signed(l.value)}</span>
                ))}
                <b>= {acTotal}</b>
              </div>
            </div>
            <div class="gv-card gv-immun-card">
              <div class="gv-stat-head">
                <span class="gv-label">Immunità / Resistenze / Vulnerabilità</span>
              </div>
              {defenseText ? (
                <div class="gv-dev" style={{ whiteSpace: "pre-wrap" }}>{defenseText}</div>
              ) : null}
            </div>
          </div>
        </div>

        {/* ── ATTACCHI ── */}
        <div class="gv-section">
          <div class="gv-section-title">Attacchi</div>
          <div class="gv-grid-3">
            <AttackCard id="physical" label="Fisico" color={attackColor.physical} exp={explained.atkPhysical} />
            <AttackCard id="magical" label="Magico" color={attackColor.magical} exp={explained.atkMagical} />
            <AttackCard id="divine" label="Divino" color={attackColor.divine} exp={explained.atkDivine} />
          </div>
        </div>

        {/* ── PUNTI FERITA E RISORSE ── */}
        <div class="gv-section">
          <div class="gv-section-title">Punti Ferita e Risorse</div>
          <div class="gv-grid-3">
            <div class="gv-card gv-res-card gv-res-hp">
              <div class="gv-stat-head" style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: "2px" }}>
                <span class="gv-label-small">Punti Ferita</span>
                <span class="gv-res-val">{sDef.hp}</span>
              </div>
              <div class="gv-row gv-muted-text">Sanguinante: {sDef.bloodied}</div>
            </div>
            <div class="gv-card gv-res-card gv-res-pm">
              <div class="gv-stat-head" style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: "2px" }}>
                <span class="gv-label-small">Punti Magia</span>
                <span class="gv-res-val">{sDef.pools?.pm ?? 0}</span>
              </div>
            </div>
            <div class="gv-card gv-res-card gv-res-pd">
              <div class="gv-stat-head" style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: "2px" }}>
                <span class="gv-label-small">Punti Divini</span>
                <span class="gv-res-val">{sDef.pools?.pd ?? 0}</span>
              </div>
            </div>
          </div>
        </div>

        {/* ── CARATTERISTICHE ── */}
        <div class="gv-section gv-compact">
          <div class="gv-section-title">Caratteristiche</div>
          <div class="gv-grid-6">
            {Abilities.map((ab) => (
              <div key={ab.key} class="gv-card gv-abil-card">
                <div class="gv-head" style={{ flexDirection: "column", alignItems: "center", gap: "2px" }}>
                  <div class="gv-label-small">{ab.label}</div>
                  <div class="gv-abil-bonus">{fmtMod(ab.tot)}</div>
                  <div class="gv-abil-score">Valore {ab.score}</div>
                </div>
                <div class="gv-abil-dev">
                  Bonus {fmtMod(ab.modifier)} + Livello {fmtMod(ab.levelBonus)} + Altro {fmtMod(ab.otherBonus)}
                  <b> = {fmtMod(ab.tot)}</b>
                </div>
                {ab.selectedBenefitNames.length > 0 && (
                  <div class="gv-abil-ben" style={{ fontSize: "6pt", color: "var(--gv-muted)", marginTop: "3px" }}>
                    {ab.selectedBenefitNames.join(" · ")}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      <PageFootGV />
    </section>
  );
}
