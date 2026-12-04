# Stundenzettel-App

Web-App zum Erfassen der täglichen Arbeitszeit auf dem Handy. Am Monatsende erzeugt sie ein PDF im Layout des Papier-Stundenzettels.

## Auf das Handy bringen

Die App muss einmal über **https** erreichbar sein. Danach läuft sie auch offline. Kostenlose Möglichkeiten:

- **Netlify Drop:** https://app.netlify.com/drop öffnen und den ganzen Ordner `Stundenzettel-App` hineinziehen. Du bekommst eine Adresse wie `https://xyz.netlify.app`. Melde dich mit einem kostenlosen Konto an, damit die Seite dauerhaft bestehen bleibt.
- **GitHub Pages:** Ordnerinhalt in ein Repository hochladen und unter *Settings → Pages* aktivieren.

Hinweis: Die Seite ist öffentlich erreichbar. Sie enthält aber nur die App, keine Firmennamen, Namen oder Arbeitszeiten.

**Firmenname per Link:** Häng an die Adresse `#firma=` und den Firmennamen an, z. B. `https://DEIN-NAME.github.io/stundenzettel/#firma=Muster%20GmbH`. Leerzeichen schreibst du als `%20`, `&` als `%26`. Beim ersten Öffnen übernimmt die App den Namen. Der Teil nach `#` wird nie an den Server geschickt. Gib diesen Link nur intern weiter, z. B. in einem freigegebenen Ordner.

Fehlt der Name oder die Firma, fragt die App beim ersten Start danach.

**Wichtig:**
- Die Daten gehören zur Web-Adresse. Wechselt die Adresse, ist die App leer. Vorher also eine Sicherung erstellen und sie danach in der neuen App laden.
- **iPhone:** Zuerst zum Home-Bildschirm hinzufügen, dann erst Zeiten eintragen. Die App auf dem Home-Bildschirm hat ihren eigenen Speicher, getrennt von Safari. Fragt die App dort beim ersten Start noch nach der Firma, trag sie einfach ein.

Dann die Adresse auf dem Handy öffnen:

- **Android (Chrome):** Menü ⋮ → *Zum Startbildschirm hinzufügen* bzw. *App installieren*
- **iPhone (Safari):** Teilen-Symbol → *Zum Home-Bildschirm*

## Bedienung

- **Tag antippen:** Beginn, Pause (Minuten), Ende und eine Bemerkung eintragen. Mit *Jetzt* übernimmst du die aktuelle Uhrzeit. Das Ende kann auch später nachgetragen werden.
- **Uhrzeit wählen:** Beginn oder Ende antippen. Auf der Uhr zuerst die Stunde wählen (außen 1–12, innen 13–23 und 00), danach die Minute. Antippen springt auf 5-Minuten-Schritte, für jede einzelne Minute den Zeiger ziehen. Mit *OK* übernehmen. Mit ✕ neben dem Feld leerst du die Uhrzeit wieder.
- **Urlaub / Abwesend:** über die Auswahl oben im Tag. Urlaubstage zählen für „Genommener Urlaub“.
- **Wie letzter Arbeitstag:** übernimmt die Zeiten und die Bemerkung des letzten Arbeitstags.
- **Monat abschließen & PDF:** Summen prüfen (sie lassen sich bei Bedarf ändern), mit dem Finger unterschreiben und dann *PDF senden* (WhatsApp, E-Mail …). Die Zeile für den Arbeitgeber bleibt leer.
- **Hell / Dunkel:** Mit dem Symbol oben neben ⚙ schaltest du um (☾ = dunkel, ☀ = hell). Die App merkt sich deine Wahl. Am Anfang ist sie hell.
- **Sprache:** Unter ⚙ Einstellungen ganz oben wählst du Deutsch, English oder Čeština. Das gilt nur für die App. Das PDF ist immer deutsch.
- **⚙ Einstellungen:** Name und Firma; Feiertage Mariä Himmelfahrt und Augsburger Friedensfest; Datensicherung.

## So wird gerechnet

- Dauer = Ende − Beginn − Pause, als Dezimalstunden (z. B. 8,25 = 8 Std. 15 Min.).
- Liegt das Ende vor dem Beginn (z. B. 22:00–06:00), gilt die Schicht als über Mitternacht. Sie zählt komplett zum Tag, an dem sie beginnt.
- Sonntagsstunden sind Stunden an Sonntagen, Feiertagsstunden sind Stunden an Feiertagen in Bayern. Ein Feiertag an einem Sonntag zählt nur als Feiertag, nicht doppelt.
- Einzelne Tage kannst du im Tag mit dem Haken *Feiertag* selbst als Feiertag markieren oder die Markierung entfernen.

## Daten

Alle Daten liegen nur im Browser auf deinem Handy. Es gibt keinen Server und keine Cloud. Lege über ⚙ → *Sicherung erstellen* ab und zu eine Sicherung an. Das ist wichtig, falls du den Browser-Speicher löschst oder das Handy wechselst. Ist die letzte Sicherung älter als 30 Tage, erinnert dich die App oben mit einem Hinweis daran. Nach *PDF senden* bietet sie außerdem an, gleich eine Sicherung zu speichern.

## Für Änderungen an der App

Bei jeder Änderung die Versionsnummer erhöhen: bei einer neuen Funktion die zweite Stelle (1.0.0 → 1.1.0), bei einer Fehlerbehebung die dritte (1.1.0 → 1.1.1). Sie steht in `app.js` (`APP_VERSION`) und in `sw.js` (Cache-Name, z. B. `stundenzettel-1.1.0`). Beide Stellen müssen gleich sein. Erst die neue Nummer in `sw.js` lässt die Handys die neue Version laden.

Dateien: `index.html`, `app.css`, `app.js`, `i18n.js` (Texte der Oberfläche), `sw.js`, `manifest.webmanifest`, die Icons und `jspdf.umd.min.js` (jsPDF 4.2.1, MIT-Lizenz).
