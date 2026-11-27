# HeroQuill → Homebrew Point-Buy d20 — Riassunto e confronto

> Documento 0 di 3. Gli altri: `01_ACTION_PLAN.md` (file per file) e `02_RULES_SPEC.md` (formule, tipi, macchine a stati, pack d'esempio corretto).

## 0. Cosa ho potuto verificare (e cosa no)

| Fonte | Stato |
|---|---|
| `https://heroquill.app/docs/packs/` (formato pack, 37 effetti, tutti gli schemi `data`) | **Letto per intero** → è la base solida di questo piano |
| README del repo (layout cartelle, stack: Vite, Preact + signals, valibot, Biome, Vitest, vite-plugin-pwa) | Letto |
| Contenuto di `src/engine/`, `src/data/`, `src/ui/` su GitHub | **Non accessibile** (robots.txt). Nomi di file/funzioni vengono dai due file caricati e sono marcati `[I]` = inferito, `[?]` = da verificare |
| `CONVERSION_PLAN.md` e `FILES_TODO.md` | Letti. **Sono lo stesso piano** (la TODO è la checklist del piano): non sono due pareri indipendenti |

Prima di scrivere codice: eseguire lo **Sprint 0** di `01_ACTION_PLAN.md` (una decina di `grep` che trasformano ogni `[I]` in `[V]`).

## 1. Verdetto in breve

L'architettura proposta dall'altro piano è ragionevole, ma:

1. **Parte del lavoro è già fatto dal formato pack**: casting a punti con riserve (`slots: "none"` + `reserve` + `pointCost`), `grantSpell` sempre preparato (Domini), effetto `damageReduction` (Armatura magica), `modifier` con target `hpPerLevel`, `uses` con `reserve` (bonus a PM/PD da qualsiasi fonte), pulsante "In effect" sugli incantesimi (≈ Mantenimento). Il piano li reinventa.
2. **Il pack d'esempio dell'altro piano verrebbe rifiutato dall'app** (id non validi, campi obbligatori mancanti, vedi §3).
3. **Alcune regole tue sono state tradotte male** (CA con DES, incantesimi di esempio con livello/costo/scuola sbagliati, hard reset dei personaggi).
4. **Mancano file importanti** (editor homebrew, test della doc, stampa/schede incantesimo, locales, versione dei link di condivisione, riposi, tiri rapidi).

## 2. Cosa concordo con l'altro piano

- Ordine a fasi Dati → Engine → UI Build → UI Play; PWA/IndexedDB intatti.
- `calculateBaseDefenses(character)` come funzione modulare/sostituibile.
- Funzioni pure `calculateAttacks`, `calculateMagicPools`, `calculatePLBudget`.
- Un `PointBuyStep` dedicato e un `RoundTracker` in Play.
- Schema personaggio versionato con migrazione.

## 3. Correzioni all'altro piano (con motivo)

| # | Problema nel piano | Perché è un problema | Correzione |
|---|---|---|---|
| 1 | Pack id `homebrew-core` | Il formato ammette per il pack **solo lettere minuscole e cifre**; regex id: `^[a-z0-9]+:[a-z]+/[a-z0-9]+(-+[a-z0-9]+)*$` | `homebrewcore` (file `homebrewcore.dndpack.json`) |
| 2 | Kind `spell_slot` | Il *kind* nell'id è `[a-z]+` (niente underscore). Inoltre gli slot non sono contenuti, sono **un contatore acquistato** | Nessun kind: `pointBuy.spellSlots: number` |
| 3 | Classi senza `hitDie`, `multiclassing`, `levels` | Sono **obbligatori** nello schema `class`: il pack sarebbe rifiutato | Rendere opzionali (additivo) oppure riempire con valori neutri |
| 4 | `preparation: {type:"prepared"}` senza `levelDivisor`; `limit:"spellLimit"`, `maxLevel:"half"` | `levelDivisor` è obbligatorio; `limit` deve essere una colonna della tabella di classe che non hai; il tetto "half" non l'hai chiesto | Nuovo tipo di preparazione acquistato (§ spec); niente tetti inventati |
| 5 | Dardo incantato: livello 1, `pointCost: 1`; Armatura magica: abjuration, `pointCost: 1` | Nei tuoi esempi Dardo è **livello 2** (scuola Invocazione), Armatura è **livello 1** (Evocazione). Costo PM = livello → `pointCost` va **omesso** (il default è già il livello) | Vedi pack in `02_RULES_SPEC.md`. Mappa: Invocazione = `evocation`, Evocazione = `conjuration` (come nella traduzione italiana D&D; verifica nel tuo locale) |
| 6 | "CA = ✅ Uguale (10 + DES + armatura)" | La tua regola 6 dice **10 + armatura/scudo**, niente DES, non sale col livello | `ac = 10 + armatura + scudo + modifier(ac)` |
| 7 | `hpPerClass` in `customRules.ts` **e** `hpPerLevel` nella classe | Due fonti di verità; e tu hai scritto "vanno inseriti nella classe" | Solo `class.data.hpPerLevel` |
| 8 | Catalogo in `customRules.ts` (TS) | Tu hai indicato `src/data/custom-rules.json` | JSON modificabile a mano + loader TS con validazione valibot |
| 9 | Nuovi effetti `defenseBonus`, `attackBonus`, `magicPoolBonus` | Si ottengono già estendendo `modifier.target` (6 nuovi target) e con `uses {reserve:"pm"}` | Meno superficie nuova, l'editor homebrew funziona quasi gratis |
| 10 | `magicPools` e `maintainedEffects` dentro `Character` | Sono stato di gioco, non build: gonfiano il personaggio salvato/condiviso | Vanno nel **PlayState** |
| 11 | Migrazione v6→v7 con "hard reset" di `asi/feats/spells` | Cancella i personaggi esistenti dal telefono dell'utente | Migrazione additiva: `system: "5e"` ai vecchi, `"gv10"` ai nuovi (§4-A) |
| 12 | Rimuovere `spellcasting` da `ClassData` | Il casting a punti esiste già (`slots:"none"` + `reserve`) | Tenerlo, aggiungere solo `preparation.type = "purchased"` |
| 13 | `DefenseKind` → `dr/dv/dt` in `defenses.ts` `[?]` | Probabile collisione con resistenze/immunità/vulnerabilità (`defense.kind`). Inoltre "DR" in D&D = *damage reduction*, e l'effetto si chiama `damageReduction` | Chiavi interne `reflex/will/fortitude`; "DR/DV/DT" solo etichette di locale |
| 14 | `recoverMagic(play, pool, actionCost)` | Il Recupero è **per incantesimo** (es. Dardo: minore), non per pool | Registro per incantesimo (§ spec, macchina a stati) |
| 15 | "Se un pack ha campi nuovi, i vecchi li ignorano" | Non verificato: la doc dice che ogni campo `data` deve esistere per il kind e che un pack che non passa è rifiutato | Controllare in `schema.ts` se si usa `object` / `strictObject` / `looseObject` |
| 16 | Test riscritti all'ultimo sprint | Rischio regressioni invisibili per 4 sprint | Test-first sulle funzioni pure (esempi numerici in `02_RULES_SPEC.md`) |

### Omissioni dell'altro piano
`src/homebrew/catalog/` (editor homebrew + generatore doc `npm run docs:pack`, che ha un test), schede/stampa e schede incantesimo (il tuo formato "Livello / Descrittori / Componenti / Azioni / Area / Bersagli / Durata / Effetto / Recupero" va mostrato), `locales/` (5 lingue), `src/storage/` e link/QR di condivisione (versione schema), logica dei riposi e dadi vita, tiri rapidi (usano proficiency), `news.ts` (changelog), pre-cache PWA del pack incluso.

## 4. Decisioni architetturali raccomandate

**A. Modalità, non sostituzione `[V]`.** Aggiungere `character.system?: "gv10"` (assente = 5e), lasciando `ruleset: "srd51"` per i vocaboli, e far diramare `deriveSheet`. Verificato: `ruleset` fa da prefisso degli id di abilità/scuole/condizioni in ~25 punti, quindi non si tocca. Pro: i test 5e restano verdi come rete di sicurezza, nessun personaggio perso, il pack SRD continua a funzionare. Contro: due rami nel motore (isolati in `src/engine/gv10/`). Se vuoi davvero eliminare la 5e, si fa **dopo**, a rami già coperti da test.

**B. Riusare `feat` con `category` per Talenti, Stili, Discipline, Domini, Benefici.** Il costo PL è `catalogo[category].cost`. Niente nuovi *kind*, niente toccare loader/editor/id-regex. (Alternativa: kind dedicati `style`, `discipline`, `domain`, `benefit` — più pulita semanticamente ma tocca più file.)

**C. Prerequisiti come estensione di `data.prerequisites`** (già presente su feat/option/feature): aggiungere `{type:"classLevel", classType|class, level}`; per i `spell` aggiungere lo stesso campo. `{type:"level"}` copre il Livello Totale.

**D. `spent` derivato, mai memorizzato.** Si salvano solo le selezioni (`purchases`, `spellSlots`); `calculatePLBudget` somma i costi. Niente disallineamenti.

**E. Pool PM/PD = riserve esistenti** (`reserve` entries `pm`, `pd`). L'engine aggiunge la base `10 + L(L+1)`; i bonus da talenti arrivano da `uses {reserve}`. Il lancio a punti funziona già.

**F. Mantenimento = il pulsante "In effect" esistente + un obbligo d'azione per round.** Non serve un secondo sistema di effetti attivi.

## 5. Assunzioni che ho fatto (corrette)

| ID | Assunzione (default usato nel piano) | Impatto se falsa |
|---|---|---|
| A1 | **PM = 10 + L(L+1)** (L = livello Mago): dal tuo esempio liv 3 = 10+2+4+6 = 22. Quindi 12, 16, 22, 30, 40… e **430 a liv 20**. | Bilanciamento |
| A2 | Senza livelli Mago, PM = 0 (non 10). | Derive |
| A3 | DR/DV/DT sono **difese** (partono da 0) usabili come `d20 + valore` nei tiri rapidi. | Quick rolls |
| A4 | Le caratteristiche (FOR, DES…) **non entrano** in CA/difese/attacchi. Esistono ancora, per abilità/prove. | Interi step UI (AbilityScores, Skills) |
| A5 | **Recupera** = spendi l'azione di Recupero dell'incantesimo per poter rilanciare *quell'incantesimo* in un momento successivo, anche nello stesso round. | Macchina a stati |
| A6 | **Mantenere** = spendi l'azione di mantenimento ogni round; se non la paghi l'effetto termina | Round |
| A7 | Riposo lungo ricarica PM/PD al massimo (`recharge: long`). Riposo breve ricarica 1/4 dei PF e 1/4 della "Soglia Magica"/"Soglia Divina" ( il pool dei PM/PD). | Resource/rest |
| A8 | Slot Mago = tetto al numero di incantesimi preparati (per livello d'incantesimo); gli incantesimi caricati/studiati nello slot si cambiano spendendo 5 minuti per livello di potere (incantesimo di 4° livello = 20 minuti). Il tempo e' tempo di gioco, possiamo anche non tracciarlo. | SpellPicker |
| A9 | Le azioni (standard→movimento/minore) possono essere convertite  std > mov > min , quindi potresti avere 3 minori | RoundTracker |
| A10 | In Build i PL si possono rimborsare liberamente; in Play sono bloccati salvo "Free edit" | UX |
| A11 | Il livello minimo è **per voce** (`prerequisites` nella voce), il catalogo dà solo costo e *classType* | Schema |
| A12 | Multiclasse senza prerequisiti; nessun tetto al livello d'incantesimo | Multiclass |

## 6. Prossimo passo suggerito
1. Rispondi/correggi la tabella §5 (specialmente A1, A3, A4). FATTO !
2. Esegui Sprint 0 (grep di verifica) e incollami l'output: aggiorno i `[I]` → `[V]` e affino i file toccati.
3. Sprint 1–2 in TDD usando gli esempi numerici di `02_RULES_SPEC.md`.
