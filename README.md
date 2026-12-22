# Hearthbook

Persönliches Werkzeug für Pen-and-Paper-Runden: vorbereiten, am Tisch spielen, nachbereiten – als Meister oder als Spieler.
Installierbare Web-App (PWA), läuft offline, Daten bleiben lokal auf dem Gerät.

> Status: **Stufen 0–10 abgeschlossen** (siehe `docs/ROADMAP.md`).
>
> App: https://marvglow.github.io/hearthbook/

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

## Entwicklung

Voraussetzung: Node.js 22 (siehe `.nvmrc`).

```bash
npm install        # Abhängigkeiten
npm run dev        # Entwicklungsserver, http://localhost:5173/hearthbook/
npm test           # Tests (Vitest)
npm run lint       # ESLint
npm run typecheck  # TypeScript
npm run build      # Produktions-Build nach dist/ (inkl. Service Worker)
npm run preview    # Build lokal ansehen, auch offline testbar
```

Aufbau des Codes:

| Ordner | Inhalt |
|---|---|
| `src/core/db` | Dexie-Datenbank (Arbeitskopie im Browser), Dateiformat-Konstanten |
| `src/core/model` | Kern-Typen aus `docs/DATENMODELL.md`, IDs, Bausteine |
| `src/core/links` | Verknüpfungen: Text mit `{{link:<id>}}`, Bearbeiten als `@Name`, Vorschläge |
| `src/core/profiles` | Laden und Prüfen der Systemprofile |
| `src/profiles` | Mitgelieferte Profile als JSON: `dnd-2024.json`, `custom.json` („Eigenes“) |
| `src/core/fs` | Ordnerzugriff (File System Access API, nur per Feature-Erkennung) |
| `src/core/i18n` | Übersetzungen `de.json` (Standard) und `en.json` |
| `src/core/theme` | Design-Tokens (Farben Hell/Dunkel), Schriften, globale Stile |
| `src/core/settings` | App-Einstellungen (Sprache, Darstellung, Sicherungs-Erinnerung) |
| `src/core/ui` | Gemeinsamer Oberflächen-Zustand, Dialoge, Hinweise, „Gespeichert“ |
| `src/features/start` | Startbildschirm: Kampagnen, Sicherung, Bibliotheken, Profile, Import |
| `src/features/campaign` | Rahmen einer geöffneten Kampagne, Warnungen, Tastenkürzel |
| `src/features/campaigns` | Kampagnen anlegen, ändern, löschen |
| `src/features/entries` | Einträge: Liste, Detailstufen, Bausteine, @-Verknüpfungen, Archiv |
| `src/features/library` | Bibliothek pro System, Übernehmen als Kopie oder Verweis |
| `src/features/media` | Bilder aus dem Kampagnenordner oder dem App-Speicher, Galerie |
| `src/features/maps` | Karten: Bilder und PDF-Seiten, Ebenen, Pins, Nebel, Ausschnitte |
| `src/features/board` | Beziehungsnetz: Einträge als Knoten, Beziehungen, Filter und Ansichten |
| `src/features/music` | Musik: Musik-Szenen anlegen, Steuerung am Tisch |
| `src/features/timeline` | Zeitleiste, Monatsansicht, Zeitrechnung und Spieldatum |
| `src/core/music` | Abspielen mit Überblendung (Web Audio), Schichten, Effekte |
| `src/core/viewport` | Zoom und Verschieben mit Maus, Finger, Stift und Tastatur |
| `src/features/search` | Suche (Strg+K) und „Zuletzt geöffnet“ |
| `src/features/transfer` | Kampagnendatei, Paket (ZIP) und Bibliothek: Export und Import |
| `src/features/shell` | Kopfzeile, Phasen-Umschalter, Einstellungen, Offline-Hinweis |

## Veröffentlichung

GitHub Actions (`.github/workflows/ci-deploy.yml`) prüft jeden Push und Pull Request (Lint, Typen, Tests, Build).
Bei einem Push auf `main` wird die App zusätzlich auf GitHub Pages veröffentlicht.
Einmalig nötig: im Repository unter *Settings → Pages → Build and deployment* als Quelle **GitHub Actions** wählen.

## Rechtliches

- Code: MIT-Lizenz (`LICENSE`).
- Icons: [Lucide](https://lucide.dev) (ISC-Lizenz, `public/licenses/lucide.txt`), einige eigene unter MIT.
- Das Repository enthält **keine Inhalte aus Regelbüchern**. Mitgeliefert werden dürfen nur frei lizenzierte Inhalte (D&D SRD 5.1 / 5.2 unter CC-BY-4.0, Pathfinder 2e unter ORC), jeweils mit Quellenangabe.
- Kampagnendaten, Bilder und Musik gehören nie ins Repository.
