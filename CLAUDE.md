# wein-selber-machen — Projektvertrag (angelegt 2026-08-30 via Projekt-Anmeldung)

**Zweck:** Eine Begleitung für die Weinherstellung. Von der Rebe bis zum fertigen Wein
**Cluster:** privat · **Wiki-Seite:** `~/SynologyDrive/Mission-Control-Wissen/projekte/wein-selber-machen.md`

Diese Datei lädt in jeder Claude-Sitzung automatisch (App + Code). Für Codex gilt die
inhaltsgleiche `AGENTS.md` daneben. Die Regeln reisen mit dem Projekt — sie gelten in
allen vier Arbeitskontexten.

## Vor dem Bauen (Doppelbau- und Kollisions-Schutz)

1. **Gibt es das Ergebnis schon?** EIN Befehl, alle Domänen:
   `python3 ~/Documents/Appentwicklung/Claude/MissionControl/automation-ops/ergebnis-register.py --suche "<begriff>"`
2. **Arbeitet gerade jemand hier?** Prüfen, dann Marke setzen:
   `bash ~/Documents/Appentwicklung/Claude/MissionControl/automation-ops/arbeitsmarke.sh pruefen "/Users/Montolio/Documents/Appentwicklung/wein-selber-machen"`
   `bash ~/Documents/Appentwicklung/Claude/MissionControl/automation-ops/arbeitsmarke.sh setzen "<Chat-Name>" "/Users/Montolio/Documents/Appentwicklung/wein-selber-machen"`

## Nach dem Erzeugen (Gedächtnis-Konvention)

- Ergebnisse gehören nach `outputs/`; **zu jedem Artefakt `<name>` eine Begleitdatei
  `<name>.meta.md` daneben** (Vorlage: `CLAUDE.md` im `outputs/`-Ordner einer MC-Domäne,
  z. B. `Claude/MissionControl/beratung-protokolle/outputs/CLAUDE.md`).
- Überholtes NIE löschen/umbenennen — `gueltig: ueberholt` + `ueberholt_durch` setzen.
- Vor Versand einfrieren:
  `bash ~/Documents/Appentwicklung/Claude/MissionControl/automation-ops/versand-einfrieren.sh <pfad> "<Empfänger>"`

## Ereignis-Rückschreibung (die Lehre vom 14.08.2026)

Passiert in der echten Welt etwas, das eine Anzeige oder Wahrheitsdatei betrifft — **Deploy,
Versand, Zustellung, Abschluss, Statuswechsel** — wird die Quelle SOFORT in derselben Sitzung
nachgeführt, nicht „später":

- **Deploy/erreichbar unter URL** → `url:`-Feld im Frontmatter der Wiki-Seite eintragen
  (sonst fehlt der Kachel der Live-Knopf).
- **Statuswechsel** (aktiv/pausiert/abgeschlossen) → `status:` auf der Wiki-Seite.
- **Domänen-Ereignis** (z. B. „versendet", „zugestellt") → die jeweilige Status-/Datendatei
  des Projekts, aus der Kacheln oder Exporte lesen.
- **Architektur-Karte, Projekt-Register und Kacheln pflegt NIEMAND von Hand** — sie werden
  nächtlich aus Wiki-Seite, Ordner und `.meta.md` erzeugt. Wer die Karte ändern will, ändert
  die Wiki-Seite. Dafür KEINEN Handoff an Codex schreiben (Fall Mediziner_Akquise, 17.08.2026).

## Harte Regeln (Mission-Control-weit)

- Datenebene ist LOKAL; Kundennamen nur als Kürzel (Auflösung ausschließlich
  `beratung-protokolle/inputs/kuerzel-register.md`, nie exportieren).
- Keine externe Kommunikation in Andis Namen senden — nur Entwürfe.
- `inputs/`-Ordner sind menschlich gepflegt und werden nie automatisch überschrieben.

---

# Arbeitsgedächtnis

## Kürzel-Glossar
- **H1, H2, …** = Handoff n (Bau-Auftrag an Codex im Postfach `Vault/handoffs/inbox/`)
- **Charge** = getrennt geführte Weinmenge; jede Charge hat eigene Phase, Ampel und Historie
- **Gate** = Stop-Punkt vor einem kritischen Schritt; erst nach bestandener Prüfung passierbar
- **°Oe** = Grad Oechsle (Mostgewicht) · **SG** = spezifische Dichte
- **KPS** = Kaliumpyrosulfit (K₂S₂O₅), Schwefelungsmittel
- **Ampel** = GREEN normal · YELLOW Abweichung · ORANGE Charge isolieren · RED Sperre

## Sitzung 30.08.2026 — Projektstart

**Rollen:** Claude plant, spezifiziert und reviewt. **Codex baut.** Diese Grenze wurde in der
Sitzung einmal überschritten und von Andi korrigiert — die Domänen-Regelengine bleibt
Claude-Arbeit (sie ist Spezifikation), UI und Persistenz gehören Codex.

**Entschieden:**
- Messtechnik: **nur pH-Meter**, kein SO₂-Titrationsset. Bewusste Entscheidung von Andi.
  *Folge:* freier SO₂ bleibt dauerhaft unbekannt, molekulares SO₂ ist nur modelliert.
  Süßen und Abfüllen mit Restzucker ist für 2026 gesperrt. Trockener Ausbau ist sauber machbar.
- **Kaltmazeration** bis zum Anstellen statt Sofortstart, mit täglicher Kontrolle und
  klarem Abbruchkriterium (Spontangärung oder Fehlton → sofort anstellen).
- **Bottich 1 (11,0 kg) wird vorgezogen angestellt**, weil die weiteren Gärbottiche erst
  am 02.–03.09. kommen und die Restmenge sonst 96 h ungeschützt läge. Bewusster Startversatz,
  zwei Chargengruppen.
- **Maische heute nicht schwefeln** — der 4-g-Vorrat wird nach Gärende dringender gebraucht,
  und SO₂ vor dem Anstellen hemmt die Reinzuchthefe.
- ~~**Termine** laufen über `.ics` in den macOS-Kalender.~~ **Überholt am 21.09.2026, siehe unten.** Der Morning-Brief von Mission Control
  liest den Kalender per AppleScript aus (`automation-ops/ki-takte/morning-brief/vorlauf.sh`
  → `data/termine-heute.txt`). **Kein zweites Erinnerungssystem bauen.**
- **Technik:** Vite + TypeScript, Regelengine strikt getrennt von der UI, Vitest,
  gebündelt zu einer `index.html` (vite-plugin-singlefile) + Service Worker.
  Passt zum vorhandenen `sftp-deploy`-Skill und zur `.ftp-credentials.vorlage` (`FILES=index.html`).

**Verworfen:**
- Volles Messpaket (~140 €) — Andis Entscheidung.
- Edelstahltank mit Schwimmdeckel gegen Kopfraum — 6 × 5 L Ballons reichen für 30 L.
- Alles gemeinsam am Dienstag anstellen — hinfällig, weil Dienstag nichts geliefert wird.

**Faktenlage korrigiert gegenüber dem ChatGPT-Handoff:**
- Es sind **3** Gärbottiche à 20 L bestellt, nicht 2 (53,97 € ÷ 17,99 €). Mit dem vorhandenen
  also 80 L brutto gegen 62 L Bedarf — die Kapazitätssorge ist erledigt.
- Lieferung Bottiche **02.–03.09.**, nicht Dienstag 01.09. Ballons (4 × 5 L) **04.09.**
- Die 20,5 % Differenz zwischen 61,0 kg brutto und 48,5 kg entrappt ist geklärt:
  Transportboxen mitgewogen plus Handverlesung mit direktem Ausschuss.
  Für 2027: Brutto und Netto getrennt erfassen.

**Offen:**
- **Presse oder Maischesack vorhanden?** Presstermin ~06.–09.09., Lieferzeiten laufen.
- Welcher Internet-Thermometer im Keller? Bestimmt den Sensor-Adapter (Shelly Cloud /
  Govee / generisches JSON). Wichtig: Die App läuft über HTTPS und kann kein
  unverschlüsseltes Gerät im Heimnetz abfragen (Mixed Content).
- Abnahme des Mockups durch Andi → erst danach geht der Handoff an Codex.

## Nachtrag 30.08.2026 (abends)

- **Remote:** https://github.com/Montoliou/wein-selber-machen.git · `main` · privat.
  `.ftp-credentials` und `node_modules` sind in `.gitignore`.
- **Mockup abgenommen** von Andi. Handoff **H1 (Weinbegleiter MVP)** liegt seither im Postfach:
  `Vault/handoffs/inbox/wein-h1-app-mvp.md`.
- **Alle Chargen werden gleichzeitig angestellt** (Andis Entscheidung, Arbeitsaufwand neben
  dem Beruf). Vorgezogener Start von Bottich 1 verworfen. Auflage: Kühlschrank auf 4–5 °C.
- **Vierter Gärbottich bleibt bestellt** — mit dreien läge der Füllgrad bei 73 % statt 55 %.
- **Neue Regel R-REFRAKTOMETER:** Ein Refraktometer zeigt bei Alkohol systematisch zu hoch an.
  `Messung.methode` ('spindel' | 'refraktometer' | 'sonstige') ist neu im Datenmodell;
  Refraktometerwerte sind von der Gärende-Beurteilung ausgeschlossen. 31 Tests grün.
- **Neu im Spec:** Sammelaktionen über mehrere Chargen (vier synchrone Bottiche einmal erfassen)
  und Umverteilen der drei Ausgangschargen auf vier Gärbottiche beim Anstellen.
- **Bestellt:** Kaliumpyrosulfit + 2 × 3-L-Ballons. Offen: pH-Meter mit Kalibrierlösungen.
- **Presse zurückgestellt** — erst Vorlauf abtropfen, dann nur Trester pressen.

## Sitzung 02.09.2026 — Angestellt und deployt

**App live:** https://www.montolio.de/wein/ — PR #1 gemergt, Startdatensatz auf die echten
vier Bottiche umgestellt.

**Serverumgebung montolio.de:** PHP **8.4**, SFTP auf Port 22, Dokumentenwurzel
`/MLP_MultiAccount_App/`. Der Kellersensor-Proxy ist trotzdem 7.4-tauglich geschrieben —
läuft auf 8.4 unverändert, spart aber Nacharbeit, falls er mal woanders liegt.

**Deploy-Falle (kostete zwei Anläufe):** Das Dokumenten-Wurzelverzeichnis von montolio.de ist
`/MLP_MultiAccount_App/`, **nicht** `/`. Richtig ist `FTP_TARGET_DIR=/MLP_MultiAccount_App/`
plus `FTP_SUBDIR=wein`. Ein Upload nach `/wein/` landet außerhalb des ausgelieferten Bereichs
und liefert 404 bei erfolgreichem Upload. Referenz ist immer `Genogramm/.ftp-credentials`.

**Zwei Defekte der Projekt-Anmeldung** (Meldung liegt im `_kanal` an Jarvis): Es werden keine
Deploy-Zugangsdaten hinterlegt, und die ausgelieferte Vorlage benutzt andere Feldnamen als
der `sftp-deploy`-Skill (`HOST=` statt `FTP_HOST=` usw.). Codex hat die Vorlage im PR korrigiert.

**Handoff-Falle:** Der Prozessor läuft auf dem Mini, die Projekte liegen am MacBook. Ein neu
angelegtes Projekt muss auf dem Mini **geklont** werden, sonst schlägt der Handoff mit
„kein Git" fehl — zusätzlich zum Eintrag in `handoffs/repos.json`.

**Jahrgang:** 48,5 kg auf vier Bottiche (13,13/12,28/12,53/10,58 kg netto, Tara 1,175 kg).
Mostgewichte 56/54/54/50 °Oe, volumengewichtet 53,7. Auf 85 °Oe aufgezuckert (2,63 kg
als gemeinsamer Ansatz, geviertelt). **Startdichte 82 °Oe**, gemessen nach Zucker, Hefe
UND Nährsalz. Angestellt bei 21 °C.

**Rechenfehler zum Merken:** Das Anmachwasser der Hefe (0,5 L auf vier Bottiche) fehlte im
Bezugsvolumen der Zuckerrechnung. Das sind 1,4 % Verdünnung und erklärt rund 1 der 3 fehlenden
°Oe. Künftig entweder in Most statt Wasser rehydrieren oder das Wasser mitrechnen.

**Fachliche Entscheidungen:**
- **Ziel 85 statt 80 °Oe** — Andi: „Wir wollen nicht professionell sein, wir wollen einen
  leckeren, nicht zu trockenen Wein." Die 3-%-Anreicherungsgrenze ist Handelsrecht, kein
  Qualitätsmaßstab. Mehr Alkohol gibt einem säurebetonten Wein Körper.
- **Keine Süßreserve.** Restzucker in der Flasche bleibt für 2026 gesperrt. Weg: trocken
  ausbauen, bei Bedarf im Glas süßen.
- **Nicht nachgezuckert** von 82 auf 85: 0,35 % vol liegen unter der Wahrnehmungsschwelle,
  und Zucker direkt nach dem Anstellen belastet die Hefe osmotisch in ihrer empfindlichsten
  Phase. Option auf spätere Staffelgabe (~69 g je Bottich) bleibt offen.
- **Beim Anstellen nicht geschwefelt**, obwohl 100 g geliefert waren: Freier SO₂ ist nicht
  messbar, jede frühe Gabe bindet sich unsichtbar und verschlechtert das Modell für den Ausbau.
- **Erntezeitpunkt ist der Befund des Jahres:** 30.08. statt 12.10. wie 2025, daher 20 °Oe
  weniger. Merkposten 2027: später lesen. Folge: hohe Säure erwartet, biologischer Säureabbau
  nach der Gärung wahrscheinlich richtig — dann nach Gärende **nicht sofort schwefeln**.

**Offener Review-Punkt:** Bei rot gesperrter Charge ist „Weiter zur nächsten Phase" nicht
deaktiviert. Formal vertretbar (kein Gate an der Stelle), aber ein Nachtrag für H2.

**Werkzeuge:** Tauchspindel Notimin und Schlauchheber mit Gitterfilter vorhanden.
pH-Meter mit Kalibrierlösungen 4/7/10 geliefert — kalibriert wird **nur mit 7,00 und 4,01**,
die 10er verschlechtert die Gerade im Weinbereich.

## Kellersensor (03.09.2026)

**Gerät:** Tuya T&H, Smart-Life-App, ID `bfae48a133806de206k5a7`, EU-Rechenzentrum.
Feldnamen bestätigt: `va_temperature` liefert 212 für 21,2 °C (Zehnerskalierung),
`va_humidity` direkt in %, `battery_percentage` in %.

**Warum ein Proxy:** Die Tuya-Signatur braucht das Access Secret, und das gibt Zugriff
auf ALLE Geräte des Kontos. In einer Browser-App wäre es öffentlich lesbar. Deshalb
`proxy/kellersensor.php` auf montolio.de — Secret bleibt serverseitig, die App bekommt
nur `temperature`, `humidity`, `battery`. Konfiguration in `proxy/kellersensor-config.php`
(gitignoriert), Endpunkt mit Token in `proxy/ENDPUNKT.txt` (gitignoriert).

**Kein App-Eingriff nötig:** Der seit H1 vorhandene Adapter „Generisches JSON" liest das direkt.

**Die App fragt NICHT von selbst ab.** Eine PWA läuft nur im geöffneten Zustand — es gibt
kein Hintergrund-Polling. Deshalb der Job `com.montolio.wein-kellerklima` auf dem Mini
(alle 15 Min): Er ruft den Endpunkt auf, und **der Aufruf ist die Aufzeichnung** — der
Proxy schreibt serverseitig nach `kellerklima.jsonl` fort. Verlauf abrufen mit
`&verlauf=1&n=500`. Arbeitsteilung: Smart-Life-App überwacht und alarmiert durchgehend,
der Weinbegleiter zeigt und protokolliert.

**Deploy des Proxys:** `DEPLOY_FILES` in `.ftp-credentials` vorübergehend umstellen, aus
`proxy/` deployen, danach **zwingend zurücksetzen** — sonst lädt der nächste App-Deploy
die falschen Dateien.

**Alarmschwellen im Gerät** (nicht in der App): Obergrenze Temperatur steht auf 28 °C für
die Gärung. **Am Presstag auf 18 °C senken** — im Ausbau ist 28 °C keine Warnung mehr,
sondern längst zu spät. Genau daran ist der 2025er im warmen Keller gestorben.

## Geräteabgleich (04.09.2026, H5 live)

**Warum:** Andi am 03.09.: „Wir haben keine Datensynchronität zwischen MacBook, iPhone
und iPad. Das ist ein Bug, kein Feature." Ich hatte den Sync am 02.09. als H2 zugesagt
und dann liegen lassen — das war mein Fehler, keine Designentscheidung.

**Wie:** `proxy/sync.php` auf montolio.de/wein/, Konfiguration `proxy/sync-config.php`
(gitignoriert, gleicher Token wie der Kellersensor). Kanonische Datei liegt AUSSERHALB des
Web-Verzeichnisses (`dirname(__DIR__,2)/weinbegleiter-sync/sync.json`), Schreiben unter
flock, temporäre Datei + rename, letzte zehn Fassungen als `sync-<zeit>.json`. **Keine
Datenbank** — Vereinigungsmenge über ids, bei gleicher id gewinnt `zuletztGeaendert`,
Löschungen als Grabsteine in `geloescht`. Die App gleicht beim Start, nach jedem Speichern
und beim Online-Gehen ab; offline bleibt alles benutzbar. Unter „Mehr": „Abgleich: <Zeit>"
und „Jetzt abgleichen".

**Neues Gerät einrichten:** einmalig `https://www.montolio.de/wein/?sync-token=<Token>`
öffnen (Token aus `proxy/ENDPUNKT.txt`). Die App speichert ihn lokal und entfernt ihn aus
der Adresszeile. Danach holt sie den kanonischen Stand, statt einen Startdatensatz zu säen.

**Die Falle, die ich beim Review gefunden habe:** Die Kennungen des Startdatensatzes sind
fortlaufend nummeriert (`m-27`, `e-42`) und verschieben sich, sobald `startdaten.ts` sich
ändert. Ein frisches Gerät, das erst sät und dann mischt, verliert still fremde Datensätze
gleicher Kennung — am 04.09. stand `e-42` auf zwei Geräten für zwei verschiedene
Ereignisse. Fix im Branch: **erst kanonischen Stand holen, nur ohne Server säen.**
Langfristig gehören inhaltsabgeleitete Seed-Kennungen her; solange nichts am Seed geändert
wird, ist es ungefährlich.

**Fotos** sind bewusst nicht im Abgleich (README „Offene Punkte").

**Testen ohne Produktion zu verschmutzen:** Wegwerf-Datensätze mit eindeutigen ids
anlegen und am Ende per Grabstein löschen. Grabsteine für nie existierende ids sind
harmlos. So lief die Abnahme am 04.09.: leerer Server → A; B → A∪B; B löscht → weg;
veraltetes A → bleibt weg.

**Testlehre vom 04.09.:** Nie einen Token aus dem Gedächtnis in eine Test-URL tippen — der
erste Live-Test scheiterte an einem falsch erinnerten Token (403) und sah aus wie ein Codefehler.
Token immer aus `proxy/ENDPUNKT.txt` lesen; wenn er in eine Browser-Adresse muss, über eine
lokale Weiterleitungsseite, damit er nicht im Chat landet. Und: macOS hat kein `timeout`.

**iOS-Falle vom 04.09.:** Home-Bildschirm-App und Safari haben getrennte Datenbanken.
Ein Export aus Safari zeigt einen frischen Startdatensatz, nicht die echten Daten.
Mit dem Abgleich ist das erledigt — beide Instanzen holen denselben Serverstand.

## Oberfläche nach Situationen (04.09.2026, H6 live)

**Anlass:** Andi nach zwei Tagen Betrieb: *„Es wirkt als hätte ein Schüler ein
Softwareprojekt gebaut."* Er hatte recht — H1 hat eine Funktionsliste in Bildschirme
übersetzt, H2 bis H4 haben Symptome geflickt. Der Fehler lag in der Spezifikation.

**Die Umkehr:** `docs/ux-konzept.md` — erst die fünf Situationen (Runde am Bottich,
Blick vom Sofa, Presstag, Ausbau-Kontrolle, Schreibtisch), dann je Situation **ein**
Bildschirm, dann das Gerät. Bildschirme, die keiner Situation dienen, gibt es nicht.
Von Andi abgenommen, ebenso die Mockups v3 (iPad, Schreibtisch).

**Ein Code, drei Layouts:** `app/src/ui/layout.ts` mit `layoutKlasse(breite)` —
unter 600 Telefon, unter 1200 Tablet, darüber Schreibtisch. Die 1200er-Grenze ist
bewusst gewählt: ein iPad im Querformat hat 1000–1180 px und **muss** Tablet bleiben.

**Die Runde** ersetzt das Erfassungsformular: ein Gefäß füllt den Bildschirm, links
die Werte von zuletzt mit Trendpfeil, rechts die phasengerechten Felder. Ein
Zeitstempel je Runde. Nach dem Speichern Befund aus der Regelengine, **kein
Autosprung**, „Weiter → Bottich n" und 30 Sekunden Rücknahme. Wischen braucht eine
Mindeststrecke, damit ein Tippen nicht wechselt.

**Der Gate-Fluss** führt eine Prüfung je Bild; fehlt eine Messung, steht das Feld
direkt in der Prüfung. Sind alle grün, folgt die Handlung — beim Press-Gate Vorlauf
und Presswein mit Volumen, Kopfraum und Gefäß, dann „Zwei Chargen anlegen und
Maische archivieren".

**Testen ohne Produktion zu berühren:** `navigator.onLine` auf false setzen **und**
`window.fetch` für `sync.php`/`kellersensor.php` blockieren, dann lokal die Phase
manipulieren. Danach lokale IndexedDB löschen und den Serverstand per Sonde
gegenprüfen. So lief die H6-Abnahme; der Server blieb bei 50 Messungen.

**Falle in der Testumgebung:** Die Browser-Vorschau ändert die Viewportbreite, ohne
ein `resize`-Ereignis auszulösen. Die Layoutklasse wirkt dann eingefroren. Erst
`window.dispatchEvent(new Event('resize'))` oder ein Neuladen zeigt das echte
Verhalten — das war ein falscher Alarm im Review.

## H7 und H8 live (05.09.2026)

**Der Leitsatz, der aus zwei Fehlern desselben Tages entstand:** *Ein Termin, der eine
Tatsache ankündigt, wird eingelöst, nicht abgehakt.* Am 04.09. konnte Andi zweimal eine
Absicht abhaken, aber die zugehörige Tatsache nicht erfassen — Nährsalz in der Runde,
dann die Ballon-Lieferung. Beide Male lag der Fehler in meinem Spec, nicht im Bau.

**H7 (Zugaben in der Runde):** Zugaben je Gefäß mit Menge, **vorberechnet aus der
Fachschicht** (`naehrsalzPlan`, `zuckerFuerOechsle`, `schwefelDosierung`) — keine Formel
ist in der Oberfläche nachgebaut. Die vorbelegte Begründung nennt den Rechenweg im
Klartext. Vorratskopplung sagt bei Nichtbuchung den Grund („wird in g geführt, diese
Zugabe in ml"). Fälliger Termin erscheint am Gefäß und gilt durch die Zugabe als erledigt.

**Schwachpunkt zum Merken:** Die Zuordnung Termin → Zugabeart läuft über Textsuche im
Terminnamen (`/nährsalz|naehrsalz/i`). Wird ein Termin umbenannt, bricht die Kopplung
**still** — er erscheint dann nicht mehr in der Runde.

**H8 (Gefäße verwalten):** `behaelterVerfuegbar()` in `domain/regeln.ts` ist die einzige
Quelle für „ist dieses Gefäß benutzbar" — vorher beantworteten Auswahl und Anzeige
dieselbe Frage verschieden, weshalb gelieferte Gefäße dauerhaft als „ab <Datum>" standen.
Ausmustern mit Pflichtgrund statt Löschen, weil `volumenHistorie` und Ereignisse dauerhaft
auf die id zeigen.

**Deploy-Kniff:** `deploy.sh` liest `./.ftp-credentials` und die Pfade aus `DEPLOY_FILES`
relativ zum Arbeitsverzeichnis. Für die App wird daher **aus `app/dist/` heraus** deployt,
mit einem **Symlink** auf die Datei im Projekt-Root — keine Kopie, damit das Passwort nicht
dupliziert wird. Symlink danach entfernen.

## Erinnerungen: direkt in den Kalender, nie als Datei (21.09.2026)

**Der Fehler:** Am 10.09. bat Andi „Erinnerst du mich an die Messung?". Ich habe eine
`.ics`-Datei erzeugt und mit „Doppelklick importiert sie" übergeben. Importiert wurde sie
nie, und ich habe nie nachgesehen. **Elf Tage ohne eine einzige Erinnerung** — keine
Gärende-Spindel, kein pH, kein Presswein-Abstich. Der Presswein stand zwölf Tage auf
schwerem Trub, genau die Lage, in der er 2025 gekippt ist.

Das ist strukturell der Fehler von 2025, den das UX-Konzept wörtlich benennt: *„Die App
muss ihn holen — 2025 kam niemand."* Ich hatte das selbst zitiert und dann eine Erinnerung
gebaut, die ihn nicht holt, sondern von ihm geholt werden muss.

**Ab jetzt:**
- Termine werden **direkt** über den Google-Kalender-Connector angelegt, im Kalender
  **„Andi Privat"** (`ps0cluvcc0i7f4n8jj3u39730o@group.calendar.google.com`).
- **Nach dem Anlegen wird geprüft**, dass sie dort stehen (`list_events` mit `fullText`).
- Jeder Termin trägt die vollständige Anleitung im Text, Popup-Erinnerung zur Startzeit.
- Keine Datei übergeben, die erst eine Handlung von Andi braucht, um zu wirken.

**Angelegt am 21.09.:** Presswein riechen (21.09.), Spindel + pH (22.09.), Presswein
abziehen (22.09.), Ballons bestellen (23.09.), Spindel 2 (24.09.), Vorlauf-Abstich
(26.09.), Trauben zählen (27.09.), Ausbau-Kontrolle alle 14 Tage ab 10.10., zwölfmal.

**AppleScript auf Calendar.app hat keine Berechtigung**, und die Kalenderablage unter
`~/Library/Group Containers/group.com.apple.calendar` ist aus dem Sandkasten nicht lesbar.
Prüfen geht nur über den Connector.

## Stand nach dem ersten Abstich (26.09.2026)

**Gefäße (Andis Nummerierung, orange Aufkleber):** Ballon 1–5 = Vorlauf, je 5 L, bis in den
Hals, zusammen etwa 26–27 L. Ballon 6 = 3-L-Ballon, **leer**. **Ballon 7 = Presswein**, ~5 L.
Frühere Termine nannten den Presswein „Gärballon 6" — gilt nicht mehr.

**Messwerte:** pH Vorlauf 3,28, Presswein 3,17. Presswein −6 °Oe (durchgegoren). Vorlauf:
Mischung Ballon 1–3 bei −4 °Oe, Ballon 4/5 unter der Skala. Alkohol rund 11 % vol.

**Schwefeln über Stammlösung** 1 g Kaliumpyrosulfit auf 100 ml = 10 mg/ml, nie Zehntelgramm
abwiegen. Presswein 12 ml (am 26.09. erledigt). Vorlauf 16 ml je 5-L-Ballon, **erst nach
bestätigtem Gärende** (Nachmessung Ballon 1 am 29.09., Vergleichswert −4).

**Biologischer Säureabbau verworfen** (Andi, 23.09., Aufwand-Nutzen). Damit ist das Schwefeln
Pflicht, weil es einen spontanen Abbau blockiert.

**Messgeräte:** Alte Spindel am 23.09. zerbrochen. Neue Mostwaage reicht bis −3 °Oe
(SG 0,997), Wasserprobe bei 21,5 °C ergab knapp unter 1,000 → kein Versatz. Hat im
Messzylinder zu wenig Tiefgang; gemessen wird im Bottich oder aus dem Schlauchstrahl beim
Abziehen. **Feinspindel 0,990–1,020 fehlt noch, wird vor dem Abfüllen gebraucht.**
Refraktometer nur für Most (R-REFRAKTOMETER).

**Oktober: eigene Reben**, rot und weiß, 2025 etwa 15 kg / 11 L. Die Lese vom 30.08. war
ein Geschenk eines Nachbarn — 2027 rechtzeitig nachfragen.

**App-Lücken, die der Abstich offengelegt hat:**
- Press-Gate kennt **ein Gefäß je Fraktion**. Der Vorlauf liegt in fünf Ballons.
- Messwerte sind reine Zahlen, **„unter der Skala" ist nicht abbildbar**.
- **Kein Abstich-Gate**, keine Ausbau-Statistik, keine Ausbau-Termine. Die App deckt die
  Gärphase ab; den Ausbau trägt derzeit der Google-Kalender.
- Schwefeldosis kommt in Gramm, gebraucht werden **Milliliter Stammlösung**.

## Ausbau-Umbau (26.09.2026)

**Mockup v4** (`outputs/mockup-v4-ausbau.html`) von Andi abgenommen: Keller, Kontrolle am
Ballon, Abstich. Drei Entscheidungen darin: Füllstand als Stufe statt Liter, **eine Charge je
Gefäß** zusammengefasst im Los, Keller als Startbildschirm im Ausbau.

**Domäne fertig** (Claude-Seite, `ausbau.test.ts`, 90 Tests grün): `Charge.los`,
`herkunftIds`, `Behaelter.regalPosition`, `Messung.grenze`, Messtyp `fuellstand`,
`fuellplan()`, `abstichGate()`, `stammloesungMl()`. Gärende-Gate wertet Werte jenseits der
Skala als nicht beweisend. Kontrollintervall 14 statt 21 Tage.

**Reihenfolge der Handoffs:** H11 (Wiki-Startseiten nachtragen) und H10 (Lose, Abstich,
mehrere Gefäße) liegen im Postfach. **H12 (Keller, Kontrolle am Ballon) erst nach dem Merge
von H10 einstellen** — beide ändern `app.ts`. Aufgeteilt, weil H7 als großer Auftrag im
Nutzungslimit abgebrochen ist. H12 wird bis zur ersten Ausbau-Kontrolle am 10.10. gebraucht.

**Nach H10:** Andi trägt den Jahrgang nach — Press-Gate mit Zeitpunkt 09.09. und den Abstich
vom 26.09. Erst dann stimmt der Stand in der App wieder.

**Die App legt keine Kalendertermine an.** Bewusst nicht ins Mockup geschrieben: Sie kann nur
`.ics` erzeugen. Termine pflegt Lucius im Google-Kalender „Andi Privat".

## Review H10 und H11 (04.10.2026)

**H11 (PR #11) abgenommen.** Im Browser mit einem alten Datenstand (sieben Wiki-Seiten)
geprüft: Nach dem Laden stehen alle zwölf da. Bereit zum Merge.

**H10 (PR #12) nicht abgenommen.** Durchgeklickt mit den echten Zahlen (Press-Gate 09.09.,
Abstich 26.09.). Drei Fehler lagen in **meiner** Domäne, alle behoben und per Merge-Commit
`6a37900` in den H10-Branch gebracht:
- Abstich-Gate verlangte das Gärende je Gefäß → nie bestätigt, Schwefel dauerhaft gesperrt.
  Jetzt `gaerendeGateFuerLos()`: alle Messungen des Loses als eine Reihe.
- Füllplan legte 18,23 L in einen 20-L-Gärbottich. Jetzt `istAusbaugefaess()`
  (Kunststoff nur als Zwischengefäß), eigene Prüfung `abstich-ausbaugefaess`.
- Restgrenze 1,5 → 2,0 L; der echte Presswein (6,5 L) wurde abgewiesen.
Sieben Oberflächenbefunde gehen als **H10b** an Codex, Basis ist der H10-Branch.
Wichtigster: Das Press-Formular bricht bei `plan.reichtNicht` ab, bevor es die eingegebenen
Liter ansieht, mit pauschaler Meldung.

**Lehre:** Die Tests von H10 liefen grün, und die Domänentests auch — trotzdem wäre der
Abstich im echten Betrieb nie zum Schwefeln gekommen. Gefunden hat es erst das Durchklicken
mit Andis tatsächlicher Messweise (ein Gefäß stellvertretend). Testfälle mit echten Abläufen
schreiben, nicht mit idealisierten.

**Reihenfolge:** H10b → Review → PR #12 mergen → H12 einstellen. H12 muss bis zur Kontrolle
am 10.10. nicht fertig sein; die Kontrolle funktioniert auch über den Kalendertermin.

## H11 live (09.10.2026)

PR #11 gemergt und deployt, live byteidentisch mit dem Build (286.506 Bytes). Mitgeliefert:
die fünf Playbooks im Wiki und die Domänenkorrekturen vom 04.10. (Gärende je Los,
Ausbaugefäß-Prüfung, Restgrenze 2 L, Kontrollintervall 14 Tage, Füllstand-Stufe). Die
Oberfläche nutzt die neuen Domänenfunktionen erst mit H10/H10b. Die Wiki-Seiten erscheinen
beim nächsten Öffnen der App und wandern über den Abgleich auf alle Geräte.

**Vorlauf am 09.10. geschwefelt** (Gärende bestätigt, Ballon 1 −4 °Oe wie am 26.09.). Der
Wein klärt von oben. Zweiter Abstich in etwa 4–8 Wochen, wenn der Feintrub fest liegt.

## Review H10b (PR #13, 09.10.2026)

**Abgenommen.** Im Browser mit den echten Zahlen durchgespielt (Press-Gate 09.09., Abstich
26.09., Schwefel 09.10.), 110 Tests grün. Alle sieben Punkte erfüllt: Klickschleife statt
fester Prüfungszahl, Press-Formular nimmt den echten Presswein an (5,0 L + Vermerk
„Auffüllflasche 1,5 L"), Bottiche nur als Zwischengefäß und nicht vorangekreuzt, eigener
Schwefelzeitpunkt, Literanzeige statt „Menge offen", kein Funktionsname im Text, Konflikt
Vorlauf/Presswein sofort sichtbar.

**Kleiner Restpunkt:** Die Schwefelmenge nach dem Abstich ist nicht änderbar. Die App
speichert ihren Vorschlag (16,8 ml je 5,3 L), Andi hat real 16 ml gegeben. 5 % Abweichung,
für den Nachtrag hinnehmbar; gehört als Kriterium in H12.

## H10 live, H12 im Postfach (05.12.2026)

**H10 + H10b deployt** auf Andis „ja deploy h10" (gemergt hatte er am 19.10. selbst, deployt
war es bis heute nicht — sieben Wochen lag die fertige Ausbau-Ansicht ungenutzt). Live
byteidentisch mit dem Build (319.115 Bytes), 110 Tests grün. **Lehre:** Merge ≠ live. Nach
einem Merge durch Andi selbst nachsehen, ob deployt ist (Bytegröße live gegen Build).

**H12 (Keller-Startbildschirm, Kontrolle am Ballon) im Postfach**, ergänzt um K8: Schwefelmenge
änderbar (Restpunkt aus dem Review von H10b).

**Noch offen:** Andi trägt den Jahrgang nach (Press-Gate 09.09., Abstich 26.09., Schwefel
26.09./09.10.). Ohne Nachtrag gibt es keine Lose und keinen Abstich-Fluss für den zweiten
Abstich. Anleitung dazu kommt zusammen mit der Abstich-Anleitung.

**Messgeräte ab 05.12.:** **Keine Feinspindel vorhanden.** Andi hielt „die lange" dafür; das
Foto zeigt eine Spindel 1,000–1,100 („Reading under meniscus", vermutlich die Mostwaage vom
September). Ich hatte „die lange ist die Feinspindel" vorschnell bestätigt, ohne das Gerät zu
sehen — bei Messgeräten erst Foto der Skala, dann Urteil. Vinoferm 0,985–1,003 ist weiter zu
bestellen (Shopseite blockiert automatische Abrufe, Lagerstand ungeprüft). Zusätzlich hat
Andi eine Tauchspindel nachbestellt (Ersatz für die zerbrochene Notimin).

**Kalender:** Der Connector „small-business google-calendar" liefert einen Anmeldefehler, der
zweite Google-Kalender-Connector (`mcp__b071725d-…`) funktioniert. Am 05.12. darüber die Serie
„Wein: Ausbau-Kontrolle" auf den neuen Stand gebracht (Gefäßliste, Nachfüllen mit trockenem
Rotwein, Kahm-Hinweis) und „Feinspindel bestellen" für 07.12. 18:00 angelegt, beides geprüft.

## Zweiter Abstich (05.12.2026)

Kahmhaut auf allen Ballons (Pegel gesunken, kein CO₂-Schutz mehr), Geruch überall sauber.
Sofort abgestochen, nach Andis Vorschlag über **einen** Bottich statt drei. Alles mit 3 ml
Stammlösung je Liter (≈ 30 mg/L). Neu im Regal: Vorlauf in Ballon 1 (ehemals 5), 3, 4, 5, 6;
**Presswein jetzt im Glas des ehemaligen Ballons 2, beschriftet „7"**. Aufgefüllt mit
trockenem Kaufwein (Bon Soir Rouge, 6 g/L Zucker), höchstens 0,5 L je Ballon; Ballon 6
enthält rund ein Sechstel Kaufwein. Füllregel ab jetzt: 1–2 cm unter den Stopfen.
**Lehre:** Bei Kaufwein erst den Zucker prüfen (QR-Code „Zutaten und Nährwerte"), die
Regalangabe „trocken" reicht nicht — trocken darf bis 9 g/L haben.
Noch offen: Jahrgang in der App nachtragen (Press-Gate 09.09., Abstiche 26.09. und 05.12.,
Schwefel 26.09., 09.10., 05.12.) — Andi: „nächste Woche reicht". Kalendertermin
„Wein: Jahrgang in der App nachtragen" Sa 12.12. 10:00 angelegt und geprüft. Stichwort, mit
dem Andi kommt: **„App-Nachtrag Jahrgang 2026"** → dann geführt durch die App (Zahlen aus
`journal/2026-jahrgang.md`, Gefäßbelegung nach dem 05.12. beachten).
