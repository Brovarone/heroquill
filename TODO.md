# Cose varie da mettere a posto)

1. **Proficiency bonus** in ~80 file → nascondere per gv10, non eliminare
2. **Valibot `v.object` non strict** → campi nuovi scartati in silenzio; dichiarare tutto
3. **`hitDie` in 10 punti** → tenere obbligatorio, UI mostra `hpPerLevel` per gv10
4. **Tetto riserve** (`uses.ts`) — PM liv 20 = 430; verificare max
5. **Persistenza round** su Android (processo ucciso) → salvare in PlayState ad ogni azione
6. **Tiri rapidi/stampa** — dipendenze 5e nascoste

## 🧪 TEST DA AGGIUNGERE (verificare prima)

- [ ] `src/engine/gv10/budget.test.ts` — Esempi: Guerriero1/Ladro2 = PL60, PF27; PM liv3=22
- [ ] `src/engine/gv10/prereq.test.ts` — Stile richiede Rogue; Dominio richiede Priest
- [ ] `src/engine/gv10/combat.test.ts` — CA = 10+armatura+scudo; DR/DV/DT = allocati
- [ ] `src/engine/gv10/pools.test.ts` — PM = 10+L(L+1); PD = 10+L(L+1)
- [ ] `src/engine/gv10/hp.test.ts` — PF = 10+Σ(livello×hpPerLevel)
- [x] `src/engine/gv10/round.test.ts` — macchina stati round (presente)
- [ ] `src/engine/gv10/recovery.test.ts` — castLedger per spell; recover solo se ledger>0 e non mantenuto
- [x] `src/engine/characterSchema.test.ts` — migrazione v6→v7: system="gv10", 5e identico (presente)
- [x] `src/data/customRules.test.ts` — costi e pool (presente)

---

## UI 

- [x] — Colorare i bordi delle caselle delle scuole di magie 
- [x] — Colorare i bordi delle caselle delle scuole di domini come heroquill
- [x] - Tasti Difese/Attacchi: stesso aspetto delle monete, con desscrizione in mezzo ai -/+
- [x] - Ricerche su talenti e spell in crea
- [x] - tab riepiogativa sul come sono generati (src/engine/explain.ts) per FP
- [x] - Difese e TS
- [ ] - Talento "Competenza in un’arma (arma)" deve far vedere le armi
- [x] - Benefici comprati non c'e' il chip 1PL
- [x] - Mago , spell raggruppa per livello
- [x] - mago nascondere spell  alti
- [x] - i btn dei danni devono attivarsi solo dopo il cast e riattivarsi solo con il recupero.
- [x] - Infervorato 
- [x] - Mobile, poteri non ci sono ??
- [x] - iconcine bastone in AM / AD
- [x] - stones, hmtl di ref in docs

## Meccaniche

- [x] - La velocità data dal talento non viene calcolata
- [x] - la velocità data dalla armatura non viene tolta
- [x] - La velocità e' da mettere in quadretti
- [ ] - Taglia sulle Armi
- [ ] - Armi a distanza usate in mischia — c'è una penalità o non si possono usare? (Mischia è solo un flag, non dice se c'è penalità.)
- [x] - Condizioni
- [x] - Bonus statici Simbolo
- [ ] - Compagno animale
- [x] - VIC
- [x] - classi di prestigio
- [ ] - MERGE !!!!
		offeredIn, invece di inSystem,, conditions.tsx
		ItemPickerDialog
		
		play tab vedere perche' round e' diverso
- [ ] - stili
- [ ] - discipline


## Dati

- [x] - Armi
- [x] - Armature
- [ ] - benefici
- [ ] - parser spell e riposi lunghi , day etc...

## Changelog

- [x] - Prevedere sezione dedicata alla GV

## Locales

- [x] - Rigenerare voci mancanti in /locales/en etc al momento sono vuote

## Scheda Pdf

- [ ] - Creare

## Area DM

- [ ] - ...
- [ ] - DM (tracker/combattenti) che usano ancora distance() sulla velocità del combattente in metri e non in quadretti


# Errori

## Beneficio

- [ ] - Abile non somma caratteristica

## Talenti

Prerequisito                              → Usato da
─────────────────────────────────────────────────────────────
Addestramento in un'arma dello stesso gruppo    addestramento-in-un-arma-esotica
Addestramento in un'armatura dello stesso gruppo addestramento-in-un-armatura-esotica
Addestramento nell'arma                        competenza-in-un-arma-arma
Addestramento nello strumento                  competenza-nello-strumento-strumento
Attacco furtivo                                furtivo-azzoppante, furtivo-scattante, furtivo-emorragico, furtivo-immobilizzante (4)
Combattere in sella                            incantesimo-in-sella, tiro-in-sella, carica-in-sella (3)
Competenza in uno strumento (bastone)          specializzazione-nel-bastone
Competenza in uno strumento (globo)            specializzazione-nel-globo
Competenza in uno strumento (pugnale)          specializzazione-nel-pugnale
Competenza in uno strumento (bacchetta)        specializzazione-nella-bacchetta
Competenza in uno strumento (verga)            specializzazione-nella-verga
Competenza nell'arma (arma)                    specializzazione-nell-arma-arma
Competenza nell'armatura (armatura)            specializzazione-nell-armatura-armatura
Vagabondo furtivo                              tiro-nascosto
Canalizzare potere                             canalizzare-potere-migliorato
Affinità arcana                                affinita-arcana-migliorato-descrittore
Affinità arcana migliorato                     affinita-arcana-potenziato-descrittore
Affinità arcana potenziato                     affinita-arcana-superiore-descrittore
Affinità arcana superiore                      affinita-arcana-supremo-descrittore
Attacco arcano oppure Danno arcano             maestria-arcana
Difesa Ki                                      scatto-ki
Seguace animale potenziato                     seguace-animale-in-contatto, seguace-animale-migliorato (2)
Attacco sacro o Punizione divina               contatto-divino
Focalizzazione arcana                          focalizzazione-arcana-migliorato-descrittore
Focalizzazione arcana migliorato               focalizzazione-arcana-potenziato-descrittore
Focalizzazione arcana potenziato               focalizzazione-arcana-superiore-descrittore
Focalizzazione arcana superiore                focalizzazione-arcana-supremo-descrittore
Simbolo sacro protettivo                       simbolo-sacro-di-difesa
Veleni potenziati                              veleni-mortali
Colpo di reni, Fuga prona                      colpo-di-reni-superiore (2 prereq in uno)
Vantaggio migliorato                           vantaggio-migliorato-potenziato-da-eliminare
Addestramento nelle armi (arma)                critico-migliorato-arma
Incalzare migliorato                           incalzare-superiore