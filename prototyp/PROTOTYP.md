# Prototyp

Klickbarer Entwurf mit erfundenen Beispieldaten (D&D 2024, Kampagne „Die Nebelküste“). Er zeigt **Aufbau, Inhalte pro Ansicht und Verhalten**. Er ist **keine Codevorlage**.

## Bildschirmfotos

| Datei | Ansicht |
|---|---|
| `01-startbildschirm.png` | Startbildschirm mit Kampagnen, Sicherung, Bibliotheken, Profilen |
| `02-vorbereiten.png` | Vorbereiten · Welt: gruppierte Liste, Eintrag in Detailstufe „Voll“, Verknüpfungen, Begegnungsrechner |
| `03-am-tisch.png` | Am Tisch: Szenen, Plan, angepinnte Einträge, Live-Notizen, Gruppe, Situation, Leiste mit Würfel |
| `04-nachbereiten.png` | Nachbereiten: Rückblick, Änderungen an der Welt (Übernehmen/Verwerfen), weitere Abschnitte |
| `05-spieler.png` | Spielermodus: Trefferpunkte, Aktions-Tracker, Handlungskarten, Navigation unten |

## Quelltext

`Main.dc.html` ist im Format eines Design-Werkzeugs geschrieben und läuft nur dort. Nützlich zum Nachlesen von:
- Beispieldaten (Einträge, Szenen, Spielercharaktere) im Skriptteil
- Abläufen: @-Vorschläge, Anlegen leerer Einträge, Umbenennen, Archivieren, Live-Notizen, Übernehmen in den Verlauf, Kampf starten/beenden, Aktions-Tracker

## Abweichungen von der echten App

| Im Prototyp | In der App |
|---|---|
| Verknüpfungen über Namen (Umbenennen wird nachgezogen) | Verknüpfungen über IDs (`DATENMODELL.md`) |
| Bilder als eingebettete Daten im Speicher | Relative Verweise auf den Kampagnenordner |
| Nichts wird dauerhaft gespeichert | Automatisches Speichern in IndexedDB, Sicherung als Datei |
| Kampf fest mit Beispielgegnern | Gegner aus angepinnten Kreaturen oder per Suche |
| Würfel nur W20 | Formeln, Vorteil/Nachteil, Würfelpools nach Profil |
| Einstellungen, Import und Ordnerwahl nur angedeutet | voll funktionsfähig |
