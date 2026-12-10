const fs = require('fs');
const path = require('path');

const htmlPath = path.join('CLAUDE', 'Sito', 'Talenti.html');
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
  Gigante: 'race', Nano: 'race', Umano: 'race',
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

  const collapses = [];
  let cpos = 0;
  while (true) {
    const ci = tabContent.indexOf('href="#collapseGen', cpos);
    if (ci === -1) break;
    const nm = /-(\d+)"/.exec(tabContent.slice(ci));
    if (nm) collapses.push({ pos: ci, level: parseInt(nm[1], 10) });
    cpos = ci + 1;
  }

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
    let speciale = '';
    let esearch = 0;
    while (true) {
      const ei = block.indexOf('<em>', esearch);
      if (ei === -1) break;
      const ej = block.indexOf('</em>', ei);
      if (ej === -1) break;
      const e = decode(block.slice(ei + 4, ej).trim());
      if (e.startsWith('Requisiti:')) requisiti = e.replace(/^Requisiti:\s*/, '');
      else if (e.startsWith('Azioni:')) azioni = e.replace(/^Azioni:\s*/, '');
      else if (e.startsWith('Speciale:')) speciale = e.replace(/^Speciale:\s*/, '');
      esearch = ej + 5;
    }

    const pi = block.indexOf('<p>');
    const pj = block.indexOf('</p>', pi);
    let desc = '';
    if (pi !== -1 && pj !== -1) desc = decode(block.slice(pi + 3, pj).trim());

    let level = 1;
    let best = null;
    for (const c of collapses) {
      if (c.pos < idx) best = c; else break;
    }
    if (best) level = best.level;

    allTalents.push({ name, desc, requisiti, azioni, speciale, level, tabName: title, cat });
  }
}

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[àáâãäå]/g, 'a').replace(/[èéêë]/g, 'e').replace(/[ìíîï]/g, 'i')
    .replace(/[òóôõö]/g, 'o').replace(/[ùúûü]/g, 'u').replace(/[ç]/g, 'c')
    .replace(/[ñ]/g, 'n').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// Parole chiave che indicano meccaniche non banali (non semplici bonus numerici fissi)
const complexKws = [
  'seguace animale', 'famiglio', 'compagno',
  'mantenimento', 'concentrazione',
  'soglia magica', 'soglia divina',
  'punti ferita temporanei',
  'critico', 'minaccia',
  'reazione immediata', 'interruzione', 'azione gratuita',
  'scatto',
  'difesa totale',
  'ingaggio',
  'sopraffatto',
  'occultamento',
  'portata',
  'riduzione del danno', 'rd ',
  'resistenza', 'immunità',
  'condizione',
  'guadagna un livello',
  'incantesimo', 'preghiera', 'disciplina', 'stile', 'dominio',
  'arma ', 'armatura', 'strumento',
  'talento di',
  'sanguinante',
  'quadretti',
  'ado', 'attacco di opportunità',
  'impugnare', 'una mano', 'due mani',
  'taglia',
  'movimento forzato', 'spingere', 'tirare', 'scorrere',
  'prono', 'afferrare', 'disturbare', 'disarmare',
  'velocità', 'gittata',
  'danno base', 'dadi',
  'salvezza', 'tiro salvezza',
  'prova di',
  'check',
  'round',
  'quarantesimo',
  'turno',
];

// Pattern per bonus semplici: solo "+N a X" senza nient'altro
const simpleBonusRe = /^\+(\d+) (alle prove di|al tiro per colpire|ai danni|a CA|a Riflessi|a Tempra|a Volontà|a tutte le difese|al tiro di Iniziativa|al valore di ingaggio|al tiro salvezza|alla CA|a tiro per colpire e danni|al tiro per colpire e ai danni|ai tiri per colpire|alle difese|a tutte le difese|al tiro per colpire in mischia|al tiro per colpire a distanza|al tiro per colpire contro|al tiro salvezza contro|al tiro per colpire quando|a tutti i tiri salvezza)/i;

function classify(t) {
  const reasons = [];
  const fullText = (t.name + ' ' + t.desc + ' ' + t.requisiti + ' ' + t.azioni + ' ' + t.speciale).toLowerCase();

  if (t.requisiti) reasons.push('Requisiti: ' + t.requisiti);
  if (t.azioni) reasons.push('Azioni: ' + t.azioni);
  if (t.speciale) reasons.push('Speciale: ' + t.speciale);

  // Se ha solo un bonus semplice e niente requisiti/azioni/speciale, è semplice
  const onlySimple = simpleBonusRe.test(t.desc.trim()) && !t.requisiti && !t.azioni && !t.speciale;

  if (!onlySimple) {
    // Cerca keyword di complessità nel testo completo
    for (const kw of complexKws) {
      if (fullText.includes(kw)) {
        reasons.push('Meccanica: ' + kw);
        break; // una sola keyword basta per marcare complesso
      }
    }
  }

  return { isComplex: reasons.length > 0, reasons };
}

const results = allTalents.map(t => {
  const c = classify(t);
  return { ...t, ...c };
});

const complex = results.filter(r => r.isComplex);
const simple = results.filter(r => !r.isComplex);

// Raggruppa motivi
const reasonCounts = {};
for (const r of complex) {
  for (const reason of r.reasons) {
    const key = reason.split(':')[0];
    reasonCounts[key] = (reasonCounts[key] || 0) + 1;
  }
}

function slugifyName(name) {
  return slugify(name);
}

let out = '';
out += `# Report talenti complessi - conversione da CLAUDE/Sito/Talenti.html\n\n`;
out += `Generato: ${new Date().toISOString()}\n\n`;
out += `## Riepilogo\n\n`;
out += `- Totale talenti trovati: ${allTalents.length}\n`;
out += `- Semplici (bonus numerici fissi, nessun effetto speciale): ${simple.length}\n`;
out += `- Complessi (richiedono effetti strutturati o testo dedicato): ${complex.length}\n\n`;

out += `## Distribuzione per categoria (complessi)\n\n`;
const complexByCat = {};
for (const r of complex) complexByCat[r.cat] = (complexByCat[r.cat] || 0) + 1;
for (const [cat, n] of Object.entries(complexByCat)) {
  out += `- ${cat}: ${n}\n`;
}

out += `\n## Motivi di complessità (frequenza)\n\n`;
for (const [reason, n] of Object.entries(reasonCounts).sort((a, b) => b[1] - a[1])) {
  out += `- ${reason}: ${n}\n`;
}

out += `\n## Elenco talenti complessi\n\n`;
for (const r of complex) {
  const slug = slugifyName(r.name);
  out += `### ${r.name}\n`;
  out += `- ID: gv10:feat/${slug}\n`;
  out += `- Categoria: ${r.cat} (${r.tabName})\n`;
  out += `- Livello: ${r.level}\n`;
  out += `- Descrizione: ${r.desc}\n`;
  if (r.requisiti) out += `- Requisiti: ${r.requisiti}\n`;
  if (r.azioni) out += `- Azioni: ${r.azioni}\n`;
  if (r.speciale) out += `- Speciale: ${r.speciale}\n`;
  out += `- Motivi: ${r.reasons.join('; ')}\n\n`;
}

out += `## Elenco talenti semplici (per riferimento)\n\n`;
for (const r of simple) {
  const slug = slugifyName(r.name);
  out += `- ${r.name} (${r.tabName}, livello ${r.level}) → gv10:feat/${slug}\n`;
}

fs.writeFileSync('REPORT_talenti_complessi.md', out, 'utf8');

console.log(`Report scritto in REPORT_talenti_complessi.md`);
console.log(`Totale: ${allTalents.length} | Semplici: ${simple.length} | Complessi: ${complex.length}`);
console.log(`Per categoria complessi:`, JSON.stringify(complexByCat, null, 2));
