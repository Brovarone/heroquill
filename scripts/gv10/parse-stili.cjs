const fs = require('fs');
const path = require('path');

const htmlPath = path.join('CLAUDE', 'Sito', 'Stili.html');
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

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[àáâãäå]/g, 'a').replace(/[èéêë]/g, 'e').replace(/[ìíîï]/g, 'i')
    .replace(/[òóôõö]/g, 'o').replace(/[ùúûü]/g, 'u').replace(/[ç]/g, 'c')
    .replace(/[ñ]/g, 'n').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// ── Tab (categorie di combattimento) ─────────────────────────────────────
const tabStarts = [];
let tpos = 0;
while (true) {
  const i = html.indexOf('id="hctab', tpos);
  if (i === -1) break;
  const j = html.indexOf('"', i + 10);
  const id = html.slice(i + 4, j);
  tabStarts.push({ id, pos: i });
  tpos = j + 1;
}

const tabTitles = {};
const titleRe = /id="(hctab\d+)"[^>]*>\s*<h1[^>]*class="text-center title"[^>]*>([^<]+)<\/h1>/g;
let tm;
while ((tm = titleRe.exec(html)) !== null) {
  tabTitles[tm[1]] = tm[2].trim();
}

function tabForPosition(pos) {
  let current = null;
  for (const tab of tabStarts) {
    if (tab.pos < pos) current = tab; else break;
  }
  return current;
}

// ── Alberi (pannelli collapse) ──────────────────────────────────────────
const collapseStarts = [];
let cpos2 = 0;
while (true) {
  const ci = html.indexOf('href="#collapseGen', cpos2);
  if (ci === -1) break;
  const numMatch = /-(\d+)"/.exec(html.slice(ci));
  if (numMatch) {
    collapseStarts.push({ pos: ci, albero: parseInt(numMatch[1], 10) });
  }
  cpos2 = ci + 1;
}

function alberoForPosition(pos) {
  let current = null;
  for (const c of collapseStarts) {
    if (c.pos < pos) current = c; else break;
  }
  return current ? current.albero : 1;
}

// ── Estrazione di un singolo box (col-sm-4) ──────────────────────────────
function parseBlock(block) {
  const h2i = block.indexOf('<h2>');
  const h2j = block.indexOf('</h2>', h2i);
  if (h2i === -1 || h2j === -1) return null;
  const name = decode(block.slice(h2i + 4, h2j).trim());
  if (!name) return null;

  const ps = [];
  let pi = 0;
  while (true) {
    const si = block.indexOf('<p>', pi);
    if (si === -1) break;
    const ei = block.indexOf('</p>', si);
    if (ei === -1) break;
    ps.push(block.slice(si + 3, ei));
    pi = ei + 4;
  }

  let level = 1;
  let requisiti = '';
  const descParts = [];

  for (const rawP of ps) {
    const p = stripTags(decode(rawP));
    if (!p) continue;
    const m = /^Livello:\s*(\d+)/i.exec(p);
    if (m) { level = parseInt(m[1], 10); continue; }
    const req = /^Requisiti:\s*(.+)$/i.exec(p);
    if (req) { requisiti = req[1].trim(); continue; }
    descParts.push(p);
  }

  const desc = descParts.join(' ').replace(/\s+/g, ' ').trim();
  return { name, level, desc, requisiti };
}

// ── Effetti semplici "+N a X" → modifier strutturati ─────────────────────
function parseSimpleEffects(desc) {
  const effects = [];
  const d = desc.trim();

  const add = (target, value) => effects.push({ type: 'modifier', target, value });

  const m = d.match(/^\s*\+(\d+)\s+a\s+tutte\s+le\s+difese\b/i);
  if (m) { add('baseReflex', +m[1]); add('baseWill', +m[1]); add('baseFortitude', +m[1]); return effects; }

  const mD = d.match(/^\s*\+(\d+)\s+a\s+(?:difesa\s+)?(Riflessi|Tempra|Volontà)\s*(?:contro|$)/i);
  if (mD && /difesa/i.test(d)) {
    const v = +mD[1];
    add({ Riflessi: 'defenseReflex', Tempra: 'defenseFortitude', Volontà: 'defenseWill' }[mD[2]], v);
    return effects;
  }

  const mDb = d.match(/^\s*\+(\d+)\s+a\s+(Riflessi|Tempra|Volontà)\b/i);
  if (mDb) {
    const v = +mDb[1];
    add({ Riflessi: 'baseReflex', Tempra: 'baseFortitude', Volontà: 'baseWill' }[mDb[2]], v);
    return effects;
  }

  const ms = d.match(/^\s*\+(\d+)\s+al\s+tiro\s+salvezza\s+di\s+(Riflessi|Tempra|Volontà)\b/i);
  if (ms) { add({ Riflessi: 'saveReflex', Tempra: 'saveFortitude', Volontà: 'saveWill' }[ms[2]], +ms[1]); return effects; }

  const msn = d.match(/^\s*\+(\d+)\s+a\s+Salvezza\s+(Riflessi|Tempra|Volontà)\b/i);
  if (msn) { add({ Riflessi: 'saveReflex', Tempra: 'saveFortitude', Volontà: 'saveWill' }[msn[2]], +msn[1]); return effects; }

  const mall = d.match(/^\s*\+(\d+)\s+a\s+tutti\s+i\s+tiri\s+salvezza\b/i);
  if (mall) { const v = +mall[1]; add('saveReflex', v); add('saveWill', v); add('saveFortitude', v); return effects; }
  const msg = d.match(/^\s*\+(\d+)\s+al\s+tiro\s+salvezza\b/i);
  if (msg) { const v = +msg[1]; add('saveReflex', v); add('saveWill', v); add('saveFortitude', v); return effects; }

  const matd = d.match(/^\s*\+(\d+)\s+al\s+tiro\s+per\s+colpire\s+e\s+danni\b/i);
  if (matd) { add('attack', +matd[1]); add('damage', +matd[1]); return effects; }

  const matc = d.match(/^\s*\+(\d+)\s+al\s+tiro\s+per\s+colpire\s+(?:in\s+mischia|a\s+distanza|contro)\b/i);
  if (matc) { add('attack', +matc[1]); return effects; }

  const mat = d.match(/^\s*\+(\d+)\s+al\s+tiro\s+per\s+colpire\b/i);
  if (mat) { add('attack', +mat[1]); return effects; }

  const md = d.match(/^\s*\+(\d+)\s+ai\s+danni\b/i);
  if (md) { add('damage', +md[1]); return effects; }

  const mac = d.match(/^\s*([+-]?\d+)\s+a\s+(?:alla\s+)?CA\b/i);
  if (mac) { add('ac', +mac[1]); return effects; }

  const mi = d.match(/^\s*\+(\d+)\s+al\s+tiro\s+di\s+Iniziativa\b/i);
  if (mi) { add('initiative', +mi[1]); return effects; }

  const msp = d.match(/^\s*\+(\d+)\s+(?:a(?:lla)?\s+)?velocità/i);
  if (msp) { add('speed', +msp[1]); return effects; }

  const mhp = d.match(/(\d+)\s+(?:punti\s+ferita|PF)\b/i);
  if (mhp) { add('hp', +mhp[1]); return effects; }

  return [];
}

// ── Parsing ──────────────────────────────────────────────────────────────
const category = 'style';
const classId = 'gv10:class/rogue';
const dupDiscriminant = '-stile'; // discriminante per slug duplicati degli stili

const entries = [];
const strings = {};
const idToName = {};
const seen = {};
// Evita collisioni con tutti gli altri pack già presenti in data/gv10/
// (feats, benefici, discipline… condividono lo spazio id gv10:feat/).
// Il file che stiamo generando viene escluso: altrimenti alla seconda esecuzione
// ogni slug troverebbe se stesso già "visto" e prenderebbe un inutile suffisso.
const gv10Dir = path.join('data', 'gv10');
const outFile = 'stili.json';
for (const f of fs.readdirSync(gv10Dir).filter((x) => x.endsWith('.json') && x !== outFile).sort()) {
  try {
    const pack = JSON.parse(fs.readFileSync(path.join(gv10Dir, f), 'utf8'));
    for (const e of pack.entries || []) {
      seen[e.id.split('/').pop()] = 0;
    }
  } catch {}
}

const report = { simple: [], complex: [], overrides: [] };
const dupes = [];

const colStart = '<div class="col-sm-4">';
let searchFrom = 0;
while (true) {
  const idx = html.indexOf(colStart, searchFrom);
  if (idx === -1) break;
  let d1 = html.indexOf('</div>', idx);
  if (d1 === -1) break;
  let d2 = html.indexOf('</div>', d1 + 6);
  if (d2 === -1) break;
  const block = html.slice(idx, d2 + 6);
  searchFrom = d2 + 6;

  const parsed = parseBlock(block);
  if (!parsed) continue;
  const { name, level, desc, requisiti } = parsed;

  let slug = slugify(name);

  if (seen[slug] !== undefined) {
    seen[slug]++;
    const n = seen[slug];
    const disc = n === 1 ? dupDiscriminant : `${dupDiscriminant}-${n - 1}`;
    slug = slug + disc;
    dupes.push({ name, slug, originalSlug: slugify(name) });
  } else {
    seen[slug] = 0;
  }

  const id = `gv10:feat/${slug}`;
  idToName[id] = name;

  const currentTab = tabForPosition(idx);
  const gruppo = currentTab ? tabTitles[currentTab.id] : 'Senza gruppo';
  const albero = alberoForPosition(idx);

  const data = {
    category,
    class: classId,
    minClassLevel: level,
    gruppo,
    albero,
  };
  if (requisiti) data._prereqRaw = requisiti;

  // Se c'è un override manuale, usa quello e non ricalcola gli effetti.
  // Gli override non contano come semplici: vanno a parte.
  const overridePath = path.join(__dirname, 'stili-manual-overrides.json');
  let manualOverrides = {};
  if (fs.existsSync(overridePath)) {
    try {
      const raw = fs.readFileSync(overridePath, 'utf8');
      // Rimuove i commenti // prima di parsare (JSON non li ammette)
      const cleaned = raw.replace(/\/\/[^\n]*/g, '');
      manualOverrides = JSON.parse(cleaned);
    } catch {}
  }
  const override = manualOverrides[id];
  let effects = [];

  if (override && (override.effects !== undefined || override.desc !== undefined)) {
    if (Array.isArray(override.effects)) effects = override.effects;
    report.overrides.push({ id, name, level });
  } else {
    effects = parseSimpleEffects(desc);
    if (effects.length > 0) {
      report.simple.push({ id, name, level });
    } else {
      report.complex.push({ id, name, level, reason: 'nessun effetto numerico semplice riconosciuto' });
    }
  }

  entries.push({ id, kind: 'feat', effects, data });

  strings[`${slug}.name`] = name;
  strings[`${slug}.desc`] = override?.desc || desc;
}

// ── Secondo passaggio: risolvi prerequisiti (nome → id dello stesso file) ─
const nameToIds = {};
for (const e of entries) {
  const key = idToName[e.id].toLowerCase();
  if (!nameToIds[key]) nameToIds[key] = [];
  nameToIds[key].push(e.id);
}

for (const e of entries) {
  const raw = e.data._prereqRaw;
  if (!raw) continue;
  // I prerequisiti possono essere multipli separati da virgola: "A, B"
  const parts = raw.split(/,\s*/).map((p) => p.trim()).filter(Boolean);
  const resolved = parts.map((part) => {
    const candidates = nameToIds[part.toLowerCase()];
    return candidates && candidates.length === 1 ? candidates[0] : part;
  });
  e.data.prerequisites = resolved;
  delete e.data._prereqRaw;
}

entries.sort((a, b) => a.data.minClassLevel - b.data.minClassLevel || a.id.localeCompare(b.id));

const pack = {
  manifest: {
    id: 'gv10',
    ruleset: 'custom',
    version: '1',
    license: 'Contenuto homebrew scritto dall\'autore',
    attribution: 'GV Project / Sistema homebrew d20 a punti',
  },
  entries,
};

fs.writeFileSync(path.join('data', 'gv10', 'stili.json'), JSON.stringify(pack, null, 2));
fs.writeFileSync(path.join('locales', 'it', 'gv10', 'stili.json'), JSON.stringify(strings, null, 2));

// ── Report ──
const now = new Date().toISOString();
let out = `# Report stili - conversione da CLAUDE/Sito/Stili.html\n\n`;
out += `Generato: ${now}\n\n`;
out += `## Riepilogo\n\n`;
out += `- Stili trovati: ${entries.length}\n`;
out += `- Stringhe generate: ${Object.keys(strings).length}\n`;
out += `- Semplici (effetto numerico automatico): ${report.simple.length}\n`;
out += `- Override manuali applicati: ${report.overrides.length}\n`;
out += `- Complesse (solo testo, richiedono revisione manuale): ${report.complex.length}\n\n`;

out += `## Per livello\n\n`;
const byLevel = {};
for (const e of entries) byLevel[e.data.minClassLevel] = (byLevel[e.data.minClassLevel] || 0) + 1;
for (const l of Object.keys(byLevel).sort((a, b) => a - b)) out += `- Livello ${l}: ${byLevel[l]}\n`;

out += `\n## Semplici\n\n`;
for (const s of report.simple) out += `- ${s.name} (livello ${s.level})\n`;

out += `\n## Override manuali\n\n`;
for (const o of report.overrides) out += `- ${o.name} (livello ${o.level})\n`;

out += `\n## Complesse (richiedono revisione manuale)\n\n`;
for (const c of report.complex) out += `- ${c.name} (livello ${c.level}): ${c.reason}\n`;

if (dupes.length > 0) {
  out += `\n## Slug duplicati (risolti con -stile come discriminante)\n\n`;
  for (const d of dupes) out += `- ${d.name} → ${d.slug}\n`;
}

const reportPath = path.join(__dirname, 'REPORT_stili_complessi.md');
fs.writeFileSync(reportPath, out, 'utf8');

console.log(`Stili: ${entries.length} entry | semplici: ${report.simple.length} | override: ${report.overrides.length} | complesse: ${report.complex.length} | duplicati: ${dupes.length}`);
console.log(`Scritto: data/gv10/stili.json`);
console.log(`Scritto: locales/it/gv10/stili.json`);
