# Patch gv10 (Fette 1–5) — come applicarla

1. **Salva il lavoro attuale:** `git add -A; git commit -m "wip prima della patch gv10"` (o crea un ramo).
2. **Estrai questo zip sopra la radice del progetto** (sovrascrive i file con lo stesso percorso).
3. **Elimina i vecchi moduli sostituiti** (dalla radice del progetto, in PowerShell):
   `powershell -ExecutionPolicy Bypass -File apply.ps1`
   (oppure cancella a mano i file elencati in `DELETE.txt`). Poi puoi togliere `DELETE.txt` e `apply.ps1`.
4. **Un'unica sequenza di controlli:**
   ```
   npm run docs:pack
   npm run format
   npm run lint
   npm run build
   npm test
   npm run dev
   ```
   - `docs:pack` rigenera `docs/PACK_FORMAT.md` (serve ai test della documentazione).
   - `format` mette a posto formattazione e ordine degli import (la patch non è formattata con Biome).
   - Se `npm test` mostra ancora i timeout di `packs.test.ts`, `packFormat.test.ts`, `spellTerms.test.ts` e falliscono anche su `main`, sono dell'ambiente, non della patch.
5. **Provarla nell'app:** importa `packs/homebrewcore.dndpack.json` dalla pagina dei pack, crea un nuovo personaggio e scegli **Homebrew d20** nel primo passo.

Vedi `00`–`05` nei documenti di accompagnamento per regole, limiti noti e cosa è stato verificato.
