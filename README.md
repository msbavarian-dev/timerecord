# Stundenzettel

Web-App (PWA) zum Erfassen der täglichen Arbeitszeit auf dem Handy. Am Monatsende erzeugt sie ein PDF im Layout des Papier-Stundenzettels, das du direkt per WhatsApp oder E-Mail verschicken kannst.

## Features

- Tageseinträge mit Beginn, Pause, Ende und Bemerkung, mit "Jetzt"-Button für die aktuelle Uhrzeit
- Urlaub und Abwesend als eigene Tagesarten
- Automatische Summen: Gesamtstunden, gearbeitete Tage, Sonntags- und Feiertagsstunden, genommener Urlaub
- Schichten über Mitternacht und bayerische Feiertage werden berücksichtigt
- PDF-Export mit Unterschrift per Finger, Ansehen, Speichern oder Teilen
- Funktioniert offline und lässt sich als App auf dem Startbildschirm installieren
- Dunkelmodus: folgt automatisch der Einstellung des Handys
- Keine Cloud und kein Server: Alle Daten bleiben im Browser des Geräts.
- Datensicherung als Datei (über die Einstellungen oder direkt nach dem Versenden des PDFs). Ist die letzte Sicherung älter als 30 Tage, erinnert die App oben daran.

## Version

Aktuelle Version: **1.1.0** (steht in der App unter ⚙ Einstellungen ganz unten).

- Neue Funktion: zweite Stelle erhöhen, z. B. 1.0.0 → 1.1.0
- Fehlerbehebung: dritte Stelle erhöhen, z. B. 1.1.0 → 1.1.1

Die Version steht an zwei Stellen, die immer gleich sein müssen: `APP_VERSION` in `app.js` und der Cache-Name in `sw.js` (z. B. `stundenzettel-1.1.0`). Eine neue Version im Cache-Namen sorgt dafür, dass die Handys alle Dateien neu laden.

## Schnellstart

Die App ist reines HTML, CSS und JavaScript und braucht keinen Build.

Lokal ausprobieren:

```bash
python -m http.server 8080
```

Danach `http://localhost:8080` öffnen.

Auf dem Handy muss die App einmal über **https** erreichbar sein, z. B. über GitHub Pages oder Netlify. Danach läuft sie offline. Die Installation auf dem Handy und die Bedienung stehen in der [ANLEITUNG.md](ANLEITUNG.md).

## Projektstruktur

| Datei | Zweck |
|---|---|
| `index.html` | Oberfläche und Dialoge |
| `app.js` | Logik: Erfassung, Berechnung, Feiertage, PDF-Export |
| `app.css` | Styling |
| `sw.js` | Service Worker für den Offline-Cache |
| `manifest.webmanifest` | PWA-Manifest |
| `jspdf.umd.min.js` | PDF-Erzeugung ([jsPDF](https://github.com/parallax/jsPDF) 4.2.1) |


## Datenschutz

Das Repository enthält nur den App-Code, keine Namen, Firmen oder Arbeitszeiten. 

## Lizenz

Noch nicht festgelegt. Eine `LICENSE`-Datei (z. B. MIT) kannst du über "Add file → Create new file → LICENSE" auf GitHub anlegen. jsPDF steht unter MIT-Lizenz.
