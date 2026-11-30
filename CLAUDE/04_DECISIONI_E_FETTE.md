# Decisioni confermate e piano a fette (gv10)

> **Stato:** le fette 1–5 sono implementate nella patch `heroquill-gv10-patch.zip` (vedi `APPLY.md`). Questo file resta il riferimento delle regole.

Questo file **sostituisce** la sezione "Round / Lancio / Recupero / Mantenimento" di `02_RULES_SPEC.md` e l'ordine degli sprint di `01_ACTION_PLAN.md`. Le assunzioni A1–A12 sono quelle corrette da te in `CLAUDE/00_SUMMARY.md` §5; le risposte più recenti prevalgono.

## 1. Registro delle regole confermate

| ID | Regola | Fonte |
|---|---|---|
| R1 | PM/PD = `10 + L(L+1)` (L = livello Mago/Sacerdote); 0 senza livelli. Liv 20 = 430 | A1, A2 |
| R2 | DR/DV/DT sono difese, partono da 0, usate come `d20 + valore` nei tiri rapidi | A3 |
| R3 | Le caratteristiche **esistono ancora** (abilità e prove) ma non entrano in CA, difese, attacchi | A4 |
| R4 | **Ogni lancio costa PM/PD** (pari al livello) e quei punti **non tornano con "Recupera"**: tornano con i riposi. **Recupera non tocca i punti: restituisce la possibilità di rilanciare l'incantesimo.** Dopo il lancio l'incantesimo resta "da recuperare" finché non si spende la sua azione di recupero. Si può fare anche nello stesso round e **anche su un incantesimo che si sta mantenendo** | risposta 5, 6 |
| R5 | **Mantenimento**: si paga **dal round successivo** al lancio; nel round del lancio non costa nulla | risposta 2 |
| R6 | **Un'azione = un mantenimento.** Il talento del Mago che aggira la regola si modella dopo, come effetto | risposta 3 |
| R6b | **A inizio round il giocatore può sempre decidere di non pagare un mantenimento**: l'azione resta libera. Quale decade lo sceglie lui, non è automatico né "il più vecchio" | risposta 5, 6 |
| R7 | **Conversione azioni**: standard › movimento › minore. Un'azione di rango superiore può pagarne una di rango inferiore ("3 minori" possibili) | risposta 4, A9 |
| R8 | Riposo lungo: tutto al massimo. **Riposo breve: +¼ dei PF e +¼ del pool PM/PD (A7); gli incantesimi "da recuperare" tornano disponibili tutti, tranne quelli con recupero `giorno`**, che tornano solo col riposo lungo | A7, risposta 6 |
| R9 | Gli incantesimi nello slot si cambiano con 5 minuti per livello d'incantesimo (tempo di gioco, non tracciato) | A8 |
| R10 | In Build i PL si rimborsano liberamente; in Play sono bloccati salvo "Free edit" | A10 |
| R11 | Il livello minimo è per voce nel pack; il catalogo dà costo e `classType` | A11 |
| R12 | Multiclasse senza prerequisiti, nessun tetto al livello d'incantesimo | A12 |
| R13 | **Gli slot hanno un livello.** Uno slot di livello N contiene un incantesimo di livello ≤ N (uno slot di 2° prende livello 1 o 2, non 3). Il numero di slot per livello **non può crescere** salendo di livello: 3/2/1 e 3/2/2 sì, 3/1/2 no. **Un Mago di livello L può avere slot di livello da 1 a L** (Mago 4 → 1/2/3/4), senza tabelle di progressione. Gli slot servono a preparare; il lancio costa PM, non consuma lo slot | risposta 5, 6 |

### Assunzioni che metto come default (correggimi se sbagliate)
- **Slot e PL:** ogni slot costa 3 PL a qualunque livello.
- **Recupero `giorno`:** il campo "Recupero" di un incantesimo vale `standard | move | minor | day`. Un incantesimo `day` non si recupera con un'azione: torna disponibile solo col riposo lungo.
- **Rilancio di un incantesimo ancora mantenuto:** il nuovo lancio **sostituisce** l'effetto attivo (resta una sola voce in `activeSpells`, un solo mantenimento). Da verificare alla Fetta 5 se invece possono coesistere più istanze.
- **Livello massimo degli incantesimi:** gli incantesimi arrivano al livello 9 (limite del catalogo), quindi anche gli slot; per il Mago è `min(9, livello di classe)`.
- **Riposo breve:** ¼ arrotondato per difetto, minimo 1 se manca qualcosa. Lo leggo come "+¼ ai PF e al pool, e tornano disponibili gli incantesimi da recuperare non `day`". Se intendevi che il riposo breve ripristina **tutto** il pool, è una costante da cambiare.

## 2. Macchina a stati aggiornata

### Azioni
Tre caselle `standard`, `move`, `minor`, ciascuna `free | spent | reserved`.
`payAction(needed)`: usa la casella **libera di rango minimo ≥ needed**. `minor`: minor, poi move, poi standard; `move`: move, poi standard; `standard`: solo standard. Se non c'è, fallisce; restituisce la casella usata (la UI la mostra).

### Stato salvato (in `PlayState`, tutti opzionali, da dichiarare anche in `characterSchema.ts`)
- `actions?: Partial<Record<ActionType, "spent" | "reserved">>` (assente = libera)
- `toRecover?: string[]`: incantesimi lanciati e non ancora recuperati (**sostituisce** `castLedger`), inclusi quelli `day`
- I **mantenuti non si salvano**: sono `activeSpells` ∩ incantesimi con `maintainAction`
- PM/PD correnti: nessun campo, `resourcesUsed["reserve:pm"]` come i PF

### Operazioni (funzioni pure su `PlayState`)
1. **`cast(spell)`**: rifiuta se l'incantesimo è in `toRecover`; `payAction(castAction)`; spende `pointCost ?? livello` dal pool (`payCast`); aggiunge a `toRecover`; se ha `maintainAction` lo attiva (`activeSpells`, **sostituendo** un'eventuale istanza già attiva). **Non riserva nulla** (R5).
2. **`startRound()`**: azzera le caselle e propone i mantenuti con la scelta **sempre disponibile** (R6b). Per default li tiene tutti e, se sono pagabili, li riserva; se non lo sono, il round non prosegue finché il giocatore non sceglie un insieme pagabile.
3. **`confirmMaintenance(keep[])`**: valida che l'insieme scelto sia pagabile (regola sotto), riserva le caselle, spegne gli altri (`setSpellActive(false)`; restano in `toRecover`). **Ogni mantenimento non pagato lascia la sua azione libera.**
4. **`dropMaintenance(spell)`**: vale anche a round iniziato: l'effetto termina e la casella riservata torna libera.
5. **`recover(spell)`**: richiede lo spell in `toRecover` e `recovery` ≠ `day`; `payAction(recoveryAction)`; lo toglie da `toRecover`. **Nessun cambio ai PM. Si può fare anche se l'incantesimo è mantenuto.**
6. **`shortRest`**: R8: azzera `toRecover` tranne gli incantesimi `day`. **`longRest`**: azzera tutto.
7. **`advanceRound`** esistente non si modifica: `startRound` lo avvolge per i `rounds` delle condizioni.

**Pagabilità di un insieme di mantenimenti** (con la conversione): ordina i bisogni (rango: minor 1, move 2, standard 3) e verifica che `#bisogni ≥ 3` ≤ 1, `#bisogni ≥ 2` ≤ 2, totale ≤ 3. L'assegnazione dà a ogni bisogno, dal più alto, la casella libera più bassa sufficiente, per lasciare libere le azioni migliori.

### Esempi per i test
- **Dardo incantato** (liv 2, standard, recupero minore), pool 22: cast → 20, `toRecover = [dardo]`, standard spesa; un secondo cast è **rifiutato**; `recover` (minore) → `toRecover = []`, pool ancora 20; nuovo cast → 18.
- **Armatura magica** (liv 1, standard, mantieni minore, recupero standard): round 1 cast → pool 21, minore libera; `startRound` → minore `reserved`; `dropMaintenance` → effetto spento e minore **libera**; `recover` con standard → rilanciabile; nuovo cast → 20.
- **Recupero su mantenuto:** Armatura attiva e mantenuta, `recover` con standard → permesso; il rilancio sostituisce l'effetto (una sola voce in `activeSpells`).
- **Rinuncia a inizio round:** 2 mantenuti, 3 azioni; il giocatore ne lascia cadere uno → quella casella è libera e si può spendere.
- **Conversione:** minore già spesa e un mantenimento minore da pagare → usa la casella movimento.
- **Due mantenuti minore** con 3 azioni libere → consumano 2 caselle.
- **Più mantenuti che azioni** (4 bisogni, 3 caselle) → `startRound` chiede la scelta; `confirmMaintenance` con 4 incantesimi viene rifiutata, con 3 passa.
- **Riposo breve:** `toRecover = [dardo, fulmine(day)]` → dopo `shortRest` resta `[fulmine]`; dopo `longRest` è vuota.

## 3. Slot per livello (R13)

- **Dati:** `pointBuy.spellSlots: number[]` (indice 0 = slot di livello 1, al massimo 9 livelli). Costo `3 PL × somma`.
- **Livelli disponibili:** uno slot di livello N si può comprare solo se livello Mago ≥ N (e N ≤ 9). Nessuna tabella di progressione.
- **Profilo valido:** `s[i+1] ≤ s[i]` per ogni i (3/2/1 ok, 3/2/2 ok, 3/1/2 no). `isValidSlotProfile()` in `customRules.ts`.
- **Preparazione valida:** ordina i livelli degli incantesimi preparati e quelli degli slot in ordine decrescente: il k-esimo incantesimo deve avere livello ≤ il k-esimo slot, e gli incantesimi non possono superare gli slot. `canPrepare(spellLevels, slotProfile)`.
- **`spells.ts`:** il tetto dei preparati è il numero totale di slot; l'impossibilità di assegnare è il warning `spellSlotLevel`. `highestSpellLevel` per la preparazione `purchased` vale `min(9, livello di classe)`.
- **Non serve migrazione:** nessun personaggio gv10 esiste ancora, quindi cambio il tipo da `number` a `number[]` già nella Fetta 1.

## 4. Piano a fette (al posto degli sprint a strati)

Regola di accettazione per **ogni** fetta: (1) `npm test` completo, (2) `npm run lint`, (3) almeno un test su `deriveSheet` o sulle operazioni `PlayState` partendo da un personaggio reale, (4) `npm run docs:pack` se lo schema cambia.

| Fetta | Risultato visibile | File principali |
|---|---|---|
| **1. Esiste** | Creo un personaggio gv10, scelgo Mago da un pack minimo, la scheda mostra livello, PL, PF, CA, PM/PD giusti e nessun warning 5e | vedi sotto |
| **2. Difese e attacchi** | Alloco i punti gratuiti (senza deadlock), la scheda mostra DR/DV/DT e Fisico/Magico/Divino | `deriveSheet` overlay, `DefensesAttacksPanel` montato in `SheetTabs`, tiri rapidi |
| **3. Acquisti reali** | Compro talenti, stili, discipline, domini, benefici dal pack: finiscono in `feats` e i loro effetti contano; PL derivati dalle voci | schema (categorie feat, prerequisiti), `PointBuyStep` riscritto, `calculatePLSpent` da voci |
| **4. Incantesimi** | Libro (1 PL), slot per livello (3 PL, livello ≤ livello Mago) con profilo valido, preparazione, Domini con poteri sempre preparati | `spells.ts`, `SpellPicker`, schema spell, `isValidSlotProfile`/`canPrepare` |
| **5. Round** | Tracker a 3 azioni, Lancia/Recupera/Mantieni con scelta di chi decade, riposi | `engine/play.ts`, `casting.ts`, `RoundTracker`, `SpellcastingPanel` |

### Fetta 1 in dettaglio
1. **Pack minimo** `packs/homebrewcore.dndpack.json` (id `homebrewcore`): 4 classi con `hpPerLevel` e `classType` (`hitDie` nominale perché resta obbligatorio), `reserve/pm` e `reserve/pd`, Mago con `slots: "none"`, `reserve: "pm"` e preparazione `purchased`.
2. **Creazione:** `createCharacter(ruleset, system?)` crea `system: "gv10"` e un `pointBuy` vuoto (`spellSlots: number[]`); `chooseRules(c, ruleset, system?)`; `setRules` in `store.ts`; terza scelta nello step regole (`RulesStep.tsx`, `BuildTab.tsx:301-314`); `CharacterBar.tsx` e chiavi `edition.gv10.*` nei 5 locales.
3. **Selettori:** `inSystem()` in `rulesets.ts`, usata dove si elencano classi e voci (`ClassStep`, `levelUp.ts`, `choices.ts`).
4. **`deriveSheet` come overlay:** `hitPoints.max` da `calculateBaseHP`, CA senza DES, un blocco `sheet.gv10` (livello totale, budget, spesi), pool PM/PD come risorse; silenziare i 12 warning 5e (`asiInvalid`, `multiclassPrerequisite`, `featPrerequisite`…) per i gv10. Prima di scrivere leggo `equipment.ts` per la CA.
5. **Migrazione:** `6: (doc) => doc` (nessun `pointBuy` ai personaggi 5e); `v.picklist` per le categorie.
6. **Pulizia mirata:** togliere `KeyNumbersGv10` (calcoli sbagliati) e sostituirlo con i dati di `sheet.gv10`; helper unico `emptyPointBuy()`.
7. **Test:** `derive.gv10.test.ts` con Guerriero 1 / Ladro 2 → livello 3, budget 60, PF 27, nessun warning 5e; Mago 3 → PM 22; un personaggio v6 si apre identico; un file con categoria sconosciuta viene rifiutato senza crash.
