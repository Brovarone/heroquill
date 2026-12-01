# Graja version 1.0 — edit by hand

Contenuto del sistema homebrew d20 a punti (gv10), scritto dall'autore. Fa parte dell'app: si carica all'avvio come l'SRD, senza importare nulla. Un personaggio gv10 lo vede; i personaggi 5e no.

TODO: Regenerate with `npm run data:gv10` (source pinned in `scripts/gv10/source.json`, hand additions in
`scripts/gv10/supplement/`). The texts in `locales/en/gv10/` are generated with it; the other languages come
from the official translations (see `docs/TRANSLATING.md`).

Per Evitare che il party debba importare ogni volta il nuovo file con le regole etc.
si mettono i file statici in folder in /data tipo `/data/gv10`
La struttura del json cambia non serve  tutto il carrozzone format / formatVersion / strings / translations che trovi nei file .dndpack.json in /packs.

I file di questa cartella sono pack (`manifest` + `entries`); i testi sono in `locales/<lingua>/gv10/<stesso nome>.json`, con chiavi `slug.campo`.

Per i pack che stanno in /data e vengono letti da src/content/browser.ts, viene usato parsePack, che valida con PackSchema. Quel schema richiede solo:

• manifest con id, ruleset, version, license, attribution
• entries array con id, kind, effects?, data?

Dove metti i testi (nomi, descrizioni)
Per i pack in /data, l’app non legge i testi dentro il pack JSON, ma li cerca nei file di locale:

/locales/it/[folder]/[nome].json
/locales/en/[folder]/[nome].json