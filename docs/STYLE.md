# Gestaltung und Bedienung

Referenz für Aussehen und Verhalten ist der Prototyp in `docs/prototyp/` (Bildschirmfotos und Quelltext). Diese Datei fasst die Regeln zusammen.

## Grundhaltung

- **Modernes Werkzeug**, kein Fantasy-Kitsch: keine Pergament-Texturen, keine verschnörkelten Schriften, keine Verläufe als Dekoration, keine Emojis als Symbole.
- Stimmung entsteht über den **Akzent pro Kampagne** (Farbe, optional Überschriftenschrift), nicht über Dekoration.
- Lesbarkeit und Tempo vor Effekten.

## Farben

Dunkles Design ist Standard, helles Design wählbar. Werte für Dunkel (aus dem Prototyp):

| Rolle | Wert |
|---|---|
| Hintergrund | `#14161b` |
| Fläche (Panel) | `#1d2028` |
| Fläche erhöht / Knopf | `#252935` |
| Linie | `#2e3340` / `#3a4050` |
| Text | `#e8e9ee` |
| Text gedämpft | `#a7adba` |
| Überschriften | `#f3f1ea` |
| Akzent (Standard D&D) | `#e3a94f`, Text auf Akzent `#1a1408` |
| Spielermodus-Akzent | `#5fa86b`, Text darauf `#0d1a10` |
| Lebensbalken | gut `#5fa86b`, mittel `#d9a441`, kritisch `#d0644f` |
| Aktiv-Hintergrund (Auswahl) | `#3a3222` |

- Kontrast mindestens 4.5:1 für Text, auch für kleine graue Beschriftungen.
- Links, Rahmen und die Auswahl tragen die **Farbe der Kampagne**. Als Text wird sie so weit aufgehellt (hell: abgedunkelt), bis sie auf jeder Fläche gut lesbar ist; der Auswahl-Hintergrund ist mit ihr getönt. Der Wert in der Tabelle gilt nur ohne Kampagne.
- Farben, die unterschieden werden müssen, unterscheiden sich auch in der Helligkeit.
- Glossar-Begriffe bekommen pro Art eine Farbe aus dem Profil (z. B. Zustände, Styles, Skills), nur als Textfarbe oder dezente Unterstreichung.
- Helles Design: dieselben Rollen, eigene Werte; in Stufe 0 festlegen.

## Schrift

- Oberfläche: **Inter** (400, 500, 600, 700).
- Überschriften und Namen von Einträgen: **Source Serif 4** (600, 700).
- Beide lokal eingebunden.
- Grundgröße 15 px, Beschriftungen 12 px in Großbuchstaben mit leichter Sperrung, große Titel 28–40 px.

## Formen und Abstände

- Panels mit 12 px Radius, Knöpfe 8 px, Chips voll gerundet.
- Abstände in Schritten von 4 px; zwischen Panels 14 px.
- Touch-Flächen mindestens 44 px hoch (das Surface wird auch mit Finger und Stift bedient).

## Icons

- Linien-Icons aus **Lucide**, lokal eingebunden; fehlt etwas, zeichnen wir es im selben Raster (24 × 24, Linie 2) in `src/core/icons/ownIcons.ts`. Alle Namen stehen in `src/core/icons/icons.ts`.
- Icons ergänzen Text. Allein stehen sie nur bei eindeutigen Knöpfen (schließen, Pfeile, neu würfeln, Suche auf schmalen Fenstern), dann mit `aria-label`.
- Jeder Eintragstyp hat sein festes Icon, überall dasselbe: Gruppen, Suche, Angepinnt, Netz, Verknüpfungen. Eigene Typen bekommen ein neutrales Schild.
- Ein Icon erbt Schriftgröße und Farbe des Textes. Gut und schlecht unterscheiden sich durch Pfeil **und** Farbe.
- Reicht der Platz nicht, verschwinden zuerst Icons neben Text, nicht der Text (Kopf und Würfelleiste bis 1340 px). Bei der Suche steht bis 1500 px nur die Lupe, damit der Kampagnenname ganz zu lesen ist.

### Zustände

- Aktive Zustände als Chips mit Stufe und ✕. „Zustände wählen“ klappt alle Zustände des Systems als Kacheln auf; antippen schaltet an und aus, die Kacheln bleiben offen. Belastende und hilfreiche Zustände stehen getrennt; hilfreiche haben einen grünen Rahmen. „Eigener Zustand …“ nimmt Namen und Wirkung auf.
- Darunter „Auswirkungen“, gebündelt: Würfe, Aktionen, Bewegung, Schaden und Trefferpunkte, Angriffe gegen dich, Sonstiges. Gleiche Texte erscheinen einmal mit allen Quellen.

## Bildschirmaufbau

### Grundgerüst (Meister)

```
┌──────────────────────────────────────────────────────────────┐
│ ← Kampagnen │ Kampagne · System · Sitzung │ Phase │ Suche   │  Kopf
├──────────┬──────────────────────────────────┬────────────────┤
│ Bereiche │ Inhalt                            │ Kontext        │
│ Liste    │ (Eintrag, Szene, Nachbereitung)   │ (Verknüpfungen,│
│          │                                   │  Gruppe, Kampf)│
├──────────┴──────────────────────────────────┴────────────────┤
│ Leiste am Tisch: Musik · Würfel                              │  nur „Am Tisch“, bleibt sichtbar
└──────────────────────────────────────────────────────────────┘
```

- Der **Phasen-Umschalter** (Vorbereiten · Am Tisch · Nachbereiten) bestimmt, was Mitte und rechts zeigen.
- Die Kopfleiste bleibt ab 1001 px (iPad quer) Breite in einer Zeile; lange Kampagnennamen werden gekürzt, nicht die Knöpfe umgebrochen.
- Das **Menü** rechts oben ist gegliedert: Sichern, Weitergeben, darunter Einstellungen.
- Spalten brechen bei schmalen Fenstern um (Inhalt zuerst).

### Startbildschirm

Titel, Aktionen (Neue Kampagne, Paket importieren, Charakter-Karte importieren, Export und Import erklärt, Einstellungen), Kampagnenliste als Karten mit Farbfeld, System, Modus, Stand, letzter Sicherung (hervorgehoben, wenn älter als 7 Tage) und „Öffnen“; „Jetzt sichern“ steht unter „Mehr“. Rechts: „Alle sichern“, Bibliotheken, Systemprofile.

### Vorbereiten

- Links: Bereich **Welt** mit den Reitern Einträge, Archiv, Bibliothek (neuer Eintrag und Generatoren in einer Zeile, Suchfeld, Liste nach Typ gruppiert; Typ, Sortierung und Tags hinter dem Knopf „Filter“, der zeigt, wie viele aktiv sind) und **Sitzung planen** (Szenenliste) und **Karten** (Kartenliste, neue Karte) und **Netz** (Einträge hinzufügen) und **Musik** (Musik-Szenen) und **Zeitleiste** (Liste oder Monat, neues Ereignis, Filter, Zeitrechnung).
- Mitte: Eintrag mit Name (direkt umbenennbar), Typ, Kennzahl, Umschalter für die Detailstufe, Bild, Text, Bausteine, Meisternotiz, Verlauf, Archivieren.
- Rechts: Verknüpft mit, Erwähnt in (eine Zeile je Szene, auch wenn der Eintrag im Plan steht und angepinnt ist), systemspezifische Helfer (z. B. Begegnungsrechner bei Kreaturen).

### Am Tisch

- Links: Szenen.
- Mitte: Plan, angepinnte Einträge (antippen → Kompakt-Karte), Live-Notizen mit Eingabezeile.
- Rechts: Gruppe und Situation; nach „Kampf starten“ der Kampf-Tracker mit Reihenfolge, „Nächster Zug“, „Kampf beenden“ und „Gegner hinzufügen“. „Kampf beenden“ klappt ihn wieder zu.
- Der ausgewählte Kämpfer steht oben in der **Mitte**: laufende Werte und Zustände neben seinem Eintrag in Kompakt. So bleibt die rechte Spalte auf dem Surface kurz. Bei schmalem Fenster steht die Reihenfolge über der Mitte.
- „Einfügen“ für angepinnte Einträge erscheint erst beim Schreiben einer Live-Notiz.
- Unten: Leiste mit Musik und Würfeln, immer sichtbar. Auf Tablet und Laptop eine einzige Zeile: Musik, Würfel, Formel, Ergebnis, Verlauf, Generatoren.

### Karten

- Vorbereiten: Mitte Karte mit Werkzeugen (Ansehen, Pins, Nebel, Ausschnitt), rechts Ebenen und Pins. Ein Pin öffnet seinen Eintrag als Vorschau.
- Am Tisch: Karten der Szene mit einem Klick, alle anderen aus einer Liste. Dort nur ansehen, Ebenen umschalten und Nebel bearbeiten. „Fenster füllen“ lässt die Würfelleiste sichtbar.
- Ein Finger, Stift oder Maus verschiebt bzw. zeichnet, zwei Finger zoomen immer, ebenso das Mausrad. Tastatur: Pfeile, `+`, `−`, `0`.
- Der Meister sieht durch den Nebel hindurch, in der Spielerfassung ist er dicht.

### Beziehungsnetz

- Vorbereiten: links Einträge, die noch nicht im Netz sind (ziehen oder antippen), daneben über zwei Spalten das Netz. Zwei Werkzeuge: **Anordnen** (Einträge ziehen, antippen öffnet ein kleines Feld) und **Verbinden** (vom einen zum anderen ziehen oder beide antippen). Danach Beschriftung, Farbe und Richtung.
- Werkzeuge, Ansichten („Alles“ zuerst), Filter und @-Verknüpfungen stehen in einer Zeile über dem Netz. Der Filter klappt **über** dem Netz auf und nimmt ihm keine Höhe; zugeklappt zeigt der Knopf, wie viele Filter aktiv sind. Ein `*` zeigt, dass der Filter von der gespeicherten Ansicht abweicht.
- Spielermodus: „+ Eintrag“ in der Zeile über dem Netz öffnet die Liste direkt neben dem Netz (auf dem Handy darüber), auch wenn das Netz das Fenster füllt. Bei leerem Netz ist sie von Anfang an offen; beim Verbinden macht sie dem Netz Platz.
- Am Tisch ein Knopf „Beziehungsnetz“: ansehen, filtern, Ansicht wechseln, Eintrag als Vorschau öffnen. Nichts lässt sich verändern.
- Nachbereiten: Knopf „Beziehungsnetz öffnen“ führt zum bearbeitbaren Netz.
- Zoom und Verschieben wie bei Karten. Auf einem Eintrag verschieben die Pfeiltasten den Eintrag.
- Linienfarben: Neutral, Rot, Gelb, Grün, Blau, Violett, je mit eigenen Werten für Hell und Dunkel. Die Bedeutung steht immer in der Beschriftung, nie nur in der Farbe.

### Musik

- Vorbereiten: links die Musik-Szenen, in der Mitte Musik, Ambiente und Effekte mit Lautstärken, rechts die Szenen, die damit starten. „Abspielen“ zum Probehören.
- Am Tisch steht links in der Leiste Abspielen/Pause und der Name der Musik-Szene. Der Name klappt nach oben auf: andere Musik-Szene, nächstes Stück, Lautstärken für Musik und jede Schicht, darunter die Effekte, jeder mit Knopf und eigenem Regler.
- Neue Musik, Schichten und Effekte starten mit 50 % Lautstärke.
- Es wird nie von selbst laut: Musik beginnt erst mit „Abspielen“. Läuft sie, wechselt sie beim Szenenwechsel mit Überblendung (3 Sekunden). Ist sie aus, wird die Musik der Szene nur ausgewählt.
- Eine Szene ohne Musik lässt die laufende weiterspielen.
- Außerhalb von „Am Tisch“ erscheint die Steuerung nur, solange Musik läuft.

### Zeitleiste

- Liste von früher nach später. Sitzungen haben einen runden, gefüllten Punkt, eigene Ereignisse ein leeres Quadrat, Geplantes trägt das Wort „geplant“. Eine Sitzung öffnet ihre Nachbereitung, ein Ereignis öffnet sich rechts zum Bearbeiten.
- Monat: „heute“ ist hinterlegt. Einen Tag antippen zeigt ihn rechts, dort legt man ein Ereignis an. Ohne Tage (Reisen und Jahreszeiten) gibt es keine Monatsansicht.
- Am Tisch steht das Spieldatum links über den Szenen, daneben „+1 Tag“ bzw. ein Pfeil für die nächste Phase. Das Datum selbst klappt Beginn und Heute zum Korrigieren auf.

### Nachbereiten

Sechs nummerierte Abschnitte: links Rückblick, Änderungen an der Welt, Ereignisse & Kämpfe; rechts Offene Fäden, Belohnung & Zeit, Für die nächste Sitzung.

### Spielermodus

Große Flächen, Navigation **oben** (Charakter, Rudel falls das System eines hat, Tagebuch, Personen, Netz, Karten falls vorhanden, Würfel). Sie bleibt beim Scrollen stehen; rechts daneben legt „+ Neu“ jede Art von Eintrag an.

- **Aufteilung** (Einstellung des Geräts): Schmal ist eine Spalte (max. ca. 620 px). Breit stellt Zustand, Zug und Werte, Fähigkeiten nebeneinander (zwei Spalten, ab 1240 px drei). Automatisch wird ab 900 px breit.
- Ressourcen sind Kacheln mit − Wert +. Bei der Haupt-Ressource steht das Betragsfeld immer da, bei den anderen öffnet es ein Tipp auf den Wert.
- Fähigkeiten stehen je Art in einem eigenen Feld, jede als eigene Karte. Werte zum Nachsehen (Stile, Fertigkeiten, Attribute) lassen sich einklappen; lange Listen sind anfangs zu.

- Der Charakter hat zwei Ansichten: **Spielen** (Ressourcen, Schnellwerte, Zustände, Aktions-Tracker, Handlungskarten, Werte, eigene Angriffe und Fähigkeiten zum Lesen) und **Bogen** (alles zum Ausfüllen).
- Im Bogen lässt sich jeder Abschnitt einklappen. Leere sind anfangs zu und tragen das Wort „leer“; das Gerät merkt sich, was offen ist.
- Solange die Haupt-Ressource kein Maximum hat, steht oben „Maximum eintragen“ statt der Knöpfe.
- Unter dem Charakter bleibt eine schmale Würfelleiste stehen. Das Fragezeichen erklärt, wie eine Probe geht. Formeln und Verlauf stehen im Reiter „Würfel“.

## Detailstufen

| Stufe | Wo | Zeigt |
|---|---|---|
| Karte | Listen, Suche, Verknüpfungen | Bild klein, Name, Typ, 1–2 Kennzahlen |
| Kompakt | Am Tisch, Kampf-Tracker | Bild mittel, Kurzbeschreibung, Ressourcen, Zustände, wichtigste Fähigkeiten, Verhalten, letzte Änderung |
| Voll | Vorbereiten | alles, bearbeitbar |

## Bedienregeln

1. **Am Tisch höchstens zwei Klicks** für häufige Handlungen.
2. **Direktes Bearbeiten**: Textfelder sind an Rahmen und Hintergrund erkennbar, mindestens zwei Zeilen hoch, wachsen mit dem Text und speichern automatisch.
3. **Kein Speichern-Knopf**, aber sichtbarer Hinweis „Gespeichert ✓ hh:mm“.
4. **Rückfragen nur bei Folgen**: Archivieren zeigt, wo ein Eintrag verwendet wird; endgültiges Löschen braucht Bestätigung.
   Am Tisch wird nie nachgefragt: Kampf beenden, Kämpfer entfernen und Notiz löschen wirken sofort und bieten 10 Sekunden lang **„Rückgängig“** an.
5. **Leere Felder ausblenden** (in Karte und Kompakt); in Voll als dezente Platzhalter.
6. **Jede Ansicht beantwortet eine Frage**: Was plane ich? Was passiert gerade? Was ist passiert?
7. **Tastatur**: Strg+K Suche, Strg+N neuer Eintrag, Strg+S sichern, Enter Live-Notiz, Esc schließen, Alt+←/→ zurück/vor.
8. **Bewegung sparsam**: Würfelanimation ca. 0,6 s; bei `prefers-reduced-motion` keine Animation.

## Barrierefreiheit

- Echte Bedienelemente (`button`, `a`, `input` mit `label`), sichtbarer Fokus.
- Symbole ohne Text bekommen `aria-label`.
- Bilder haben einen Alternativtext (Standard: Name des Eintrags).
