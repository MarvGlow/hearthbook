# Datenmodell

Die Strukturen sind als TypeScript-Typen beschrieben. Sie sind verbindlich in der Absicht, nicht in jedem Detail: Felder dürfen ergänzt werden, wenn eine Stufe es braucht. Umbenennen oder Entfernen von Feldern nur nach Rückfrage.

## Grundregeln

1. **IDs statt Namen.** Jedes Objekt hat eine stabile `id` (UUID v4 oder nanoid). Verknüpfungen, Pins und Verweise speichern IDs.
2. **Schichten trennen.** Kern-Typen kennen keine Spielbegriffe. Was „RK“, „Ausdauer“ oder „Angriff“ ist, steht im Profil.
3. **Formatversion ab Tag 1.** Jede Datei hat `format` und `formatVersion`. Hochrüsten wird erst in Stufe 5 gebaut; bis dahin dürfen alte Versionen abgelehnt werden (mit verständlicher Meldung).
4. **Medien sind Verweise.** In Daten steht nie ein Bild selbst (außer im internen Speicher auf Geräten ohne Ordnerzugriff).
5. **Zeitstempel** als ISO-Strings (`createdAt`, `updatedAt`).

## Ordner auf dem Gerät

```
Hearthbook/
├─ Bibliothek/
│  ├─ dnd-2024.hearthlib
│  └─ wilderfeast.hearthlib
└─ Kampagnen/
   └─ Nebelkueste/
      ├─ kampagne.hearthbook
      └─ medien/
         ├─ npc/merla.jpg
         ├─ karten/hafen.png
         └─ musik/taverne.mp3
```

- Auf Windows (Edge/Chrome) wählt der Nutzer den Ordner `Hearthbook` einmal; der Zugriff wird gespeichert und ggf. pro Sitzung bestätigt.
- Ohne Ordnerzugriff (z. B. iPad) liegen importierte Medien im internen App-Speicher (OPFS oder IndexedDB) unter demselben relativen Pfad.

## Kern-Typen

```ts
type Id = string;

interface Campaign {
  id: Id;
  name: string;
  profileId: string;            // z. B. "dnd-2024"
  role: 'gm' | 'player';
  accent: string;               // Akzentfarbe, z. B. "#e3a94f"
  folderName?: string;          // Name des Kampagnenordners
  createdAt: string; updatedAt: string;
  lastBackupAt?: string;
  entryIds: Id[];               // Reihenfolge/Bestand
  sessionIds: Id[];
  openThreads: Thread[];        // offene Fäden über Sitzungen hinweg
  settings: { libraryIds: Id[] };
}

interface Entry {
  id: Id;
  type: string;                 // Grundtyp oder Profil-Typ, z. B. "creature"
  name: string;
  tags: string[];
  summary: string;              // Kurzbeschreibung, darf @-Verknüpfungen enthalten
  body: RichText;               // ausführlicher Text mit Verknüpfungen
  gmNote: string;               // Meisternotiz
  image?: MediaRef;             // Hauptbild
  gallery: MediaRef[];
  blocks: BlockValues;          // Werte der Kern-Bausteine, Schlüssel aus der Profil-Vorlage
  history: HistoryItem[];       // Verlauf aus Sitzungen
  status?: string;              // z. B. "geflohen", "tot", "bei Brom"
  archived: boolean;
  source?: { libraryId: Id; entryId: Id; mode: 'copy' | 'reference' };
  createdAt: string; updatedAt: string;
}

// Text mit Verknüpfungen: Klartext plus Markierungen nach ID.
// Darstellung ersetzt Markierungen durch den aktuellen Namen.
interface RichText {
  text: string;                 // z. B. "Kennt {{link:7f3a}} seit Jahren"
  links: Id[];                  // alle verknüpften IDs (für "Erwähnt in")
}

interface MediaRef {
  path: string;                 // relativ, z. B. "medien/npc/merla.jpg"
  kind: 'image' | 'map' | 'audio' | 'pdf';
  width?: number; height?: number;
}

interface HistoryItem {
  sessionId: Id;
  sceneId?: Id;
  text: string;
  status?: string;
  at: string;
}

interface Thread { id: Id; text: string; done: boolean; createdInSession?: Id; }
```

### Kern-Bausteine

```ts
// Werte, die ein Eintrag zu den Bausteinen seiner Vorlage hat.
// Schlüssel (z. B. "ac", "abilities", "parts") kommen aus der Profil-Vorlage.
type BlockValues = Record<string, BlockValue>;

type BlockValue =
  | { kind: 'values'; items: { key: string; value: number | string }[] }                    // Werte
  | { kind: 'resources'; items: { key: string; label?: string; current: number; max: number; brokenText?: string }[] }  // Ressourcen
  | { kind: 'conditions'; items: ActiveCondition[] }  // Zustände: key, level; eigene mit Namen als key, dazu text?, helpful?
  | { kind: 'abilities'; items: { name: string; cost?: string; text: string }[] }            // Fähigkeiten
  | { kind: 'counters'; items: { key: string; label: string; value: number; max?: number; segments?: number }[] }  // Zähler & Uhren
  | { kind: 'text'; value: string };                                                        // freies Feld (z. B. Verhalten)
```

Beispiele:
- D&D-Kreatur: `values` (Attribute), `resources` (TP), `abilities` (Aktionen), `text` (Verhalten).
- Wilderfeast-Monster: `values` (Styles, Skills), `resources` (Ausdauer + je Teil eine Haltbarkeit mit `brokenText`), `abilities` (Traits mit Kosten), `text` (Verhalten).
- Cthulhu-Ermittler: `values` (Fertigkeiten in %), `resources` (TP, Stabilität, Magiepunkte).

### Spielercharakter

Ein `Entry` mit `type: 'player-character'` und zusätzlich:

```ts
interface PlayerCharacterMeta {
  playerName: string;
  classLevel: string;           // Freitext, z. B. "Waldläuferin 3"
  quickStats: string[];         // Schlüssel aus der Vorlage, die im Gruppen-Panel stehen
  goals: string;
}
```

Gespeichert als `blocks.pc` vom Typ `values` plus `playerName`, `classLevel`, `goals` am Entry (Feld `pc?: PlayerCharacterMeta`).

## Sitzungen

```ts
interface Session {
  id: Id;
  number: number;
  date?: string;
  title?: string;
  scenes: Scene[];
  liveNotes: LiveNote[];
  combats: CombatSummary[];
  recap: Recap;
}

interface Scene {
  id: Id;
  title: string;
  plan: RichText;
  pinnedEntryIds: Id[];
  musicSceneId?: Id;            // ab Stufe 9
  playedAt?: string;
}

interface LiveNote {
  id: Id;
  sceneId: Id;
  at: string;                   // Uhrzeit
  text: RichText;               // @-Verknüpfungen als IDs
  state: 'open' | 'accepted' | 'rejected';
}

interface CombatSummary {
  id: Id;
  sceneId: Id;
  rounds: number;
  summary: string;              // z. B. "3 Runden · 2 von 3 Gegnern besiegt"
  log: CombatLogItem[];
}

interface CombatLogItem { round: number; combatantName: string; text: string; }

interface Recap {
  previously: string;           // "Was bisher geschah"
  rewards: string;              // EP, Beute
  timeText: string;             // Spielzeit / Kalenderdatum als Text
  nextTodos: { id: Id; text: string; done: boolean }[];
}
```

Situation am Tisch (`situationNote`) und der laufende Kampf sind **Sitzungszustand**: Sie werden gespeichert, damit nichts verloren geht, aber nicht exportiert, sobald die Sitzung abgeschlossen ist.

### Laufender Kampf

```ts
interface Combat {
  sessionId: Id; sceneId: Id;
  turnModel: 'initiative' | 'free' | 'fixed';
  round: number;
  activeIndex: number;
  combatants: Combatant[];
  log: CombatLogItem[];
}

interface Combatant {
  id: Id;
  entryId?: Id;                 // SC oder Kreatur
  name: string;                 // z. B. "Schilfkobold A"
  order: number;                // Initiative oder Wert
  acted?: boolean;              // für Zugmodell "free"
  resources: { key: string; label: string; current: number; max: number; broken?: boolean }[];
  conditions: { key: string; level: number }[];
  extra?: Record<string, number>; // z. B. Wilderfeast { strides: 2 }
}
```

## Dateiformate

### Kampagnendatei `kampagne.hearthbook`

JSON:

```json
{
  "format": "hearthbook.campaign",
  "formatVersion": 1,
  "app": "Hearthbook 0.x",
  "profile": { "id": "dnd-2024", "version": "1.0.0" },
  "campaign": { },
  "entries": [ ],
  "sessions": [ ],
  "media": [ { "path": "medien/npc/merla.jpg", "kind": "image" } ]
}
```

### Paket `.hearthpack`

ZIP mit:
```
manifest.json           // format "hearthbook.package", formatVersion, Art: "campaign" | "player"
kampagne.hearthbook
medien/…                // nur verwendete Dateien, Bilder auf max. 2048 px verkleinert, keine Audiodateien
```

Ein **Spieler-Paket** (`Art: "player"`) enthält nur ausgewählte Einträge (z. B. Pregens, Handouts, Karten) und keine Meisternotizen, keine Sitzungen, keine Live-Notizen.

### Bibliothek `.hearthlib`

```json
{ "format": "hearthbook.library", "formatVersion": 1, "profile": { "id": "dnd-2024" }, "entries": [ ] }
```

### Charakter-Karte `.hearthchar`

```json
{
  "format": "hearthbook.character",
  "formatVersion": 1,
  "profile": { "id": "dnd-2024" },
  "character": { "name": "Ilva", "playerName": "Anna", "classLevel": "Waldläuferin 3", "blocks": { }, "image": null }
}
```

Beim Import im Meistermodus: Zuordnung zu einem vorhandenen SC (Vorschlag nach Name), aktualisiert werden nur `blocks` der Meister-Felder, `classLevel` und Bild. Meisternotiz und Verlauf bleiben unangetastet.

## Browser-Datenbank (Dexie)

Tabellen: `campaigns`, `entries`, `sessions`, `libraries`, `profiles`, `media` (nur für Geräte ohne Ordnerzugriff), `settings`, `handles` (gespeicherter Ordnerzugriff).

Indizes mindestens: `entries` nach `campaignId`, `type`, `name`, `archived`, `tags` (multiEntry).

## Ergänzungen in Stufe 1

Felder, die beim Bauen von Stufe 1 dazugekommen sind (nichts wurde umbenannt oder entfernt):

- `Campaign.archived: boolean` (S3) und `Campaign.lastOpenedAt?: string` (S1, „zuletzt geöffnet“).
- Werte-Bausteine ohne feste Einträge im Profil (Profil „Eigenes“): jedes Item hat zusätzlich `label?: string`.
- Kampagnendatei: `libraryEntries` – Kopien der Bibliothekseinträge, auf die die Kampagne **als Verweis** zeigt (`source.mode = 'reference'`), jeweils mit `libraryId`. So ist die Kampagne auf einem anderen Gerät vollständig. Beim Import wird ein Bibliothekseintrag nur übernommen, wenn er neuer ist als der vorhandene.
- `PlayerCharacterMeta.goals` bleibt im Typ; die Ziele stehen in Stufe 1 im Text-Baustein `goals` der Vorlage.
- Browser-Datenbank: Wahrheitswerte, nach denen gesucht wird (`archived`), stehen als `0/1`. In Dateien bleiben sie `true/false`.
- Browser-Datenbank: Einträge tragen `campaignId` (Kampagne **oder** Bibliothek, zu der sie gehören) und `linkIds` (alle verknüpften IDs aus Kurzbeschreibung, Text und Meisternotiz) als Index für „Erwähnt in“.
- Bilder ohne Ordnerzugriff (iPad) und Bilder aus Paketen liegen in der Tabelle `media` unter `<campaignId>:<Pfad>`.

## Verknüpfungen: Verhalten

- **Anlegen:** `@` → Vorschläge (Name enthält Eingabe, max. 6, zuletzt benutzte zuerst) → Auswahl speichert `{{link:<id>}}` im Text und die ID in `links`.
- **Neu anlegen:** unbekannter Name → leerer Eintrag Typ `note`, ID sofort verwendet.
- **Umbenennen:** nur `name` ändert sich, Texte zeigen automatisch den neuen Namen.
- **Archivieren:** Verknüpfungen bleiben, Darstellung im Text mit Hinweis „archiviert“.
- **Löschen:** Verknüpfungen werden zu Klartext mit dem letzten Namen.
- **Bearbeiten:** Im Eingabefeld stehen Verknüpfungen als `@Name`. Beim Verlassen wird jedes `@Name`, das zu einem Eintrag passt, wieder zur ID (längster Name gewinnt; bei gleichen Namen die Verknüpfung, die schon dastand). Unbekannte Namen bleiben Text.
- **„Erwähnt in“:** alle Einträge, Szenen-Pläne, Pins und Live-Notizen, deren `links` die ID enthalten.

## Ergänzungen in Stufe 2

Felder, die beim Bauen von Stufe 2 dazugekommen sind (nichts wurde umbenannt oder entfernt):

- `Session.situationNote?` und `Session.currentSceneId?` (Situation und aktuelle Szene am Tisch). Beides ist Sitzungszustand: In der Kampagnendatei bleibt es nur bei der **neuesten** Sitzung erhalten; ältere Sitzungen gelten als abgeschlossen.
- `Session.createdAt` / `Session.updatedAt`.
- `Recap.nextTodos` hat den Typ `Todo` (`{ id, text, done }`).
- `HistoryItem.liveNoteId?`: aus welcher Live-Notiz ein Verlaufseintrag stammt. So lässt sich „Übernehmen“ rückgängig machen; ein dabei gesetzter Status fällt auf den letzten Status im Verlauf zurück.
- `HistoryItem.text` enthält Verknüpfungen als Markierungen (wie die Live-Notiz), angezeigt mit aktuellem Namen.
- **Gruppierung in der Nachbereitung:** Eine Live-Notiz gehört zu dem Eintrag, den sie **zuerst** verknüpft. „Übernehmen“ schreibt in den Verlauf dieses Eintrags. Notizen ohne Verknüpfung stehen unter „Setting & Sonstiges“ und werden beim Übernehmen nur als erledigt markiert.
- Offene Fäden liegen weiter an der Kampagne (`Campaign.openThreads`), mit `createdInSession`.
- Browser-Datenbank: Sitzungen stehen als ganze Objekte in der Tabelle `sessions` (mit `campaignId`).

## Ergänzungen in Stufe 3

Felder, die beim Bauen von Stufe 3 dazugekommen sind (nichts wurde umbenannt oder entfernt):

- `Session.combat?: Combat` – der laufende Kampf. Er ist Sitzungszustand wie die Situation: In der Kampagnendatei bleibt er nur bei der **neuesten** Sitzung erhalten. „Kampf beenden“ schreibt eine `CombatSummary` (mit Protokoll) nach `Session.combats` und entfernt `combat`.
- `Combat` hat zusätzlich `id` (wird zur ID der Zusammenfassung) und `startedAt`. `sessionId` entfällt, weil der Kampf in der Sitzung liegt.
- `Combatant.side: 'party' | 'foe'` – Gruppe oder Gegner; „x von y Gegnern besiegt“ zählt nur Gegner. `Combatant.order` ist optional, solange noch keine Initiative eingetragen ist.
- `Combatant.resources[].key` ist `<Baustein>.<Item>` (z. B. `hp.hp`), damit mehrere Ressourcen-Bausteine (z. B. Teile) eindeutig bleiben.
- Besiegt bzw. „am Boden“ gilt ein Kämpfer, wenn seine erste Ressource mit Maximum (z. B. TP) bei 0 steht. Besiegte Gegner werden bei „Nächster Zug“ übersprungen.
- Laufende Werte werden nie in Einträge zurückgeschrieben (K8). Kreaturen starten mit vollen Ressourcen, Spielercharaktere mit dem aktuellen Wert aus dem Eintrag (oder dem Maximum, wenn keiner eingetragen ist).
- `Scene.foeCounts?: Record<Id, number>` – wie viele einer angepinnten Kreatur zur Begegnung gehören (Begegnungsrechner). Fehlt ein Wert, zählt 1.
- `RollResult.mode` (Vorteil/Nachteil) und `RollResult.pool` (Würfelpool) – nur im Würfelverlauf der laufenden Sitzung, nicht in Dateien.

## Ergänzungen in Stufe 4

Felder, die beim Bauen von Stufe 4 dazugekommen sind (nichts wurde umbenannt oder entfernt):

- `Campaign.characterId?` – in Spielerkampagnen der eigene Charakter (ein Eintrag vom Typ `player-character`). Fehlt er, fragt die App beim Öffnen „Welchen Charakter spielst du?“.
- `Campaign.originId?` – Spielerkampagnen aus einem Spieler-Paket: ID der Meisterkampagne. Ein späteres Spieler-Paket derselben Meisterkampagne kann so in die vorhandene Spielerkampagne übernommen werden.
- `Entry.originId?` – Einträge aus einem Spieler-Paket: ID des Eintrags in der Meisterkampagne. Die Charakter-Karte trägt sie mit, damit der Meister den richtigen SC vorgeschlagen bekommt.
- `Session.journal?` – Spielerkampagnen: Tagebuch eines Spielabends (Text mit Verknüpfungs-Markierungen). Ein Spielabend ist eine Sitzung der Spielerkampagne.
- Quests der Spielerkampagne sind die offenen Fäden (`Campaign.openThreads`).
- „Meine Vermutungen“ zu Personen stehen im privaten Feld `Entry.gmNote` (in der Spielerkampagne ist der Spieler der Besitzer; das Feld heißt dort anders).
- Inventar ist ein Baustein `inventory` (Zähler) in der Vorlage „Spielercharakter“.
- Aktions-Tracker: nur auf dem Gerät, in `settings` unter `turn:<campaignId>` (Liste verbrauchter Marker). Nicht in Dateien.

### Spieler-Paket (`Art: "player"`)

- Enthält nur die vom Meister gewählten Einträge, jeweils mit **neuer ID** und `originId`. Verknüpfungen zu nicht gewählten Einträgen werden zu Klartext mit dem Namen.
- Ohne Meisternotiz, Verlauf, Status, Sitzungen, Live-Notizen, offene Fäden und Bibliotheksbezüge (Bibliotheksverweise kommen als normale Einträge mit).
- Die Kampagne darin hat `role: "player"`, eine neue ID und `originId` = Meisterkampagne.
- Import beim Spieler: als neue Spielerkampagne oder – wenn es schon eine aus derselben Meisterkampagne gibt – hinein übernehmen. Dabei bekommen vorhandene Einträge (gleiche `originId`) Name, Typ, Tags, Texte, Bilder und Bausteine neu; Vermutungen, Tagebuch, Quests und der eigene Charakter bleiben.

### Charakter-Karte

```json
{
  "format": "hearthbook.character",
  "formatVersion": 1,
  "app": "Hearthbook 0.1",
  "profile": { "id": "dnd-2024", "version": "1.0.0" },
  "character": {
    "originId": "…",
    "name": "Ilva", "playerName": "Anna", "classLevel": "Waldläuferin 3",
    "blocks": { },
    "image": { "path": "medien/sc/ilva.jpg", "kind": "image" },
    "exportedAt": "…"
  }
}
```

- `blocks` enthält den **ganzen Charakterbogen** (alle Bausteine der Vorlage, auch Inventar und Ziele), damit eine Karte einen spielbaren Charakter beschreibt. Ein Profil kann das mit `characterCard` einschränken; die mitgelieferten Profile tun das nicht.
- Import beim Meister: Vorschlag nach `originId`, sonst nach Name. Die App zeigt, welche Felder sich unterscheiden (Klasse & Stufe, einzelne Bausteine, Bild); jedes lässt sich abwählen. Meisternotiz, Verlauf, Text, Status und Tags bleiben immer unverändert. Das Bild ist nur ein Verweis: Es wird nur angeboten, wenn die Datei im Kampagnenordner des Meisters liegt.
- Ohne passenden SC kann die Karte als neuer Spielercharakter angelegt werden.

## Ergänzungen in Stufe 5

Felder, die beim Bauen von Stufe 5 dazugekommen sind (nichts wurde umbenannt oder entfernt):

- **Formatversion 2** für alle Dateien (Kampagnendatei, Paket, Bibliothek, Charakter-Karte). Änderung: Ein Zähler trägt `segments` nur noch, wenn er eine **Fortschrittsuhr** ist. Version 1 hatte bei jedem Zähler mit Maximum `segments` = Maximum gesetzt.
- **Hochrüsten (X8):** `src/core/db/upgrade.ts` hebt eine Datei Schritt für Schritt von ihrer Version auf die aktuelle (1 → 2 → …). Das passiert beim Einlesen, vor allen Prüfungen; neuere Versionen werden weiter abgelehnt, Versionen ohne Weg (z. B. 0) mit verständlicher Meldung. Die Browser-Datenbank wird beim ersten Start mit demselben Schritt hochgerüstet (Dexie-Version 3).
- Neue Formatänderungen: Konstante `FILE_FORMAT_VERSION` erhöhen, pro Dateiformat einen Schritt in `upgrade.ts` ergänzen, bei Bedarf die Datenbank ebenso, Test mit einer Datei der alten Version.
- `CombatantResource.part?` und `brokenText?` – Teile (Wilderfeast) im laufenden Kampf.
- `Combatant.extra` wird genutzt (z. B. `{ strides: 2 }`), dazu `Combatant.targetId?` (Ziel eines Monsters).
- `Scene.foeAdjustments?: Record<Id, -1 | 1>` – Elite (+1) oder Schwach (−1) für den PF2e-Begegnungsrechner. Beim Import als Kopie werden `foeCounts` und `foeAdjustments` mit den neuen IDs umgeschrieben.
- Hinweis-Status (Cthulhu) steht im vorhandenen Feld `Entry.status`.
- Ressourcen-Items können `text?` tragen (Beschreibung eines Werkzeugs oder Segments, solange es heil ist). `CombatantResource.sharesDamage?` gibt Schaden an einem Teil an die Haupt-Ressource weiter.
- `Campaign.partyResources?: Record<string, number>` – Gruppenwerte nach Schlüssel aus dem Profil (z. B. `{ harmony: 2 }`). Fehlt der Wert, gilt der Startwert bzw. das Maximum aus dem Profil.

## Ergänzungen in Stufe 6

Neue Felder; die Formatversion bleibt 2, weil ältere Dateien ohne diese Felder unverändert gültig sind.

```ts
interface RandomTable {
  id: Id;
  name: string;                 // ohne eckige Klammern
  dice?: string;                // z. B. "W100": Zeilen haben Würfelbereiche. Fehlt: Zeilen haben ein Gewicht
  rows: { id: Id; text: string; weight?: number; from?: number; to?: number; item?: TableItemHint }[];
  sourceId?: Id;                // Tabelle, von der diese kopiert wurde
  createdAt: string; updatedAt: string;
}
interface TableItemHint { name?: string; summary?: string; values?: Record<string, string> }  // z. B. { rarity: "Selten" }
```

- `Campaign.tables?` und `Library.tables?` – eigene Zufallstabellen (ZG1). Tabellen des Profils werden nicht gespeichert, ihre ID ist `profile:<Schlüssel>`.
- **Text einer Zeile:** `[2W6 × 10]` würfelt eine Zahl. Ein Verweis auf eine andere Tabelle steht als `{{table:<id>}}` im Text und erscheint beim Bearbeiten als `[Name]`. Umbenennen zerstört also keinen Verweis; nach dem Löschen einer Tabelle bleibt ihr Name als Klartext.
- Eine Bibliothekstabelle verweist nie in eine Kampagne: Beim Kopieren kommen die benötigten Kampagnentabellen mit, bereits kopierte (`sourceId`) werden wiederverwendet.
- Kampagnendatei: `libraryTables?` enthält die Bibliothekstabellen, auf die Tabellen der Kampagne verweisen. Bibliotheksdatei: `tables?`. Beim Import gewinnt die neuere Fassung.
- Ergebnisse werden nur zu **neuen** Einträgen oder zu einer Zeile in `Recap.rewards`. Gewürfelte Ergebnisse stehen im Würfelverlauf der laufenden Sitzung (`RollResult.resultText`), nicht in Dateien.
- Spieler-Pakete enthalten keine Zufallstabellen.

## Ergänzungen in Stufe 7

Neue Felder; die Formatversion bleibt 2, weil ältere Dateien ohne diese Felder unverändert gültig sind.

```ts
interface CampaignMap {
  id: Id;
  name: string;
  width: number; height: number;       // Größe des ersten Bildes, bestimmt das Seitenverhältnis
  layers: MapLayer[];                  // von unten nach oben
  pins: MapPin[];
  fog?: { covered: boolean; strokes: FogStroke[] };   // fehlt: nichts ist zugedeckt
  parentId?: Id;                       // Karte, aus der diese ausgeschnitten wurde
  source?: { file: string; page: number };            // PDF-Seite, aus der sie entstand
  createdAt: string; updatedAt: string;
}
interface MapLayer { id: Id; name: string; image?: MediaRef; visible: boolean; forPlayers: boolean }
interface MapPin { id: Id; x: number; y: number; layerId: Id; entryId?: Id; label?: string }
type FogStroke =
  | { kind: 'rect'; cover: boolean; x: number; y: number; w: number; h: number }
  | { kind: 'brush'; cover: boolean; radius: number; points: number[] };
```

- `Campaign.maps?` – die Karten der Kampagne. `Scene.mapIds?` – Karten, die am Tisch griffbereit sind.
- **Positionen** sind Anteile von Breite und Höhe (0–1), der Pinselradius ein Anteil der Breite. So stimmen sie auch, wenn ein Paket das Bild verkleinert.
- **Nebel:** Striche gelten der Reihe nach, der neueste gewinnt. „Alles zudecken/aufdecken“ ersetzt alle Striche.
- **Bilder:** PDF-Seiten (längere Seite 4096 px) und Ausschnitte werden als eigene Dateien unter `medien/karten/` gespeichert, ohne Ordnerzugriff im App-Speicher. Die PDF selbst wird nicht kopiert. Beim Löschen einer Karte bleiben die Bilddateien.
- **Verknüpfungen:** Pins speichern IDs und zählen für „Erwähnt in“. Nach dem Löschen eines Eintrags behält der Pin den letzten Namen als Beschriftung.
- **Spieler-Paket:** Eine Karte kommt als **ein** Bild mit (nur Ebenen „Für Spieler“, zugedeckte Bereiche übermalt), dazu die sichtbaren Pins dieser Ebenen. Pins zu nicht gewählten Einträgen behalten nur den Namen. Die Karten-ID bleibt gleich, damit ein späteres Paket die Karte ersetzt.

## Ergänzungen in Stufe 8

Neue Felder; die Formatversion bleibt 2, weil ältere Dateien ohne diese Felder unverändert gültig sind.

```ts
interface RelationBoard { nodes: BoardNode[]; relations: Relation[]; views: BoardView[] }
interface BoardNode { entryId: Id; x: number; y: number }   // Mitte des Knotens, in Pixeln bei Zoom 1
interface Relation {
  id: Id;
  from: Id; to: Id;                    // Einträge, beide im Netz
  label: string;                       // z. B. "Vater von"
  directed: boolean;                   // mit Pfeil von `from` nach `to`
  color?: 'red' | 'yellow' | 'green' | 'blue' | 'violet';   // fehlt: neutral
}
interface BoardView { id: Id; name: string; filter: BoardFilter }
interface BoardFilter { types: string[]; tags: string[]; linkedTo?: Id }
```

- `Campaign.board?` – das eine Netz der Kampagne. Jeder Eintrag steht höchstens einmal darin.
- **Filter:** einer der Typen, alle gewählten Tags (wie in der Eintragsliste) und `linkedTo` mit allem, was eine Beziehung oder @-Verknüpfung dorthin hat. Der gerade gewählte Filter und die eingeblendeten @-Verknüpfungen gelten nur, solange die Kampagne offen ist.
- **Beziehungen** stehen in beiden Einträgen unter „Verknüpft mit“; das Netz selbst zählt für „Erwähnt in“.
- **Entfernen:** Nimmt man einen Eintrag aus dem Netz oder löscht ihn endgültig, verschwinden seine Beziehungen. Archivierte Einträge bleiben im Netz und sind gekennzeichnet.
- **Spieler-Paket:** Das Netz kommt nur auf Wunsch mit, nur mit den gewählten Einträgen und den Beziehungen zwischen ihnen. Gespeicherte Ansichten bleiben beim Meister, weil schon ihr Name etwas verraten kann. Bei einem späteren Paket bleiben Positionen, eigene Beziehungen und Ansichten des Spielers; Beziehungen des Meisters (gleiche ID) bekommen den neuen Stand.

## Ergänzungen in Stufe 9

Neue Felder; die Formatversion bleibt 2, weil ältere Dateien ohne diese Felder unverändert gültig sind.

```ts
interface MusicScene {
  id: Id;
  name: string;
  tracks: MusicTrack[];                // Musikstück oder Playlist, danach wieder von vorn
  volume: number;                      // Lautstärke der Playlist, 0–1
  layers: MixedSound[];                // Ambiente-Schichten, laufen in Schleife
  effects: MixedSound[];               // Effekt-Knöpfe, spielen einmal
  createdAt: string; updatedAt: string;
}
interface MusicTrack { id: Id; name: string; file: MediaRef }   // file.kind ist "audio"
interface MixedSound extends MusicTrack { volume: number }      // 0–1
```

- `Campaign.music?` – die Musik-Szenen der Kampagne. `Scene.musicSceneId?` – Musik, die mit der Szene startet; fehlt sie, läuft die Musik weiter.
- **Dateien** bleiben im Kampagnenordner (D5). Liegt eine Datei außerhalb, bietet die App an, sie nach `medien/musik/` zu kopieren. Beim Löschen bleiben die Dateien. Ohne Kampagnenordner gibt es keine Musik.
- **Lautstärken am Tisch** gelten nur, solange die Kampagne offen ist. Gespeichert werden Lautstärken beim Vorbereiten. Die Gesamtlautstärke gehört zum Gerät (`settings` unter `musicVolume`), nicht in Dateien.
- **Pakete:** Musikdateien kommen nie mit (D7), im normalen Paket nur die Musik-Szenen als Daten. Spieler-Pakete enthalten keine Musik-Szenen.

## Ergänzungen in Stufe 10

Neue Felder; die Formatversion bleibt 2, weil ältere Dateien ohne diese Felder unverändert gültig sind.

```ts
interface CampaignCalendar {
  kind: 'months' | 'gregorian' | 'journeys';
  startYear: number;                   // Vorschlag für das erste Datum
  yearSuffix?: string;                 // z. B. "n. d. Flut"
  months: { id: Id; name: string; days: number }[];
  weekdays: string[];                  // leer: keine Wochentage
  firstWeekday: number;                // Wochentag des ersten Tages von startYear
  useYears: boolean; useSeasons: boolean;           // nur "journeys"
  seasons: { id: Id; name: string }[];
  phases: { id: Id; name: string }[];  // Teile einer Reise, der Reihe nach
}
type GameDate =
  | { kind: 'months'; year: number; month: Id; day: number }
  | { kind: 'gregorian'; year: number; month: number; day: number }
  | { kind: 'journeys'; year?: number; season?: Id; journey?: number; phase?: Id };
interface TimelineEvent {
  id: Id; title: string; text: RichText; date?: GameDate; planned: boolean;
  createdAt: string; updatedAt: string;
}
```

- `Campaign.calendar?` – fehlt es, gilt die Voreinstellung des Profils. `Campaign.events?` – eigene Ereignisse.
- `Session.gameDate?` und `Session.gameDateEnd?` – Beginn und Ende in der Spielwelt; das Ende ist am Tisch „heute“ und fehlt, wenn es gleich dem Beginn ist. `Session.date` bleibt das echte Datum des Spielabends.
- **Ohne eigenes Datum** beginnt eine Sitzung dort, wo die vorige endete. Das wird berechnet, nicht gespeichert. Steht nur Text in `Recap.timeText`, wird nichts geraten, auch nicht für die Sitzungen danach; die Zeitleiste zeigt dann den Text.
- **IDs:** Daten verweisen auf Monate, Jahreszeiten und Phasen über IDs, Umbenennen und Umordnen ändert kein Datum. Was in einem Datum vorkommt, lässt sich nicht entfernen. Wird ein Monat kürzer, rücken spätere Tage auf seinen letzten.
- **Art wechseln:** Die Einstellungen aller Arten und vorhandene Daten bleiben gespeichert. Daten einer anderen Art gelten solange als „ohne Datum“.
- **Zeitleiste** wird nicht gespeichert, sondern aus Sitzungen, übernommenen Live-Notizen und Ereignissen gebildet. Ereignisse zählen für „Erwähnt in“; nach dem Löschen eines Eintrags bleibt sein Name als Text.
- **Spieler-Pakete** enthalten weder Ereignisse noch Zeitrechnung.

## Ergänzungen nach der Testphase (Spielermodus)

Alle Felder sind optional; ältere Dateien bleiben lesbar.

- `Campaign.partyResourceMax?: Record<string, number>` – eigenes Maximum einer Gruppenressource (Harmonie).
- `Campaign.partyBase?` – `name`, `text`, `extensions` und `projects` (`id`, `name`, `progress`, `target` (0 = offen), `note`, `done`). Die Gruppe selbst sind die übrigen Einträge vom Typ Spielercharakter.
- Eigene Zustände stehen in Eintrag und Kämpfer mit ihrem Namen als `key`, dazu `text?` und `helpful?`.
- Nur auf dem Gerät: Aufteilung des Spielermodus (`playerLayout`) und der laufende Zug (`used`, `extra`, `next`).
