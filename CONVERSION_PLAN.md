# HeroQuill → Homebrew Point-Buy d20: Piano di Conversione (basato su CLAUDE/)

> **Principio guida**: Modalità additiva (`character.system: "5e" | "pb20"`), ramo `if (system === "pb20")` in `deriveSheet`. La logica 5e resta intatta come rete di sicurezza. Tutto il nuovo codice pb20 vive in `src/engine/pb20/`.

---

## Sprint 0 — Verifica (già fatto nel build)

| # | Fatto verificato | Conseguenza |
|---|-----------------|-------------|
| 1 | `schema.ts` usa solo `v.object` (nessun `strictObject`) | Chiavi sconosciute **scartate in silenzio**. Ogni campo nuovo va dichiarato nello schema |
| 2 | `DefenseKind` = resistenze/immunità/vulnerabilità | **Non rinominare**. Chiavi interne difese: `reflex`/`will`/`fortitude` |
| 3 | `proficiency` in ~80 file | Si **nasconde** in pb20, non si elimina |
| 4 | `hitDie` in 10 punti | Lasciarlo obbligatorio; mostrare `hpPerLevel` al posto di `d{hitDie}` quando `classType === "pb20"` |
| 5 | `PlayState` in `engine/character.ts`, operazioni in `engine/play.ts` | Nuove funzioni pb20 in `engine/pb20/`, agganciate a `engine/play.ts` |
| 6 | `engine/play.ts` ha `advanceRound`, `setSpellActive`, `longRest` | Mantenimento = estende questi, non sostituisce |
| 7 | `casting.ts` ha `payCast`/`refundCast` + opzioni a riserva | Recupero = `refundCast` mirato per incantesimo |
| 8 | Riserve sommate da `uses.ts` | Verificare tetto max (PM liv 20 = 430) |
| 9 | Migrazioni in `characterSchema.ts` a mappa per versione | v6→v7 additiva: `system: "5e"`, `pointBuy` vuoto |
| 10 | `storage/` serializza personaggi | Verificare `share`, `bundle`, `transfer`, `drive` |

---

## Sprint 1 — Fondazioni Dati (additivo, test 5e ancora verdi)

| File | Azione | Cosa fare | Note implementazione |
|------|--------|-----------|---------------------|
| `src/data/custom-rules.json` | 🆕 | Catalogo PL, base PF, parametri pool, azioni (da `02_RULES_SPEC.md` §4) | JSON modificabile a mano + loader TS con valibot |
| `src/data/customRules.ts` | 🆕 | Import JSON + schema valibot + accessor tipizzati (`costOf`, `poolParams`) | Validato in test; **niente hardcode** |
| `src/data/schema.ts` | ✏️ | 1. `spell.data`: `castAction`, `recoveryAction`, `maintainAction?` (enum `standard\|move\|minor`)<br>2. `feat.data.category`: aggiungere `race`, `class`, `style`, `discipline`, `domain`, `benefit`<br>3. `prerequisites`: nuovo membro `{type:"classLevel", classType?, class?, level}` anche in `spell.data`<br>4. `modifier.target`: `defReflex`, `defWill`, `defFortitude`, `attackPhysical`, `attackMagical`, `attackDivine`<br>**Nessun nuovo kind** | Campi opzionali per compatibilità 5e; etichette UI nei locale |
| `src/data/progression.ts` | ✏️ | `ClassData`: `hpPerLevel?`, `classType?` (`warrior\|rogue\|mage\|priest\|custom`); opzionali `hitDie`, `multiclassing`, `levels` (default `[]`); `preparation` nuovo tipo `{type:"purchased", mode:"book"\|"domains"}`; mantenere `spellcasting` con `slots:"none"` + `reserve` | `hitDie` resta required nello schema; UI mostra `hpPerLevel` per pb20 |
| `src/engine/character.ts` | ✏️ | `system: "5e"\|"pb20"`; `pointBuy: { defense:{reflex,will,fortitude}, attack:{physical,magical,divine}, purchases: {category, entry}[], spellSlots }`. **Non** pool/mantenuti (vanno in PlayState) | Campi opzionali per non rompere 5e |
| `src/engine/characterSchema.ts` | ✏️ | Valibot nuovi campi; migrazione v6→v7 **additiva** (`system:"5e"`, `pointBuy` vuoto); nuovi personaggi = `pb20` | Bump `CHARACTER_SCHEMA_VERSION` a 7 |
| `src/engine/characterSchema.test.ts` | ✏️ | Test migrazione: v6 reale → v7 identico nei calcoli 5e | Fixture da aggiornare |

**Uscita Sprint 1**: `npm test` passa (test 5e verdi).

---

## Sprint 2 — Engine pb20 (TDD: test prima con esempi `02_RULES_SPEC.md` §2)

| File | Azione | Cosa |
|------|--------|------|
| `src/engine/pb20/budget.ts` | 🆕 | `getTotalLevel`, `getClassLevel`, `calculatePLBudget` → `{total, spent, remaining}`, `freePoints` |
| `src/engine/pb20/prereq.ts` | 🆕 | `checkPrerequisites(character, entry)` → `{ok, unmet[]}` (livello totale / classe per `classType` o `class`) |
| `src/engine/pb20/combat.ts` | 🆕 | `calculateBaseDefenses` (stub = punti allocati), `calculateDefenses` (base + `modifier`), `calculateAttacks`, `calculateAC` (10 + armatura + scudo, **senza DES**) |
| `src/engine/pb20/pools.ts` | 🆕 | `calculateMagicPools` (PM/PD = base + step·L(L+1)/2 + `uses{reserve}`) |
| `src/engine/pb20/hp.ts` | 🆕 | `calculateHP` = base + Σ(livello·`hpPerLevel`) + `modifier(hp/hpPerLevel)` |
| `src/engine/pb20/round.ts` | 🆕 | `startRound`, `spendAction`, `confirmMaintenance`, `endRound` (macchina a stati §5 spec) |
| `src/engine/pb20/recovery.ts` | 🆕 | Registro per incantesimo: `castLedger`, `recover(spellId)`, `canRecover` |
| `src/engine/derive.ts` | 🔀 | Ramo pb20 che compone moduli sopra; nasconde proficiency/dadi vita/slot; `SpellcastingResult` esteso con `castAction/recoveryAction/maintainAction` |
| `src/engine/multiclass.ts` | ✏️ | Export `getTotalLevel`/`getClassLevel` per riuso pb20. **Non** rimuovere `MULTICLASS_SLOTS` |
| `src/engine/resources.ts` | 🔀 | PM/PD come riserve: max da modulo `pools`; `recharge: long` |
| `src/engine/casting.ts` | 🔀 | Verificare lancio a riserva; aggiungere: controllo azione libera, scrittura `castLedger`, attivazione "In effect" + registrazione mantenimento |
| `src/engine/spells.ts` | 🔀 | Mago: `known` = libro acquistato, `prepared` ≤ `spellSlots`; Sacerdote: `grantSpell` dai Domini acquistati |
| `src/engine/levelUp.ts` | 🔀 | `previewLevelUp`: +20 PL, +1 difesa, +1 attacco, voci sbloccate; `applyLevelUp` aggiorna solo livello |
| `src/engine/defenses.ts` | ✏️ | Esporre `damageReduction` attivi accanto a resistenze |
| `engine/play.ts` + `engine/character.ts` | ✏️ | `PlayState`: `round`, `castLedger`, `maintained[]`. PM/PD **non** campi nuovi: max derivato (`reserve:pm`/`pd` in `sheet.resources`), corrente = max − speso via `resourceLeft`/`setResourceUsed` |
| Test esistenti | ✏️ | Aggiungere casi pb20 (non riscrivere 5e) |
| `src/engine/pb20/*.test.ts` | 🆕 | Un test per modulo con esempi spec |

---

## Sprint 3 — UI Build (Preact)

| File | Cosa |
|------|------|
| `src/ui/build/PointBuyStep.tsx` | 🆕 Schede categoria (Talenti, Stili, Discipline, Domini, Benefici, Incantesimi, Slot). Barra PL `spesi/totali`; voce disabilitata con motivo `unmet[]` |
| `src/ui/build/ClassStep.tsx` | 🔀 Lista classi + livello, Livello Totale, Budget PL, PF; niente sottoclasse |
| `src/ui/build/BuildTab.tsx` | 🔀 Piano passi pb20: aggiunge "pointbuy", salta passi non pertinenti |
| `src/ui/build/LevelUp.tsx` | 🔀 Riepilogo guadagni (+20 PL, +1 difesa, +1 attacco) → rimanda a PointBuyStep |
| `src/ui/build/SpellPicker.tsx` | 🔀 Mago: Libro (1 PL) + Slot (3 PL, contatore ±); Sacerdote: Domini (4 PL) con anteprima poteri |
| `src/ui/build/AbilityScores.tsx` | 🔀 Nascondere ASI/Talenti 5e in pb20 |
| `src/ui/sheet/DefensesAttacksPanel.tsx` | 🆕 Allocazione DR/DV/DT e Fisico/Magico/Divino: stepper ±, "punti liberi", conferma |

---

## Sprint 4 — UI Sheet / Play

| File | Cosa |
|------|------|
| `src/ui/sheet/CoreStats.tsx` | 🔀 PL, DR/DV/DT, Attacchi, CA, PF, PM/PD; nascondere Proficiency/Dadi vita/Slot |
| `src/ui/sheet/SheetHeader.tsx` | 🔀 "Guerriero 1 / Ladro 2", Livello Totale, PL |
| `src/ui/sheet/SpellcastingPanel.tsx` | 🔀 Libro / Slot / Domini; per incantesimo: **Lancia**, **Recupera** (se `castLedger>0` e non mantenuto), **Mantieni**; badge azione (S/M/m) |
| `src/ui/sheet/ClassFeatures.tsx` | 🔀 Raggruppa per categoria d'acquisto |
| `src/ui/play/RoundTracker.tsx` | 🆕 3 pulsanti azione (Standard/Movimento/Minore, target tattili Android), lista mantenuti con conferma inizio round, "Fine round". Stato persistito (PWA chiusa dal sistema) |
| Tiri rapidi | 🔀 Attacco = d20 + Fisico/Magico/Divino; Salvezza = d20 + DR/DV/DT |
| Scheda incantesimo | 🔀 Livello, Descrittori, Componenti, Azioni, Area, Bersagli, Durata, Effetto, Recupero |
| `src/app/store.ts` | ✏️ Azioni: `allocateDefense`, `allocateAttack`, `purchase/refund`, `setSpellSlots`, `castSpell`, `recoverSpell`, `setMaintained`, `spendAction`, `endRound`. **Niente `spendPL`**: budget derivato |
| `src/app/play.ts` | ✏️ Integrare `round.ts`/`recovery.ts` |

---

## Sprint 5 — Contenuti, Editor, Stampa, i18n, Doc

| File | Cosa |
|------|------|
| `public/packs/homebrewcore.dndpack.json` | 🆕 Pack con 4 classi, riserve `pm`/`pd`, 2 spell esempio, voci per categoria. Incluso nel bundle + pre-cache PWA |
| `src/homebrew/catalog/*` | ✏️ Form: spell (`castAction`/`recoveryAction`/`maintainAction`), class (`hpPerLevel`, `classType`), feat (nuove categorie, prereq `classLevel`), modifier (nuovi target) |
| `docs/` + `npm run docs:pack` | ✏️ Rigenerare doc; test esempi verde |
| `locales/it`, `locales/en` | ✏️ Stringhe UI nuove (altre lingue → inglese) |
| Stampa scheda/incantesimi | 🔀 Campi pb20 |
| `src/content/news.ts` | ✏️ Changelog |
| `src/storage/` + link/QR | ✏️ Gestire `system`/v7; v6→migra, v7 su app vecchia = messaggio chiaro |

---

## Sprint 6 — QA

- E2E Android PWA: crea → livella → lancia/recupera/mantieni → chiudi app a metà round → riapri
- Modalità aereo: primo avvio con pack incluso, zero rete
- Migrazione: importa 5e salvato prima → intatto
- Condivisione: link/file pb20 → importa su altro dispositivo

---

## Decisioni Architetturali Chiave (per memoria futura)

| Decisione | Motivo |
|-----------|--------|
| **Modalità additiva (`system` field)** | Test 5e restano verdi = rete sicurezza; nessun personaggio perso; pack SRD funziona |
| **Riusa `feat` con `category`** | Niente nuovi kind → niente toccare loader/editor/id-regex; editor homebrew funziona gratis |
| **Estendi `modifier.target` (6 nuovi)** | Meno superficie nuova; `defReflex`/`defWill`/`defFortitude`, `attackPhysical`/`attackMagical`/`attackDivine` |
| **`custom-rules.json` + loader TS** | Modificabile a mano; valibot valida al build; no hardcode |
| **Pack id `homebrewcore`** | Formato richiede solo lowercase+cifre (`^[a-z0-9]+$`) |
| **CA = 10 + armatura + scudo (no DES)** | Regola 6: "CA non sale col livello, non usa DES" |
| **PF solo `class.data.hpPerLevel`** | Una source of truth; evita disallineamenti `customRules` vs classe |
| **Migrazione v6→v7 additiva** | `system: "5e"` ai vecchi, `"pb20"` ai nuovi; nessun hard reset |
| **PM/PD in PlayState, non Character** | Stato di gioco, non build; evita gonfiare salvataggio/condivisione |
| **Recupero per incantesimo (`castLedger`)** | Spec: "Recupera = spendi azione per riavere PM di *quell'incantesimo*" |
| **Mantenimento = "In effect" + azione/round** | Usa `setSpellActive` + `advanceRound` esistenti |
| **Prerequisiti in `data.prerequisites`** | Già presente su feat/option/feature; estendi con `{type:"classLevel"}` |
| **`hitDie` obbligatorio, UI mostra `hpPerLevel`** | Protegge 10 punti d'uso; basso rischio |
| **TDD Sprint 2** | Regressioni invisibili evitate; esempi numerici in spec come test oracle |

---

## Assunzioni (da `00_SUMMARY.md` §5 — correggere se sbagliate)

| ID | Assunzione | Impatto se falsa |
|----|------------|------------------|
| A1 | PM = 10 + L(L+1) (liv 3 = 22, liv 20 = 430) | Bilanciamento |
| A2 | Senza livelli Mago, PM = 0 | Derive |
| A3 | DR/DV/DT = bonus (partono da 0) per tiri rapidi `d20 + valore` | Quick rolls |
| A4 | Caratteristiche **non** entrano in CA/difese/attacchi | Interi step UI (AbilityScores, Skills) |
| A5 | Recupera = spendi azione recupero incantesimo per riavere PM consumati; 1 volta/lancio; non mentre mantenuto | Macchina stati |
| A6 | Mantenere = spendi azione mantenimento ogni round; se non paghi → effetto termina | Round |
| A7 | Riposo lungo ricarica PM/PD al max (`recharge: long`) | Resource/rest |
| A8 | Slot Mago = tetto incantesimi preparati (non per livello); si cambiano a riposo lungo | SpellPicker |
| A9 | Nessuna conversione azioni (standard→movimento/minore) | RoundTracker |
| A10 | In Build PL rimborsabili liberamente; in Play bloccati salvo "Free edit" | UX |
| A11 | Livello minimo **per voce** (`prerequisites`); catalogo = solo costo + `classType` | Schema |
| A12 | Multiclasse senza prerequisiti; nessun tetto livello incantesimo | Multiclass |