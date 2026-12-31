# Entscheidungsprotokoll

Alles, was in der Planung festgelegt wurde. Gestrichenes bleibt gestrichen, bis der Nutzer es ausdrücklich zurückholt.

## Plattform und Technik

| # | Entscheidung | Begründung |
|---|---|---|
| T1 | Eine Codebasis als installierbare Web-App (PWA) | Läuft auf Windows und iPad, kein App Store, kein Mac nötig |
| T2 | Meister nur auf Windows (Edge/Chrome), voller Umfang | Hauptgerät des Nutzers; Ordnerzugriff über File System Access API |
| T3 | Spieler auf jedem Gerät mit Browser (Laptop, iPad) | Spielermodus ist responsiv; iPad ist nur ein Beispiel |
| T4 | Keine Synchronisierung, keine Konten, kein Server | Persönliches Werkzeug; Austausch über Dateien |
| T5 | Komplett offline nutzbar | Am Tisch gibt es oft kein Netz |
| T6 | React + TypeScript + Vite, Dexie, vite-plugin-pwa, i18next | Verbreitet, gut wartbar, offline-fähig |
| T7 | Hosting über GitHub Pages aus einem **öffentlichen** Repository | Kostenlos; nur Code liegt dort |
| T8 | Name **Hearthbook**, Repository `hearthbook`, MIT-Lizenz | |
| T9 | Oberfläche Deutsch (Standard) und Englisch | |

## Daten

| # | Entscheidung | Begründung |
|---|---|---|
| D1 | **Eine Datei pro Kampagne** (`kampagne.hearthbook`) | Überschaubar, leicht zu sichern und zu übertragen |
| D2 | Browser-Datenbank dient als Arbeitskopie; die Kampagnendatei im Ordner ist die Sicherung | Schnell im Alltag, sicher als Datei |
| D3 | Eine Kampagne „gehört“ einem Gerät; andere Geräte bekommen Kopien | Ohne Synchronisierung sonst Überschreibungen |
| D4 | **Bibliothek pro System** (`.hearthlib`) plus Inhalte pro Kampagne | Monster und Gegenstände nicht in jeder Kampagne neu anlegen |
| D5 | Medien bleiben im Kampagnenordner; Einträge speichern nur relative **Verweise** | Keine riesigen Dateien, Ordner bleibt die Quelle |
| D6 | Liegt ein Bild außerhalb des Kampagnenordners, bietet die App an, es nach `medien/` zu kopieren | Kampagne bleibt vollständig |
| D7 | Zwei Exportarten: **Kampagnendatei** (nur Daten) und **Paket** (ZIP mit verwendeten Medien, Bilder verkleinert, nie Musik) | Paket für iPad und Weitergabe |
| D8 | PDF-Karten werden beim Einbinden einmalig in ein Bild umgewandelt (pdf.js) | Pins, Ebenen, Nebel funktionieren überall gleich; Original bleibt im Ordner |
| D9 | Jede Datei trägt ab Tag 1 eine **Formatversion**; Hochrüsten älterer Dateien wird erst ab Stufe 5 gebaut. Bis dahin dürfen alte Formate ungültig werden | Frühe Entwicklung nicht ausbremsen, später sicher |
| D10 | Verknüpfungen intern über **IDs**, angezeigt wird der Name | Umbenennen darf keine Verknüpfung zerstören |
| D11 | Kein Buchinhalt im Repository; nur SRD (CC-BY-4.0) und ORC-Inhalte mit Quellenangabe | Öffentliches Repository, Urheberrecht |

## Inhalt und Struktur

| # | Entscheidung |
|---|---|
| I1 | Ebenen: **Kampagne → Systemprofil → Modus (Meister/Spieler)**; Module werden über Voreinstellungen pro System gewählt, nicht über viele Schalter |
| I2 | Daten in drei Schichten: **Kern** (Code, systemneutral) · **Systemprofil** (Daten) · **Inhalte** (Bibliothek und Kampagne) |
| I3 | Sieben Kern-Bausteine: Eintrag, Verknüpfung, Werte, Ressourcen, Zustände, Fähigkeiten, Zähler & Uhren. Neuer Kern-Baustein nur, wenn die meisten Systeme ihn brauchen |
| I4 | Wilderfeast-„Teile“ sind kein eigener Baustein, sondern benannte Ressourcen mit Zusatztext für „gebrochen“ |
| I5 | Spielbegriffe (z. B. „Angriff“) stehen im Glossar des Profils, nicht im Kern |
| I6 | Jeder Eintrag hat drei **Detailstufen**: Karte (Listen, Suche), Kompakt (am Tisch), Voll (Vorbereiten). Das Profil legt fest, welche Bausteine in welcher Stufe erscheinen |
| I7 | Feste Grundtypen: Spielercharakter, Person, Ort, Kreatur, Gegenstand, Hinweis, Fraktion, Notiz – plus eigene Typen |
| I8 | **Spielercharaktere** sind normale Einträge mit eigener Profil-Vorlage; daraus speisen sich Gruppen-Panel und Kampf-Tracker |
| I9 | Spielerkampagnen sind **eigenständig** (eigener Charakter, eigene Notizen) |
| I10 | Meister kann ein **Spieler-Paket** exportieren (Pregens, Handouts, Karten – aktiv ausgewählt) |
| I11 | Spieler kann eine **Charakter-Karte** exportieren; Import aktualisiert nur die Meister-Felder eines SC |
| I12 | Laufende TP im Kampf werden nicht in den SC-Eintrag zurückgeschrieben |
| I13 | Jeder Eintrag hat ein Hauptbild und optional eine Galerie; ein Bild kann zu mehreren Einträgen gehören |

## Am Tisch und danach

| # | Entscheidung |
|---|---|
| A1 | Szene = **Plan** (vorbereitet, am Tisch unverändert) + angepinnte Einträge + **Live-Notizen** |
| A2 | Live-Notizen ändern Einträge **nicht sofort**. In der Nachbereitung wird jede Änderung übernommen (→ Verlauf des Eintrags) oder verworfen |
| A3 | Rechte Spalte am Tisch: Gruppe und Situation. Der **Kampf-Tracker erscheint erst mit „Kampf starten“** |
| A4 | Die Zugreihenfolge kommt aus dem Profil: Initiative (D&D, PF2e), frei mit Haken (Wilderfeast), feste Reihenfolge nach einem Wert (Cthulhu) |
| A5 | Kampfprotokoll fließt als Zusammenfassung in die Sitzung, Details aufklappbar |
| A6 | Nachbereitung in sechs Abschnitten: Rückblick · Änderungen an der Welt · Ereignisse & Kämpfe · Offene Fäden & Hinweise · Belohnung & Zeit · Für die nächste Sitzung |
| A7 | Würfel in der App mit Animation und Formeln |
| A8 | Karten: Pins, Ebenen und Nebel – als Objekte auf einem Bild bzw. einer umgewandelten PDF-Seite |
| A9 | **Beziehungsnetz** als eigene Stufe nach den Karten. **Ein Netz pro Kampagne** mit Filtern und gespeicherten Ansichten statt mehrerer Netze. Knoten sind immer Einträge (Gegebenheiten sind Hinweise oder Notizen, kein neuer Grundtyp); Beziehungen sind beschriftete Verknüpfungen über IDs. Am Tisch nur ansehen. Ins Spieler-Paket nur mit den ausgewählten Einträgen |
| A10 | **Zufallstabellen & Generatoren** (Loot, NPC) als eigene Stufe 6 direkt nach den Profilen. Generatoren würfeln nur auf Tabellen, keine Regel-Engine. Mitgelieferte Inhalte nur mit passender Lizenz (SRD, ORC), sonst erfunden. Ergebnisse legen neue Einträge an und verändern nie bestehende |
| A11 | **Zeitrechnung je Kampagne** in drei Arten: eigene Monate (Voreinstellung D&D, PF2e, Eigenes), echter Kalender (Cthulhu), Reisen und Jahreszeiten ohne Tagesdatum (Wilderfeast). Bei Wilderfeast stammen Reisen, die Phasen Pfad, Jagd, Festmahl und die Freizeit aus dem Schnellstarter; Jahreszeiten und Jahre sind unsere Ergänzung und abschaltbar |
| A12 | Das **Spieldatum** gehört zur Sitzung (Beginn und Ende), „heute“ ist das Ende der laufenden Sitzung. Es steht am Tisch **über den Szenen** und nicht in der unteren Leiste, weil diese auf dem Surface sonst zweizeilig würde |
| A13 | **Icons** aus der freien Sammlung Lucide (ISC-Lizenz, liegt der App bei), dazu fünf eigene im selben Stil. Sie ergänzen Beschriftungen und ersetzen sie nur, wo der Platz fehlt oder die Bedeutung eindeutig ist |
| A14 | **Zustände als Kacheln** mit Icon zum An- und Ausschalten. Die Auswirkungen aller aktiven Zustände stehen darunter, gebündelt nach Bereichen: nur Kurztexte aus dem Profil in eigenen Worten, ohne Berechnung (X3). Angeregt vom Zustands-Tracker auf dnddeutsch.de; Icons, Gestaltung und Texte von dort sind nicht übernommen |
| A15 | Im Kampf stehen Schaden, Heilung und Zustände des ausgewählten Kämpfers in der **Mitte**, rechts nur Reihenfolge und Steuerung. Statt Rückfragen gibt es am Tisch „Rückgängig“ |
| A16 | Die App öffnet dort wieder, wo sie verlassen wurde (Kampagne, Phase, Bereich). „Kampagnen“ oben links führt zum Startbildschirm |
| A17 | Der eigene Charakter hat zwei Ansichten, **Spielen** und **Bogen**, statt eines langen Bogens. Welche Abschnitte offen sind, merkt sich nur das Gerät; es gehört nicht zu den Kampagnendaten |
| A18 | **Navigation im Spielermodus oben** statt unten, dazu eine breite Aufteilung für Laptop und Tablet quer (Wunsch aus der Testphase; ersetzt „eine Spalte, Navigation unten“) |
| A19 | „Einsetzen“ auf Handlungskarten ist **Buchführung, keine Regel-Engine** (X3): Es hakt Aktionen ab, merkt die vierte Aktion nach „Vorbereiten“ für genau einen Zug und schreibt vermerkte Punkte gut. Ob eine Handlung erlaubt ist oder gelingt, entscheidet der Tisch |
| A20 | **Bau und Projekte** gehören zur Spielerkampagne, nicht zu einem Eintrag. Ausbau und Erweiterungen sind Freitext, weil das Regelwerk auf den vorliegenden Seiten keine festen Stufen nennt |
| A21 | Hilfreiche Zustände nur für verbreitete Wirkungen je System, in eigenen Worten; alles Weitere über eigene Zustände |

## Bewusst gestrichen

| # | Gestrichen | Warum | Stattdessen |
|---|---|---|---|
| X1 | Geheim-System (Felder „nur Meister“) | Spieler sehen die Meisteransicht nie | Alles in der Meisteransicht ist privat; fürs Spieler-Paket wird aktiv ausgewählt |
| X2 | Spielerfenster / zweiter Bildschirm aus der App | Meister nutzt eigene Software zum Zeigen | Optional später als Modul, nicht im Kern |
| X3 | Regel-Engine | Riesiger Aufwand pro System, gibt es in VTTs | Handlungskarten, Glossar, Such-Links |
| X4 | Synchronisierung zwischen Geräten | Persönliches Werkzeug | Dateien und Pakete |
| X5 | Native Apps (App Store, Electron/Tauri) | PWA reicht | — |
| X6 | Fester Ablauf-Zwang (Kampf-Tracker immer sichtbar) | Kampf ist nur ein Teil der Sitzung | Aufklappbar |

## Später (nicht jetzt bauen)

- Profil-Editor in der App (Profile entstehen zunächst als Dateien mit Claude Code und Material des Nutzers).
- Import der SRD-Inhalte als Startbibliothek.
- Optionales Zeige-Modul für einen zweiten Bildschirm.
- Mondphasen, Feiertage und Wetter im Kalender (eigene Monate gibt es seit Stufe 10).
