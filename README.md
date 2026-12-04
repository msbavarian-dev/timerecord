# Stundenzettel

Web-App (PWA) zum Erfassen der täglichen Arbeitszeit auf dem Handy. Am Monatsende erzeugt sie ein PDF im Layout des Papier-Stundenzettels, das du direkt per WhatsApp oder E-Mail verschicken kannst.

## Features

- Tageseinträge mit Beginn, Pause, Ende und Tätigkeit, mit "Jetzt"-Button für die aktuelle Uhrzeit
- Urlaub und Krank als eigene Tagesarten
- Automatische Summen: Gesamtstunden, gearbeitete Tage, Sonntags- und Feiertagsstunden, genommener Urlaub
- Schichten über Mitternacht und bayerische Feiertage werden berücksichtigt
- PDF-Export mit Unterschrift per Finger, Ansehen, Speichern oder Teilen
- Funktioniert offline und lässt sich als App auf dem Startbildschirm installieren
- Keine Cloud und kein Server: Alle Daten bleiben im Browser des Geräts. Über die Einstellungen lässt sich eine Sicherung erstellen.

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

## Hinweis für Änderungen

Nach Änderungen an den App-Dateien die Cache-Version in `sw.js` erhöhen (`stundenzettel-v1` → `stundenzettel-v2`), damit die Geräte die neue Version laden.

## Datenschutz

Das Repository enthält nur den App-Code, keine Namen, Firmen oder Arbeitszeiten. Der Firmenname wird erst im Browser des Nutzers gesetzt, entweder beim ersten Start oder über `#firma=...` im Link.

## Lizenz

Noch nicht festgelegt. Eine `LICENSE`-Datei (z. B. MIT) kannst du über "Add file → Create new file → LICENSE" auf GitHub anlegen. jsPDF steht unter MIT-Lizenz.
