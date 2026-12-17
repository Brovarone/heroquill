const fs = require('fs');
const path = require('path');

const htmlPath = path.join('CLAUDE', 'Sito', 'poteri.htm');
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

// Dominio del pannello → slug del dominio (coerente con le etichette usate per i poteri sacerdotali)
const domainMap = {
  Fato: 'fato',
  Guerra: 'guerra',
  Luce: 'luce',
  Morte: 'morte',
  Natura: 'natura',
  Oscurità: 'oscurita',
};

// Azioni → castAction
const actionMap = {
  standard: 'standard',
  minore: 'minor',
  movimento: 'move',
  'un turno': 'standard',
  "un'ora": 'standard',
  '1 ora': 'standard',
  'interruzione immediata': 'minor',
  'reazione immediata': 'minor',
  'reazione': 'minor',
};

// Recupero → recoveryAction
const recoveryMap = {
  standard: 'standard',
  minore: 'minor',
  turno: 'minor',
  turno: 'minor',
  gratuita: 'minor',
  giorno: 'day',
  riposo: 'day',
  sonno: 'minor',
};

// Damage type italiano → indice
const damageTypeMap = {
  fuoco: 'fire', freddo: 'cold', acido: 'acid', forza: 'force',
  necrotico: 'necrotic', necrotici: 'necrotic',
  psichico: 'psychic', psichici: 'psychic',
  fulmine: 'lightning', elettrico: 'lightning', elettrici: 'lightning',
  tonante: 'thunder',
  sacro: 'radiant', sacri: 'radiant',
  veleno: 'poison',
};

// Difesa (salvezza) → caratteristica
const saveMap = { riflessi: 'dex', volontà: 'wis', volonta: 'wis', tempra: 'con' };

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[àáâãäå]/g, 'a').replace(/[èéêë]/g, 'e').replace(/[ìíîï]/g, 'i')
    .replace(/[òóôõö]/g, 'o').replace(/[ùúûü]/g, 'u').replace(/[ç]/g, 'c')
    .replace(/[ñ]/g, 'n').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function fieldValue(block, label) {
  const dt = `<dt class="col-md-4">${label}</dt>`;
  const i = block.indexOf(dt);
  if (i === -1) return '';
  const ddStart = block.indexOf('<dd', i);
  if (ddStart === -1) return '';
  const gt = block.indexOf('>', ddStart);
  if (gt === -1) return '';
  const end = block.indexOf('</dd>', gt);
  if (end === -1) return '';
  return stripTags(decode(block.slice(gt + 1, end)));
}

function effettoText(block) {
  const ei = block.indexOf('<em>');
  if (ei === -1) return '';
  const ej = block.indexOf('</em>', ei);
  if (ej === -1) return '';
  return decode(block.slice(ei + 4, ej)).trim();
}

function cardsText(block) {
  const out = [];
  const re = /<div class="card gray-bg">[\s\S]*?<\/div>\s*<\/div>/g;
  let m;
  while ((m = re.exec(block)) !== null) {
    out.push(stripTags(decode(m[0])));
  }
  return out;
}

function parseDamages(text) {
  const out = [];
  const re = /(\d+d\d+(?:\s*\+\s*\d+)?) danni da ([a-zàèéìòù]+)/gi;
  let m;
  while ((m = re.exec(text)) !== null) {
    out.push({ dice: m[1].replace(/\s+/g, ''), typeIt: m[2].toLowerCase() });
  }
  return out;
}

// "colpito: 1d6 danni sacri" o "colpito: 1d6 danni da fuoco" (attacco con danno al colpo)
function parseHitDamages(text) {
  const out = [];
  const re = /colpito:\s*(\d+d\d+(?:\s*\+\s*\d+)?)\s*danni\s+(?:da\s+)?([a-zàèéìòù]+)/gi;
  let m;
  while ((m = re.exec(text)) !== null) {
    out.push({ dice: m[1].replace(/\s+/g, ''), typeIt: m[2].toLowerCase() });
  }
  return out;
}

// "2 pf temporanei" / "3 punti ferita temporanei"
function parseTempHp(text) {
  const m = /(\d+)\s*(?:pf\s+temporanei|punti\s+ferita\s+temporanei)/i.exec(text);
  return m ? parseInt(m[1], 10) : 0;
}

function parseHealings(text) {
  const out = [];
  const re = /(\d+d\d+(?:\s*\+\s*(?:\d+|MOD))?)\s*(?:punti\s+ferita|PF|guarigione|punti\s+ferita\s+aggiuntivi)/gi;
  let m;
  while ((m = re.exec(text)) !== null) {
    out.push(m[1].replace(/\s+/g, ''));
  }
  return out;
}

// ── 1. Tab (livello) ─────────────────────────────────────────
const tabs = [];
let pos = 0;
while (true) {
  const i = html.indexOf('id="hctab', pos);
  if (i === -1) break;
  const j = html.indexOf('"', i + 10);
  const id = html.slice(i + 4, j);
  const m = /hctab(\d+)/.exec(id);
  tabs.push({ id, level: m ? parseInt(m[1], 10) : 0, pos: i });
  pos = j + 1;
}

// ── 2. Panelli (dominio) ─────────────────────────────────────
const panels = [];
pos = 0;
while (true) {
  const i = html.indexOf('id="collapseGen', pos);
  if (i === -1) break;
  const j = html.indexOf('"', i + 15);
  const id = html.slice(i + 15, j);
  const m = /^(Fato|Guerra|Luce|Morte|Natura|Oscurità)-(\d+)$/.exec(id);
  if (m) {
    panels.push({ id, domain: domainMap[m[1]] || slugify(m[1]), level: parseInt(m[2], 10), pos: i });
  }
  pos = j + 1;
}

// ── 3. Override manuali (stesso formato di poteri-manual-overrides.json) ──
const overridesPath = path.join(__dirname, 'poteri-manual-overrides.json');
let manualOverrides = {};
if (fs.existsSync(overridesPath)) {
  manualOverrides = JSON.parse(fs.readFileSync(overridesPath, 'utf8'));
}

// ── 4. Poteri extra (stesso formato di poteri-extra.json) ──
const extraPath = path.join(__dirname, 'poteri-extra.json');
let extraPoteri = [];
if (fs.existsSync(extraPath)) {
  const extraData = JSON.parse(fs.readFileSync(extraPath, 'utf8'));
  extraPoteri = extraData.entries || [];
}

const entries = [];
const strings = {};
const seen = {};
// Gli incantesimi del mago occupano già lo spazio id gv10:spell/<slug>: li semina in `seen`
// così il dedup dei poteri (stesso spazio id, kind "spell") evita id duplicati tra le due fonti.
if (fs.existsSync(path.join('data', 'gv10', 'spells.json'))) {
  for (const e of JSON.parse(fs.readFileSync(path.join('data', 'gv10', 'spells.json'), 'utf8')).entries || []) {
    seen[e.id.split('/')[1]] = 0;
  }
}
const report = { complex: [], simple: [], overrides: [], extras: [] };

for (const panel of panels) {
  let end = html.length;
  const pi = panels.indexOf(panel);
  if (pi + 1 < panels.length) end = panels[pi + 1].pos;
  const panelContent = html.slice(panel.pos, end);

  const colStart = '<div class="col-sm-4">';
  let searchFrom = 0;
  while (true) {
    const idx = panelContent.indexOf(colStart, searchFrom);
    if (idx === -1) break;
    const nextIdx = panelContent.indexOf(colStart, idx + colStart.length);
    const endIdx = nextIdx === -1 ? panelContent.length : nextIdx;
    const block = panelContent.slice(idx, endIdx);
    searchFrom = endIdx;

    const h2i = block.indexOf('<h2>');
    const h2j = block.indexOf('</h2>', h2i);
    if (h2i === -1 || h2j === -1) continue;
    const name = decode(block.slice(h2i + 4, h2j).trim());
    if (!name) continue;

    const slug = slugify(name);
    let fullSlug = slug;
    if (seen[fullSlug] !== undefined) {
      seen[fullSlug]++;
      fullSlug = slug + `-${seen[fullSlug]}`;
    } else {
      seen[fullSlug] = 0;
    }
    const id = `gv10:spell/${fullSlug}`;

    const livello = panel.level;
    const domain = panel.domain;
    const componentiRaw = fieldValue(block, 'Componenti:');
    const componenti = componentiRaw && componentiRaw !== '-'
      ? componentiRaw.split(',').map((c) => c.trim()).filter(Boolean)
      : ['V'];
    const azioniRaw = fieldValue(block, 'Azioni:');
    const recuperoRaw = fieldValue(block, 'Recupero:');
    const durataRaw = fieldValue(block, 'Durata:');
    const areaRaw = fieldValue(block, 'Area:');
    const bersagliRaw = fieldValue(block, 'Bersagli:');
    const descrittoriRaw = fieldValue(block, 'Descrittori:');
    const infervoratoRaw = fieldValue(block, 'Infervorato:');
    const effettoRaw = effettoText(block);
    const effetto = stripTags(effettoRaw);
    // Tutte le card "Attacco" (es. attacco primario, secondario...): il testo serve a ricavare
    // danni/difesa/tipo di attacco, ma non finisce nella descrizione scenica.
    const cards = cardsText(block);
    const card = cards.join(' ');
    // La scheda grigia "Attacco" segnala che il potere sferra un attacco:
    // ranged se l'area è a distanza, melee altrimenti.
    const attackType = /attacco/i.test(card)
      ? (/distanza/i.test(areaRaw ?? '') ? 'ranged' : 'melee')
      : undefined;

    const azKey = azioniRaw.toLowerCase().replace(/\([^)]*\)/g, '').trim();
    let castAction = actionMap[azKey] || 'standard';

    const recKey = recuperoRaw.toLowerCase().replace(/\([^)]*\)/g, '').trim();
    let recoveryAction = recoveryMap[recKey];
    if (!recoveryAction) recoveryAction = 'minor';

    const maintainMatch = /^mantenere\s+(minore|standard|movimento)/i.exec(durataRaw);
    let maintainAction = null;
    if (maintainMatch) {
      maintainAction = { minore: 'minor', standard: 'standard', movimento: 'move' }[maintainMatch[1].toLowerCase()];
    }

    // TUTTI i poteri di questa fonte sono del sacerdote (il mago è un'altra fonte)
    const classId = 'gv10:class/priest';

    const data = {
      level: livello,
      school: domain,
      components: componenti.length ? componenti : ['V'],
      ritual: false,
      concentration: false,
      classes: [classId],
      minClassLevel: livello,
      castAction,
      recoveryAction,
    };
    if (maintainAction) data.maintainAction = maintainAction;
    if (infervoratoRaw) data.infervorato = infervoratoRaw;

    const override = manualOverrides[id];
    let effects = [];
    let source = 'auto';
    let descOverride = override && override.desc ? override.desc : undefined;

    if (override && (override.effects !== undefined || override.desc !== undefined)) {
      if (override.effects !== undefined) effects = override.effects;
      if (override.desc !== undefined) descOverride = override.desc;
      source = 'manual';
      report.overrides.push({ id, name, level: livello, domain });
    } else {
      // testo pieno su cui cercare (effetto + scheda grigia)
      const fullText = (effetto + ' ' + card).replace(/\s+/g, ' ');

      // danni (da effetto o card, incluso "colpito: X danni Y")
      let damages = [];
      damages = damages.concat(parseDamages(fullText), parseHitDamages(fullText));
      // parseDamages e parseHitDamages possono matchare lo stesso testo ("colpito: X danni da Y"):
      // tiene solo la prima occorrenza per (dadi, tipo).
      const dmgSeen = new Set();
      damages = damages.filter((d) => {
        const key = d.dice + '|' + d.typeIt;
        if (dmgSeen.has(key)) return false;
        dmgSeen.add(key);
        return true;
      });
      damages.forEach((d) => {
        const type = damageTypeMap[d.typeIt] || d.typeIt;
        data.damage = data.damage || [];
        data.damage.push({ damageType: { index: type }, damageAtSlotLevel: { [String(livello)]: d.dice } });
      });

      // salva da difesa (può coesistere con danno, come inflict-wounds)
      const defRe = /difesa:\s*([a-zàèéìòù]+)/i.exec(fullText);
      if (defRe) {
        const st = saveMap[defRe[1].toLowerCase()];
        if (st) data.dc = { dcType: { index: st }, dcSuccess: 'none' };
      }

      // heal
      const healings = parseHealings(fullText);
      if (healings.length) {
        data.healAtSlotLevel = { [String(livello)]: healings[0] };
        if (data.damage) delete data.damage;
      } else if (/cura|guarigione/i.test(fullText)) {
        data.healAtSlotLevel = { [String(livello)]: '1d6+1' };
        if (data.damage) delete data.damage;
      }

      // punti ferita temporanei
      const tempHp = parseTempHp(fullText);
      if (tempHp > 0) {
        data.tempHpAtSlotLevel = { [String(livello)]: String(tempHp) };
      }

      if (attackType) data.attackType = attackType;
    }

    if (data.damage || data.dc || effects.length > 0 || data.healAtSlotLevel || data.tempHpAtSlotLevel) {
      report.simple.push({ id, name, level: livello, domain });
    } else {
      report.complex.push({ id, name, level: livello, domain, reason: 'nessun danno/dc/effetto numerico rilevato (solo testo)' });
    }

    entries.push({ id, kind: 'spell', effects, data });

    const descParts = [];
    // La descrizione è solo l'effetto scenico: la parte di attacco vive nei dati (danno/dc/attackType).
    if (effetto) descParts.push(effetto);
    const desc = descParts.join(' ').replace(/\s+/g, ' ').trim();

    strings[`${fullSlug}.name`] = name;
    strings[`${fullSlug}.desc`] = descOverride || (desc || effectFallback(name));
    strings[`${fullSlug}.castingTime`] = castActionLabel(castAction);
    strings[`${fullSlug}.duration`] = durationLabel(durataRaw);
    if (areaRaw) strings[`${fullSlug}.range`] = rangeLabel(areaRaw);
    if (bersagliRaw) strings[`${fullSlug}.targets`] = bersagliRaw;
    if (descrittoriRaw) strings[`${fullSlug}.descriptors`] = descrittoriRaw;
    if (infervoratoRaw) strings[`${fullSlug}.infervorato`] = infervoratoRaw;
  }
}

// ── 5. Extra ──
for (const extra of extraPoteri) {
  entries.push(extra);
  const slug = extra.id.split('/').pop();
  if (extra.name) {
    strings[`${slug}.name`] = extra.name;
    if (extra.data && extra.data.desc) strings[`${slug}.desc`] = extra.data.desc;
  }
  report.extras.push({ id: extra.id, name: extra.name || slug });
}

entries.sort((a, b) => a.data.level - b.data.level || a.id.localeCompare(b.id));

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

fs.writeFileSync(path.join('data', 'gv10', 'poteri.json'), JSON.stringify(pack, null, 2));
fs.writeFileSync(path.join('locales', 'it', 'gv10', 'poteri.json'), JSON.stringify(strings, null, 2));

// ── 6. Report ──
const now = new Date().toISOString();
let out = `# Report poteri complessi - conversione da CLAUDE/Sito/poteri.htm\n\n`;
out += `Generato: ${now}\n\n`;
out += `## Riepilogo\n\n`;
out += `- Totale poteri trovati: ${panels.length} pannelli dominio\n`;
out += `- Poteri parsati: ${entries.length - extraPoteri.length}\n`;
out += `- Poteri extra: ${extraPoteri.length}\n`;
out += `- Entry totali: ${entries.length}\n`;
out += `- Stringhe generate: ${Object.keys(strings).length}\n`;
out += `- Override manuali applicati: ${report.overrides.length}\n\n`;

const byLevel = {};
for (const e of entries) if (!extraPoteri.some(x => x.id === e.id)) byLevel[e.data.level] = (byLevel[e.data.level] || 0) + 1;
out += `## Per livello\n\n`;
for (const l of Object.keys(byLevel).sort((a, b) => a - b)) out += `- Livello ${l}: ${byLevel[l]}\n`;

out += `\n## Domini\n\n`;
const byDomain = {};
for (const e of entries) if (!extraPoteri.some(x => x.id === e.id)) byDomain[e.data.school] = (byDomain[e.data.school] || 0) + 1;
for (const d of Object.keys(byDomain).sort()) out += `- ${d}: ${byDomain[d]}\n`;

out += `\n## Semplici (danno/dc/effetto numerico): ${report.simple.length}\n\n`;
out += `## Complessi (solo testo, richiedono revisione manuale): ${report.complex.length}\n\n`;

if (report.complex.length > 0) {
  out += `### Elenco poteri complessi\n\n`;
  for (const c of report.complex) {
    out += `#### ${c.name}\n`;
    out += `- ID: ${c.id}\n`;
    out += `- Livello: ${c.level}\n`;
    out += `- Dominio: ${c.domain}\n`;
    out += `- Motivo: ${c.reason}\n\n`;
  }
}

if (report.overrides.length > 0) {
  out += `## Override manuali applicati\n\n`;
  for (const o of report.overrides) out += `- ${o.id} (livello ${o.level}, ${o.domain})\n`;
  out += `\n`;
}

if (report.extras.length > 0) {
  out += `## Poteri extra\n\n`;
  for (const e of report.extras) out += `- ${e.id} (${e.name})\n`;
  out += `\n`;
}

const reportPath = path.join(__dirname, 'REPORT_poteri_complessi.md');
fs.writeFileSync(reportPath, out, 'utf8');

let sum = '';
sum += `Poteri parsati: ${entries.length - extraPoteri.length}\n`;
sum += `Entry totali: ${entries.length}\n`;
sum += `Stringhe: ${Object.keys(strings).length}\n`;
sum += `Semplici: ${report.simple.length}\n`;
sum += `Complessi: ${report.complex.length}\n`;
sum += `Override: ${report.overrides.length}\n`;
sum += `Extra: ${report.extras.length}\n`;
console.log(sum);

function effectFallback(name) { return name; }
function castActionLabel(a) { const m = { standard: 'Azione standard', minor: 'Azione minore', move: 'Azione di movimento' }; return m[a] || 'Azione standard'; }
function rangeLabel(r) { return r; }
function durationLabel(d) {
  if (/istantanea/i.test(d)) return 'Istantanea';
  if (/mantenere/i.test(d)) return `Mantenere (${d})`;
  return d;
}
