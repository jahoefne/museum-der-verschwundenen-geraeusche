# Museum der verschwundenen Geräusche

Zehn Geräte, die man kaum noch hört, zum Selbstbedienen: Schreibmaschine, Röhrenradio, Wählscheibentelefon, Fallblattanzeiger, Diaprojektor, Röhrenfernseher, Kassettenrekorder, Nadeldrucker, Diskettenlaufwerk und 56k-Modem.

**[Museum besuchen](https://jahoefne.github.io/museum-der-verschwundenen-geraeusche/)**

Es gibt keine Audiodateien, kein Tracking und keine Anfragen an andere Server. Jeder Klang entsteht per Web Audio in dem Moment, in dem man ihn auslöst. Die Seite ist statisch und braucht keinen Build-Schritt: `index.html` im Browser öffnen genügt.

## Aufbau

- `kern/`: Audio-Bausteine (`klang.js`), Regal und Räume (`museum.js`), Gestaltung (`museum.css`)
- `kern/schrift/`: die Schrift [Archivo](https://github.com/Omnibus-Type/Archivo) von Omnibus-Type unter der [SIL Open Font License 1.1](https://openfontlicense.org), lokal eingebunden
- `exponate/<id>/`: je Gerät ein Skript und ein Stylesheet
- `VERTRAG.md`: Regeln für neue Exponate, mit `exponate/_stimmgabel/` als kleinstem Beispiel
- `werkbank.html`, `werkzeug/pruefe.mjs`: Prüfstand für Fotos, Pegel und Spektrogramme (Node und Google Chrome auf macOS)

Gestaltung, Code und Texte stammen von Claude. Die Quellen stehen im jeweiligen Raum.
