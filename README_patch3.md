# Patch 3: il contenuto homebrew è incorporato nell'app (niente più import)

1. Estrai lo zip sopra la radice del progetto.
2. Elimina `packs/homebrewcore.dndpack.json` (e la cartella `packs` se resta vuota). Se avevi importato quel file dalla pagina dei pack, puoi rimuoverlo anche da lì: il pack incorporato ha lo stesso id e vince comunque.
3. `node update-nopack.mjs` (aggiorna il testo `gv10.noPack` nei 5 locali; poi puoi cancellare lo script).
4. `npm run format`, `npm run lint`, `npm run build`, `npm test`.

Dove sta ora il contenuto:
- `data/homebrewcore/*.json`: pack (manifest + entries), uno o più file, come `data/srd51`.
- `locales/it/homebrewcore/*.json`: i testi, stesso nome del file dei dati, chiavi `slug.campo`.
- `src/data/homebrewcore.test.ts`: a ogni `npm test` controlla id, campi del catalogo, riferimenti, nomi e testi.
