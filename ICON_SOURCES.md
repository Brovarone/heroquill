# Fonti di icone per l'interfaccia

Lista di siti con set di icone open source / free, utili per arricchire la UI del progetto.

| Sito | URL | Licenza | Note |
|------|-----|---------|------|
| Tabler Icons | https://tabler.io/icons | MIT | Oltre 2500 icone in stile lineare, SVG e font. Molto pulite, adatte a interfacce desktop. |
| Game Icons.net | https://game-icons.net | CC BY 3.0 | Migliaia di icone a tema fantasy/fantasy-game (spade, pozioni, libri, ecc.). Richiede attribuzione. |
| Heroicons | https://heroicons.com | MIT | Set di icone SVG creato dai creatori di Tailwind CSS, stili outline e solid. |
| Phosphor Icons | https://phosphoricons.com | MIT | Set flessibile con pesi diversi (thin, light, regular, bold, fill, duotone). SVG e font. |
| Feather Icons | https://feathericons.com | MIT | Icone semplicissime e minimaliste, ideali per interfacce leggere. |

## Come usarle nel progetto

Le icone attuali sono definite come componenti Preact/SVG in `src/ui/play/icons.tsx` (es. `MagicIcon`, `CombatIcon`, `ResourcesIcon`, `FocusIcon`). Per aggiungere un nuovo set:

1. Scarica gli SVG dal sito scelto (rispetta la licenza).
2. Converti ogni SVG in un componente Preact simile a quelli esistenti in `icons.tsx`.
3. Importa e usa il componente nelle card o nei pannelli.

**Attenzione:** verifica sempre la licenza prima di includere icone in un progetto distribuito (es. CC BY richiede attribuzione, MIT e ISC sono più permissive).
