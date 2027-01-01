# Anforderungen

Jede Anforderung hat eine ID, eine Priorität und die Ausbaustufe, in der sie gebaut wird (siehe `ROADMAP.md`).

- **Muss** – ohne das ist die Stufe nicht fertig
- **Soll** – gehört dazu, darf notfalls in die nächste Stufe rutschen
- **Später** – ausdrücklich nicht jetzt

---

## 1. Grundgerüst und App-Rahmen

| ID | Anforderung | Prio | Stufe |
|---|---|---|---|
| G1 | App ist als PWA installierbar (Windows Edge/Chrome, iPad Safari „Zum Home-Bildschirm“) und läuft nach dem ersten Laden vollständig offline | Muss | 0 |
| G2 | Oberfläche Deutsch (Standard) und Englisch, umschaltbar in den Einstellungen; alle Texte über i18n-Schlüssel | Muss | 0 |
| G3 | Dunkles Design als Standard, helles wählbar; Akzentfarbe pro Kampagne | Muss | 0 |
| G4 | Automatisches Speichern jeder Änderung; sichtbarer Hinweis „Gespeichert“ im Kopf | Muss | 1 |
| G5 | Globale Suche über alle Einträge der offenen Kampagne und der Bibliothek, Tastenkürzel Strg+K | Muss | 1 |
| G6 | Zurück/Vor zwischen zuletzt geöffneten Einträgen (Alt+← / Alt+→ und Knöpfe) | Soll | 1 |
| G7 | „Zuletzt geöffnet“-Liste in der Suche | Soll | 1 |
| G8 | Tastenkürzel: Strg+K Suche, Strg+N neuer Eintrag, Strg+S Kampagnendatei sichern, Enter Live-Notiz, Esc schließt Dialoge | Muss | 1–2 |
| G9 | Leere Zustände mit kurzem Hilfetext (erste Kampagne, leere Liste, keine Notizen) | Muss | 1 |
| G10 | Warnungen: fehlende Mediendatei (Verweis zeigt ins Leere), Ordnerzugriff nicht mehr erteilt, Sicherung älter als 7 Tage | Muss | 1 |

## 2. Startbildschirm und Kampagnenverwaltung

| ID | Anforderung | Prio | Stufe |
|---|---|---|---|
| S1 | Liste aller Kampagnen mit Name, System, Modus, letzter Sitzung und „zuletzt geöffnet“ | Muss | 1 |
| S2 | Neue Kampagne: Name, System (Profil), Modus Meister/Spieler, Kampagnenordner wählen oder anlegen | Muss | 1 |
| S3 | Kampagne öffnen, umbenennen, archivieren, löschen (mit Bestätigung) | Muss | 1 |
| S4 | Import: Kampagnendatei, Paket (ZIP), Charakter-Karte | Muss | 1 (Charakter-Karte: 4) |
| S5 | Letzte Sicherung in jeder Kampagnenkarte, dort „Jetzt sichern“; daneben „Alle sichern“ | Muss | 1 |
| S6 | Bereich „Bibliotheken“: Bibliothek je System mit Anzahl der Einträge | Muss | 1 |
| S7 | Bereich „Systemprofile“: installierte Profile anzeigen | Muss | 1 |
| S8 | Einstellungen: Sprache, Hell/Dunkel, Hearthbook-Ordner, Erinnerung an Sicherungen | Muss | 1 |

## 3. Einträge (Datenkern)

| ID | Anforderung | Prio | Stufe |
|---|---|---|---|
| E1 | Eintrag anlegen: Typ wählen, Name, Felder aus der Profil-Vorlage, freier Text | Muss | 1 |
| E2 | Grundtypen: Spielercharakter, Person, Ort, Kreatur, Gegenstand, Hinweis, Fraktion, Notiz; eigene Typen im Profil möglich | Muss | 1 |
| E3 | Direktes Bearbeiten in der Voll-Ansicht (Klicken und Tippen), automatisch gespeichert | Muss | 1 |
| E4 | Umbenennen behält alle Verknüpfungen (Verknüpfungen über IDs) | Muss | 1 |
| E5 | Archivieren mit Hinweis, wo der Eintrag verwendet wird; Archiv ansehen und wiederherstellen | Muss | 1 |
| E6 | Endgültig löschen nur aus dem Archiv, mit Bestätigung | Soll | 1 |
| E7 | Drei Detailstufen (Karte, Kompakt, Voll) nach Profil-Vorlage | Muss | 1 |
| E8 | Kern-Bausteine darstellen und bearbeiten: Werte, Ressourcen (aktuell/max), Zustände (mit Stufen), Fähigkeiten (Name, Kosten-Tag, Text), Zähler & Uhren | Muss | 1 |
| E9 | Meisternotiz pro Eintrag (privat, kein Geheim-System) | Muss | 1 |
| E10 | Verlauf pro Eintrag (übernommene Änderungen aus Sitzungen) | Muss | 1 (Anzeige), 2 (Befüllung) |
| E11 | Tags pro Eintrag | Soll | 1 |
| E12 | Eintragsliste gruppiert nach Typ, filterbar nach Name, Typ und Tags, sortierbar | Muss | 1 |
| E13 | Bibliothekseinträge in eine Kampagne übernehmen (als Kopie oder als Verweis auf die Bibliothek) | Soll | 1 |

## 4. Verknüpfungen

| ID | Anforderung | Prio | Stufe |
|---|---|---|---|
| V1 | Im Text `@` tippen zeigt Vorschläge vorhandener Einträge; Auswahl fügt die Verknüpfung ein | Muss | 1 |
| V2 | Unbekannter Name nach `@` → „Neu anlegen“ erzeugt einen leeren Eintrag (Typ Notiz, später änderbar) | Muss | 1 |
| V3 | Verknüpfungen sind im Text anklickbar und öffnen den Eintrag | Muss | 1 |
| V4 | Seitenleiste „Verknüpft mit“ und „Erwähnt in“ (Einträge, Szenen, Live-Notizen) | Muss | 1 |
| V5 | Gespeichert wird die ID, angezeigt der aktuelle Name | Muss | 1 |

## 5. Bilder und Medien

| ID | Anforderung | Prio | Stufe |
|---|---|---|---|
| M1 | Hauptbild pro Eintrag: aus dem Kampagnenordner wählen oder per Ziehen aus dem Explorer | Muss | 1 |
| M2 | Gespeichert wird ein relativer Verweis (`medien/…`); liegt die Datei außerhalb, Angebot zum Kopieren nach `medien/` | Muss | 1 |
| M3 | Anzeige in allen Detailstufen (Karte: Vorschaubild, Kompakt: mittel, Voll: groß), Klick öffnet Vollbild | Muss | 1 |
| M4 | Galerie pro Eintrag; ein Bild kann zu mehreren Einträgen gehören | Soll | 1 |
| M5 | Auf Geräten ohne Ordnerzugriff (iPad): Medien aus importierten Paketen im internen App-Speicher | Muss | 1 |

## 6. Export und Import

| ID | Anforderung | Prio | Stufe |
|---|---|---|---|
| X1 | Kampagnendatei speichern (Windows: direkt in den Kampagnenordner, sonst Download) | Muss | 1 |
| X2 | Paket exportieren: ZIP mit Kampagnendatei und allen verwendeten Bildern (verkleinert auf max. 2048 px), ohne Musik | Muss | 1 |
| X3 | Paket importieren (auch auf dem iPad) | Muss | 1 |
| X4 | Bibliothek als eigene Datei exportieren und importieren | Muss | 1 |
| X5 | Spieler-Paket: Inhalte aktiv auswählen (Spielercharakter-Pregens, Handouts, Karten, ausgewählte Einträge) | Muss | 4 |
| X6 | Charakter-Karte exportieren (Spielermodus) und importieren (Meistermodus; aktualisiert nur Meister-Felder) | Muss | 4 |
| X7 | Jede Datei enthält Formatversion und Profil-ID; fehlt das Profil, verständliche Meldung | Muss | 1 |
| X8 | Hochrüsten älterer Formatversionen | Muss | 5 |
| X9 | Aufklappbare Erklärung zu allen Export- und Importarten, auf dem Startbildschirm und im Kampagnenmenü | Soll | nach 10 (Nutzerwunsch) |

## 7. Sitzungen und Szenen (Vorbereiten)

| ID | Anforderung | Prio | Stufe |
|---|---|---|---|
| P1 | Sitzungen anlegen, nummeriert, mit Datum | Muss | 2 |
| P2 | Szenen innerhalb einer Sitzung anlegen, sortieren, umbenennen | Muss | 2 |
| P3 | Plan pro Szene (Stichpunkte, Text mit @-Verknüpfungen) | Muss | 2 |
| P4 | Einträge an Szenen anpinnen und lösen | Muss | 2 |
| P5 | Musik-Szene pro Szene zuordnen | Muss | 9 |

## 8. Am Tisch

| ID | Anforderung | Prio | Stufe |
|---|---|---|---|
| T1 | Szenenliste links, aktuelle Szene in der Mitte (Plan, angepinnte Einträge in Kompakt-Stufe) | Muss | 2 |
| T2 | Live-Notizen: eine Zeile, Enter, Uhrzeit automatisch; Schnelleinfügen der angepinnten Einträge als @-Verknüpfung | Muss | 2 |
| T3 | Rechte Spalte: Gruppe (aus Spielercharakteren: Name, Spieler, Klasse, Schnellwerte, Notiz, Bild) und Situation | Muss | 2 |
| T4 | Angepinnter Eintrag zeigt „Zuletzt: …“ aus dem Verlauf | Soll | 2 |
| T5 | Würfelleiste unten, immer sichtbar | Muss | 2 |
| T6 | „Kampf starten“ klappt den Kampf-Tracker in der rechten Spalte auf | Muss | 3 |
| T7 | Höchstens zwei Klicks für: Szene wechseln, Eintrag öffnen, Live-Notiz, würfeln, Schaden eintragen | Muss | 2–3 |

## 9. Kampf

| ID | Anforderung | Prio | Stufe |
|---|---|---|---|
| K1 | Beim Start werden alle Spielercharaktere übernommen; Gegner aus angepinnten Kreaturen oder per Suche hinzufügen (auch mehrfach, z. B. „Kobold A/B“); angeboten werden nur Typen mit Statblock (Kampf-Ressourcen in der Vorlage), also keine Orte, Personen oder Gegenstände | Muss | 3 |
| K2 | Zugmodell aus dem Profil: Initiative einmal eintragen und sortieren (D&D, PF2e), frei mit Haken „hat gehandelt“ (Wilderfeast), feste Reihenfolge nach Wert (Cthulhu) | Muss | 3 |
| K3 | Pro Kämpfer: Ressourcenleisten (mehrere möglich, z. B. Teile bei Wilderfeast), Zustände mit Stufen, Auswahl zeigt Kompakt-Stufe | Muss | 3 |
| K4 | Schnellknöpfe für Schaden/Heilung, Zustände ein/aus | Muss | 3 |
| K5 | Runde, „Nächster Zug“, aktueller Kämpfer hervorgehoben | Muss | 3 |
| K6 | Wilderfeast-Zusatz: Abstand in Schritten (0–4) pro Weiderer mit Schalter „Terrainwechsel“ (mindestens 2 Schritte), Monster-Ziel | Soll | 5 |
| K7 | Kampfprotokoll automatisch; „Kampf beenden“ legt eine Zusammenfassung in die Sitzung und lässt sich kurz rückgängig machen | Muss | 3 |
| K8 | Laufende Werte werden nicht in Einträge zurückgeschrieben | Muss | 3 |

## 10. Würfel

| ID | Anforderung | Prio | Stufe |
|---|---|---|---|
| W1 | Schnellknöpfe für die Würfel des Profils (z. B. W20, W6) | Muss | 2 |
| W2 | Formeln wie `2W6+3`, `W20+5` (auch `2d6+3`) | Muss | 2 |
| W3 | Vorteil/Nachteil (D&D), Würfelpool mit Erfolgen (Wilderfeast: Anzahl W6 + Aktionswürfel) über Profil-Würfeldefinition | Soll | 3 |
| W4 | Kurze Animation, bei `prefers-reduced-motion` sofortiges Ergebnis | Muss | 2 |
| W5 | Verlauf der letzten 10 Würfe | Soll | 2 |

## 11. Nachbereiten

| ID | Anforderung | Prio | Stufe |
|---|---|---|---|
| N1 | Rückblick „Was bisher geschah“ (Freitext, in der nächsten Sitzung oben sichtbar) | Muss | 2 |
| N2 | Änderungen an der Welt: Live-Notizen gruppiert nach verknüpftem Eintrag, je Notiz Übernehmen / Verwerfen; Notizen ohne Verknüpfung unter „Setting & Sonstiges“ | Muss | 2 |
| N3 | Übernehmen schreibt einen Verlaufseintrag (Sitzung, Text) in den Eintrag; optional Status setzen (z. B. „geflohen“, „bei Brom“) | Muss | 2 |
| N4 | Ereignisse & Kämpfe: gespielte Szenen, Kampfzusammenfassungen, Protokoll aufklappbar | Muss | 2–3 |
| N5 | Offene Fäden & Hinweise (abhakbar, über Sitzungen hinweg) | Muss | 2 |
| N6 | Belohnung & Zeit (EP, Beute, Spielzeit als Text; ab Stufe 10 zusätzlich als Datum, siehe Z6) | Muss | 2 |
| N7 | Aufgaben für die nächste Sitzung | Muss | 2 |

## 12. Spielermodus

| ID | Anforderung | Prio | Stufe |
|---|---|---|---|
| SP1 | Eigene Spielerkampagne mit eigenem Charakter (Bogen aus der Profil-Vorlage) | Muss | 4 |
| SP2 | Ressourcen mit +/−, Zustände, Schnellwerte | Muss | 4 |
| SP3 | Aktions-Tracker aus dem Profil (D&D: Aktion, Bonusaktion, Reaktion, Bewegung; PF2e: 3 Aktionen + Reaktion; Wilderfeast: 3 Aktionen), „Zug beenden“ setzt zurück | Muss | 4 |
| SP4 | Handlungskarten mit Kurzinfo in eigenen Worten und Such-Link | Muss | 4 |
| SP5 | Tagebuch, Personen mit eigenen Vermutungen, Quests, Inventar | Muss | 4 |
| SP6 | Würfel | Muss | 4 |
| SP7 | Responsiv: eine Spalte oder nebeneinander (Einstellung), große Flächen, Navigation oben | Muss | 4 |
| SP8 | Probe erklärt; Stil und Fertigkeit füllen den Würfelpool, auch aus Texten heraus | Soll | 4 |
| SP9 | Handlungskarten einsetzen: Aktionen abhaken, vierte Aktion durch Vorbereiten, Reparieren | Soll | 4 |
| SP10 | Jede Art von Eintrag während des Spiels anlegen | Muss | 4 |
| SP11 | Hilfreiche und eigene Zustände | Soll | 4 |
| SP12 | Wilderfeast: Rudel, Bau und Projekte auf einen Blick | Soll | 4 |

## 13. Systemprofile und Helfer

| ID | Anforderung | Prio | Stufe |
|---|---|---|---|
| R1 | Profile als Daten-Dateien (siehe `PROFILE.md`), mitgeliefert: „Eigenes“ und D&D 2024 | Muss | 1 |
| R2 | Glossar-Begriffe im Text automatisch hervorgehoben; Antippen zeigt Kurzerklärung und „Im Regelwerk suchen“ | Muss | 3 |
| R3 | Such-Links pro Profil (URL-Vorlage mit `{term}`) | Muss | 3 |
| R4 | Begegnungsrechner D&D 2024 (EP-Budget pro Charakter: Niedrig/Mittel/Hoch) | Muss | 3 |
| R5 | Begegnungsrechner D&D 2014 (EP-Schwellen mit Multiplikator), PF2e (EP-Budget nach Stufenunterschied, Elite/Schwach ±1) | Muss | 5 |
| R6 | Profile D&D 2014, PF2e, Cthulhu, Wilderfeast | Muss | 5 |
| R7 | Wilderfeast: Festmahl-Vergleich (Monster vs. Wilder: wo hat das Monster mehr Stufen) | Soll | 5 |
| R8 | Cthulhu: Hinweise mit Status gefunden/offen, Stabilitätswert, Fortschrittsuhren | Muss | 5 |
| R9 | Profil-Editor in der App | Später | – |

## 14. Zufallstabellen & Generatoren

| ID | Anforderung | Prio | Stufe |
|---|---|---|---|
| ZG1 | Zufallstabellen als Daten: das Profil bringt Tabellen mit, der Meister legt eigene in der Kampagne oder Bibliothek an; Einträge mit Gewicht oder Würfelbereich, Verweise auf andere Tabellen und Würfelformeln (z. B. „2W6 × 10 GM“) | Muss | 6 |
| ZG2 | Loot-Generator: würfelt Beute (Münzen und Gegenstände) nach den Tabellen des Profils; Ergebnis in die Nachbereitung (Belohnung) übernehmen, als neuen Gegenstand anlegen oder am Tisch als Live-Notiz in die aktuelle Szene schreiben | Muss | 6 |
| ZG3 | NPC-Generator: würfelt Name, Rolle, Aussehen, Eigenheit und Motiv; Ergebnis als neue Person anlegen (bestehende Einträge werden nie verändert) | Muss | 6 |
| ZG4 | Mitgelieferte Inhalte nur, wo die Lizenz es erlaubt (D&D: SRD 5.1/5.2, CC-BY-4.0; PF2e: ORC); für Cthulhu und Wilderfeast eigene, erfundene Tabellen | Muss | 6 |
| ZG5 | Generatoren am Tisch und beim Vorbereiten erreichbar; Ergebnisse erscheinen im Würfelverlauf | Soll | 6 |

## 15. Karten

| ID | Anforderung | Prio | Stufe |
|---|---|---|---|
| KA1 | Karte = Bild aus dem Ordner oder eine PDF-Seite, beim Einbinden einmalig in ein Bild umgewandelt | Muss | 7 |
| KA2 | Ausschnitte aus einer großen Karte als eigene Karten | Soll | 7 |
| KA3 | Pins mit Verknüpfung zu Einträgen | Muss | 7 |
| KA4 | Ebenen (ein-/ausblendbar), z. B. Meister- und Spielerfassung derselben Karte | Muss | 7 |
| KA5 | Nebel: Bereiche auf- und zudecken | Muss | 7 |
| KA6 | Zoom und Verschieben mit Maus, Touch und Stift | Muss | 7 |
| KA7 | Karten einer Szene zuordnen, damit sie am Tisch mit einem Klick offen sind | Soll | 7 |

## 16. Beziehungsnetz

| ID | Anforderung | Prio | Stufe |
|---|---|---|---|
| BN1 | Jede Kampagne hat **ein** Beziehungsnetz für alles; Filter nach Typ, Tag und verknüpftem Eintrag (z. B. einer Fraktion) blenden Knoten aus | Muss | 8 |
| BN2 | Knoten sind immer Einträge: per Suche aufs Netz ziehen und frei verschieben; ein unbekannter Name legt wie bei @ einen Eintrag an (Typ Notiz) | Muss | 8 |
| BN3 | Beziehungen zwischen zwei Einträgen mit kurzer Beschriftung, optional mit Richtung und Farbe; Verknüpfungen laufen über IDs | Muss | 8 |
| BN4 | Beziehungen erscheinen im Eintrag unter „Verknüpft mit“ und zählen für „Erwähnt in“ | Muss | 8 |
| BN5 | Vorhandene @-Verknüpfungen zwischen den Knoten lassen sich als dünne Linien einblenden | Soll | 8 |
| BN6 | Am Tisch nur ansehen; das Netz wird beim Vorbereiten und Nachbereiten bearbeitet | Muss | 8 |
| BN7 | Spielermodus: eigenes Netz in der Spielerkampagne (eigene Vermutungen) | Muss | 8 |
| BN8 | Spieler-Paket: das Netz kann mit, nur mit den ausgewählten Einträgen und den Beziehungen zwischen ihnen | Soll | 8 |
| BN9 | Zoom und Verschieben mit Maus, Touch und Stift (wie Karten), per Tastatur bedienbar | Muss | 8 |
| BN10 | Gespeicherte Ansichten: eine Filter-Auswahl mit Namen (z. B. „Der Mordfall“) für einen schnellen Wechsel; Positionen der Knoten gelten für alle Ansichten | Soll | 8 |

## 17. Musik

| ID | Anforderung | Prio | Stufe |
|---|---|---|---|
| MU1 | Musik-Szene = ein Musikstück/Playlist + Ambiente-Schichten + Effekt-Knöpfe | Muss | 9 |
| MU2 | Dateien aus dem Kampagnenordner (nur Windows); Überblendung beim Szenenwechsel | Muss | 9 |
| MU3 | Steuerung in der Leiste unten am Tisch | Muss | 9 |

## 18. Zeit

| ID | Anforderung | Prio | Stufe |
|---|---|---|---|
| Z1 | Zeitleiste der Ereignisse (aus Sitzungen und übernommenen Änderungen) | Muss | 10 |
| Z2 | Zeitrechnung je Kampagne, voreingestellt vom Profil: eigene Monate (Namen, Längen, Wochentage, Jahreszählung, Vorlagen), echter Kalender oder Reisen mit Phasen, Jahreszeiten und Jahren | Soll | 10 |
| Z3 | Eigene Ereignisse mit Titel, Text mit @-Verknüpfungen, optionalem Datum und „geplant“ | Soll | 10 |
| Z4 | Zeitleiste nach einem Eintrag filtern (Person, Ort, Fraktion …) | Soll | 10 |
| Z5 | Monatsansicht mit Sitzungen und Ereignissen an ihrem Tag (Zeitrechnungen mit Tagen) | Soll | 10 |
| Z6 | Spieldatum am Tisch sehen und einen Tag bzw. eine Phase weiterstellen; beim Nachbereiten Beginn und Ende auswählen | Soll | 10 |
