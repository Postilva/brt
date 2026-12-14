# BRT di Taranto, osservatorio di Postilva

Sito statico dell'osservatorio indipendente di Postilva sul BRT di Taranto: mappa con le foto delle fermate, schema delle fermate, punti aperti, metodo, privacy. Destinazione: `brt.postilva.it`.

**Non è un sito del Comune né del gestore.**

## Com'è fatto

- `index.html`: tutto il sito (cinque pagine: `#mappa`, `#schema`, `#cosa-non-torna`, `#come-lo-facciamo`, `#privacy`).
- `g/`: una foto per fermata e per senso, con volti e targhe sfocati.
- `sfondo/`, `mini.webp`: base della mappa e miniature.
- `font/`, `lib/`: caratteri e libreria della mappa, serviti dal sito stesso (nessuna richiesta ad altri siti).

Non c'è nulla da compilare: si pubblica la cartella così com'è.

I file sono generati dagli script del repository di lavoro dell'associazione (`progetti/brt-mappa/`): le modifiche si fanno lì e si rigenera, non a mano qui.

## Diritti

© 2026 Associazione Postilva. Tutti i diritti riservati: vedi `LICENSE`.
