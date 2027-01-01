# Glossar

Diese Begriffe werden überall gleich verwendet: in der Oberfläche (Deutsch), im Code (Englisch) und in der Doku.

| Deutsch (Oberfläche) | Code | Bedeutung |
|---|---|---|
| Kampagne | `Campaign` | Eine laufende Runde mit eigenen Einträgen, Sitzungen und Medien. Gehört zu genau einem Systemprofil und einem Modus. Liegt als eine Datei im Kampagnenordner. |
| Modus | `CampaignRole` (`gm` / `player`) | Meister oder Spieler. Wird beim Anlegen der Kampagne festgelegt. |
| Systemprofil / Profil | `SystemProfile` | Daten, die ein Spielsystem beschreiben: Vorlagen, Glossar, Listen, Würfel, Such-Links, Zugmodell, Helfer. |
| Bibliothek | `Library` | Einträge pro System, die in jeder Kampagne dieses Systems nutzbar sind (z. B. Kreaturen). |
| Eintrag | `Entry` | Alles, was man anlegt: Person, Ort, Kreatur, Gegenstand, Hinweis, Fraktion, Notiz, Spielercharakter. |
| Typ | `EntryType` | Art eines Eintrags; bestimmt die Vorlage aus dem Profil. |
| Vorlage | `Template` | Welche Kern-Bausteine ein Typ in welcher Detailstufe zeigt. |
| Kern-Baustein | `Block` | Werte, Ressourcen, Zustände, Fähigkeiten, Zähler & Uhren (plus Eintrag und Verknüpfung als Grundlage). |
| Detailstufe | `DetailLevel` (`card` / `compact` / `full`) | Karte, Kompakt, Voll. |
| Verknüpfung | `Link` | Verbindung zwischen zwei Einträgen über ID, im Text als `@Name` geschrieben. |
| Beziehungsnetz / Netz | `RelationBoard` | Die eine Zeichenfläche einer Kampagne, auf der Einträge als Knoten frei angeordnet und mit Beziehungen verbunden werden. |
| Ansicht (Netz) | `BoardView` | Gespeicherte Filter-Auswahl im Netz mit Namen, z. B. „Der Mordfall“. |
| Beziehung | `Relation` | Beschriftete Linie zwischen zwei Einträgen in einem Netz (z. B. „Vater von“), über IDs, optional mit Richtung. |
| Erwähnt in | `Backlinks` | Wo ein Eintrag verknüpft, angepinnt oder in Live-Notizen genannt ist. |
| Spielercharakter (SC) | `PlayerCharacter` | Eintragstyp für die Figuren der Spieler; speist Gruppe und Kampf-Tracker. |
| Sitzung | `Session` | Ein Spielabend mit Szenen, Live-Notizen, Kämpfen und Nachbereitung. |
| Szene | `Scene` | Abschnitt einer Sitzung mit Plan, angepinnten Einträgen und Musik. |
| Plan | `ScenePlan` | Vorbereitete Stichpunkte einer Szene; am Tisch unverändert. |
| Anpinnen | `pin` | Einen Eintrag einer Szene zuordnen, damit er am Tisch griffbereit ist. |
| Live-Notiz | `LiveNote` | Kurze Notiz am Tisch, mit Uhrzeit und optionalen @-Verknüpfungen. Ändert keine Einträge. |
| Situation | `SituationNote` | Freitext zur aktuellen Lage in der rechten Spalte am Tisch. |
| Gruppe | `Party` | Alle Spielercharaktere der Kampagne. |
| Kampf | `Encounter` (laufend: `Combat`) | Wird am Tisch gestartet und beendet; nutzt das Zugmodell des Profils. |
| Zugmodell | `TurnModel` | `initiative`, `free` (frei mit Haken), `fixed` (Reihenfolge nach einem Wert). |
| Kampfprotokoll | `CombatLog` | Alle Ereignisse eines Kampfes (Schaden, Zustände, Runden). |
| Nachbereitung | `Recap` | Ansicht nach der Sitzung in sechs Abschnitten. |
| Übernehmen / Verwerfen | `accept` / `reject` | Live-Notiz in den Verlauf eines Eintrags eintragen oder verwerfen. |
| Verlauf | `History` | Übernommene Änderungen eines Eintrags aus Sitzungen. |
| Meisternotiz | `GmNote` | Privater Text eines Eintrags. Kein „Geheim“-Feld: in der Meisteransicht ist alles privat. |
| Glossar (Profil) | `Glossary` | Begriffe eines Systems mit Kurzerklärung und Farbe, im Text antippbar. |
| Such-Link | `RuleLink` | Vorlage für eine Websuche im Regelwerk, z. B. `https://…?q={term}`. |
| Handlungskarte | `ActionCard` | Kurzinfo zu einer Standardaktion (Spielermodus). |
| Aktions-Tracker | `ActionEconomy` | Anklickbare Marker für den eigenen Zug (z. B. Aktion, Bonusaktion, Reaktion, Bewegung). |
| Kampagnenordner | `CampaignFolder` | Ordner auf dem Gerät mit Kampagnendatei und `medien/`. |
| Verweis | `MediaRef` | Relativer Pfad auf eine Datei im Kampagnenordner. |
| Kampagnendatei | `CampaignFile` (`.hearthbook`) | JSON mit allen Daten der Kampagne, ohne Medien. |
| Paket | `Package` (`.hearthpack`) | ZIP mit Kampagnendatei und verwendeten Medien. |
| Spieler-Paket | `PlayerPackage` | Paket mit ausgewählten Inhalten für Spieler (Pregens, Handouts, Karten). |
| Charakter-Karte | `CharacterCard` (`.hearthchar`) | Kleine Datei eines Spielers mit den Meister-Feldern seines Charakters. |
| Archivieren | `archive` | Eintrag aus Listen und Suche entfernen, Verknüpfungen bleiben, wiederherstellbar. |
| Karte | `CampaignMap` | Bild oder umgewandelte PDF-Seite mit Ebenen, Pins und Nebel. Kein Eintrag, gehört zur Kampagne. (Nicht verwechseln mit der Detailstufe „Karte“, `card`.) |
| Ebene | `MapLayer` | Schicht einer Karte mit eigenem Bild und/oder Pins, ein- und ausblendbar, optional „Für Spieler“. |
| Pin | `MapPin` | Stelle auf einer Karte, meist mit einem Eintrag verknüpft (über ID). |
| Nebel | `MapFog` | Zugedeckte Bereiche einer Karte; am Tisch auf- und zudeckbar. |
| Spielerfassung | `PlayerMap` | Karte, wie Spieler sie sehen: nur Ebenen „Für Spieler“, Nebel dicht. |
| Ausschnitt | `cutOut` | Teil einer Karte als eigene Karte. |
| Musik-Szene | `MusicScene` | Playlist, Ambiente-Schichten und Effekte mit einem Namen, z. B. „Hafen am Morgen“. Wird einer Szene zugeordnet. |
| Ambiente-Schicht | `layers` (`MixedSound`) | Geräusch, das in Schleife unter der Musik läuft, mit eigener Lautstärke. |
| Effekt (Musik) | `effects` (`MixedSound`) | Kurzes Geräusch, das am Tisch per Knopf einmal abspielt. |
| Überblendung | `crossfade` | Die alte Musik wird leiser, während die neue lauter wird. |
| Zeitleiste | `Timeline` | Sitzungen mit übernommenen Änderungen und eigene Ereignisse in der Reihenfolge der Spielwelt. |
| Ereignis | `TimelineEvent` | Selbst eingetragener Punkt der Zeitleiste, z. B. Vorgeschichte oder Geplantes. |
| Zeitrechnung | `CampaignCalendar` | Wie eine Kampagne Zeit zählt: eigene Monate, echter Kalender oder Reisen und Jahreszeiten. |
| Spieldatum | `GameDate` | Datum in der Spielwelt. Das Datum des Spielabends heißt nur „Datum“. |
| Reise / Phase | `journey` / `phase` | Zeiteinheiten ohne Tagesdatum, bei Wilderfeast Pfad, Jagd, Festmahl und Freizeit. |
| Rudel / Bau | `party` / `PartyBase` | Wilderfeast: die Gruppe und ihre Unterkunft. Andere Systeme können eigene Namen im Profil haben. |
| Projekt | `PartyProject` | Längeres Vorhaben zwischen den Reisen mit Fortschritt und Zielwert (ZA). |
| Zufallstabelle | `RandomTable` | Liste von Ergebnissen mit Gewicht oder Würfelbereich; aus dem Profil oder selbst angelegt. |
| Generator | `Generator` | Würfelt über eine oder mehrere Zufallstabellen ein Ergebnis zusammen, z. B. Beute (Loot-Generator) oder einen NSC (NPC-Generator). |
