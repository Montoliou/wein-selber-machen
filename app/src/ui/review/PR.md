# H12: Keller als Startbildschirm und Kontrolle am Ballon

Nach dem H10-Abstich zeigt „Heute“ Gefäße und Lose im Keller. Eine zusätzliche gärende Charge erscheint mit ihrem Verlauf darüber. Das Regal öffnet die vorhandene Runde am gewählten Gefäß; große Tippflächen erfassen Füllstand, Oberfläche, Geruch und Gärröhrchen. Der Befund und die Gärende-Sperre kommen aus der Domain.

Die Schwefelmenge lässt sich sowohl nach dem Abstich als auch in der Kontrolle ändern: Aus „Vorschlag 16,8 ml“ und der Eingabe „16“ entstehen 0,16 g Kaliumpyrosulfit im Ereignis und „Vorschlag 16,8 ml, gegeben 16 ml“ in dessen Begründung. Die Rundenerfassung bucht den vorhandenen KPS-Vorrat und kann die Buchung zurücknehmen. Eine gleichzeitig eingegebene Dichte wird vor der Schwefelgabe mitgeprüft.

Was ansteht kombiniert offene Reminder mit der nächsten Kontrolle je Los aus dem jüngsten Eintrag plus Domain-Intervall. Regalpositionen sind unter „Mehr“ editierbar. Die Klimakarte zeigt den jüngsten Wert, die echte Sieben-Tage-Spanne und das Zielband aus Mockup v4.

## Validierung

- `npm ci`: erfolgreich, keine neue Projektabhängigkeit und keine Änderung am Lockfile.
- `npx tsc --noEmit`: erfolgreich. `npx vitest run`: 122/122 Tests grün (110 bestehende, 12 neue). `npm run build`: erfolgreich.
- Bestehende Tests unverändert; zusätzliche happy-dom-Klicktests für H10 → Keller (fünf belegte, ein leeres Gefäß), ORANGE/GELB, Gärröhrchen samt Rücknahme, Gärende-Sperre, beide änderbaren Schwefelfelder, Vorrat/Rücknahme, gemischte Phasen, Loswerte, Klima, Fälligkeit und Regalverwaltung.
- Build bleibt eine `dist/index.html` plus `sw.js`, Manifest und zwei Icons.
- Keine Änderung in Domain, Speicher, Sync, Sensor, Startdaten oder anderen gesperrten Pfaden.

## Visueller Vergleich bei 1.180 px

| Bildschirm | Implementierung | Abgenommenes Mockup |
| --- | --- | --- |
| 1 · Keller | Lokale Vorschau `http://127.0.0.1:5173/src/ui/review/vorschau.html` | [`mockup-v4-ausbau.html`, Bildschirm 1](../../../../outputs/mockup-v4-ausbau.html) |
| 2 · Kontrolle | In der Vorschau einen Ballon antippen | [`mockup-v4-ausbau.html`, Bildschirm 2](../../../../outputs/mockup-v4-ausbau.html) |

Die Vorschau verwendet synthetische Review-Daten mit fünf befüllten und einem leeren Gefäß, zwei Losen und Klimawerten. Sie startet weder Sync noch Sensor. Zum Wiederholen: `cd app && npm run dev`, Browserbreite 1.180 px.

## Offene Punkte

Die geforderten Screenshots und die visuelle Abnahme sind noch offen. Playwright/Chromium beendet sich beim Start in der Sandbox mit SIGABRT; der Browser-Host des Computer-Werkzeugs ist nicht verfügbar. Der alternative Zugriff auf Safari wurde vom Computer-Werkzeug abgelehnt („Computer Use was not approved to use Safari“). Deshalb liegen hier keine als Screenshots ausgegebenen Ersatzbilder. Die Automation bzw. der Reviewer muss die beiden Vorschauansichten bei 1.180 px aufnehmen und jeweils neben Bildschirm 1 bzw. 2 des Mockups in den PR hängen.

`review_required: true`: Review steht aus. Es wurde kein PR angelegt, kein Commit erstellt und nichts gepusht; das übernimmt die Automation.

— Bruenor
