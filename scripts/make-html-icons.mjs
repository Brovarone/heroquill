// Genera docs/icons.html a partire da src/ui/icons.tsx e src/ui/play/icons.tsx.
// Rilanciare dopo ogni modifica: node scripts/make-html-icons.mjs
import { readFileSync, writeFileSync } from "node:fs";

const extract = (src, source) => {
  const icons = [];
  let m;
  const re = /(?:\/\*\*(.*?)\*\/\s*)?export const (\w+) = \(\) => \(\s*<Icon>([\s\S]*?)<\/Icon>\s*\)/g;
  while ((m = re.exec(src))) {
    const description = (m[1] ?? "").trim().replace(/\*\//g, "");
    const name = m[2];
    const inner = m[3].trim();
    icons.push({ name, description, inner, source });
  }
  return icons;
};

const icons = [
  ...extract(readFileSync("src/ui/icons.tsx", "utf8"), "ui"),
  ...extract(readFileSync("src/ui/play/icons.tsx", "utf8"), "play"),
];

if (!icons.length) throw new Error("nessuna icona trovata");

const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const cards = icons
  .map(
    ({ name, description, inner, source }) => {
      const sw = source === "play" ? "1.8" : "1.7";
      return `
  <div class="item ${source}">
    <svg class="ui-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${inner}</svg>
    <strong>${esc(name)}</strong>
    <span>${esc(description)} <small>(${source === "play" ? "play" : "ui"})</small></span>
  </div>
`;
    }
  )
  .join("");

const html = `<!doctype html>
<html lang="it">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Icone — Heroquill</title>
<style>
  * { box-sizing: border-box; }
  html { font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
  body { margin: 0; background: #0b1021; color: #e8eaf2; line-height: 1.5; }
  a { color: #7c8ff7; text-decoration: none; border-bottom: 1px solid #7c8ff7; }
  a:hover { color: #9aa6ff; }
  header { padding: 1.5rem 1rem; border-bottom: 1px solid #27324d; display: flex; align-items: center; justify-content: space-between; background: linear-gradient(180deg, rgba(255,255,255,0.02) 0%, transparent 100%); }
  header .title { display: flex; flex-direction: column; gap: 0.25rem; }
  header h1 { margin: 0; font-size: 1.35rem; font-weight: 700; letter-spacing: -0.02em; color: #fff; }
  header p { margin: 0; font-size: 0.85rem; color: #8b93a8; }
  header .actions { display: flex; gap: 0.5rem; }
  header button { background: #121930; border: 1px solid #27324d; color: #fff; border-radius: 0.5rem; padding: 0.5rem 0.9rem; font-weight: 700; font-size: 0.85rem; cursor: pointer; }
  header button:hover { border-color: #7c8ff7; }
  main { max-width: 1024px; margin: 0 auto; padding: 1.5rem; display: grid; gap: 1.5rem; }
  .legend { background: #121930; border: 1px solid #27324d; border-radius: 1rem; padding: 1rem 1.25rem; font-size: 0.875rem; color: #8b93a8; display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
  .legend svg { width: 26px; height: 26px; color: #7c8ff7; flex-shrink: 0; }
  .legend b { color: #cbd5e1; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.05em; }
  .gallery { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 1rem; }
  .item { background: #121930; border: 1px solid #27324d; border-radius: 1rem; padding: 1rem; display: flex; flex-direction: column; align-items: center; gap: 0.75rem; transition: transform 0.2s, border-color 0.2s, box-shadow 0.2s; }
  .item:hover { transform: translateY(-2px); border-color: #7c8ff7; box-shadow: 0 20px 50px -10px rgba(0,0,0,0.5); }
  .item.ui { background: linear-gradient(135deg, #121930 0%, #14203a 100%); }
  .item.play { background: linear-gradient(135deg, #0f121c 0%, #3c00ff 100%); }
  .item svg { width: 48px; height: 48px; color: #cbd5e1; filter: drop-shadow(0 0 1px rgba(0,0,0,0.3)); }
  .item strong { font-size: 0.8rem; font-weight: 700; text-align: center; color: #e2e8f0; letter-spacing: 0.02em; }
  .item span { font-size: 0.68rem; color: #8b93a8; text-align: center; line-height: 1.35; height: 2.6em; overflow: hidden; }
  .item small { font-size: 0.6rem; color: #5b6484; }
  .import { background: #121930; border: 1px solid #27324d; border-radius: 1rem; padding: 1.5rem; display: grid; gap: 1rem; }
  .import h3 { margin: 0; font-size: 1rem; font-weight: 700; color: #fff; }
  .import form { display: grid; gap: 0.75rem; grid-template-columns: 1fr auto 120px; align-items: end; }
  @media (max-width: 640px) { .import form { grid-template-columns: 1fr; } }
  .import input { background: #070c1a; border: 1px solid #27324d; border-radius: 0.6rem; padding: 0.65rem 0.85rem; color: #fff; font-size: 0.9rem; outline: none; }
  .import input:focus { border-color: #7c8ff7; box-shadow: 0 0 0 3px rgba(124,143,247,0.15); }
  .import select { background: #070c1a; border: 1px solid #27324d; border-radius: 0.6rem; padding: 0.65rem 0.85rem; color: #fff; font-size: 0.9rem; }
  .import button { background: #7c8ff7; color: #fff; border: none; border-radius: 0.6rem; padding: 0.65rem 1.1rem; font-weight: 700; cursor: pointer; white-space: nowrap; }
  .import button:hover { background: #9aa6ff; }
  #gi-file-name { font-size: 0.75rem; color: #8b93a8; margin-bottom: 0.5rem; }
  #gi-drop { border: 2px dashed #27324d; border-radius: 0.7rem; padding: 2rem 1rem; text-align: center; color: #8b93a8; cursor: pointer; min-height: 90px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.4rem; }
  #gi-drop.dragover { border-color: #7c8ff7 !important; color: #fff !important; background: rgba(124,143,247,0.08) !important; }
  #gi-msg { font-size: 0.82rem; min-height: 1.2em; }
  #gi-msg.ok { color: #4ade80; } #gi-msg.err { color: #fb7185; }
  pre.code { background: #070c1a; border: 1px solid #27324d; border-radius: 0.7rem; padding: 1rem; font-size: 0.78rem; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; color: #a5f3fc; overflow: auto; margin: 0; position: relative; }
  pre.code code { color: inherit; background: none; padding: 0; border: none; font-size: inherit; }
  .copy-btn { position: absolute; top: 0.5rem; right: 0.5rem; background: #121930; border: 1px solid #27324d; color: #8b93a8; border-radius: 0.4rem; padding: 0.35rem 0.5rem; font-size: 0.7rem; cursor: pointer; }
  .copy-btn:hover { color: #fff; border-color: #5b6484; } .copy-btn.copied { color: #4ade80; border-color: #4ade80; }
  #gi-preview { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 0.75rem; }
  #gi-preview .item { border-color: #3b4a6b; } #gi-preview .item svg { color: #7c8ff7; }
  footer { grid-column: 1 / -1; border-top: 1px solid #27324d; padding: 1rem; display: flex; align-items: center; justify-content: space-between; font-size: 0.8rem; color: #8b93a8; }
  footer button { background: #121930; border: 1px solid #27324d; color: #fff; border-radius: 0.5rem; padding: 0.5rem 0.9rem; font-weight: 700; font-size: 0.85rem; cursor: pointer; }
  footer button:hover { border-color: #7c8ff7; }
  .sources { background: #121930; border: 1px solid #27324d; border-radius: 1rem; padding: 1.5rem; display: grid; gap: 1rem; }
  .sources h3 { margin: 0; font-size: 1rem; font-weight: 700; color: #fff; }
  .sources ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 0.5rem; }
  .sources li { display: flex; align-items: center; gap: 0.75rem; padding: 0.75rem; background: #070c1a; border: 1px solid #27324d; border-radius: 0.7rem; }
  .sources a { color: #7c8ff7; text-decoration: none; font-weight: 700; }
  .sources a:hover { color: #9aa6ff; }
  .sources .license { font-size: 0.7rem; color: #8b93a8; margin-left: auto; white-space: nowrap; }
  .import textarea { background: #070c1a; border: 1px solid #27324d; border-radius: 0.6rem; padding: 0.65rem 0.85rem; color: #fff; font-size: 0.9rem; outline: none; resize: vertical; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .import textarea:focus { border-color: #7c8ff7; box-shadow: 0 0 0 3px rgba(124,143,247,0.15); }
  .import .b64-row { display: grid; grid-template-columns: 1fr auto; gap: 0.75rem; align-items: end; }
  @media (max-width: 640px) { .import .b64-row { grid-template-columns: 1fr; } }
  #gi-img-preview { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 0.75rem; cursor: pointer; }
  #gi-img-preview .item { border-color: #3b4a6b; }
  #gi-img-preview img { width: 48px; height: 48px; object-fit: contain; }
  #gi-img-msg { font-size: 0.82rem; min-height: 1.2em; }
  #gi-img-msg.ok { color: #4ade80; } #gi-img-msg.err { color: #fb7185; }
</style>
<header>
  <div class="title">
    <h1>Icone dell'interfaccia</h1>
    <p>generato automaticamente da <code>src/ui/icons.tsx</code> e <code>src/ui/play/icons.tsx</code> con <code>node scripts/make-html-icons.mjs</code>. Stesso markup SVG, apertura standalone anche da <code>file://</code>.</p>
  </div>
</header>
<main>
  <section class="legend">
    <svg class="ui-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"></svg>
    <b>Wrapper <code>&lt;Icon&gt;</code></b> &mdash; viewBox 24×24, stroke <code>currentColor</code>. Totale: ${icons.length} icone (${icons.filter(i => i.source === "ui").length} interfaccia + ${icons.filter(i => i.source === "play").length} play).
  </section>

  <div class="gallery">
${cards}
  </div>

  <section class="import">
    <h3>Importa un SVG</h3>
    <form id="gi-form" novalidate>
      <input id="gi-file" type="file" accept=".svg">
      <input id="gi-title" type="text" placeholder="Titolo / commento (opzionale)">
      <select id="gi-dest">
        <option value="ui" selected>src/ui/icons.tsx — interfaccia (stroke 1.7)</option>
        <option value="play">src/ui/play/icons.tsx — modalità play (stroke 1.8)</option>
      </select>
      <button type="submit" id="gi-btn">Genera TSX</button>
    </form>
    <div id="gi-file-name" style="font-size:0.75rem;color:#8b93a8;margin-bottom:0.5rem">Nessun file selezionato</div>
    <div id="gi-drop" style="border:2px dashed #27324d; border-radius:0.7rem; padding:2rem 1rem; text-align:center; color:#8b93a8; cursor:pointer; min-height: 90px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.4rem;">Trascina qui un file .svg, o selezionalo con il pulsante sopra</div>
    <p style="font-size:0.7rem;color:#8b93a8;margin:0.4rem 0 0"><strong>Attenzione:</strong> le icone vivono in due file diversi. Scegli dove incollare il blocco generato.</p>
    <div id="gi-msg"></div>
    <pre id="gi-code" class="code"><code>// il risultato appare qui</code></pre>
    <div id="gi-preview" style="cursor:pointer"></div>
  </section>

  <section class="sources">
    <h3>Fonti icone</h3>
    <ul>
      <li><a href="https://tabler.io/icons" target="_blank" rel="noopener">Tabler Icons</a> <span class="license">MIT</span></li>
      <li><a href="https://game-icons.net" target="_blank" rel="noopener">Game Icons.net</a> <span class="license">CC BY 3.0</span></li>
      <li><a href="https://heroicons.com" target="_blank" rel="noopener">Heroicons</a> <span class="license">MIT</span></li>
      <li><a href="https://phosphoricons.com" target="_blank" rel="noopener">Phosphor Icons</a> <span class="license">MIT</span></li>
      <li><a href="https://feathericons.com" target="_blank" rel="noopener">Feather Icons</a> <span class="license">MIT</span></li>
    </ul>
  </section>

  <section class="import">
    <h3>Importa immagine (PNG, JPG, ICO, WebP)</h3>
    <form id="gi-img-form" novalidate>
      <input id="gi-img-file" type="file" accept="image/*">
      <input id="gi-img-title" type="text" placeholder="Titolo / commento (opzionale)">
      <select id="gi-img-dest">
        <option value="ui" selected>src/ui/icons.tsx — interfaccia (stroke 1.7)</option>
        <option value="play">src/ui/play/icons.tsx — modalità play (stroke 1.8)</option>
      </select>
      <button type="submit" id="gi-img-btn">Genera TSX</button>
    </form>
    <div id="gi-img-file-name" style="font-size:0.75rem;color:#8b93a8;margin-bottom:0.5rem">Nessun file selezionato</div>
    <div id="gi-img-drop" style="border:2px dashed #27324d; border-radius:0.7rem; padding:2rem 1rem; text-align:center; color:#8b93a8; cursor:pointer; min-height: 90px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.4rem;">Trascina qui un file immagine, o selezionalo con il pulsante sopra</div>
    <p style="font-size:0.7rem;color:#8b93a8;margin:0.4rem 0 0"><strong>Attenzione:</strong> le icone vivono in due file diversi. Scegli dove incollare il blocco generato.</p>
    <div class="b64-row">
      <textarea id="gi-img-b64" rows="3" placeholder="Incolla qui una data URI base64 (es. data:image/png;base64,....) o solo la stringa base64"></textarea>
      <button type="button" id="gi-img-b64-btn">Genera da base64</button>
    </div>
    <div id="gi-img-msg"></div>
    <pre id="gi-img-code" class="code"><code>// il risultato appare qui</code></pre>
    <div id="gi-img-preview"></div>
  </section>

</main>
<footer>
  <div style="font-size:0.7rem">Le icone usano <code>stroke="currentColor"</code>. Per rigenerare la galleria: <code>node scripts/make-html-icons.mjs</code> (o <code>npm run docs:icons</code>).</div>
  <button id="gi-regen">📋 Copia comando rigenera</button>
</footer>
<script>
(function(){
  const form = document.getElementById("gi-form");
  const fileIn = document.getElementById("gi-file");
  const titleIn = document.getElementById("gi-title");
  const destIn = document.getElementById("gi-dest");
  const drop = document.getElementById("gi-drop");
  const msg = document.getElementById("gi-msg");
  const code = document.getElementById("gi-code");
  const preview = document.getElementById("gi-preview");
  let lastBase = "";

  function toPascal(name) { return name.split(/[-_\\s]+/).map(p => p.slice(0,1).toUpperCase() + p.slice(1)).join(""); }
  function parseViewBox(svgText) { const m = svgText.match(/viewBox="([^"]*)"/i); return m ? m[1].split(/[\\s,]+/).filter(Boolean).map(Number) : [0,0,24,24]; }
  function scalePath(d, scale) {
    const f = (n) => String(+(n * scale).toFixed(3));
    const numRe = /^[-+]?(?:\\d*\\.\\d+|\\d+\\.?)(?:[eE][-+]?\\d+)?/;
    const argc = { m:2,l:2,h:1,v:1,c:6,s:4,q:4,t:2,a:7,z:0 };
    let i = 0, cmd = "", idx = 0, out = [];
    const skip = () => { while (i < d.length && /[\\s,]/.test(d[i])) i++; };
    while (true) {
      skip();
      if (i >= d.length) break;
      const ch = d[i];
      if (/[a-zA-Z]/.test(ch)) { cmd = ch; idx = 0; i++; out.push(ch); continue; }
      const lc = cmd.toLowerCase();
      if (lc === "a" && (idx % 7 === 3 || idx % 7 === 4)) { out.push(d[i]); i++; idx++; continue; }
      const m = numRe.exec(d.slice(i));
      if (!m) { out.push(d[i]); i++; continue; }
      i += m[0].length;
      const v = parseFloat(m[0]);
      out.push(lc === "a" && idx % 7 === 2 ? m[0] : f(v));
      idx++;
    }
    return out.join(" ").replace(/([a-zA-Z]) /g, "$1").replace(/ -/g, "-");
  }
  function isBackgroundRect(d) { const nd = d.replace(/\\.0+/g, "").replace(/\\s+/g, "").toLowerCase(); return nd === "m00h24v24h0z" || nd === "m00h24v24z" || nd === "m00v24h24v-24z" || nd === "m00l240l024l-240z"; }
  function svgWrapper(inner, sw) { return "<svg class=\\"ui-icon\\" viewBox=\\"0 0 24 24\\" width=\\"20\\" height=\\"20\\" fill=\\"currentColor\\" stroke=\\"none\\" stroke-width=\\"" + sw + "\\" stroke-linecap=\\"round\\" stroke-linejoin=\\"round\\" aria-hidden=\\"true\\" focusable=\\"false\\">" + inner + "</svg>"; }
  function svgToResult(svgText, title, fileName, dest) {
    const m = svgText.match(/<svg[^>]*>([\\s\\S]*?)<\\/svg>/i);
    if (!m) throw new Error("Nessun SVG trovato nel file.");
    const vb = parseViewBox(svgText);
    const scale = vb[2] ? 24 / vb[2] : 1;
    const paths = [];
    const dRegex = /\\sd="([^"]*)"/gi;
    let mm;
    const hasStroke = /<path[^>]*\\bstroke=["'][^"']*["']/i.test(m[1]);
    while ((mm = dRegex.exec(m[1]))) {
      const scaled = scalePath(mm[1], scale);
      if (isBackgroundRect(scaled)) continue;
      const fillAttr = hasStroke ? "fill=\\"none\\"" : "fill=\\"currentColor\\"";
      const strokeAttr = hasStroke ? "stroke=\\"currentColor\\"" : "stroke=\\"none\\"";
      paths.push("<path " + fillAttr + " " + strokeAttr + " d=\\"" + scaled + "\\" />");
    }
    if (!paths.length) throw new Error("Nessun percorso disegnato trovato nell'SVG.");
    const inner = paths.join("\\n    ");
    const base = (fileName || (fileIn.files[0] ? fileIn.files[0].name : "icona")).replace(/\\.svg$/i, "");
    lastBase = base;
    const slug = base.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    const name = toPascal(slug || "Icona");
    const comment = title || base.split(/[-_\\s]+/).map(w => w[0].toUpperCase() + w.slice(1)).join(" ");
    const ts = "/** " + comment + " */\\nexport const " + name + "Icon = () => (\\n  <Icon>\\n    " + inner + "\\n  </Icon>\\n);";
    return { ts, inner, name, base, hasStroke };
  }
  function svgPreviewCard(r, dest) {
    const styleHint = r.hasStroke ? "" : ' <span style="color:#fb7185;font-size:0.65rem">(area piena)</span>';
    return "<div class=\\"item\\">" + svgWrapper(r.inner, dest === "play" ? "1.8" : "1.7") + "<strong>" + r.name + "Icon</strong><span>da " + r.base + ".svg</span>" + styleHint + "</div>";
  }
  function buildResult(svgText, title, fileName, dest) {
    const r = svgToResult(svgText, title, fileName, dest);
    code.textContent = r.ts;
    preview.innerHTML = svgPreviewCard(r, dest);
    return r.ts;
  }
  function setMsg(text, kind) { msg.textContent = text; msg.className = kind === "ok" ? "ok" : kind === "err" ? "err" : ""; }
  preview.addEventListener("click", () => {
    const text = code.textContent;
    if (!text || text.startsWith("//")) return;
    navigator.clipboard.writeText(text).then(() => {
      const msgEl = document.getElementById("gi-msg");
      msgEl.textContent = "Copiato negli appunti.";
      msgEl.className = "ok";
      setTimeout(() => { msgEl.textContent = ""; msgEl.className = ""; }, 1500);
    });
  });
  function processFile(file, displayName, dest) {
    if (!file || !(file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg"))) { setMsg("Seleziona un file .svg valido.", "err"); return; }
    document.getElementById("gi-file-name").textContent = "File: " + (displayName || file.name);
    const reader = new FileReader();
    reader.onload = (ev) => { try { buildResult(ev.target.result, titleIn.value.trim(), displayName || file.name, dest); setMsg("SVG caricato. Copia il blocco sopra in " + (dest === "play" ? "src/ui/play/icons.tsx" : "src/ui/icons.tsx") + ".", "ok"); } catch (err) { setMsg("Errore: " + err.message, "err"); } };
    reader.onerror = () => setMsg("Errore nella lettura del file.", "err");
    reader.readAsText(file);
  }
  window.addEventListener("dragover", (e) => e.preventDefault());
  window.addEventListener("drop", (e) => e.preventDefault());
  drop.addEventListener("click", () => fileIn.click());
  drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("dragover"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("dragover"));
  drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("dragover"); if (e.dataTransfer && e.dataTransfer.files.length) processFile(e.dataTransfer.files[0], e.dataTransfer.files[0].name, destIn.value); });
  fileIn.addEventListener("change", () => { if (fileIn.files.length) processFile(fileIn.files[0], fileIn.files[0].name, destIn.value); });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!fileIn.files.length) { setMsg("Seleziona prima un file .svg.", "err"); return; }
    code.textContent = "// il risultato appare qui"; preview.innerHTML = ""; setMsg("Elaborazione...");
    processFile(fileIn.files[0], null, destIn.value);
  });
  document.getElementById("gi-regen").addEventListener("click", () => {
    navigator.clipboard.writeText("node scripts/make-html-icons.mjs").then(() => {
      const btn = document.getElementById("gi-regen"); const old = btn.textContent;
      btn.textContent = "✓ Copiato"; setTimeout(() => { btn.textContent = old; }, 1500);
    });
  });

  // --- Import immagine (PNG, JPG, ICO, WebP) ---
  const imgFileIn = document.getElementById("gi-img-file");
  const imgTitleIn = document.getElementById("gi-img-title");
  const imgDestIn = document.getElementById("gi-img-dest");
  const imgForm = document.getElementById("gi-img-form");
  const imgB64In = document.getElementById("gi-img-b64");
  const imgB64Btn = document.getElementById("gi-img-b64-btn");
  const imgFileNameEl = document.getElementById("gi-img-file-name");
  const imgPreview = document.getElementById("gi-img-preview");
  const imgMsg = document.getElementById("gi-img-msg");
  const imgCode = document.getElementById("gi-img-code");
  let imgDataUri = "";
  let imgBase = "";
  let imgSvg = "";

  function imgSetMsg(text, kind) { imgMsg.textContent = text; imgMsg.className = kind === "ok" ? "ok" : kind === "err" ? "err" : ""; }

  function traceMask(mask, w, h) {
    const edges = new Map();
    const add = (x1, y1, x2, y2) => {
      const k = x1 + "," + y1;
      let arr = edges.get(k);
      if (!arr) { arr = []; edges.set(k, arr); }
      arr.push([x2, y2]);
    };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue;
      if (y === 0 || !mask[(y - 1) * w + x]) add(x, y, x + 1, y);
      if (x === w - 1 || !mask[y * w + x + 1]) add(x + 1, y, x + 1, y + 1);
      if (y === h - 1 || !mask[(y + 1) * w + x]) add(x + 1, y + 1, x, y + 1);
      if (x === 0 || !mask[y * w + x - 1]) add(x, y + 1, x, y);
    }
    const loops = [];
    while (edges.size) {
      const firstKey = edges.keys().next().value;
      const c0 = firstKey.split(",");
      const sx = Number(c0[0]), sy = Number(c0[1]);
      const arr0 = edges.get(firstKey);
      const firstEnd = arr0.pop();
      if (!arr0.length) edges.delete(firstKey);
      const loop = [[sx, sy]];
      let prev = [sx, sy], cur = firstEnd, guard = 0;
      while ((cur[0] !== sx || cur[1] !== sy) && guard++ < w * h * 8) {
        loop.push(cur);
        const k = cur[0] + "," + cur[1];
        const arr = edges.get(k);
        if (!arr || !arr.length) break;
        const dx = cur[0] - prev[0], dy = cur[1] - prev[1];
        const prefs = [[-dy, dx], [dx, dy], [dy, -dx], [-dx, -dy]];
        let pick = 0;
        for (const p of prefs) {
          const idx = arr.findIndex((e) => e[0] === cur[0] + p[0] && e[1] === cur[1] + p[1]);
          if (idx >= 0) { pick = idx; break; }
        }
        const next = arr.splice(pick, 1)[0];
        if (!arr.length) edges.delete(k);
        prev = cur; cur = next;
      }
      if (loop.length >= 3 && cur[0] === sx && cur[1] === sy) loops.push(loop);
    }
    return loops;
  }
  function rdpOpen(pts, eps) {
    if (pts.length <= 2) return pts.slice();
    const a = pts[0], b = pts[pts.length - 1];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy;
    let maxD = -1, idx = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i];
      let d;
      if (len2 === 0) { const ex = p[0] - a[0], ey = p[1] - a[1]; d = ex * ex + ey * ey; }
      else {
        const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2;
        const ex = p[0] - (a[0] + t * dx), ey = p[1] - (a[1] + t * dy);
        d = ex * ex + ey * ey;
      }
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > eps * eps) {
      const left = rdpOpen(pts.slice(0, idx + 1), eps);
      const right = rdpOpen(pts.slice(idx), eps);
      return left.slice(0, -1).concat(right);
    }
    return [a, b];
  }
  function simplifyLoop(loop, eps) {
    if (loop.length < 4) return loop;
    let far = 1, best = -1;
    for (let i = 1; i < loop.length; i++) {
      const dx = loop[i][0] - loop[0][0], dy = loop[i][1] - loop[0][1];
      const d = dx * dx + dy * dy;
      if (d > best) { best = d; far = i; }
    }
    const a = rdpOpen(loop.slice(0, far + 1), eps);
    const b = rdpOpen(loop.slice(far).concat([loop[0]]), eps);
    const out = a.slice(0, -1).concat(b.slice(0, -1));
    return out.length >= 3 ? out : loop;
  }
  function polyArea(loop) {
    let s = 0;
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i], b = loop[(i + 1) % loop.length];
      s += a[0] * b[1] - b[0] * a[1];
    }
    return Math.abs(s) / 2;
  }
  function traceImageToPath(image) {
    const MAX = 64;
    const iw = image.naturalWidth || image.width, ih = image.naturalHeight || image.height;
    if (!iw || !ih) throw new Error("Dimensioni immagine non valide.");
    const s = Math.min(MAX / iw, MAX / ih);
    const cw = Math.max(1, Math.round(iw * s)), ch = Math.max(1, Math.round(ih * s));
    const canvas = document.createElement("canvas");
    canvas.width = cw; canvas.height = ch;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, cw, ch);
    const data = ctx.getImageData(0, 0, cw, ch).data;
    let hasAlpha = false;
    for (let i = 3; i < data.length; i += 4) { if (data[i] < 250) { hasAlpha = true; break; } }
    const bgR = data[0], bgG = data[1], bgB = data[2];
    const mask = new Uint8Array(cw * ch);
    for (let p = 0; p < cw * ch; p++) {
      const i = p * 4;
      if (hasAlpha) mask[p] = data[i + 3] >= 128 ? 1 : 0;
      else {
        const dr = data[i] - bgR, dg = data[i + 1] - bgG, db = data[i + 2] - bgB;
        mask[p] = (dr * dr + dg * dg + db * db) > 3600 ? 1 : 0;
      }
    }
    const loops = traceMask(mask, cw, ch);
    const eps = 0.75, k = 24 / MAX;
    const offX = (24 - cw * k) / 2, offY = (24 - ch * k) / 2;
    const f = (n) => String(Math.round(n * 1000) / 1000);
    const parts = [];
    for (const loop of loops) {
      const sim = simplifyLoop(loop, eps);
      if (polyArea(sim) < 2) continue;
      const pts = sim.map((q) => [offX + q[0] * k, offY + q[1] * k]);
      parts.push("M" + pts.map((q) => f(q[0]) + " " + f(q[1])).join(" L ") + "Z");
    }
    if (!parts.length) throw new Error("Nessuna forma riconosciuta nell'immagine.");
    return parts.join(" ");
  }
  function renderImgRaster(image, title, base, dest) {
    try {
      const src = base || title || "icona";
      const slug = src.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
      const name = toPascal(slug || "Icona");
      const comment = title || src.split(/[-_\\s]+/).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
      const d = traceImageToPath(image);
      const inner = '<path fill="currentColor" stroke="none" d="' + d + '" />';
      const ts = "/** " + comment + " */\\nexport const " + name + "Icon = () => (\\n  <Icon>\\n    " + inner + "\\n  </Icon>\\n);";
      imgSvg = "";
      imgCode.textContent = ts;
      imgPreview.innerHTML = '<div class="item">' + svgWrapper(inner, dest === "play" ? "1.8" : "1.7") + "<strong>" + name + "Icon</strong><span>tracciata da " + src + "</span></div>";
      imgSetMsg("Immagine convertita in tracciato. Clicca sulla preview per copiare il TSX.", "ok");
    } catch (err) { imgSetMsg("Errore: " + err.message, "err"); }
  }

  function imgSetResult(dataUri, title, base) {
    imgSvg = "";
    imgDataUri = dataUri;
    imgSetMsg("Tracciamento immagine...");
    const image = new Image();
    image.onload = () => renderImgRaster(image, title, base, imgDestIn.value);
    image.onerror = () => imgSetMsg("Immagine non valida o non leggibile.", "err");
    image.src = dataUri;
  }

  function renderImgSvg(svgText, title, fileName, dest) {
    try {
      const r = svgToResult(svgText, title, fileName, dest);
      imgSvg = svgText;
      imgDataUri = "";
      imgCode.textContent = r.ts;
      imgPreview.innerHTML = svgPreviewCard(r, dest);
      imgSetMsg("SVG pronto. Copia il blocco sopra in " + (dest === "play" ? "src/ui/play/icons.tsx" : "src/ui/icons.tsx") + ". Clicca sulla preview per copiare.", "ok");
      return true;
    } catch (err) { imgSetMsg("Errore: " + err.message, "err"); return false; }
  }

  function decodeBase64(b64) {
    const bin = atob(b64.replace(/\\s+/g, ""));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  function extractSvgText(raw) {
    if (/<svg[\\s>]/i.test(raw) && !/^data:/i.test(raw) && !/^\\s*<img/i.test(raw)) return raw;
    let data = raw;
    const mSrc = raw.match(/<img[^>]*src=["']([^"']*)["']/i);
    if (mSrc) data = mSrc[1];
    const mSvg = data.match(/^data:image\\/svg\\+xml([^,]*),(.*)$/is);
    if (mSvg) return /;base64/i.test(mSvg[1]) ? decodeBase64(mSvg[2]) : decodeURIComponent(mSvg[2]);
    if (!data.startsWith("data:")) {
      try { const txt = decodeBase64(data); if (/<svg[\\s>]/i.test(txt)) return txt; } catch (e) {}
    }
    return "";
  }

  function processImgFile(file, displayName) {
    const name = displayName || file.name;
    if (!file || !(file.type.startsWith("image/") || /\\.(png|jpe?g|ico|webp|gif|svg)$/i.test(file.name))) { imgSetMsg("Seleziona un file immagine valido.", "err"); return; }
    imgFileNameEl.textContent = "File: " + name;
    const isSvg = file.type === "image/svg+xml" || /\\.svg$/i.test(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      imgBase = name.replace(/\\.[^/.]+$/, "");
      if (isSvg) renderImgSvg(ev.target.result, imgTitleIn.value.trim(), imgBase, imgDestIn.value);
      else imgSetResult(ev.target.result, imgTitleIn.value.trim(), imgBase);
    };
    reader.onerror = () => imgSetMsg("Errore nella lettura del file.", "err");
    if (isSvg) reader.readAsText(file); else reader.readAsDataURL(file);
  }

  // Drag & drop sulla drop zone
  const imgDrop = document.getElementById("gi-img-drop");
  imgDrop.addEventListener("click", () => imgFileIn.click());
  imgDrop.addEventListener("dragover", (e) => { e.preventDefault(); imgDrop.classList.add("dragover"); });
  imgDrop.addEventListener("dragleave", () => imgDrop.classList.remove("dragover"));
  imgDrop.addEventListener("drop", (e) => {
    e.preventDefault(); imgDrop.classList.remove("dragover");
    if (e.dataTransfer && e.dataTransfer.files.length) processImgFile(e.dataTransfer.files[0], e.dataTransfer.files[0].name);
  });

  imgFileIn.addEventListener("change", () => {
    if (imgFileIn.files.length) processImgFile(imgFileIn.files[0], imgFileIn.files[0].name);
  });

  imgB64Btn.addEventListener("click", () => {
    const raw = imgB64In.value.trim();
    if (!raw) { imgSetMsg("Incolla prima una data URI base64.", "err"); return; }
    let data = raw;
    const mSrc = raw.match(/<img[^>]*src=["']([^"']*)["']/i);
    if (mSrc) data = mSrc[1];
    let svgText = "";
    try { svgText = extractSvgText(raw); } catch (e) { svgText = ""; }
    if (svgText) {
      imgBase = "";
      renderImgSvg(svgText, imgTitleIn.value.trim(), imgTitleIn.value.trim() || "icona", imgDestIn.value);
      imgFileNameEl.textContent = "Sorgente: base64 SVG";
      return;
    }
    if (!data.startsWith("data:")) data = "data:image/png;base64," + data;
    imgBase = "";
    imgSetResult(data, imgTitleIn.value.trim(), "");
  });

  imgForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (imgSvg) { renderImgSvg(imgSvg, imgTitleIn.value.trim(), imgTitleIn.value.trim() || "icona", imgDestIn.value); return; }
    if (!imgDataUri) { imgSetMsg("Nessuna immagine caricata. Seleziona un file o incolla base64.", "err"); return; }
    imgSetResult(imgDataUri, imgTitleIn.value.trim(), imgBase);
  });

  // Click sulla preview = copia
  imgPreview.addEventListener("click", () => {
    const text = imgCode.textContent;
    if (!text || text.startsWith("//")) return;
    navigator.clipboard.writeText(text).then(() => {
      imgSetMsg("Copiato negli appunti.", "ok");
      setTimeout(() => { imgSetMsg(""); }, 1500);
    }).catch(() => imgSetMsg("Copia non riuscita. Seleziona il codice manualmente.", "err"));
  });
})();
</script>
</html>
`;

writeFileSync("docs/icons.html", html);
console.log("docs/icons.html generato: " + icons.length + " icone");
