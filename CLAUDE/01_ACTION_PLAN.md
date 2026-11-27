# Piano di azione file per file

Legenda azione: 🆕 nuovo · ✏️ modifica · 🔀 ramo gv10 (la logica 5e resta) · ⏸ non toccato
Confidenza: `[V]` verificato nella doc · `[I]` inferito dai piani caricati · `[?]` da verificare in Sprint 0
Taglia: S (<½ giorno) · M (~1 giorno) · L (più giorni)

Principio: tutto il nuovo codice del sistema homebrew vive in `src/engine/gv10/`; i file esistenti ricevono solo un ramo `if (character.system === "gv10")`.

---

## Sprint 0 — Verifica (nessun codice)

Windows (PowerShell o cmd, serve Git for Windows): usa `git grep`, che funziona uguale dappertutto. Salva tutto in un file con `> sprint0.txt`.

```powershell
git stash list                                     # NON perdere le tue modifiche: vedi nota sotto
npm test 2>&1 | Tee-Object baseline-test.txt       # annota test passati/falliti
npm run typecheck
npm run lint
git grep -n -E "CHARACTER_SCHEMA_VERSION|schemaVersion" -- src
git grep -n -E "v\.object|v\.strictObject|v\.looseObject" -- src/data/schema.ts
git grep -l "proficiency" -- src
git grep -n -E "hitDice|hitDie" -- src
git grep -n -E "MULTICLASS_SLOTS|slotPools|casterLevel" -- src
git grep -n "DefenseKind" -- src
git grep -n "reserve" -- src/engine src/data
git grep -n "PlayState" -- src
git grep -n -E "longRest|shortRest" -- src
dir src\homebrew\catalog, src\storage, locales
npm run docs:pack; git status
```

Nota: `git grep` cerca solo nei file tracciati. Per includere le tue modifiche non ancora aggiunte con `git add`, aggiungi `--untracked`. Conta righe con `| Measure-Object -Line`.

Esito atteso: tabella `[?]→[V]` aggiornata e lista dei file che usano `proficiency`/`hitDice`.

---

## Esito Sprint 0 (verificato su `sprint0.txt`, repo v1.39.1, ramo GV)

| # | Fatto verificato `[V]` | Conseguenza sul piano |
|---|---|---|
| 1 | `schema.ts` usa solo `v.object` (50 occorrenze, 0 `strictObject`/`looseObject`) | Le chiavi sconosciute **non vengono rifiutate, vengono scartate in silenzio**. Un pack con campi nuovi si apre anche su un'app vecchia, ma perde i campi (e se l'app vecchia lo risalva, li perde per sempre). Ogni campo nuovo va dichiarato nello schema, altrimenti sparisce |
| 2 | `DefenseKind = "resistance" \| "immunity" \| "vulnerability"` in `defenses.ts`; esiste già `engine/damageReduction.ts` | Confermato: **non rinominare** `DefenseKind`. Chiavi interne `reflex/will/fortitude` |
| 3 | `homebrew/casting.ts` importa `MULTICLASS_SLOTS` | Confermato: le tabelle slot 5e **non si cancellano** (le usa l'editor homebrew) |
| 4 | `proficiency` compare in ~80 file (≈45 non-test: engine, app, relay, ui/sheet, ui/print, ui/play, ui/dm, ui/studio, import/aurora) | "Rimuovere il proficiency bonus" è fuori questione. In gv10 si **nasconde**, non si elimina. Conferma la modalità additiva |
| 5 | `hitDie` è usato in 10 punti: `derive.ts:425-438`, `levelUp.ts:36,92`, `ui/build/LevelUp.tsx:170-251`, `CardSelect.tsx:89`, `EntryInfo.tsx:260`, `studio/EntryTabs.tsx:766`, `studio/layouts.ts:41`, `studio/paper/blocks.ts:229`, `homebrew/catalog/data.ts:369` (required), `homebrew/blanks.ts:104` | Se `hitDie` diventa opzionale vanno protetti tutti e 10. **Alternativa a basso rischio:** lasciarlo obbligatorio e far mostrare `hpPerLevel` al posto di `d{hitDie}` solo nei 3 punti di visualizzazione quando `classType` è gv10 |
| 6 | Lo stato di gioco è `PlayState` in `engine/character.ts:82`; le operazioni sono in `engine/play.ts` | Il PlayState **non** è in `app/play.ts`: quello è solo il livello signal. Le nuove funzioni (`recordCast`, `recover`, round) vanno in `engine/gv10/` e si agganciano a `engine/play.ts` |
| 7 | `engine/play.ts` ha già `advanceRound(play)` → `{play, ended[]}` (riga 429), `play.rounds`, `setRounds`, `setSpellActive` (327), `concentration`, `shortRest` (202), `longRest` (358) | **Il mantenimento si costruisce su questi**: `setSpellActive` = "In effect", `rounds` + `advanceRound` = durata a round. Il round tracker estende, non sostituisce |
| 8 | `engine/casting.ts` ha già `payCast` e `refundCast` (153, 161) e le opzioni a riserva (`derive.ts:497`) | **Recupera = un `refundCast` mirato**, non un nuovo sistema |
| 9 | Le riserve sono già sommate da `engine/uses.ts` (+ `reserveRecharge` da `derive.ts:759`). In `uses.ts:5` c'è un commento: "the most points a reserve can hold" | **Da controllare subito**: se esiste un tetto numerico (es. 999 o simile), PM a livello 20 = 430 potrebbe starci o no. Aprire le prime 10 righe di `uses.ts` |
| 10 | Migrazioni in `characterSchema.ts` a mappa per versione (`3: (doc) => …`, riga 225) e `while (version < CURRENT)` | La 6→7 è una voce `6: (doc) => ({...doc, system: "5e", pointBuy: emptyPointBuy()})` |
| 11 | `characterSchema.ts:39` usa `v.literal(CHARACTER_SCHEMA_VERSION)` e `guided.test.ts:180,191` ha fixture con versione fissa | Il bump richiede di rivedere le due fixture |
| 12 | Esistono `src/relay/` (`playerCard.ts`, `protocol.ts`) e `ui/dm/PlayerInfoDialog.tsx` che usano `proficiency` | Nuova superficie: la **scheda giocatore inviata al DM** deve gestire un personaggio gv10 (CA/difese/attacchi) |
| 13 | `storage/` contiene `share.ts`, `bundle.ts`, `transfer.ts`, `drive.ts`, `crypto.ts`, `campaigns.ts`, `encounters.ts`, `dmEffects.ts` | Tutti i punti che serializzano un personaggio passano dalla migrazione; verificare `share`, `bundle`, `transfer`, `drive` |
| 14 | L'editor homebrew ha `catalog/{kinds,data,effects,fields}.ts` e UI in `ui/studio/*` (`newKinds.ts`, `layouts.ts`, `EntryTabs.tsx`, `Effects.tsx`, `paper/*`) | Conferma la scelta B (riusare `feat` con `category`): nessun nuovo kind da registrare in `newKinds.ts` |
| 15 | Le UI da adattare per HP/dadi vita: `ui/play/Vitals.tsx`, `Rests.tsx`, `columns.ts`, `PlayTab.tsx`, `ui/sheet/CoreStats.tsx`, `SheetTabs.tsx`, `ui/print/frontParts.tsx` | Vanno aggiunti allo Sprint 4 (non erano nel piano) |
| 16 | `locales/` ha `de en es fr it` | Come previsto |
| 17 | `npm run docs:pack` stampa "updated" ma l'albero resta pulito | Il generatore è deterministico |

### Correzioni al piano dopo lo Sprint 0
- **Sprint 1, `progression.ts`/`schema.ts`:** valutare l'alternativa del punto 5 (tenere `hitDie` obbligatorio) prima di renderlo opzionale.
- **Sprint 2, PlayState:** correggere il riferimento: `engine/character.ts` (tipo + `createPlayState`) e `engine/play.ts` (operazioni), non `app/play.ts`.
- **Sprint 2, `casting.ts`:** usare `refundCast`; **`play.ts`:** estendere `advanceRound`, `setSpellActive`, `longRest`.
- **Sprint 4:** aggiungere `Vitals.tsx`, `Rests.tsx`, `columns.ts`, `PlayTab.tsx`, `SheetTabs.tsx`, `print/frontParts.tsx`, `relay/playerCard.ts`, `ui/dm/PlayerInfoDialog.tsx`, `QuickStats.tsx`, `MoreStats.tsx`, `ActionButtons.tsx`.
- **Sprint 5:** `share/bundle/transfer/drive` nell'elenco della verifica di versione.

### Esito su `character.ts` e `play.ts` `[V]`

| # | Fatto | Conseguenza |
|---|---|---|
| 18 | `PlayState.hp` è opzionale (`undefined` = pieni) e `currentHp` fa il clamp; `resourcesUsed` è `Record<id, usati>` con `resourceLeft`/`setResourceUsed` che fanno clamp 0..max | PM/PD = HP-like **senza campi nuovi**: massimo in `sheet.resources` (`reserve:pm`), speso in `resourcesUsed` |
| 19 | `longRest` ricostruisce da `createPlayState()` conservando solo condizioni, effetti manuali e round delle condizioni | I campi nuovi (`castLedger`, `actionsUsed`) si azzerano da soli col riposo lungo. In gv10 `hitDiceUsed` resta vuoto e `longRest(play, {})` è innocuo |
| 20 | `activeSpells` + `setSpellActive` esistono; `endConcentration` spegne l'effetto | Il Mantenimento si appoggia qui: nessun `maintained[]` salvato |
| 21 | `advanceRound` esce subito se non ci sono `rounds` (`if (!rounds) return`) | `endRound` gv10 deve **avvolgerlo** (resetta le azioni e chiude i mantenimenti non pagati anche senza `rounds`), non modificarlo |
| 22 | `Character.spells[classId]` = `{cantrips, known, prepared}`; il mago 5e già usa `known` = libro e `prepared` | Il Mago gv10 riusa la struttura così com'è |
| 23 | `Character.feats: string[]` ("each uses up an ASI" solo nel derive 5e) | Contenitore dei talenti/stili/discipline/domini/benefici. 🔍 verificare dove `feats` è confrontato con `asi` |
| 24 | `Character.ruleset: "srd51"\|"srd52"`, `rulesPending`, `chooseRules()` (azzera feats/asi/spells al cambio), `inRuleset(id, ruleset)` | **Decisione D1** qui sotto |

### D1 — Come si distingue un personaggio gv10: **decisa** `[V]`

**Scelta: campo separato `system?: "gv10"` (assente = 5e), con `ruleset: "srd51"` fisso.** `ruleset: "gv10"` è scartata.

Perché (da `ruleset.txt`, 325 righe, e `rulesets.ts`):
- `character.ruleset` **non è solo un'etichetta**: è il prefisso con cui si costruiscono gli id dei vocaboli. `${ruleset}:ability/…`, `:skill/…`, `:school/…`, `:condition/…`, `:language/…`, `:proficiency/…`, `:item/…` compaiono in ~25 punti (`derive.ts` 584/587/801, `checks.ts:87`, `explain.ts:122`, `playerTable.ts:107`, `suggestions.ts:73`, `startingGear.ts`, e in UI `AbilityScores`, `Choices`, `Explain`, `SpellPicker`, `SpellSheet`, `BuildTab`, `ClassStep`, `EntryInfo`, `FreeEditStep`). Con `"gv10"` servirebbe un intero pack `gv10:` con abilità, scuole, condizioni, tipi di danno, lingue…
- Con `ruleset: "srd51"` fisso, scuole (`evocation`), tipi di danno (`force`), condizioni e nomi delle caratteristiche continuano a risolversi da soli: **zero modifiche a quei ~25 punti**.
- `inRuleset(id, ruleset)` è `id.startsWith("srd51:") || !/^srd\d+:/.test(id)`: lascia passare tutti i pack non-SRD. In gv10 vogliamo invece **nascondere le classi/incantesimi/talenti SRD 5e** dai selettori.

Implementazione (piccola):
1. `rulesets.ts`: `inSystem(entryId, {ruleset, system})` → se `system==="gv10"`: `!/^srd\d+:/.test(entryId)` per classi, incantesimi, talenti, mostri (non per i vocaboli); altrimenti `inRuleset`.
2. Usarla dove si **elencano** voci da scegliere: `levelUp.ts:33` (`classEntries`), `choices.ts:83,91`, `companions.ts:27`, `app/search.ts:64`, e i selettori `ClassStep`/`SpellPicker`/`PointBuyStep`. Il lookup diretto per id (`index.get`) non cambia.
3. `Character`: `system?: "gv10"`; `characterSchema.ts:40` resta com'è per `ruleset`, si aggiunge `system: v.optional(v.picklist(["gv10"]))`.
4. **Bump a schema 7 comunque, con migrazione identità** (`6: (doc) => doc`): una v6 che aprisse un file gv10 scarterebbe `system` e `pointBuy` in silenzio e tratterebbe il personaggio come 5e. Con la v7 la vecchia app lo **rifiuta** (riga 241 di `characterSchema.ts`: "newer schema").
5. Scelta iniziale: `store.ts:230 setRules(ruleset)` → `chooseRules(d, ruleset)` (character.ts:318). Estendere con un terzo "regno" nella schermata delle regole che imposta `ruleset:"srd51"` + `system:"gv10"`; adattare `app/edition.ts` (tipo `Ruleset`), `BuildTab.tsx:284` (`edition.${ch.ruleset}.name` → chiave locale `edition.gv10.name`), `CharacterBar.tsx:41-48` (etichetta anno "2014/2024" → "d20") e `locales/*`.
6. **Cose 5e che restano attive perché `ruleset` è `srd51`** e vanno decise: esaurimento (`exhaustion.ts`: a livello 4 dimezza i PF max), `casting.ts:211-236` e `resources.ts` (regole per edizione). In gv10 conviene disattivarle con `if (character.system === "gv10") …` nei 3 punti.

---

## Sprint 1 — Fondazioni dati (additivo, nessun comportamento cambia)

| File | Az. | Cosa | Conf. | Taglia |
|---|---|---|---|---|
| `src/data/custom-rules.json` | 🆕 | Catalogo PL, base PF, parametri pool, azioni (contenuto in `02_RULES_SPEC.md` §4) | — | S |
| `src/data/customRules.ts` | 🆕 | Import del JSON + schema valibot + accessor tipizzati (`costOf(category)`, `poolParams(classType)`). Validato in un test | — | S |
| `src/data/schema.ts` | ✏️ | (1) `spell.data`: `castAction`, `recoveryAction`, `maintainAction?` (enum `standard\|move\|minor`). (2) `feat.data.category`: aggiungere `race`, `class`, `style`, `discipline`, `domain`, `benefit`. (3) `prerequisites`: nuovo membro `{type:"classLevel", classType?, class?, level}`; aggiungerlo anche a `spell.data`. (4) `modifier.target`: `defReflex`, `defWill`, `defFortitude`, `attackPhysical`, `attackMagical`, `attackDivine`. **Nessun nuovo kind** | `[V]` struttura, `[?]` strictness | M |
| `src/data/progression.ts` | ✏️ | `ClassData`: `hpPerLevel?`, `classType?` (`warrior\|rogue\|mage\|priest\|custom`); rendere opzionali `hitDie`, `multiclassing`, `levels` (default `[]`/neutro); `preparation` nuovo membro `{type:"purchased", mode:"book"\|"domains"}`. Mantenere `spellcasting` con `slots:"none"` + `reserve` | `[V]` | M |
| `src/engine/character.ts` | ✏️ | `[V]` Un solo campo nuovo: `pointBuy: { defense:{reflex,will,fortitude}, attack:{physical,magical,divine}, spellSlots:number }`. **Niente `purchases`**: Talenti/Stili/Discipline/Domini/Benefici vanno nel `feats: string[]` esistente, gli incantesimi nel libro in `spells[classId].known`, i preparati in `.prepared`; i PL spesi si derivano da lì. Discriminante di modalità: vedi decisione D1 sotto (`ruleset:"gv10"` oppure `system`). Bump schema → 7 | M |
| `src/engine/characterSchema.ts` | ✏️ | Valibot dei nuovi campi; migrazione v6→v7 **additiva** (`system:"5e"`, `pointBuy` vuoto); i nuovi personaggi nascono `gv10` | `[I]` **Attenzione `[V]`: valibot `v.object` scarta le chiavi non dichiarate, quindi ogni campo nuovo di `Character` e di `PlayState` va aggiunto qui, altrimenti sparisce al salvataggio/caricamento.** | M |
| `src/engine/characterSchema.test.ts` | ✏️ | Test migrazione: un v6 reale (fixture) arriva a v7 identico nei calcoli 5e | — | S |

Uscita Sprint 1: tutti i test 5e esistenti ancora verdi.

---

## Sprint 2 — Engine gv10 (funzioni pure, TDD)

Scrivere **prima** i test con gli esempi numerici di `02_RULES_SPEC.md` §2.

| File | Az. | Cosa | Taglia |
|---|---|---|---|
| `src/engine/gv10/budget.ts` | 🆕 | `getTotalLevel`, `getClassLevel`, `calculatePLBudget` → `{total, spent, remaining}` (spent derivato dalle selezioni), `freePoints` (difesa/attacco da assegnare) | M |
| `src/engine/gv10/prereq.ts` | 🆕 | `checkPrerequisites(character, entry)` → `{ok, unmet[]}` (livello totale / livello di classe per `classType` o `class`) | M |
| `src/engine/gv10/combat.ts` | 🆕 | `calculateBaseDefenses(character)` (stub = punti allocati), `calculateDefenses` (base + `modifier`), `calculateAttacks`, `calculateAC` (10 + armatura + scudo, **senza DES**) | M |
| `src/engine/gv10/pools.ts` | 🆕 | `calculateMagicPools` (PM/PD = base + step·L(L+1)/2, + `uses{reserve}`) | S |
| `src/engine/gv10/hp.ts` | 🆕 | `calculateHP` = base + Σ(livello·`hpPerLevel`) + `modifier(hp/hpPerLevel)` | S |
| `src/engine/gv10/round.ts` | 🆕 | `startRound`, `spendAction`, `confirmMaintenance`, `endRound` (macchina a stati in spec §5) | M |
| `src/engine/gv10/recovery.ts` | 🆕 | Registro per incantesimo: `castLedger`, `recover(spellId)`, `canRecover` | M |
| `src/engine/derive.ts` | 🔀 | Ramo gv10 che compone i moduli sopra; nasconde proficiency/dadi vita/slot dal risultato; `SpellcastingResult` esteso con `castAction/recoveryAction/maintainAction` | L |
| `src/engine/multiclass.ts` | ✏️ | Solo export di `getTotalLevel/getClassLevel` (riuso da gv10). **Non** rimuovere `MULTICLASS_SLOTS` finché esiste il ramo 5e | S |
| `src/engine/resources.ts` | 🔀 | PM/PD come riserve: max dal modulo `pools`; `recharge: long` | M |
| `src/engine/casting.ts` | 🔀 | Verificare che il lancio a riserva esista (`[V]` nella doc); aggiungere: controllo azione libera, scrittura nel `castLedger`, attivazione "In effect" + registrazione mantenimento | M |
| `src/engine/spells.ts` | 🔀 | Mago: `known` = libro acquistato, `prepared` ≤ `spellSlots`; Sacerdote: `grantSpell` dai Domini acquistati (sempre preparati, già nativo) | M |
| `src/engine/levelUp.ts` | 🔀 | `previewLevelUp`: nuovo budget (+20), +1 punto difesa, +1 punto attacco, voci sbloccate; `applyLevelUp` aggiorna solo il livello. Niente tiro PF/ASI/sottoclasse | M |
| `src/engine/defenses.ts` | ✏️ | **Non rinominare** `DefenseKind` `[?]`; solo esporre i `damageReduction` attivi accanto alle resistenze | S |
| rest/rests `[?]` | 🔀 | Riposo lungo: ricarica PM/PD e azzera `castLedger`/mantenuti; nessun dado vita | S |
| PlayState (`engine/character.ts:82`) e `engine/play.ts` | ✏️ | `[V]` Solo due campi opzionali nuovi: `actionsUsed?: ActionType[]` (azioni spese nel round) e `castLedger?: Record<spellId, number>` (PM/PD consumati da ogni incantesimo, per Recupera). **PM/PD**: nessun campo, usano `resourcesUsed["reserve:pm"]` con `resourceLeft`/`setResourceUsed` (clamp 0..max), come `currentHp`. **Mantenuti**: nessun campo, sono `activeSpells` ∩ incantesimi con `maintainAction`. Entrambi i campi nuovi vanno dichiarati in `characterSchema.ts` | M |
| test: `derive.test.ts`, `levelUp.test.ts`, `casting.test.ts`, `spells.test.ts` | ✏️ | Aggiungere casi gv10 (non riscrivere i 5e) | M |
| `src/engine/gv10/*.test.ts` | 🆕 | Un test per modulo, con gli esempi della spec | M |

---

## Sprint 3 — UI Build (Preact)

| File | Az. | Cosa | Taglia |
|---|---|---|---|
| `src/ui/build/PointBuyStep.tsx` | 🆕 | Schede per categoria (Talenti, Stili, Discipline, Domini, Benefici, Incantesimi, Slot). Barra PL `spesi/totali`; voce disabilitata con motivo se prerequisito non soddisfatto (`unmet[]`) | L |
| `src/ui/build/ClassStep.tsx` | 🔀 | Lista classi con livello (multiclasse), Livello Totale, Budget PL, PF; niente sottoclasse | M |
| `src/ui/build/BuildTab.tsx` | 🔀 | Piano passi per `gv10`: aggiunge "pointbuy", salta passi non pertinenti (dipende da A4) | M |
| `src/ui/build/LevelUp.tsx` | 🔀 | Riepilogo guadagni (+20 PL, +1 difesa, +1 attacco) e rimando a PointBuyStep | M |
| `src/ui/build/SpellPicker.tsx` | 🔀 | Mago: Libro (1 PL) + Slot (3 PL, contatore ±); Sacerdote: Domini (4 PL) con elenco poteri in anteprima | L |
| `src/ui/build/AbilityScores.tsx` | 🔀 | Rimuovere/nascondere ASI e riferimenti Talenti 5e in gv10 (dipende da A4) | S |
| `src/ui/sheet/DefensesAttacksPanel.tsx` | 🆕 | Allocazione DR/DV/DT e Fisico/Magico/Divino: stepper +/−, "punti liberi", conferma. Usabile anche in Build | M |
| Altri passi (Species, Background, Skills, Equipment, Story) `[?]` | ⏸/🔀 | Equipaggiamento: la CA non usa DES; il resto dipende da A4 | S |

## Sprint 4 — UI Sheet / Play

| File | Az. | Cosa | Taglia |
|---|---|---|---|
| `src/ui/sheet/CoreStats.tsx` | 🔀 | PL, DR/DV/DT, Attacchi, CA, PF, PM/PD; nascondere Proficiency/Dadi vita/Slot | M |
| `src/ui/sheet/SheetHeader.tsx` | 🔀 | "Guerriero 1 / Ladro 2", Livello Totale, PL | S |
| `src/ui/sheet/SpellcastingPanel.tsx` | 🔀 | Libro / Slot / Domini; per incantesimo: **Lancia**, **Recupera** (abilitato solo se `castLedger>0` e non mantenuto), **Mantieni**; badge azione (S/M/m) | L |
| `src/ui/sheet/ClassFeatures.tsx` | 🔀 | Raggruppa per categoria d'acquisto | M |
| `src/ui/play/RoundTracker.tsx` | 🆕 | 3 grandi pulsanti azione (Standard/Movimento/Minore, target tattili per Android), lista mantenuti con conferma a inizio round, "Fine round". Stato persistito (la PWA può venire chiusa dal sistema) | M |
| Tiri rapidi `[?]` | 🔀 | Attacco = d20 + Fisico/Magico/Divino; salvezza = d20 + DR/DV/DT (A3) | M |
| Scheda incantesimo / dettaglio `[?]` | 🔀 | Mostrare Livello, Descrittori, Componenti, Azioni, Area, Bersagli, Durata, Effetto, Recupero | M |
| `src/app/store.ts` | ✏️ | Azioni: `allocateDefense`, `allocateAttack`, `purchase/refund`, `setSpellSlots`, `castSpell`, `recoverSpell`, `setMaintained`, `spendAction`, `endRound`. **Niente `spendPL`**: il budget è derivato | M |
| `src/app/play.ts` | ✏️ | Integrare `round.ts`/`recovery.ts` | M |

## Sprint 5 — Contenuti, editor, stampa, i18n, doc

| File | Az. | Cosa |
|---|---|---|
| `public/packs/homebrewcore.dndpack.json` (o `src/content/…`) | 🆕 | Pack con classi, 2 incantesimi d'esempio, riserve `pm`/`pd`, voci per ogni categoria. **Incluso nel bundle** e seminato al primo avvio per funzionare offline subito; aggiunto al pre-cache PWA |
| `src/homebrew/catalog/*` `[?]` | ✏️ | Form: spell (azione/recupero/mantenimento), class (`hpPerLevel`, `classType`), feat (nuove categorie, prerequisito `classLevel`), modifier (nuovi target) |
| `docs/` + `npm run docs:pack` | ✏️ | Rigenerare la doc del formato; il test che valida gli esempi deve restare verde |
| `locales/it`, `locales/en` | ✏️ | Stringhe UI nuove. Le altre lingue ricadono sull'inglese (come da doc) |
| Stampa scheda/schede incantesimo `[?]` | 🔀 | Campi gv10 |
| `src/content/news.ts` | ✏️ | Voce di changelog |
| `src/storage/` e link/QR condivisione `[?]` | ✏️ minimo | Gestire `system`/versione 7; un link v6 si migra, un v7 su app vecchia viene rifiutato con messaggio chiaro |

## Sprint 6 — QA

- Test E2E manuale su Android installato come PWA: crea personaggio → livella → lancia/recupera/mantieni → chiudi app a metà round → riapri.
- Modalità aereo: primo avvio con pack incluso, nessuna richiesta di rete.
- Migrazione: importa un personaggio 5e salvato prima, verifica che sia intatto.
- Link di condivisione e file di esportazione gv10 → importa su un altro dispositivo.

## Non toccati (⏸)
`vite.config.ts` (solo il glob di pre-cache del pack, se serve), `src/storage/` (salvo versione), `src/import/aurora/`, `src/translate/`, `workers/translate-proxy/`, `data/srd51/`, `scripts/`.

## Rischi principali
1. Raggio d'impatto del proficiency bonus (Sprint 0 lo quantifica).
2. Strictness degli schemi valibot (decide se i campi nuovi richiedono versione formato).
3. Tiri rapidi e schede di stampa: probabili dipendenze nascoste dalla 5e.
4. Persistenza dello stato di round su Android (processo ucciso dal sistema).
