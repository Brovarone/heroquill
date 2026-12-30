const fs = require('fs');
const path = require('path');

const htmlPath = path.join('docs', 'Sito', 'Talenti.html');
let html = fs.readFileSync(htmlPath, 'utf8');

const decode = (s) => s
  .replace(/&#224;/g, 'à').replace(/&#232;/g, 'è').replace(/&#233;/g, 'é')
  .replace(/&#236;/g, 'ì').replace(/&#242;/g, 'ò').replace(/&#249;/g, 'ù')
  .replace(/&#237;/g, 'í').replace(/&#241;/g, 'ñ').replace(/&#252;/g, 'ü')
  .replace(/&#243;/g, 'ó').replace(/&#225;/g, 'á').replace(/&#231;/g, 'ç')
  .replace(/&#226;/g, 'â').replace(/&#234;/g, 'ê').replace(/&#238;/g, 'î')
  .replace(/&#244;/g, 'ô').replace(/&#250;/g, 'û').replace(/&quot;/g, '"')
  .replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

const categoryMap = {
  Generali: 'general',
  Elfo: 'race', Fex: 'race', Folletto: 'race', Gnomo: 'race',
  Gigante: 'race', Nano: 'race', Umano: 'race', Mezzonano: 'race',
  Guerriero: 'class', Mago: 'class', Sacerdote: 'class', Vagabondo: 'class',
  Assassino: 'class', Barbaro: 'class', Bardo: 'class', Druido: 'class',
  Magewar: 'class', Specialista: 'class', Monaco: 'class', Paladino: 'class',
  Ranger: 'class', Sciamano: 'class',
};
const classIdMap = {
  Guerriero: 'fighter', Mago: 'mage', Sacerdote: 'priest', Vagabondo: 'rogue',
  Assassino: 'assassino', Barbaro: 'barbaro', Bardo: 'bardo', Druido: 'druido',
  Magewar: 'magewar', Specialista: 'specialista', Monaco: 'monaco',
  Paladino: 'paladino', Ranger: 'ranger', Sciamano: 'sciamano',
};
const raceSlugMap = {
  Elfo: 'elfo', Fex: 'fex', Folletto: 'folletto', Gnomo: 'gnomo',
  Gigante: 'gigante', Nano: 'nano', Umano: 'umano', Mezzonano: 'mezzonano',
};

// ── Carico le liste di riferimento per la validazione incrociata ──────────
const classes = JSON.parse(fs.readFileSync(path.join('data', 'gv10', 'classes.json'), 'utf8'));
const species = JSON.parse(fs.readFileSync(path.join('data', 'gv10', 'species.json'), 'utf8'));
const classIds = new Set(classes.entries.map((e) => e.id));
const speciesIds = new Set(species.entries.map((e) => e.id));

// ── Carico i feat extra (non presenti nell'HTML, es. benefici) ─────────────
const extraFeatsPath = path.join(__dirname, 'feats-extra.json');
let extraFeats = [];
if (fs.existsSync(extraFeatsPath)) {
  const extraData = JSON.parse(fs.readFileSync(extraFeatsPath, 'utf8'));
  extraFeats = extraData.entries || [];
}

// ── Carico gli override manuali (feat già corretti a mano) ─────────────────
const overridesPath = path.join(__dirname, 'feats-manual-overrides.json');
let manualOverrides = {};
if (fs.existsSync(overridesPath)) {
  try {
    const raw = fs.readFileSync(overridesPath, 'utf8');
    manualOverrides = JSON.parse(raw.replace(/\/\/[^\n]*/g, ''));
  } catch {}
}

// ── Trovo i tab pane ──────────────────────────────────────────────────────
const tabStarts = [];
let pos = 0;
while (true) {
  const i = html.indexOf('id="hctab', pos);
  if (i === -1) break;
  const j = html.indexOf('"', i + 10);
  const id = html.slice(i + 4, j);
  tabStarts.push({ id, pos: i });
  pos = j + 1;
}

// ── Titoli dei tab ────────────────────────────────────────────────────────
const tabTitles = {};
const titleRe = /id="(hctab\d+)"[^>]*>\s*<h1[^>]*class="text-center title"[^>]*>([^<]+)<\/h1>/g;
let tm;
while ((tm = titleRe.exec(html)) !== null) {
  tabTitles[tm[1]] = tm[2].trim();
}

const allTalents = [];

for (let t = 0; t < tabStarts.length; t++) {
  const tabId = tabStarts[t].id;
  const start = tabStarts[t].pos;
  let end = html.length;
  if (t + 1 < tabStarts.length) end = tabStarts[t + 1].pos;
  const tabContent = html.slice(start, end);
  const title = tabTitles[tabId] || 'Senza titolo';
  const cat = categoryMap[title] || 'general';

  // Precompilo i collapse
  const collapses = [];
  let cpos = 0;
  while (true) {
    const ci = tabContent.indexOf('href="#collapseGen', cpos);
    if (ci === -1) break;
    const numMatch = /-(\d+)"/.exec(tabContent.slice(ci));
    if (numMatch) {
      collapses.push({ pos: ci, level: parseInt(numMatch[1], 10) });
    }
    cpos = ci + 1;
  }

  // Blocchi col-sm-4
  const colStart = '<div class="col-sm-4">';
  let searchFrom = 0;
  while (true) {
    const idx = tabContent.indexOf(colStart, searchFrom);
    if (idx === -1) break;
    let d1 = tabContent.indexOf('</div>', idx);
    if (d1 === -1) break;
    let d2 = tabContent.indexOf('</div>', d1 + 6);
    if (d2 === -1) break;
    const block = tabContent.slice(idx, d2 + 6);
    searchFrom = d2 + 6;

    const h2i = block.indexOf('<h2>');
    const h2j = block.indexOf('</h2>', h2i);
    if (h2i === -1 || h2j === -1) continue;
    const name = decode(block.slice(h2i + 4, h2j).trim());

    let requisiti = '';
    let azioni = '';
    let esearch = 0;
    while (true) {
      const ei = block.indexOf('<em>', esearch);
      if (ei === -1) break;
      const ej = block.indexOf('</em>', ei);
      if (ej === -1) break;
      const e = decode(block.slice(ei + 4, ej).trim());
      if (e.startsWith('Requisiti:')) requisiti = e.replace(/^Requisiti:\s*/, '');
      else if (e.startsWith('Azioni:')) azioni = e.replace(/^Azioni:\s*/, '');
      esearch = ej + 5;
    }

    let desc = '';
    const pi = block.indexOf('<p>');
    const pj = block.indexOf('</p>', pi);
    if (pi !== -1 && pj !== -1) desc = decode(block.slice(pi + 3, pj).trim());

    let level = 1;
    let best = null;
    for (const c of collapses) {
      if (c.pos < idx) best = c; else break;
    }
    if (best) level = best.level;

    allTalents.push({ name, desc, requisiti, azioni, level, tabName: title, cat });
  }
}

// ── Ordino per livello, poi per nome ──────────────────────────────────────
allTalents.sort((a, b) => {
  if (a.level !== b.level) return a.level - b.level;
  return a.name.localeCompare(b.name);
});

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
  const mAllDef = d.match(/^\s*\+(\d+)\s+a\s+tutte\s+le\s+difese\b/i);
  if (mAllDef) {
    const v = parseInt(mAllDef[1], 10);
    effects.push({ type: 'modifier', target: 'baseReflex', value: v });
    effects.push({ type: 'modifier', target: 'baseWill', value: v });
    effects.push({ type: 'modifier', target: 'baseFortitude', value: v });
    return effects;
  }

  // +N a Difesa Riflessi / Difesa Tempra / Difesa Volontà (contro attacchi: DR/DT/DV)
  const mDefD = d.match(/^\s*\+(\d+)\s+a\s+(?:difesa\s+)?(Riflessi|Tempra|Volontà)\s*(?:contro|$)/i);
  if (mDefD && /difesa/i.test(d)) {
    const v = parseInt(mDefD[1], 10);
    const target = { Riflessi: 'defenseReflex', Tempra: 'defenseFortitude', Volontà: 'defenseWill' }[mDefD[2]];
    effects.push({ type: 'modifier', target, value: v });
    return effects;
  }

  // +N a Riflessi / Tempra / Volontà (difesa base)
  const mDef = d.match(/^\s*\+(\d+)\s+a\s+(Riflessi|Tempra|Volontà)\b/i);
  if (mDef) {
    const v = parseInt(mDef[1], 10);
    const target = { Riflessi: 'baseReflex', Tempra: 'baseFortitude', Volontà: 'baseWill' }[mDef[2]];
    effects.push({ type: 'modifier', target, value: v });
    return effects;
  }

  // +N Riflessi / Tempra / Volontà (difesa base, senza preposizione)
  const mDefNoA = d.match(/^\s*\+(\d+)\s+(Riflessi|Tempra|Volontà)\b/i);
  if (mDefNoA) {
    const v = parseInt(mDefNoA[1], 10);
    const target = { Riflessi: 'baseReflex', Tempra: 'baseFortitude', Volontà: 'baseWill' }[mDefNoA[2]];
    effects.push({ type: 'modifier', target, value: v });
    return effects;
  }

  // +N al tiro salvezza di Riflessi / Tempra / Volontà (specifico)
  const mSaveKey = d.match(/^\s*\+(\d+)\s+al\s+tiro\s+salvezza\s+di\s+(Riflessi|Tempra|Volontà)\b/i);
  if (mSaveKey) {
    const v = parseInt(mSaveKey[1], 10);
    const target = { Riflessi: 'saveReflex', Tempra: 'saveFortitude', Volontà: 'saveWill' }[mSaveKey[2]];
    effects.push({ type: 'modifier', target, value: v });
    return effects;
  }

  // +N a Salvezza Riflessi / Salvezza Tempra / Salvezza Volontà (TSR/TST/TSV)
  const mSaveNome = d.match(/^\s*\+(\d+)\s+a\s+Salvezza\s+(Riflessi|Tempra|Volontà)\b/i);
  if (mSaveNome) {
    const v = parseInt(mSaveNome[1], 10);
    const target = { Riflessi: 'saveReflex', Tempra: 'saveFortitude', Volontà: 'saveWill' }[mSaveNome[2]];
    effects.push({ type: 'modifier', target, value: v });
    return effects;
  }

  // +N a tutti i tiri salvezza
  const mAllSave = d.match(/^\s*\+(\d+)\s+a\s+tutti\s+i\s+tiri\s+salvezza\b/i);
  if (mAllSave) {
    const v = parseInt(mAllSave[1], 10);
    effects.push({ type: 'modifier', target: 'saveReflex', value: v });
    effects.push({ type: 'modifier', target: 'saveWill', value: v });
    effects.push({ type: 'modifier', target: 'saveFortitude', value: v });
    return effects;
  }

  // +N al tiro salvezza (generico)
  const mSave = d.match(/^\s*\+(\d+)\s+al\s+tiro\s+salvezza\b/i);
  if (mSave) {
    const v = parseInt(mSave[1], 10);
    effects.push({ type: 'modifier', target: 'saveReflex', value: v });
    effects.push({ type: 'modifier', target: 'saveWill', value: v });
    effects.push({ type: 'modifier', target: 'saveFortitude', value: v });
    return effects;
  }

  // +N al tiro per colpire e danni
  const mAttDmg = d.match(/^\s*\+(\d+)\s+al\s+tiro\s+per\s+colpire\s+e\s+danni\b/i);
  if (mAttDmg) {
    const v = parseInt(mAttDmg[1], 10);
    effects.push({ type: 'modifier', target: 'attack', value: v });
    effects.push({ type: 'modifier', target: 'damage', value: v });
    return effects;
  }

  // +N al tiro per colpire in mischia / a distanza / contro
  const mAttCtx = d.match(/^\s*\+(\d+)\s+al\s+tiro\s+per\s+colpire\s+(?:in\s+mischia|a\s+distanza|contro)\b/i);
  if (mAttCtx) {
    const v = parseInt(mAttCtx[1], 10);
    effects.push({ type: 'modifier', target: 'attack', value: v });
    return effects;
  }

  // +N al tiro per colpire (generico)
  const mAtt = d.match(/^\s*\+(\d+)\s+al\s+tiro\s+per\s+colpire\b/i);
  if (mAtt) {
    const v = parseInt(mAtt[1], 10);
    effects.push({ type: 'modifier', target: 'attack', value: v });
    return effects;
  }

  // +N ai danni
  const mDmg = d.match(/^\s*\+(\d+)\s+ai\s+danni\b/i);
  if (mDmg) {
    const v = parseInt(mDmg[1], 10);
    effects.push({ type: 'modifier', target: 'damage', value: v });
    return effects;
  }

  // +N ai danni con [arma]
  const mDmgCtx = d.match(/^\s*\+(\d+)\s+ai\s+danni\s+(?:con|con l|con la)\b/i);
  if (mDmgCtx) {
    const v = parseInt(mDmgCtx[1], 10);
    effects.push({ type: 'modifier', target: 'damage', value: v });
    return effects;
  }

  // +N a CA / alla CA (anche con segno negativo per malus)
  const mAC = d.match(/^\s*([+-]?\d+)\s+a\s+(?:alla\s+)?CA\b/i);
  if (mAC) {
    const v = parseInt(mAC[1], 10);
    effects.push({ type: 'modifier', target: 'ac', value: v });
    return effects;
  }

  // +N al tiro di Iniziativa
  const mInit = d.match(/^\s*\+(\d+)\s+al\s+tiro\s+di\s+Iniziativa\b/i);
  if (mInit) {
    const v = parseInt(mInit[1], 10);
    effects.push({ type: 'modifier', target: 'initiative', value: v });
    return effects;
  }

  // +N (alla/a) velocità, es. "+1 velocità", "+1 alla velocità", "+2 a velocità"
  const mSpeed = d.match(/^\s*\+(\d+)\s+(?:a(?:lla)?\s+)?velocità/i);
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
let simboloMarked = 0;
const noEffectReasons = {};

function recordNoEffect(slug, reason) {
  noEffectReasons[reason] = (noEffectReasons[reason] || 0) + 1;
}

for (const t of allTalents) {
  let slug = slugify(t.name);
  const classSlug = t.cat === 'class' ? (classIdMap[t.tabName] || slugify(t.tabName)) : null;

  // Uno slug override può ridefinire l'id (es. per evitare collisioni con benefici.json)
  const provisionalFullId = `gv10:feat/${slug}`;
  const slugOverride = manualOverrides[provisionalFullId];
  if (slugOverride && slugOverride.slug) {
    slug = slugOverride.slug;
  }

  if (seenSlugs[slug] !== undefined) {
    seenSlugs[slug]++;
    const disc = classSlug ? `-${classSlug}` : `-${seenSlugs[slug]}`;
    slug = slug + disc;
    dupes.push({ name: t.name, slug, originalSlug: slugify(t.name), class: classSlug });
  } else {
    seenSlugs[slug] = 0;
  }

  const fullId = `gv10:feat/${slug}`;
  const data = { category: t.cat };

  if (t.cat === 'class') {
    const classId = classSlug ? `gv10:class/${classSlug}` : `gv10:class/${slugify(t.tabName)}`;
    data.class = classId;
    data.minClassLevel = t.level;
    if (!classIds.has(data.class)) {
      validationErrors.push(`classe sconosciuta ${data.class} per feat ${fullId}`);
    }
  } else if (t.cat === 'race') {
    const raceSlug = raceSlugMap[t.tabName] || slugify(t.tabName);
    data.race = `gv10:species/${raceSlug}`;
    data.minLevel = t.level;
    if (!speciesIds.has(data.race)) {
      validationErrors.push(`specie sconosciuta ${data.race} per feat ${fullId}`);
    }
  } else {
    data.minLevel = t.level;
  }

  // Prerequisiti dal testo HTML (es. "Colpo potente") — salvati grezzi,
  // risolti a ID dopo che tutti gli entry sono stati generati
  if (t.requisiti && t.requisiti.trim()) {
    data._prereqRaw = t.requisiti.trim();
  }

  // Se c'è un override manuale, usa quello e non ricalcola
  const override = manualOverrides[fullId] || slugOverride;
  let effects = [];
  let source = 'auto';

  if (override && override.effects) {
    effects = override.effects;
    source = 'manual';
    effectsManual++;
  } else {
    const simpleEffects = parseSimpleEffects(t.desc);
    if (simpleEffects.length > 0) {
      effects = simpleEffects;
      effectsCompiled++;
    } else {
      effectsSimpleButUnmapped++;
      // Determina il motivo per il report
      const d = (t.desc || '').toLowerCase();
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

  // Simbolo sacro: il testo/titolo cita "simbolo sacro".
  const simbolo = /simbolo sacro/i.test(t.name) || /simbolo sacro/i.test(t.desc || '');
  if (simbolo) {
    data.simbolo = true;
    simboloMarked++;
  }

  entries.push({ id: fullId, kind: 'feat', effects, data });

  const descFull = `${t.tabName} - Livello ${t.level}.${t.requisiti ? ' Requisiti: ' + t.requisiti + '.' : ''} ${t.desc}`.replace(/\s+/g, ' ').trim();
  strings[`${slug}.name`] = t.name;
  strings[`${slug}.desc`] = t.desc;
}

// ── Aggiungo i feat extra (benefici non presenti nell'HTML) ─────────────────
for (const extra of extraFeats) {
  entries.push(extra);
  if (extra.name) {
    strings[`${slugify(extra.name)}.name`] = extra.name;
    if (extra.data.desc) {
      strings[`${slugify(extra.name)}.desc`] = extra.data.desc;
    }
  }
}

// ── Secondo passaggio: risolvi i prerequisiti feat-nome a feat-ID ───────────
// Costruisco una mappa nome→fullId solo per nomi unici (non ambigui).
const nameToIdMap = {};
const nameCounts = {};
for (const e of entries) {
  // Recupero il nome: per gli extra uso e.name, per gli HTML cerco in allTalents
  let talentName = e.name;
  if (!talentName) {
    const talent = allTalents.find((t) => slugify(t.name) === e.id.split('/')[1].replace(/-\d+$/, '')) ||
                  allTalents.find((t) => `gv10:feat/${slugify(t.name)}` === e.id) ||
                  allTalents.find((t) => {
                    const baseSlug = slugify(t.name);
                    return e.id === `gv10:feat/${baseSlug}` ||
                           e.id.startsWith(`gv10:feat/${baseSlug}-`);
                  });
    if (talent) talentName = talent.name;
  }
  if (talentName) {
    const key = talentName.toLowerCase();
    nameCounts[key] = (nameCounts[key] || 0) + 1;
    if (!nameToIdMap[key]) nameToIdMap[key] = [];
    nameToIdMap[key].push(e.id);
  }
}

// ── Aggiungo i benefici già generati (da parse-benefici.cjs) alla mappa nomi ────
// Così i prerequisiti che citano un beneficio (es. "Seguace Animale") si risolvono a id cross-pack.
const beneficiaryPath = path.join('data', 'gv10', 'benefici.json');
const beneficiaryLocalePath = path.join('locales', 'it', 'gv10', 'benefici.json');
if (fs.existsSync(beneficiaryPath) && fs.existsSync(beneficiaryLocalePath)) {
  const beneficiaryPack = JSON.parse(fs.readFileSync(beneficiaryPath, 'utf8'));
  const beneficiaryStrings = JSON.parse(fs.readFileSync(beneficiaryLocalePath, 'utf8'));
  for (const entry of beneficiaryPack.entries || []) {
    const slug = entry.id.split('/').pop();
    let name = beneficiaryStrings[`${slug}.name`];
    if (name) {
      // Rimuovo il suffisso tra parentesse (es. " (animale)") per il matching con i prerequisiti grezzi
      name = name.replace(/\s*\([^)]*\)\s*$/, '');
      const key = name.toLowerCase();
      nameCounts[key] = (nameCounts[key] || 0) + 1;
      if (!nameToIdMap[key]) nameToIdMap[key] = [];
      nameToIdMap[key].push(entry.id);
    }
  }
}

let prereqResolved = 0;
let prereqUnresolved = 0;

for (const e of entries) {
  const raw = e.data._prereqRaw;
  if (!raw) continue;
  // Cerca il prerequisito nei nomi unici (case-insensitive)
  const candidates = nameToIdMap[raw.toLowerCase()];
  if (candidates && candidates.length === 1) {
    e.data.prerequisites = candidates[0];
    delete e.data._prereqRaw;
    prereqResolved++;
  } else {
    // Ambiguo o non trovato: lascia la stringa testuale
    e.data.prerequisites = raw;
    delete e.data._prereqRaw;
    prereqUnresolved++;
  }
}

const featsData = {
  manifest: {
    id: 'gv10',
    ruleset: 'custom',
    version: '1',
    license: "Contenuto homebrew scritto dall'autore",
    attribution: 'GV Project / Sistema homebrew d20 a punti',
  },
  entries,
};

// Scrivi i dati nella cartella del progetto
fs.writeFileSync(path.join('data', 'gv10', 'feats.json'), JSON.stringify(featsData, null, 2));
fs.writeFileSync(path.join('locales', 'it', 'gv10', 'feats.json'), JSON.stringify(strings, null, 2));

// Report e parse-out nella stessa cartella dello script
const scriptDir = path.join(__dirname);

const byCat = {};
for (const t of allTalents) byCat[t.cat] = (byCat[t.cat] || 0) + 1;

let out = '';
out += `Totale talenti trovati: ${allTalents.length}\n`;
out += `Entries generate: ${entries.length}\n`;
out += `Stringhe generate: ${Object.keys(strings).length}\n`;
out += `Duplicati: ${dupes.length}\n`;
out += `Per categoria: ${JSON.stringify(byCat)}\n`;
out += `Effetti semplici compilati automaticamente: ${effectsCompiled}\n`;
out += `Effetti da override manuale: ${effectsManual}\n`;
out += `Simbolo sacro segnati (data.simbolo): ${simboloMarked}\n`;
out += `Semplici ma effetto non mappato (effects: []): ${effectsSimpleButUnmapped}\n`;
out += `Prerequisiti risolti a ID feat: ${prereqResolved}\n`;
out += `Prerequisiti lasciati come testo (non risolti): ${prereqUnresolved}\n`;

if (effectsManual > 0) {
  out += `\nEffetti da override manuale (preservati, non ricalcolati):\n`;
  for (const [fullId, ov] of Object.entries(manualOverrides)) {
    if (fullId === "//") continue; // chiave di commento, non un feat
    out += `  - ${fullId} → ${JSON.stringify(ov.effects)}\n`;
  }
}

if (dupes.length) {
  out += `\nDuplicati (risolti con classe come discriminante):\n`;
  for (const d of dupes) out += `  - ${d.name} → ${d.slug} (class: ${d.class ?? '-'})\n`;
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

fs.writeFileSync(path.join(scriptDir, 'parse-out.txt'), out, 'utf8');
console.log(out);
