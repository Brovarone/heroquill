const fs = require('fs');
const path = require('path');

const htmlPath = path.join('docs', 'Sito', 'Benefici.html');
let html = fs.readFileSync(htmlPath, 'utf8');

const decode = (s) => s
  .replace(/&#224;/g, 'à').replace(/&#232;/g, 'è').replace(/&#233;/g, 'é')
  .replace(/&#236;/g, 'ì').replace(/&#242;/g, 'ò').replace(/&#249;/g, 'ù')
  .replace(/&#237;/g, 'í').replace(/&#241;/g, 'ñ').replace(/&#252;/g, 'ü')
  .replace(/&#243;/g, 'ó').replace(/&#225;/g, 'á').replace(/&#231;/g, 'ç')
  .replace(/&#226;/g, 'â').replace(/&#234;/g, 'ê').replace(/&#238;/g, 'î')
  .replace(/&#244;/g, 'ô').replace(/&#250;/g, 'û').replace(/&quot;/g, '"')
  .replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

const stripTags = (s) => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

// ── Gli id già usati da feats.json, per non generare id duplicati tra i pack ────
const usedIds = new Set();
const featsPath = path.join('data', 'gv10', 'feats.json');
if (fs.existsSync(featsPath)) {
  try {
    const feats = JSON.parse(fs.readFileSync(featsPath, 'utf8'));
    for (const e of feats.entries || []) usedIds.add(e.id);
  } catch (e) { /* feats.json non ancora generato: ignoro */ }
}

// ── I due pannelli della pagina (titolo → categoria d'acquisto) ────────────────
const panelMap = {
  Generali: 'benefit',
  Caratteristiche: 'benefit',
};

// Posizioni dei pannelli di collasso
const collapseMatches = [];
const reCollapse = /id="(collapseGen\d+)"/g;
let rm;
while ((rm = reCollapse.exec(html)) !== null) {
  collapseMatches.push({ id: rm[1], pos: rm.index });
}

// Titolo di ogni pannello (testo del link che lo apre)
const titleById = {};
const reTitle = /href="#(collapseGen\d+)"[^>]*>([\s\S]*?)<\/a>/g;
let tm;
while ((tm = reTitle.exec(html)) !== null) {
  let title = tm[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  titleById[tm[1]] = title;
}

const allBenefits = [];

for (let p = 0; p < collapseMatches.length; p++) {
  const { id, pos: start } = collapseMatches[p];
  let end = html.length;
  if (p + 1 < collapseMatches.length) end = collapseMatches[p + 1].pos;
  const panelContent = html.slice(start, end);
  const title = titleById[id] || 'Senza titolo';
  const cat = panelMap[title] || 'benefit';

  // Blocchi col-sm-4 (uno per beneficio)
  const colStart = '<div class="col-sm-4">';
  let searchFrom = 0;
  while (true) {
    const idx = panelContent.indexOf(colStart, searchFrom);
    if (idx === -1) break;
    let d1 = panelContent.indexOf('</div>', idx);
    if (d1 === -1) break;
    let d2 = panelContent.indexOf('</div>', d1 + 6);
    if (d2 === -1) break;
    const block = panelContent.slice(idx, d2 + 6);
    searchFrom = d2 + 6;

    const h2i = block.indexOf('<h2>');
    const h2j = block.indexOf('</h2>', h2i);
    if (h2i === -1 || h2j === -1) continue;
    const name = decode(block.slice(h2i + 4, h2j).trim());

    // Caratteristiche a cui il beneficio si riferisce (solo nel pannello Caratteristiche)
    let caratteristiche = [];
    const ei = block.indexOf('<em>');
    const ej = block.indexOf('</em>', ei);
    if (ei !== -1 && ej !== -1) {
      const em = decode(block.slice(ei + 4, ej).trim());
      if (em.startsWith('Caratteristiche:')) {
        caratteristiche = em
          .replace(/^Caratteristiche:\s*/i, '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      }
    }

    let desc = '';
    const pi = block.indexOf('<p>');
    const pj = block.indexOf('</p>', pi);
    if (pi !== -1 && pj !== -1) desc = stripTags(decode(block.slice(pi + 3, pj).trim()));

    allBenefits.push({ name, desc, caratteristiche, cat, tabName: title });
  }
}

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[àáâãäå]/g, 'a').replace(/[èéêë]/g, 'e').replace(/[ìíîï]/g, 'i')
    .replace(/[òóôõö]/g, 'o').replace(/[ùúûü]/g, 'u').replace(/[ç]/g, 'c')
    .replace(/[ñ]/g, 'n').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// ── Parsing effetti semplici: "+N a X" → effetti modifier strutturati ─────
// Target disponibili in MODIFIER_TARGETS:
//   ac, speed, initiative, attack, damage, hpPerLevel, hp, save, skill,
//   spellAttack, spellDc, baseReflex/baseWill/baseFortitude,
//   defenseReflex/defenseWill/defenseFortitude,
//   saveReflex/saveWill/saveFortitude,
//   attackPhysical/attackMagical/attackDivine
//
// Meccaniche SENZA target diretto (lascio effects: [] e le segnalo):
//   riduzione danno / RD, quadretti, incremento azioni,
//   soglia magica/divina, mantenimento
function parseSimpleEffects(desc) {
  const effects = [];
  const d = desc.trim();

  // +N a tutte le difese (base)
  const mAllDef = d.match(/\s*\+(\d+)\s+a\s+tutte\s+le\s+difese\b/i);
  if (mAllDef) {
    const v = parseInt(mAllDef[1], 10);
    effects.push({ type: 'modifier', target: 'baseReflex', value: v });
    effects.push({ type: 'modifier', target: 'baseWill', value: v });
    effects.push({ type: 'modifier', target: 'baseFortitude', value: v });
    return effects;
  }

  // +N a tutte le caratteristiche (str, dex, con, int, wis, cha)
  const mAllAb = d.match(/\s*\+(\d+)\s+a\s+tutte\s+le\s+caratteristiche\b/i);
  if (mAllAb) {
    const v = parseInt(mAllAb[1], 10);
    for (const ab of ['str', 'dex', 'con', 'int', 'wis', 'cha']) {
      effects.push({ type: 'abilityBonus', ability: ab, value: v });
    }
    return effects;
  }

  // +N a Difesa Riflessi / Difesa Tempra / Difesa Volontà (contro attacchi: DR/DT/DV)
  const mDefD = d.match(/\s*\+(\d+)\s+a\s+(?:difesa\s+)?(Riflessi|Tempra|Volontà)\s*(?:contro|$)/i);
  if (mDefD && /difesa/i.test(d)) {
    const v = parseInt(mDefD[1], 10);
    const target = { Riflessi: 'defenseReflex', Tempra: 'defenseFortitude', Volontà: 'defenseWill' }[mDefD[2]];
    effects.push({ type: 'modifier', target, value: v });
    return effects;
  }

  // +N a Riflessi / Tempra / Volontà (difesa base)
  const mDef = d.match(/\s*\+(\d+)\s+a\s+(Riflessi|Tempra|Volontà)\b/iu);
  if (mDef) {
    const v = parseInt(mDef[1], 10);
    const target = { Riflessi: 'baseReflex', Tempra: 'baseFortitude', Volontà: 'baseWill' }[mDef[2]];
    effects.push({ type: 'modifier', target, value: v });
    return effects;
  }

  // +N al tiro salvezza di Riflessi / Tempra / Volontà (specifico)
  const mSaveKey = d.match(/\s*\+(\d+)\s+al\s+tiro\s+salvezza\s+di\s+(Riflessi|Tempra|Volontà)\b/iu);
  if (mSaveKey) {
    const v = parseInt(mSaveKey[1], 10);
    const target = { Riflessi: 'saveReflex', Tempra: 'saveFortitude', Volontà: 'saveWill' }[mSaveKey[2]];
    effects.push({ type: 'modifier', target, value: v });
    return effects;
  }

  // +N a Salvezza Riflessi / Salvezza Tempra / Salvezza Volontà (TSR/TST/TSV)
  const mSaveNome = d.match(/\s*\+(\d+)\s+a\s+Salvezza\s+(Riflessi|Tempra|Volontà)\b/iu);
  if (mSaveNome) {
    const v = parseInt(mSaveNome[1], 10);
    const target = { Riflessi: 'saveReflex', Tempra: 'saveFortitude', Volontà: 'saveWill' }[mSaveNome[2]];
    effects.push({ type: 'modifier', target, value: v });
    return effects;
  }

  // +N a tutti i tiri salvezza
  const mAllSave = d.match(/\s*\+(\d+)\s+a\s+tutti\s+i\s+tiri\s+salvezza\b/i);
  if (mAllSave) {
    const v = parseInt(mAllSave[1], 10);
    effects.push({ type: 'modifier', target: 'saveReflex', value: v });
    effects.push({ type: 'modifier', target: 'saveWill', value: v });
    effects.push({ type: 'modifier', target: 'saveFortitude', value: v });
    return effects;
  }

  // +N al tiro salvezza (generico)
  const mSave = d.match(/\s*\+(\d+)\s+al\s+tiro\s+salvezza\b/i);
  if (mSave) {
    const v = parseInt(mSave[1], 10);
    effects.push({ type: 'modifier', target: 'saveReflex', value: v });
    effects.push({ type: 'modifier', target: 'saveWill', value: v });
    effects.push({ type: 'modifier', target: 'saveFortitude', value: v });
    return effects;
  }

  // +N al tiro per colpire e danni
  const mAttDmg = d.match(/\s*\+(\d+)\s+al\s+tiro\s+per\s+colpire\s+e\s+danni\b/i);
  if (mAttDmg) {
    const v = parseInt(mAttDmg[1], 10);
    effects.push({ type: 'modifier', target: 'attack', value: v });
    effects.push({ type: 'modifier', target: 'damage', value: v });
    return effects;
  }

  // +N al tiro per colpire in mischia / a distanza / contro
  const mAttCtx = d.match(/\s*\+(\d+)\s+al\s+tiro\s+per\s+colpire\s+(?:in\s+mischia|a\s+distanza|contro)\b/i);
  if (mAttCtx) {
    const v = parseInt(mAttCtx[1], 10);
    effects.push({ type: 'modifier', target: 'attack', value: v });
    return effects;
  }

  // +N al tiro per colpire (generico)
  const mAtt = d.match(/\s*\+(\d+)\s+al\s+tiro\s+per\s+colpire\b/i);
  if (mAtt) {
    const v = parseInt(mAtt[1], 10);
    effects.push({ type: 'modifier', target: 'attack', value: v });
    return effects;
  }

  // +N ai danni
  const mDmg = d.match(/\s*\+(\d+)\s+ai\s+danni\b/i);
  if (mDmg) {
    const v = parseInt(mDmg[1], 10);
    effects.push({ type: 'modifier', target: 'damage', value: v });
    return effects;
  }

  // +N ai danni con [arma]
  const mDmgCtx = d.match(/\s*\+(\d+)\s+ai\s+danni\s+(?:con|con l|con la)\b/i);
  if (mDmgCtx) {
    const v = parseInt(mDmgCtx[1], 10);
    effects.push({ type: 'modifier', target: 'damage', value: v });
    return effects;
  }

  // +N a CA / alla CA (anche con segno negativo per malus)
  const mAC = d.match(/\s*([+-]?\d+)\s+a\s+(?:alla\s+)?CA\b/i);
  if (mAC) {
    const v = parseInt(mAC[1], 10);
    effects.push({ type: 'modifier', target: 'ac', value: v });
    return effects;
  }

  // +N al tiro di Iniziativa
  const mInit = d.match(/\s*\+(\d+)\s+al\s+tiro\s+di\s+Iniziativa\b/i);
  if (mInit) {
    const v = parseInt(mInit[1], 10);
    effects.push({ type: 'modifier', target: 'initiative', value: v });
    return effects;
  }

  // +N alla velocità
  const mSpeed = d.match(/\s*\+(\d+)\s+alla\s+velocità\b/iu);
  if (mSpeed) {
    const v = parseInt(mSpeed[1], 10);
    effects.push({ type: 'modifier', target: 'speed', value: v });
    return effects;
  }

  // N punti ferita / N PF
  const mHP = d.match(/(\d+)\s+(?:punti\s+ferita|PF)\b/i);
  if (mHP) {
    const v = parseInt(mHP[1], 10);
    effects.push({ type: 'modifier', target: 'hp', value: v });
    return effects;
  }

  // +N ai tiri salvezza su Riflessi / Tempra / Volontà (forma usata nei benefici)
  const mSaveSu = d.match(/\s*\+(\d+)\s+ai\s+tiri\s+salvezza\s+su\s+(Riflessi|Tempra|Volontà)\b/iu);
  if (mSaveSu) {
    const v = parseInt(mSaveSu[1], 10);
    const target = { Riflessi: 'saveReflex', Tempra: 'saveFortitude', Volontà: 'saveWill' }[mSaveSu[2]];
    effects.push({ type: 'modifier', target, value: v });
    return effects;
  }

  // un punto ferita (senza numero)
  const mHPuna = d.match(/(?:un|uno)\s+punto\s+ferita\b/i);
  if (mHPuna) {
    effects.push({ type: 'modifier', target: 'hp', value: 1 });
    return effects;
  }

  // Nota: a differenza della SRD (dove resistenza dimezza il danno), qui "resistenza N/tipo"
  // è una riduzione danno flat (value N) gestita dall'engine come damageReduction.
  // "resistenza 2/sacro" → riduzione danno 2 contro quel tipo di danno
  const mResType = d.match(/resistenza\s+(\d+)\s*\/\s*(fuoco|freddo|sacro|necrotico|radioso|acido|fulmine|tuono|veleno|psichico|forza|contundente|perforante|tagliente)\b/i);
  if (mResType) {
    const v = parseInt(mResType[1], 10);
    const typeMap = {
      fuoco: 'fire', freddo: 'cold', sacro: 'radiant', necrotico: 'necrotic',
      radioso: 'radiant', acido: 'acid', fulmine: 'lightning', tuono: 'thunder',
      veleno: 'poison', psichico: 'psychic', forza: 'force',
      contundente: 'bludgeoning', perforante: 'piercing', tagliente: 'slashing'
    };
    effects.push({ type: 'damageReduction', value: v, damage: [typeMap[mResType[2].toLowerCase()]] });
    return effects;
  }

  return [];
}

const entries = [];
const strings = {};
const seenSlugs = {};
const dupes = [];
const validationErrors = [];
let effectsCompiled = 0;
let effectsManual = 0;
let effectsSimpleButUnmapped = 0;
const noEffectReasons = {};

function recordNoEffect(slug, reason) {
  noEffectReasons[reason] = (noEffectReasons[reason] || 0) + 1;
}

// ── Carico gli override manuali (feat già corretti a mano) ─────────────────
const overridesPath = path.join(__dirname, 'feats-manual-overrides.json');
let manualOverrides = {};
if (fs.existsSync(overridesPath)) {
  try {
    const raw = fs.readFileSync(overridesPath, 'utf8');
    manualOverrides = JSON.parse(raw);
    delete manualOverrides['//']; // chiave di commento, non un feat
  } catch {}
}

for (const b of allBenefits) {
  let slug = slugify(b.name.replace(/\s*\([^)]*\)\s*$/, ''));

  // Evito collisioni con id già esistenti e con benefici dello stesso nome
  while (usedIds.has(`gv10:feat/${slug}`) || seenSlugs[slug] !== undefined) {
    seenSlugs[slug] = (seenSlugs[slug] || 0) + 1;
    slug = slugify(b.name.replace(/\s*\([^)]*\)\s*$/, '')) + `-${seenSlugs[slug]}`;
    dupes.push({ name: b.name, slug, originalSlug: slugify(b.name) });
  }
  seenSlugs[slug] = seenSlugs[slug] === undefined ? 0 : seenSlugs[slug];
  usedIds.add(`gv10:feat/${slug}`);

  const fullId = `gv10:feat/${slug}`;
  const data = { category: b.cat, minLevel: 1, panel: b.tabName };
  if (b.caratteristiche.length) data.caratteristiche = b.caratteristiche;

  // Se c'è un override manuale, usa quello e non ricalcola
  const override = manualOverrides[fullId];
  let effects = [];
  let source = 'auto';

  if (override && override.effects) {
    effects = override.effects;
    source = 'manual';
    effectsManual++;
  } else {
    const simpleEffects = parseSimpleEffects(b.desc);
    if (simpleEffects.length > 0) {
      effects = simpleEffects;
      effectsCompiled++;
    } else {
      effectsSimpleButUnmapped++;
      // Determina il motivo per il report
      const d = (b.desc || '').toLowerCase();
      if (/rd\s*\d|\riduzione del danno/.test(d)) recordNoEffect(slug, 'meccanica non mappata: riduzione danno / RD');
      else if (/quadretti|spingere|tirare|movimento forzato/.test(d)) recordNoEffect(slug, 'meccanica non mappata: quadretti / movimento forzato');
      else if (/azione immediata|azione gratuita|incremento azione/.test(d)) recordNoEffect(slug, 'meccanica non mappata: incremento azioni / azione immediata');
      else if (/soglia magica|soglia divina|punti di soglia/.test(d)) recordNoEffect(slug, 'meccanica non mappata: soglia magica / divina');
      else if (/mantenimento|mantenere/.test(d)) recordNoEffect(slug, 'meccanica non mappata: mantenimento');
      else if (/salvezza|tsr|tst|tsv/.test(d)) recordNoEffect(slug, 'meccanica: tiro salvezza (non mappabile automaticamente)');
      else if (/velocità/.test(d)) recordNoEffect(slug, 'meccanica: velocità (non mappabile automaticamente)');
      else recordNoEffect(slug, 'senza effetto semplice riconoscibile');
    }
  }

  entries.push({ id: fullId, kind: 'feat', effects, data });

  // desc va SOLO nei locales, non in data (come da specifica)
  strings[`${slug}.name`] = b.name;
  strings[`${slug}.desc`] = b.desc.replace(/\s+/g, ' ').trim();
}

// ── Ordino alfabeticamente per nome ───────────────────────────────────────────
entries.sort((a, b) => {
  const na = strings[`${a.id.split('/')[1]}.name`] || a.id;
  const nb = strings[`${b.id.split('/')[1]}.name`] || b.id;
  return na.localeCompare(nb);
});

const beneficiData = {
  manifest: {
    id: 'gv10',
    ruleset: 'custom',
    version: '1',
    license: "Contenuto homebrew scritto dall'autore",
    attribution: 'GV Project / Sistema homebrew d20 a punti',
  },
  entries,
};

// Scrivo i dati nella cartella del progetto (pack separato da feats.json)
fs.writeFileSync(path.join('data', 'gv10', 'benefici.json'), JSON.stringify(beneficiData, null, 2));
fs.writeFileSync(path.join('locales', 'it', 'gv10', 'benefici.json'), JSON.stringify(strings, null, 2));

// Report e parse-out nella stessa cartella dello script
const scriptDir = path.join(__dirname);

const byPanel = {};
for (const b of allBenefits) byPanel[b.tabName] = (byPanel[b.tabName] || 0) + 1;

let out = '';
out += `Totale benefici trovati: ${allBenefits.length}\n`;
out += `Entries generate: ${entries.length}\n`;
out += `Stringhe generate: ${Object.keys(strings).length}\n`;
out += `Duplicati (slug risolti con suffisso numerico): ${dupes.length}\n`;
out += `Per pannello: ${JSON.stringify(byPanel)}\n`;
out += `Effetti semplici compilati automaticamente: ${effectsCompiled}\n`;
out += `Effetti da override manuale: ${effectsManual}\n`;
out += `Semplici ma effetto non mappato (effects: []): ${effectsSimpleButUnmapped}\n`;

if (effectsManual > 0) {
  out += `\nEffetti da override manuale (preservati, non ricalcolati):\n`;
  for (const [fullId, ov] of Object.entries(manualOverrides)) {
    if (fullId === "//") continue; // chiave di commento, non un feat
    out += `  - ${fullId} → ${JSON.stringify(ov.effects)}\n`;
  }
}

if (dupes.length) {
  out += `\nDuplicati (risolti con suffisso numerico):\n`;
  for (const d of dupes) out += `  - ${d.name} → ${d.slug} (originale: ${d.originalSlug})\n`;
}

if (validationErrors.length) {
  out += `\nERRORI DI VALIDAZIONE:\n`;
  for (const e of validationErrors) out += `  - ${e}\n`;
}

out += `\n=== RIESUMO MOTIVI EFFETTI NON COMPILATI ===\n`;
const totalNoEffect = effectsSimpleButUnmapped;
out += `Totale feat senza effetti: ${totalNoEffect}\n`;
if (Object.keys(noEffectReasons).length > 0) {
  for (const [reason, n] of Object.entries(noEffectReasons).sort((a, b) => b[1] - a[1])) {
    out += `  - ${reason}: ${n}\n`;
  }
} else {
  out += `  (nessuno)\n`;
}

fs.writeFileSync(path.join(scriptDir, 'parse-out-benefici.txt'), out, 'utf8');
console.log(out);
