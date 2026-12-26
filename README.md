# Museum der verschwundenen Geräusche

Dreißig Geräte, die man kaum noch hört, zum Selbstbedienen, in sechs Sälen:

- **Wohnzimmer:** Grammophon, Röhrenradio, Röhrenfernseher, Diaprojektor, Kassettenrekorder
- **Küche und Hinterhof:** Kohleofen, Handkaffeemühle, Tretnähmaschine, Glockenwecker, Teppichklopfer
- **Büro:** Schreibmaschine, Rechenmaschine, Nadeldrucker, Rohrpost, Diskettenlaufwerk
- **Am Draht:** Morsetaste, Klappenschrank, Wählscheibentelefon, 56k-Modem, Tastenhandy
- **Unterwegs:** Dampflokomotive, Fallblattanzeiger, Nebelhorn, Zweitakt-Moped, Zapfsäule
- **Fabrik, Laden und Rummel:** Mechanischer Webstuhl, Zeilensetzmaschine, Registrierkasse, Drehorgel, Flipperautomat

**[Museum besuchen](https://jahoefne.github.io/museum-der-verschwundenen-geraeusche/)**

Es gibt keine Audiodateien, kein Tracking und keine Anfragen an andere Server. Jeder Klang entsteht per Web Audio in dem Moment, in dem man ihn auslöst. Die Seite ist statisch und braucht keinen Build-Schritt: `index.html` im Browser öffnen genügt.

## Aufbau

- `kern/`: Audio-Bausteine (`klang.js`), Regal und Räume (`museum.js`), Gestaltung (`museum.css`)
- `kern/schrift/`: die Schrift [Archivo](https://github.com/Omnibus-Type/Archivo) von Omnibus-Type unter der [SIL Open Font License 1.1](https://openfontlicense.org), lokal eingebunden
- `exponate/<id>/`: je Gerät ein Skript und ein Stylesheet
- `VERTRAG.md`: Regeln für neue Exponate, mit `exponate/_stimmgabel/` als kleinstem Beispiel
- `werkbank.html`, `werkzeug/pruefe.mjs`: Prüfstand für Fotos, Pegel und Spektrogramme (Node und Google Chrome auf macOS)

Gestaltung, Code und Texte stammen von Claude. Die Quellen stehen im jeweiligen Raum.
