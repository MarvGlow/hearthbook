# Arbeitsregeln für Claude Code – Hearthbook

Diese Datei gilt für jede Sitzung in diesem Repository.

## Vor jeder Arbeit

1. Lies `docs/ROADMAP.md` und finde die **aktuelle Stufe** (erste Stufe, deren Abnahme noch nicht abgehakt ist).
2. Lies zu dieser Stufe die passenden Abschnitte in `docs/ANFORDERUNGEN.md`, `docs/DATENMODELL.md` und `docs/STYLE.md`.
3. Prüfe `docs/ENTSCHEIDUNGEN.md`, bevor du etwas baust, das dort als **gestrichen** oder **später** steht. Gestrichenes wird nicht „hilfreich“ wieder eingebaut.
4. Verwende die Begriffe aus `docs/GLOSSAR.md` – in Code-Bezeichnern (englische Entsprechung aus der Tabelle), in Oberflächentexten und in Commits.

## Arbeitsweise

- **Eine Stufe nach der anderen.** Keine Funktionen aus späteren Stufen vorziehen. Wenn eine spätere Stufe eine Vorbereitung im Datenmodell braucht, nur das Datenfeld anlegen, nicht die Funktion.
- **Kleine Schritte.** Pro Aufgabe: kurzer Plan → Umsetzung → Tests → kurze Zusammenfassung für den Nutzer, was er testen soll (auf Deutsch, ohne Fachjargon).
- **Am Ende jeder Stufe** die Abnahmekriterien aus der Roadmap einzeln durchgehen und abhaken. Was nicht erfüllt ist, offen benennen.
- **Bei Unklarheit fragen**, statt zu raten – besonders bei allem, was das Datenformat oder die Bedienung am Tisch betrifft.
- Der Prototyp in `docs/prototyp/` zeigt Aufbau und Verhalten. Er ist **keine Codevorlage**: dort laufen Verknüpfungen z. B. über Namen, in der App laufen sie über IDs.

## Technik

- React 18+ mit TypeScript (strict), Vite, Funktionskomponenten und Hooks.
- Zustand: React-State und ein schlanker Store (z. B. Zustand-Bibliothek „zustand“); Daten in IndexedDB über **Dexie**.
- PWA über **vite-plugin-pwa**; die App muss nach dem ersten Laden komplett offline laufen.
- Dateien auf Windows über die File System Access API (Edge/Chrome); auf anderen Browsern Fallback über Datei-Upload/-Download. Immer per Feature-Erkennung, nie per Browser-Erkennung.
- i18n mit **i18next**: alle Oberflächentexte über Schlüssel, Deutsch ist Standard, Englisch vollständig mitpflegen.
- Schriften (Inter, Source Serif 4) lokal einbinden, keine externen Anfragen zur Laufzeit.
- Tests mit **Vitest** für Logik (Verknüpfungen, Umbenennen, Export/Import-Rundlauf, Begegnungsrechner, Würfelformeln). Komponenten-Tests mit Testing Library, wo sinnvoll.
- Deployment: GitHub Actions baut und veröffentlicht auf GitHub Pages bei jedem Push auf `main`.

## Code-Konventionen

- Code, Bezeichner und Code-Kommentare auf **Englisch**; Doku und Oberfläche auf **Deutsch** (plus Englisch über i18n).
- Ordner nach Funktionsbereichen (`src/features/entries`, `src/features/sessions`, `src/features/combat` …), gemeinsame Bausteine in `src/core`.
- Systemspezifisches gehört **in Profil-Daten**, nicht in Komponenten. Keine `if (system === 'dnd2024')` in der Oberfläche; kleine Rechner (Begegnungen) als registrierte Module mit Profil-Schlüssel.
- Commits klein und beschreibend, z. B. `feat(entries): inline rename keeps links`.

## Nie tun

- Inhalte aus Regelbüchern ins Repository legen – auch nicht als Testdaten. Testdaten sind erfunden.
- Kampagnendaten, Bilder oder Musik committen.
- Netzwerkzugriffe zur Laufzeit einbauen (Analytics, CDNs, Fonts, APIs).
- Ein Geheim-System, ein Spielerfenster, Synchronisierung oder eine Regel-Engine bauen (siehe `docs/ENTSCHEIDUNGEN.md`).
- Live-Notizen direkt in Einträge schreiben. Änderungen werden erst in der Nachbereitung übernommen.

## Barrierefreiheit und Bedienung (Kurzfassung, Details in `docs/STYLE.md`)

- Echte `<button>`, `<a>`, `<input>` mit `<label>`; alles per Tastatur erreichbar.
- Touch-Flächen mindestens 44 px; Kontrast mindestens 4.5:1.
- `prefers-reduced-motion` respektieren (Würfelanimation).
