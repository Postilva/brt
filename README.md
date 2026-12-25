# BRT di Taranto, osservatorio di Postilva

Sito statico dell'osservatorio indipendente di Postilva sul BRT di Taranto: mappa con le foto delle fermate, schema delle fermate, punti aperti, metodo, privacy. Destinazione: `brt.postilva.it`.

**Non è un sito del Comune né del gestore.**

## Com'è fatto

- `index.html`: tutto il sito (cinque pagine: `#mappa`, `#schema`, `#cosa-non-torna`, `#come-lo-facciamo`, `#privacy`).
- `g/`: una foto per fermata e per senso, con volti e targhe sfocati.
- `sfondo/`, `mini.webp`: base della mappa e miniature.
- `favicon.ico`, `favicon.svg`, `apple-touch-icon.png`, `img/icon-192.png`, `img/icon-512.png`, `site.webmanifest`: icone del sito, proprie del BRT (scritta «BRT» in Anton con una barra rossa e una blu, scelta di Antonio del 15/12/2026). Generate da `progetti/brt-mappa/icone.py` e `icone_png.js` nel repository di lavoro.
- `voto/`, `api/fatevoi.js`: votazione dal telefono durante gli incontri pubblici di Postilva. Nessun nome né contatto; i voti scadono dopo un giorno. Servono le variabili `KV_REST_API_URL`, `KV_REST_API_TOKEN` e `REGIA`, impostate su Vercel e mai qui. Generati da `comunicazione/fate-voi/` nel repository di lavoro.
- `font/`, `lib/`: caratteri e libreria della mappa, serviti dal sito stesso (nessuna richiesta ad altri siti).

Non c'è nulla da compilare: si pubblica la cartella così com'è.

I file sono generati dagli script del repository di lavoro dell'associazione (`progetti/brt-mappa/`): le modifiche si fanno lì e si rigenera, non a mano qui.

## Diritti

© 2026 Associazione Postilva. Tutti i diritti riservati: vedi `LICENSE`.
