# File da Creare/Modificare — Checklist Operativa (basato su CLAUDE/)

## 🆕 NUOVI FILE

### Sprint 1: Dati
- [ ] `src/data/custom-rules.json` — Catalogo PL, base PF, parametri pool, azioni (da spec §4)
- [ ] `src/data/customRules.ts` — Loader JSON + schema valibot + accessor (`costOf`, `poolParams`)

### Sprint 2: Engine pb20 (in `src/engine/pb20/`)
- [ ] `src/engine/pb20/budget.ts` — `getTotalLevel`, `getClassLevel`, `calculatePLBudget`, `freePoints`
- [ ] `src/engine/pb20/prereq.ts` — `checkPrerequisites(character, entry)` → `{ok, unmet[]}`
- [ ] `src/engine/pb20/combat.ts` — `calculateBaseDefenses`, `calculateDefenses`, `calculateAttacks`, `calculateAC` (no DES)
- [ ] `src/engine/pb20/pools.ts` — `calculateMagicPools` (PM/PD = base + step·L(L+1)/2 + `uses{reserve}`)
- [ ] `src/engine/pb20/hp.ts` — `calculateHP` = base + Σ(livello·`hpPerLevel`) + modifier
- [ ] `src/engine/pb20/round.ts` — `startRound`, `spendAction`, `confirmMaintenance`, `endRound`
- [ ] `src/engine/pb20/recovery.ts` — `castLedger`, `recover(spellId)`, `canRecover`
- [ ] `src/engine/pb20/*.test.ts` — Un test per modulo con esempi spec

### Sprint 3: UI Build
- [ ] `src/ui/build/PointBuyStep.tsx` — Schede categoria, barra PL, prerequisiti `unmet[]`
- [ ] `src/ui/sheet/DefensesAttacksPanel.tsx` — Allocazione DR/DV/DT + Fisico/Magico/Divino (stepper ±)

### Sprint 4: UI Play
- [ ] `src/ui/play/RoundTracker.tsx` — 3 pulsanti azione (S/M/m), lista mantenuti, conferma round, stato persistito
- [ ] `src/ui/sheet/SpellcastingPanel.tsx` — Rifatto per pb20 (Libro/Slot/Domini, Lancia/Recupera/Mantieni)

### Sprint 5: Contenuti
- [ ] `public/packs/homebrewcore.dndpack.json` — Pack valido (id `homebrewcore`, 4 classi, riserve, spell esempio)

---

## 🔧 FILE ESISTENTI DA MODIFICARE

### Sprint 1: Dati/Schema
- [ ] `src/data/schema.ts` — Aggiungere: `spell.data.castAction/recoveryAction/maintainAction`, `feat.data.category` (race/class/style/discipline/domain/benefit), `prerequisites` con `classLevel`, `modifier.target` (6 nuovi: defReflex/defWill/defFortitude, attackPhysical/attackMagical/attackDivine)
- [ ] `src/data/progression.ts` — `ClassData`: `hpPerLevel?`, `classType?`, opzionali `hitDie`/`multiclassing`/`levels`, `preparation.type="purchased"`
- [ ] `src/engine/character.ts` — `system: "5e"|"pb20"`, `pointBuy: {defense, attack, purchases, spellSlots}` (opzionali)
- [ ] `src/engine/characterSchema.ts` — Valibot nuovi campi, migrazione v6→v7 additiva (`system:"5e"`, `pointBuy` vuoto), `CHARACTER_SCHEMA_VERSION = 7`
- [ ] `src/engine/characterSchema.test.ts` — Test migrazione v6→v7 identico 5e

### Sprint 2: Engine Core
- [ ] `src/engine/derive.ts` — Ramo `if (system === "pb20")` che usa moduli `pb20/*`; nasconde proficiency/dadi vita/slot; `SpellcastingResult` esteso
- [ ] `src/engine/multiclass.ts` — Export `getTotalLevel`/`getClassLevel` per pb20; **non** rimuovere `MULTICLASS_SLOTS`
- [ ] `src/engine/resources.ts` — PM/PD come riserve (`reserve:pm`/`pd`), max da `pools.ts`, `recharge: long`
- [ ] `src/engine/casting.ts` — Controllo azione libera, scrittura `castLedger`, attivazione "In effect" + registrazione mantenimento
- [ ] `src/engine/spells.ts` — Mago: `known`=libro, `prepared`≤`spellSlots`; Sacerdote: `grantSpell` da Domini
- [ ] `src/engine/levelUp.ts` — `previewLevelUp`: +20 PL, +1 difesa, +1 attacco; `applyLevelUp` solo livello
- [ ] `src/engine/defenses.ts` — Esporre `damageReduction` attivi
- [ ] `src/engine/play.ts` — Estendere `advanceRound`, `setSpellActive`, `longRest` per `round`, `castLedger`, `maintained[]`
- [ ] `src/engine/character.ts` (PlayState) — Nuovi campi PlayState: `round`, `castLedger`, `maintained[]` (PM/PD derivati, non campi nuovi)
- [ ] Test: `derive.test.ts`, `levelUp.test.ts`, `casting.test.ts`, `spells.test.ts` — Aggiungere casi pb20

### Sprint 3: UI Build
- [ ] `src/ui/build/ClassStep.tsx` — Livello Totale, Budget PL, PF per classe; niente sottoclasse
- [ ] `src/ui/build/BuildTab.tsx` — Piano passi pb20: aggiunge "pointbuy"
- [ ] `src/ui/build/LevelUp.tsx` — Riepilogo guadagni → rimanda a PointBuyStep
- [ ] `src/ui/build/SpellPicker.tsx` — Mago: Libro (1 PL) + Slot (3 PL); Sacerdote: Domini (4 PL)
- [ ] `src/ui/build/AbilityScores.tsx` — Nascondere ASI/Talenti 5e in pb20

### Sprint 4: UI Sheet/Play
- [ ] `src/ui/sheet/CoreStats.tsx` — PL, DR/DV/DT, Attacchi, CA, PF, PM/PD; nascondere Proficiency/Dadi vita/Slot
- [ ] `src/ui/sheet/SheetHeader.tsx` — "Guerriero 1 / Ladro 2", Livello Totale, PL
- [ ] `src/ui/sheet/ClassFeatures.tsx` — Raggruppa per categoria d'acquisto
- [ ] `src/ui/sheet/SpellcastingPanel.tsx` — Libro/Slot/Domini; Lancia/Recupera/Mantieni; badge azione (S/M/m)
- [ ] `src/app/store.ts` — Azioni: `allocateDefense`, `allocateAttack`, `purchase/refund`, `setSpellSlots`, `castSpell`, `recoverSpell`, `setMaintained`, `spendAction`, `endRound`
- [ ] `src/app/play.ts` — Integrare `round.ts`/`recovery.ts`
- [ ] `src/ui/play/Vitals.tsx`, `Rests.tsx`, `columns.ts`, `PlayTab.tsx` — Adattare HP/dadi vita per pb20
- [ ] `src/ui/sheet/SheetTabs.tsx`, `ui/print/frontParts.tsx` — Stampa pb20
- [ ] `src/relay/playerCard.ts`, `ui/dm/PlayerInfoDialog.tsx` — Scheda DM per pb20

### Sprint 5: Contenuti/Editor/Doc
- [ ] `src/homebrew/catalog/data.ts` — Form: spell (`castAction`/`recoveryAction`/`maintainAction`), class (`hpPerLevel`, `classType`), feat (nuove categorie, prereq `classLevel`), modifier (nuovi target)
- [ ] `src/homebrew/catalog/kinds.ts` — Verificare che `feat` copra nuove categorie (nessun nuovo kind)
- [ ] `src/homebrew/catalog/effects.ts` — Verificare `modifier` con nuovi target
- [ ] `docs/` + `npm run docs:pack` — Rigenerare doc; test esempi verde
- [ ] `locales/it`, `locales/en` — Stringhe UI nuove (DR/DV/DT, Fisico/Magico/Divino, azioni S/M/m, ecc.)
- [ ] `src/content/news.ts` — Changelog
- [ ] `src/storage/share.ts`, `bundle.ts`, `transfer.ts`, `drive.ts` — Gestire `system`/v7

---

## 🧪 TEST DA AGGIUNGERE (TDD Sprint 2)

- [ ] `src/engine/pb20/budget.test.ts` — Esempi: Guerriero1/Ladro2 = PL60, PF27; PM liv3=22
- [ ] `src/engine/pb20/prereq.test.ts` — Stile richiede Rogue; Dominio richiede Priest
- [ ] `src/engine/pb20/combat.test.ts` — CA = 10+armatura+scudo; DR/DV/DT = allocati
- [ ] `src/engine/pb20/pools.test.ts` — PM = 10+L(L+1); PD = 10+L(L+1)
- [ ] `src/engine/pb20/hp.test.ts` — PF = 10+Σ(livello×hpPerLevel)
- [ ] `src/engine/pb20/round.test.ts` — Macchina stati: startRound→azioni free; maintainAction reserved
- [ ] `src/engine/pb20/recovery.test.ts` — castLedger per spell; recover solo se ledger>0 e non mantenuto
- [ ] `src/engine/characterSchema.test.ts` — Migrazione v6→v7: system="5e", calcoli 5e identici

---

## 📦 ORDINE ESECUZIONE

### Sprint 1: Foundation (Dati + Schema)
1. `src/data/custom-rules.json`
2. `src/data/customRules.ts` (loader + test)
3. `src/data/schema.ts` (campi nuovi opzionali)
4. `src/data/progression.ts` (ClassData esteso)
5. `src/engine/character.ts` + `characterSchema.ts` (v7 + migrazione additiva)
6. `src/engine/characterSchema.test.ts` (test migrazione)

### Sprint 2: Engine pb20 (TDD)
7. `src/engine/pb20/*.ts` + `*.test.ts` (7 moduli)
8. `src/engine/derive.ts` (ramo pb20)
9. `src/engine/multiclass.ts` (export helper)
10. `src/engine/resources.ts` (PM/PD come riserve)
11. `src/engine/casting.ts` (castLedger + "In effect")
12. `src/engine/spells.ts` (libro/domini)
13. `src/engine/levelUp.ts` (nuovo flusso)
14. `src/engine/defenses.ts` (damageReduction)
15. `src/engine/play.ts` + `character.ts` (PlayState esteso)
16. Test esistenti + pb20

### Sprint 3: UI Build
17. `src/ui/build/PointBuyStep.tsx`
18. `src/ui/build/ClassStep.tsx`
19. `src/ui/build/BuildTab.tsx`
20. `src/ui/build/LevelUp.tsx`
21. `src/ui/build/SpellPicker.tsx`
22. `src/ui/build/AbilityScores.tsx`
23. `src/ui/sheet/DefensesAttacksPanel.tsx`

### Sprint 4: UI Sheet/Play
24. `src/ui/sheet/CoreStats.tsx`
25. `src/ui/sheet/SheetHeader.tsx`
26. `src/ui/sheet/SpellcastingPanel.tsx`
27. `src/ui/sheet/ClassFeatures.tsx`
28. `src/ui/play/RoundTracker.tsx`
29. `src/app/store.ts` + `src/app/play.ts`
30. `src/ui/play/Vitals.tsx`, `Rests.tsx`, `columns.ts`, `PlayTab.tsx`
31. `src/ui/sheet/SheetTabs.tsx`, `ui/print/frontParts.tsx`
32. `src/relay/playerCard.ts`, `ui/dm/PlayerInfoDialog.tsx`

### Sprint 5: Contenuti/Editor/Doc
33. `public/packs/homebrewcore.dndpack.json`
34. `src/homebrew/catalog/data.ts` (form)
35. `docs/` + `npm run docs:pack`
36. `locales/it`, `locales/en`
37. `src/storage/share.ts`, `bundle.ts`, `transfer.ts`, `drive.ts`
38. `src/content/news.ts`

### Sprint 6: QA
39. Test E2E Android PWA
40. Modalità aereo
41. Migrazione 5e→pb20
42. Condivisione cross-device

---

## ⚠️ RISCHI DA MONITORARE

1. **Proficiency bonus** in ~80 file → nascondere, non eliminare
2. **Valibot `v.object` non strict** → campi nuovi scartati in silenzio; dichiarare tutto
3. **`hitDie` in 10 punti** → tenere obbligatorio, UI mostra `hpPerLevel` per pb20
4. **Tetto riserve** (`uses.ts`) — PM liv 20 = 430; verificare max
5. **Persistenza round** su Android (processo ucciso) → salvare in PlayState ad ogni azione
6. **Tiri rapidi/stampa** — dipendenze 5e nascoste