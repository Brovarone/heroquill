# Specifica eseguibile delle regole gv10

Usare questo file per scrivere i test **prima** del codice. Le assunzioni A1–A12 sono in `00_SUMMARY.md` §5.

## 1. Nomi

| Italiano (UI) | Chiave interna | Nota |
|---|---|---|
| DR Difesa Riflessi | `reflex` | non chiamarla `dr`: collide con *damage reduction* |
| DV Difesa Volontà | `will` | |
| DT Difesa Tempra | `fortitude` | |
| Attacco Fisico / Magico / Divino | `physical` / `magical` / `divine` | |
| PM / PD | riserve `pm` / `pd` | |
| Azioni standard / movimento / minore | `standard` / `move` / `minor` | |

## 2. Formule ed esempi

```
totalLevel      = Σ classi[i].level
plBudget        = totalLevel × 20
freeDefensePts  = totalLevel            // da distribuire tra reflex/will/fortitude
freeAttackPts   = totalLevel            // da distribuire tra physical/magical/divine
hp              = 10 + Σ classi[i].level × classe.hpPerLevel      (+ modifier hp/hpPerLevel)
ac              = 10 + armatura + scudo (+ modifier ac)            // niente DES, niente livello
pool(L)         = 10 + 2·(1+2+…+L) = 10 + L(L+1)   se L ≥ 1, altrimenti 0
plSpent         = Σ costo(categoria) per ogni acquisto + spellSlots × costo(spell_slot)
```

| Caso | Atteso |
|---|---|
| Guerriero 1 / Ladro 2 | totalLevel 3 · PL 60 · punti difesa 3 · punti attacco 3 · PF 10+7+10 = **27** |
| Mago 3 | PM **22** (10+2+4+6) · PD 0 |
| Mago 1 / Sacerdote 2 | PM 12 · PD 16 |
| Pool Mago liv 1…10 | 12, 16, 22, 30, 40, 52, 66, 82, 100, 120 (liv 20 = 430) |
| Mago 2: 3 incantesimi nel libro + 2 slot + 1 talento generale | spesi 3·1 + 2·3 + 5 = **14** su 40 |
| Allocazioni oltre i punti liberi | non valido; `unallocated = free − Σ allocati ≥ 0` |
| Talento di classe liv 3 Ladro con Ladro 2 | prerequisito non soddisfatto → `unmet: ["Ladro 3"]` |

Caso limite da testare: scendere di livello con allocazioni già assegnate → segnalare eccesso, non cancellare in silenzio.

## 3. Tipi (bozza)

```ts
export type ActionType = "standard" | "move" | "minor";
export type PurchaseCategory =
  | "feat_general" | "feat_race" | "feat_class"
  | "style" | "discipline" | "domain" | "benefit" | "spell";

export interface Purchase { category: PurchaseCategory; entry: string } // id di voce

export interface PointBuyState {
  defense: { reflex: number; will: number; fortitude: number };
  attack:  { physical: number; magical: number; divine: number };
  purchases: Purchase[];
  spellSlots: number;                 // contatore, non voce
}

// Solo PlayState, mai Character:
export interface Playgv10 {
  reserves: { pm: number; pd: number };          // correnti
  round: RoundState;
  castLedger: Record<string, number>;            // spellId -> PM/PD consumati non recuperati
  maintained: string[];                          // spellId con effetto attivo
}
export interface RoundState {
  n: number;
  actions: Record<ActionType, "free" | "spent" | "reserved">;
}
```

Mappatura categoria → `feat.data.category` nel pack: `feat_general→general`, `feat_race→race`, `feat_class→class`, `style`, `discipline`, `domain`, `benefit`. Gli incantesimi sono voci `spell`; gli slot sono `spellSlots`.

## 4. `src/data/custom-rules.json`

```json
{
  "version": 1,
  "plPerLevel": 20,
  "baseHp": 10,
  "freePointsPerLevel": { "defense": 1, "attack": 1 },
  "pools": {
    "pm": { "classType": "mage",   "base": 10, "step": 2 },
    "pd": { "classType": "priest", "base": 10, "step": 2 }
  },
  "categories": {
    "feat_general": { "cost": 5, "prereq": "totalLevel" },
    "feat_race":    { "cost": 5, "prereq": "totalLevel" },
    "feat_class":   { "cost": 5, "prereq": "classLevel" },
    "style":        { "cost": 4, "prereq": "classLevel", "classType": "rogue" },
    "discipline":   { "cost": 4, "prereq": "classLevel", "classType": "warrior" },
    "domain":       { "cost": 4, "prereq": "classLevel", "classType": "priest" },
    "benefit":      { "cost": 2, "prereq": "totalLevel" },
    "spell":        { "cost": 1, "prereq": "classLevel", "classType": "mage" },
    "spell_slot":   { "cost": 3, "prereq": "classLevel", "classType": "mage", "countable": true }
  }
}
```
`pool = base + step · L(L+1)/2` (con step 2 → 10 + L(L+1)). I PF per livello **non** sono qui: stanno in `class.data.hpPerLevel`. Il livello minimo sta nella voce (`prerequisites`); qui solo costo e `classType`.

### Algoritmo prerequisiti

```ts
function checkPrerequisites(c: Character, e: Entry): { ok: boolean; unmet: string[] } {
  const unmet: string[] = [];
  for (const p of e.data.prerequisites ?? []) {
    if (p.type === "level" && getTotalLevel(c) < p.level) unmet.push(`Livello ${p.level}`);
    if (p.type === "classLevel" && getClassLevelByType(c, p) < p.level) unmet.push(`${name(p)} ${p.level}`);
  }
  return { ok: unmet.length === 0, unmet };
}
```

## 5. Macchine a stati

### Azioni e round
```
startRound(play):  n+1; tutte le azioni → "free";
                   per ogni mantenuto: l'azione di mantenimento → "reserved" (in attesa di conferma)
confirmMaintenance(spellId, keep):
   keep  → "reserved" diventa "spent"
   !keep → effetto spento (rimane nel castLedger, quindi recuperabile); azione → "free"
spendAction(type): richiede "free", → "spent"
endRound():        niente automatismi; le azioni tornano libere a startRound
```

### Lancio / Recupero / Mantenimento
```
cast(spell):
  richiede: incantesimo preparato (Mago) o garantito (Sacerdote), azione spell.castAction "free",
            pool ≥ costo   (costo = pointCost ?? level)
  effetti:  pool −= costo; castLedger[spell] += costo; azione → "spent";
            se spell.maintainAction: maintained.push(spell) e "In effect" attivo

recover(spell):
  richiede: castLedger[spell] > 0, spell non in maintained, azione spell.recoveryAction "free"
  effetti:  pool += castLedger[spell] (mai oltre il max); castLedger[spell] = 0; azione → "spent"

maintain: a ogni startRound, vedi sopra. Se non pagato l'effetto termina.
Riposo lungo: pool = max; castLedger = {}; maintained = []
```

### Sequenze di prova
1. **Dardo incantato** (liv 2, standard, recupero minore), pool 22: cast → 20, ledger 2, standard spesa; recover (minore) → 22, ledger 0.
2. **Armatura magica** (liv 1, standard, mantieni minore, recupero standard): cast → 21, maintained; round 2 `confirmMaintenance(keep)` → minore spesa; round 3 `keep=false` → effetto spento; recover (standard) → 22.
3. Recover mentre mantenuta → rifiutato.
4. Recover senza lancio precedente → rifiutato.
5. Cast con la sua azione già spesa → rifiutato.

## 6. Pack d'esempio **valido** (versione target)

Differenze rispetto all'altro piano: id pack `homebrewcore`, kind validi, livelli e scuole come nei tuoi esempi, niente `pointCost` (default = livello). I campi marcati ★ nella nota sotto sono quelli **nuovi** da aggiungere a `schema.ts`; finché non esistono il pack sarà rifiutato.

```json
{
  "format": "heroquill-pack",
  "formatVersion": 3,
  "id": "homebrewcore",
  "name": "Homebrew Core",
  "lang": "it",
  "pack": {
    "manifest": {
      "id": "homebrewcore", "ruleset": "custom", "version": "1",
      "license": "Homebrew content written by its author", "attribution": "Autore"
    },
    "entries": [
      { "id": "homebrewcore:reserve/pm", "kind": "reserve", "effects": [], "data": { "recharge": "long" } },
      { "id": "homebrewcore:reserve/pd", "kind": "reserve", "effects": [], "data": { "recharge": "long" } },
      {
        "id": "homebrewcore:class/mage", "kind": "class", "effects": [],
        "data": {
          "hpPerLevel": 4, "classType": "mage",
          "spellcasting": {
            "ability": "int", "startsAtLevel": 1, "slots": "none", "reserve": "pm",
            "preparation": { "type": "purchased", "mode": "book" }
          }
        }
      },
      {
        "id": "homebrewcore:class/cleric", "kind": "class", "effects": [],
        "data": {
          "hpPerLevel": 5, "classType": "priest",
          "spellcasting": {
            "ability": "wis", "startsAtLevel": 1, "slots": "none", "reserve": "pd",
            "preparation": { "type": "purchased", "mode": "domains" }
          }
        }
      },
      { "id": "homebrewcore:class/fighter", "kind": "class", "effects": [], "data": { "hpPerLevel": 7, "classType": "warrior" } },
      { "id": "homebrewcore:class/rogue",   "kind": "class", "effects": [], "data": { "hpPerLevel": 5, "classType": "rogue" } },
      {
        "id": "homebrewcore:spell/magic-missile", "kind": "spell", "effects": [],
        "data": {
          "level": 2, "school": "evocation", "components": ["V", "S"],
          "ritual": false, "concentration": false,
          "classes": ["homebrewcore:class/mage"],
          "castAction": "standard", "recoveryAction": "minor",
          "prerequisites": [{ "type": "classLevel", "classType": "mage", "level": 1 }],
          "damage": [{ "damageType": { "index": "force" }, "damageAtSlotLevel": { "2": "1d4+1" } }]
        }
      },
      {
        "id": "homebrewcore:spell/mage-armor", "kind": "spell",
        "effects": [{ "type": "damageReduction", "value": 2, "damage": ["bludgeoning", "piercing", "slashing"], "note": "fisico" }],
        "data": {
          "level": 1, "school": "conjuration", "components": ["V", "S"],
          "ritual": false, "concentration": false,
          "classes": ["homebrewcore:class/mage"],
          "castAction": "standard", "recoveryAction": "standard", "maintainAction": "minor",
          "prerequisites": [{ "type": "classLevel", "classType": "mage", "level": 1 }]
        }
      }
    ]
  },
  "strings": {
    "homebrewcore:reserve/pm.name": "Punti Magia",
    "homebrewcore:reserve/pd.name": "Punti Divini",
    "homebrewcore:class/mage.name": "Mago",
    "homebrewcore:class/cleric.name": "Sacerdote",
    "homebrewcore:class/fighter.name": "Guerriero",
    "homebrewcore:class/rogue.name": "Ladro",
    "homebrewcore:spell/magic-missile.name": "Dardo incantato",
    "homebrewcore:spell/magic-missile.castingTime": "azione standard",
    "homebrewcore:spell/magic-missile.range": "distanza 20",
    "homebrewcore:spell/magic-missile.duration": "istantanea",
    "homebrewcore:spell/magic-missile.descriptors": "forza, raggio",
    "homebrewcore:spell/magic-missile.targets": "Creatura",
    "homebrewcore:spell/magic-missile.desc": "1d4+1 danni da forza.",
    "homebrewcore:spell/mage-armor.name": "Armatura magica",
    "homebrewcore:spell/mage-armor.castingTime": "azione standard",
    "homebrewcore:spell/mage-armor.range": "personale",
    "homebrewcore:spell/mage-armor.duration": "mantenere minore",
    "homebrewcore:spell/mage-armor.targets": "Personaggio",
    "homebrewcore:spell/mage-armor.desc": "Il personaggio ottiene riduzione del danno 2/fisico."
  }
}
```

★ Nuovi rispetto allo schema attuale: `class.data.hpPerLevel`, `class.data.classType`, `spellcasting.preparation {type:"purchased"}`, `spell.data.castAction/recoveryAction/maintainAction`, `spell.data.prerequisites` (con `classLevel`), testi `descriptors` e `targets`. Inoltre `hitDie`, `multiclassing`, `levels` diventano opzionali.

Note sul formato:
- Le distanze nei dati sono in **piedi**; i testi italiani non vengono convertiti: scrivi "distanza 20" nell'unità che usi al tavolo.
- Gli incantesimi senza `pointCost` costano il loro livello in PM/PD (documentato).
- Il Sacerdote riceve i poteri dei Domini con `grantSpell` negli `effects` della voce `feat` di categoria `domain` (sempre preparati, `minLevel` = livello di classe).
- Se i campi nuovi risultassero rifiutati da valibot strict, vedi Sprint 0 per la strictness.
