# Roadmap

Jede Stufe endet mit einem **Test am echten Gerät** durch den Nutzer. Erst wenn alle Abnahmekriterien abgehakt sind, beginnt die nächste Stufe. Anforderungs-IDs verweisen auf `ANFORDERUNGEN.md`.

Reihenfolge: **0 Grundgerüst → 1 Datenkern → 2 Sitzungen & Am Tisch → 3 Kampf, Würfel & Glossar → 4 Spielermodus → 5 Weitere Profile & Versionierung → 6 Zufallstabellen & Generatoren → 7 Karten → 8 Beziehungsnetz → 9 Musik → 10 Zeitleiste & Kalender**

---

## Stufe 0 – Grundgerüst

**Ziel:** Eine leere, installierbare App mit dem richtigen Rahmen.

Umfang: Projekt mit Vite, React, TypeScript (strict), Linting, Vitest · PWA mit Offline-Cache · i18n (de/en) · Farben und Schriften als Design-Tokens, Hell/Dunkel · App-Rahmen mit Kopf und Phasen-Umschalter (leer) · Dexie-Datenbank mit leeren Tabellen · GitHub Actions: Tests und Deployment auf GitHub Pages · README im Repo.

Anforderungen: G1, G2, G3.

**Abnahme**
- [x] Die App ist unter der GitHub-Pages-Adresse erreichbar.
- [x] Sie lässt sich auf Windows (Edge) und auf dem iPad installieren und startet danach ohne Internet.
- [x] Sprache und Hell/Dunkel lassen sich umschalten und bleiben nach Neustart erhalten.
- [x] Tests laufen in GitHub Actions grün.

---

## Stufe 1 – Datenkern

**Ziel:** Kampagnen anlegen, Einträge schreiben und verknüpfen, Bilder einbinden, sichern und auf ein anderes Gerät bringen.

Umfang:
- Startbildschirm und Kampagnenverwaltung (S1–S8)
- Einträge mit Typen, Vorlagen, Detailstufen, direktem Bearbeiten, Umbenennen, Archiv (E1–E13)
- @-Verknüpfungen mit IDs, „Verknüpft mit“ und „Erwähnt in“ (V1–V5)
- Bilder per Ordnerverweis und Galerie (M1–M5)
- Kampagnendatei, Paket, Bibliothek: Export und Import (X1–X4, X7)
- Profile „Eigenes“ und D&D 2024 (R1), Bausteine-Darstellung
- Suche, Liste mit Filter, Zurück/Vor, Speichern-Hinweis, Warnungen (G4–G10)

**Abnahme**
- [x] Ich kann eine D&D-2024-Kampagne anlegen und einen Kampagnenordner wählen.
- [x] Ich kann eine Kreatur, eine Person, einen Ort, einen Hinweis und einen Spielercharakter anlegen; jede zeigt die Felder ihrer Vorlage.
- [x] Ich kann im Text mit @ verknüpfen, auch mit einem noch nicht vorhandenen Namen.
- [x] Nach dem Umbenennen eines Eintrags stimmen alle Verknüpfungen.
- [x] Ein Eintrag zeigt Karte, Kompakt und Voll sinnvoll unterschiedlich.
- [x] Ich kann ein Bild aus dem Ordner zuordnen; es erscheint in allen Detailstufen; fehlt die Datei, sehe ich eine Warnung.
- [x] Ich kann archivieren und wiederherstellen.
- [x] Ich kann die Kampagne als Paket exportieren, auf dem iPad importieren und dort mit Bildern ansehen.
- [x] Die Suche findet Einträge über Strg+K.
- [x] Tests für Verknüpfungen, Umbenennen und Export/Import-Rundlauf sind vorhanden und grün.

---

## Stufe 2 – Sitzungen & Am Tisch

**Ziel:** Eine Sitzung planen, am Tisch leiten und nachbereiten.

Umfang: Sitzungen und Szenen, Plan, Anpinnen (P1–P4) · Ansicht „Am Tisch“ mit Szenen, angepinnten Einträgen, Live-Notizen, Gruppe, Situation (T1–T5, T7) · Würfel mit Formeln, Animation, Verlauf (W1, W2, W4, W5) · Nachbereitung in sechs Abschnitten mit Übernehmen/Verwerfen (N1–N7) · Verlauf in Einträgen befüllt (E10).

**Abnahme**
- [x] Ich kann eine Sitzung mit drei Szenen planen und Einträge anpinnen.
- [x] Am Tisch sehe ich pro Szene Plan, angepinnte Einträge (Kompakt) und schreibe Live-Notizen mit Enter, auch mit @-Verknüpfung.
- [x] Rechts sehe ich die Gruppe aus den Spielercharakteren und eine Situationsnotiz.
- [x] Ich kann `2W6+3` würfeln; die Animation entfällt bei reduzierter Bewegung.
- [x] In der Nachbereitung sind die Live-Notizen nach Einträgen gruppiert; Übernehmen erscheint im Verlauf des Eintrags, Verwerfen ändert nichts.
- [x] Der Rückblick erscheint zu Beginn der nächsten Sitzung.
- [x] Ein echter Spielabend lief ohne Papiernotizen (Test durch den Nutzer).

---

## Stufe 3 – Kampf, Würfel & Glossar

**Ziel:** Kämpfe am Tisch führen und Regeln schnell nachschlagen.

Umfang: Kampf-Tracker mit Zugmodell aus dem Profil (K1–K5, K7, K8, T6) · Würfelpool/Vorteil über Profil (W3) · Glossar-Hervorhebung und Such-Links (R2, R3) · Begegnungsrechner D&D 2024 (R4) · Handlungskarten-Daten im Profil (für Stufe 4).

**Abnahme**
- [x] „Kampf starten“ übernimmt alle SCs; ich füge zwei gleiche Kreaturen hinzu (A/B).
- [x] Initiative eintragen, sortieren, „Nächster Zug“, Runden zählen funktionieren.
- [x] Schaden, Heilung und Zustände mit Stufen sind in höchstens zwei Klicks eingetragen.
- [x] „Kampf beenden“ legt eine Zusammenfassung in die Sitzung, Protokoll aufklappbar.
- [x] Glossar-Begriffe im Text sind antippbar und zeigen Kurzinfo und Such-Link.
- [x] Der Begegnungsrechner ordnet eine Begegnung korrekt ein (Test gegen Beispielwerte aus dem SRD).

---

## Stufe 4 – Spielermodus

**Ziel:** Spieler nutzen Hearthbook für ihren Charakter.

Umfang: SP1–SP7 · Spieler-Paket (X5) · Charakter-Karte (X6, S4).

**Abnahme**
- [x] Ich kann eine Spielerkampagne anlegen und einen D&D-2024-Charakter führen.
- [x] Der Aktions-Tracker setzt sich mit „Zug beenden“ zurück; Handlungskarten zeigen Kurzinfos.
- [x] Der Spielermodus ist auf einem Windows-Laptop und auf dem iPad gut bedienbar.
- [x] Als Meister exportiere ich ein Spieler-Paket mit einem Pregen; als Spieler importiere ich es.
- [x] Als Spieler exportiere ich eine Charakter-Karte; als Meister aktualisiere ich damit den SC, ohne meine Notizen zu verlieren.

---

## Stufe 5 – Weitere Profile & Versionierung

**Ziel:** Alle geplanten Systeme nutzbar; Daten bleiben ab jetzt über Updates hinweg lesbar.

Umfang: Profile D&D 2014, PF2e, Cthulhu, Wilderfeast **gemeinsam mit dem Nutzer und seinem Material** (R6) · Begegnungsrechner D&D 2014 und PF2e (R5) · Wilderfeast: Teile, Strides, Monster-Ziel, Festmahl-Vergleich (K6, R7) · Cthulhu: Hinweise, Stabilität, Uhren (R8) · Hochrüsten älterer Dateiformate (X8).

**Abnahme**
- [x] Je System eine Testkampagne mit Kreatur bzw. Monster, SC und einem Kampf.
- [x] Ein Wilderfeast-Monster hat mehrere Teile mit eigener Haltbarkeit; ein gebrochenes Teil zeigt seinen anderen Text.
- [x] Eine Kampagnendatei aus Stufe 4 wird nach einem Formatwechsel automatisch hochgerüstet.

---

## Stufe 6 – Zufallstabellen & Generatoren

**Ziel:** Beute und Nichtspielercharaktere auf Knopfdruck, passend zum System.

Umfang: ZG1–ZG5. Zufallstabellen als Daten (aus dem Profil, eigene in Kampagne oder Bibliothek) · Loot-Generator · NPC-Generator · Inhalte nur, wo die Lizenz es erlaubt (SRD 5.1/5.2, ORC), sonst eigene erfundene Tabellen.

**Abnahme**
- [x] Je System lässt sich Beute würfeln; das Ergebnis landet in der Nachbereitung (Belohnung) oder als neuer Gegenstand.
- [x] Je System lässt sich ein NPC würfeln und als neue Person anlegen.
- [x] Eine eigene Zufallstabelle lässt sich anlegen, würfeln und in die Bibliothek kopieren.

**Ideenquellen (nur Anregung, keine Inhalte übernehmen):** NPC- und Kreaturen-Ideen wie bei https://www.dnddeutsch.de/vorgefertigte-charaktere/, Schatzgenerator wie bei https://www.dnddeutsch.de/schatzgenerator/. Die Seiten sind kostenlos, ihre Lizenz erlaubt aber nicht automatisch die Übernahme ins öffentliche Repository. Deutsche Tabellen für D&D 2014 kommen aus dem SRD 5.1 (Creative-Commons-Fassung, https://media.wizards.com/2023/downloads/dnd/SRD_CC_v5.1_DE.pdf), sonst sind sie erfunden.

---

## Stufe 7 – Karten

Umfang: KA1–KA6. Bilder und PDF-Seiten (einmalig mit pdf.js umgewandelt), Ausschnitte, Pins mit Verknüpfungen, Ebenen, Nebel.

**Abnahme**
- [x] Eine PDF-Seite wird als Karte eingebunden; Pins verlinken auf Einträge.
- [x] Meister- und Spielerfassung derselben Karte über Ebenen.
- [x] Nebel lässt sich auf- und zudecken, mit Maus, Finger und Stift.
- [x] Karten kommen im Paket aufs iPad.

---

## Stufe 8 – Beziehungsnetz

**Ziel:** Orte, Personen, Fraktionen und Gegebenheiten auf einer eigenen Zeichenfläche verknüpfen und darstellen, als Meister und als Spieler.

Umfang: BN1–BN10. Ein Netz pro Kampagne mit Filtern und gespeicherten Ansichten, Knoten aus Einträgen, beschriftete Beziehungen, eingeblendete @-Verknüpfungen, Zoom und Verschieben aus Stufe 7, Spieler-Paket.

**Abnahme**
- [x] Ich ziehe fünf Einträge auf das Netz der Kampagne und ordne sie frei an; nach Neustart liegen sie noch dort.
- [x] Ein Filter nach Typ oder Tag blendet Einträge aus; ich speichere ihn als Ansicht und wechsle mit einem Klick zurück.
- [x] Ich verbinde zwei Einträge mit „Vater von“; die Beziehung steht in beiden Einträgen unter „Verknüpft mit“.
- [x] Nach dem Umbenennen eines Eintrags stimmen Knoten und Beziehungen.
- [x] Vorhandene @-Verknüpfungen lassen sich ein- und ausblenden.
- [x] Am Tisch sehe ich das Netz, kann es aber nicht verändern.
- [x] Als Spieler pflege ich ein eigenes Netz mit meinen Vermutungen.
- [x] Das Netz kommt im Spieler-Paket mit, nur mit den ausgewählten Einträgen.
- [x] Bedienung mit Maus, Finger und Stift funktioniert auf Windows und dem iPad.

---

## Stufe 9 – Musik

Umfang: MU1–MU3, P5. Musik-Szenen mit Ambiente-Schichten und Effekten aus dem Kampagnenordner (nur Windows), Überblendung, Steuerung in der Leiste am Tisch.

**Abnahme**
- [x] Beim Szenenwechsel wechselt die Musik mit Überblendung.
- [x] Ambiente-Schichten lassen sich einzeln laut/leise stellen.

---

## Stufe 10 – Zeitleiste & Kalender

**Ziel:** Sehen, was wann in der Spielwelt geschehen ist, mit der Zeitrechnung, die zum System passt.

Umfang: Z1–Z6. Zeitleiste mit Sitzungen, übernommenen Änderungen und eigenen Ereignissen · Zeitrechnung je Kampagne (eigene Monate, echter Kalender, Reisen und Jahreszeiten) · Monatsansicht · Spieldatum am Tisch und beim Nachbereiten. Nicht dabei: Mondphasen, Feiertage, Wetter.

**Abnahme**
- [x] Übernommene Änderungen und Sitzungen erscheinen auf einer Zeitleiste.
- [x] Ein eigener Kalender mit eigenen Monatsnamen lässt sich anlegen.
- [x] Ich kann eigene Ereignisse eintragen, auch geplante, und die Zeitleiste nach einem Eintrag filtern.
- [x] Die Monatsansicht zeigt Sitzungen und Ereignisse an ihrem Tag.
- [x] Am Tisch stelle ich das Spieldatum mit einem Tipp weiter; bei Wilderfeast die Phase der Reise.
- [x] Beim Nachbereiten wähle ich Beginn und Ende der Sitzung aus; früher getippte Zeitangaben sind noch da.

---

## Später (ohne Stufe)

Profil-Editor in der App · SRD-Import als Startbibliothek · Icons für Zustände, Effekte und Eigenschaften (Details unter „Später“ in `ENTSCHEIDUNGEN.md`) · optionales Zeige-Modul für einen zweiten Bildschirm · Mondphasen, Feiertage und Wetter im Kalender.
