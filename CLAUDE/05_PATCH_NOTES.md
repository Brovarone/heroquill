# Patch gv10 (Fette 1–5): cosa contiene, cosa è verificato, cosa manca

Zip: `heroquill-gv10-patch.zip` (42 file). Come applicarla: `README_APPLY.md` nello zip.

## 1. Cosa fa la patch

| Fetta | Risultato |
|---|---|
| 1. Esiste | Terza scelta **Homebrew d20** nel primo passo (compare se è caricato un pack con classi a punti). `createCharacter(ruleset, "gv10")`, `chooseRules(…, "gv10")`. La scheda mostra livello, PL, PF, CA senza DES, PM/PD. Niente dadi vita, niente ASI, niente warning 5e |
| 2. Difese e attacchi | `DefensesAttacksPanel` montato nella scheda e nel passo dei PL: punti gratuiti (uno per livello) a DR/DV/DT e Fisico/Magico/Divino, con i bonus dei talenti (`modifier` su `defReflex`, `attackPhysical`…). Si può sempre togliere un punto |
| 3. Acquisti reali | `PointBuyStep`: talenti, stili, discipline, domini e benefici **veri** dal pack (finiscono in `feats`), con prerequisiti per voce (`minLevel`, `minClassLevel`, `class`) e costo dal catalogo. I PL spesi si **derivano** dalle voci. Il rimborso non è mai bloccato |
| 4. Incantesimi | Libro del Mago (1 PL), slot **per livello** (3 PL, livello ≤ livello Mago, profilo non crescente), preparazione, tetto dei preparati = slot, warning `spellSlotLevel`. Sacerdote: i Domini danno i poteri sempre preparati (`grantSpell`) |
| 5. Round | `RoundTracker` nel pannello incantesimi: 3 azioni con conversione, lancio che costa azione + PM, incantesimo "da recuperare" finché non si spende la sua azione di recupero, mantenimento dal round dopo con scelta di chi decade, riposo breve (¼ di PF e pool, tranne gli incantesimi `day`) |

Regole implementate: `04_DECISIONI_E_FETTE.md`. Tutta la logica è in funzioni pure (`src/engine/gv10/`, `src/data/customRules.ts`).

## 2. Cosa ho verificato e cosa no

| Verifica | Esito |
|---|---|
| 57 test (customRules 14, sheet 11, round 22, allocation 10) eseguiti in Node con un harness che imita `vitest` | ✅ tutti passano |
| Typecheck strict dei moduli puri `gv10/*` e `customRules.ts` con le stesse opzioni del progetto | ✅ senza errori |
| `tsc` sull'**intero albero**, originale contro modificato, con stub per preact, signals, valibot e vitest | ✅ **nessun errore nuovo** (solo artefatti degli stub). È un controllo debole: valibot è `any` |
| Il pack `homebrewcore.dndpack.json`: id, riferimenti, campi presenti nel catalogo | ✅ controllo strutturale |
| `npm run build`, `vitest` completo, `biome`, rendering reale | ❌ **non eseguibili qui** |
| `derive.gv10.test.ts` e il nuovo `characterSchema.test.ts` | ⚠️ scritti ma **mai eseguiti** (servono valibot e l'SRD): sono i più probabili a richiedere un ritocco |

## 3. Cosa ho eliminato
I 12 file di `src/engine/gv10/` (budget, prereq, combat, hp, pools, recovery e i loro test) sostituiti da moduli che leggono tutto da `customRules.ts`. I loro 72 test non esistono più: contavano formule duplicate e un round che non rispettava le regole.

## 4. Problemi della revisione: stato

| Revisione | Stato |
|---|---|
| A1 nessun personaggio gv10 | ✅ scelta al primo passo |
| A2 motore non collegato | ✅ overlay in `deriveSheet`; pannelli montati |
| A3 acquisti anonimi | ✅ voci reali; ✅ pack minimo |
| A4/A5 pulsanti e rimborso | ✅ riscritti e testati (`allocation.test.ts`) |
| A6 Mago senza preparati | ✅ tetto da `pointBuy.spellSlots`; test in `derive.gv10.test.ts` (non eseguito) |
| B1 doc non rigenerata | ⚠️ da fare: `npm run docs:pack` |
| B2 lint | ⚠️ da fare: `npm run format` |
| B3 round | ✅ riscritto sulle tue regole e sul `PlayState` reale |
| B4 categoria sconosciuta | ✅ non si salva più nessuna categoria |
| B5 migrazione | ✅ identità (6→7 senza aggiungere nulla ai 5e) |
| B6 duplicati | ✅ una sola fonte: `customRules.ts` |
| B7 i18n | ✅ en e it (le altre lingue ricadono sull'inglese) |
| B8 CSS | ✅ `gv10.css`, prefisso `gv-` |
| C1–C7 | ✅ tranne C7 (file di lavoro nella root: non li ho toccati) |

## 5. Limiti noti (non fatti)
- **CD degli incantesimi** (`saveDc`): resta la formula 5e. Non mi hai dato quella gv10. L'attacco con incantesimi usa l'Attacco magico (o divino per il Sacerdote).
- **Tiri rapidi**: `d20 + attacco/difesa` non è collegato ai pulsanti dei tiri.
- **Stampa**, **scheda giocatore inviata al DM** (`relay/`) e l'**anno dell'edizione** nella barra del personaggio mostrano ancora il formato 5e.
- **Blocco dei PL in Play** (regola R10): non imposto; si può modificare ovunque.
- **Regole 5e attive** per `ruleset: "srd51"`: l'esaurimento (a livello 4 dimezza i PF) esiste ancora se lo si applica.
- **Round tracker** solo nel pannello incantesimi, quindi per chi ha incantesimi. Un Guerriero puro non lo vede.
- **CA**: usa la somma delle parti senza DES; le armature valgono il loro `armor.base` (per "10 + bonus" l'armatura del sistema homebrew deve avere base 10 + bonus).
- **Pack**: va importato a mano; una volta importato resta offline in IndexedDB. Non è incluso nella build.
- **Dati d'esempio inventati da me** nel pack: `minClassLevel` 2 per Dardo incantato, i talenti e i nomi.

## 6. Se qualcosa non va
Incollami l'errore esatto di `npm run build` o il nome dei test rossi. Per i test che non ho potuto eseguire (`derive.gv10.test.ts`) il fallimento più probabile è un'assunzione su come l'SRD costruisce la scheda (per esempio warning inattesi): si corregge in pochi minuti con l'output.
