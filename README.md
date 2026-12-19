# Hearthbook

Persönliches Werkzeug für Pen-and-Paper-Runden: vorbereiten, am Tisch spielen, nachbereiten – als Meister oder als Spieler.
Installierbare Web-App (PWA), läuft offline, Daten bleiben lokal auf dem Gerät.

> Status: Planung abgeschlossen, Umsetzung beginnt mit **Stufe 0** (siehe `docs/ROADMAP.md`).

## Für wen

- **Meister** auf einem Windows-PC oder -Notebook (Edge oder Chrome): voller Funktionsumfang.
- **Spieler** auf jedem Gerät mit aktuellem Browser (Windows-Laptop, iPad …): Spielermodus.

Unterstützte Systeme über Systemprofile: D&D 5e (2014), D&D 5e (2024), Pathfinder 2e, Call of Cthulhu, Wilderfeast und ein freies Profil „Eigenes“.

## Dokumente – Lesereihenfolge

| Datei | Inhalt |
|---|---|
| `CLAUDE.md` | Arbeitsregeln für die Umsetzung mit Claude Code. **Zuerst lesen.** |
| `docs/VISION.md` | Wozu die App da ist, für wen, und was sie ausdrücklich nicht ist |
| `docs/ENTSCHEIDUNGEN.md` | Alle getroffenen Entscheidungen, auch was bewusst gestrichen wurde |
| `docs/GLOSSAR.md` | Begriffe, die in Code, Oberfläche und Doku gleich verwendet werden |
| `docs/ANFORDERUNGEN.md` | Funktionen nach Bereichen, mit Muss / Soll / Später |
| `docs/DATENMODELL.md` | Datenstrukturen, IDs, Dateiformate, Export und Import |
| `docs/PROFILE.md` | Aufbau eines Systemprofils, Beispiel D&D 2024 |
| `docs/STYLE.md` | Gestaltung, Bedienregeln, Bildschirmaufbau |
| `docs/ROADMAP.md` | Ausbaustufen in Reihenfolge, je mit Abnahmekriterien |
| `docs/prototyp/` | Klickbarer Entwurf als Referenz für Aufbau und Verhalten (kein Code zum Übernehmen) |

## Technik (Kurzfassung)

React + TypeScript + Vite · Dexie (IndexedDB) · vite-plugin-pwa · pdf.js (ab Kartenstufe) · ZIP für Pakete · i18n Deutsch (Standard) / Englisch · Deployment über GitHub Pages.

## Rechtliches

- Code: MIT-Lizenz.
- Das Repository enthält **keine Inhalte aus Regelbüchern**. Mitgeliefert werden dürfen nur frei lizenzierte Inhalte (D&D SRD 5.1 / 5.2 unter CC-BY-4.0, Pathfinder 2e unter ORC), jeweils mit Quellenangabe.
- Kampagnendaten, Bilder und Musik gehören nie ins Repository.
