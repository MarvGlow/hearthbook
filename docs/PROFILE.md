# Systemprofile

Ein Systemprofil beschreibt ein Spielsystem **als Daten**. Die App enthält keine systemspezifische Logik in der Oberfläche; sie liest das Profil.

Ausnahme: kleine **Helfer** (z. B. Begegnungsrechner) sind Code-Module, die über einen Schlüssel im Profil eingeschaltet werden.

## Grundsätze

- Ein Profil ist eine JSON-Datei unter `src/profiles/<id>.json` (mitgeliefert) bzw. später importierbar.
- Texte im Profil sind **eigene Formulierungen** oder stammen aus frei lizenzierten Quellen (SRD 5.1/5.2 CC-BY-4.0, ORC) mit Quellenangabe in `license`. Keine Buchtexte.
- Profile für Systeme ohne freie Lizenz (Cthulhu, Wilderfeast) enthalten nur **Struktur** (Felder, Listen mit Namen und eigener Kurzbeschreibung). Inhalte wie Monster gibt der Nutzer selbst ein.
- Profile entstehen in Stufe 1 (Eigenes, D&D 2024) und Stufe 5 (weitere) **gemeinsam mit dem Nutzer**, der Material wie Bögen zeigen kann.

## Aufbau

```ts
interface SystemProfile {
  id: string;                    // "dnd-2024"
  name: string;                  // "D&D 5e (2024)"
  version: string;               // "1.0.0"
  formatVersion: 1;
  icon?: string;                 // Icon des Systems auf dem Startbildschirm
  license?: { text: string; url?: string };   // Quellenangabe für mitgelieferte Inhalte

  presets: {                     // welche Module eine neue Kampagne dieses Systems aktiv hat
    modules: string[];           // z. B. ["entries","sessions","combat","dice","maps","music"]
    accent: string;              // Standard-Akzentfarbe
  };

  types: EntryTypeTemplate[];    // Vorlagen pro Eintragstyp
  glossary: GlossaryTerm[];
  lists: {
    conditions: ConditionDef[];
    actions?: ActionCardDef[];   // Handlungskarten (Spielermodus)
  };
  actionEconomy?: { key: string; label: string; count?: number }[];
  turnModel: { kind: 'initiative' | 'free' | 'fixed'; valueKey?: string; label: string };
  dice: { quick: string[]; formulaSyntax: 'standard'; pool?: PoolDiceDef; advantage?: { die: string } };
  ruleLinks: { label: string; urlTemplate: string; language?: string }[];   // {term} wird ersetzt
  helpers?: string[];            // z. B. ["encounter-dnd2024"]
}

interface EntryTypeTemplate {
  type: string;                  // "creature", "player-character", "person", eigene Typen
  label: string;
  cardFields: string[];          // Schlüssel für Detailstufe Karte (1–2 Kennzahlen)
  compact: string[];             // Bausteine/Schlüssel für Kompakt
  full: string[];                // Bausteine/Schlüssel für Voll (Reihenfolge = Anzeige)
  blocks: BlockDef[];
}

interface BlockDef {
  key: string;                   // "abilities", "hp", "parts"
  kind: 'values' | 'resources' | 'conditions' | 'abilities' | 'counters' | 'text';
  label: string;
  items?: { key: string; label: string; short?: string; format?: 'number' | 'modifier' | 'percent' | 'text' }[];
  repeatable?: boolean;          // z. B. Teile bei Wilderfeast: beliebig viele Ressourcen
}

interface GlossaryTerm { key: string; term: string; short: string; color?: 'style' | 'skill' | 'trait' | 'condition' | 'neutral'; }
interface ConditionDef { key: string; label: string; short: string; maxLevel?: number; icon?: string; effects?: ConditionEffectDef[]; }
interface ConditionEffectDef { area: 'rolls' | 'actions' | 'movement' | 'damage' | 'target' | 'other'; tone?: 'good' | 'bad'; text: string; fromLevel?: number; toLevel?: number; }
interface ActionCardDef { key: string; label: string; short: string; cost?: string; icon?: string; }
interface PoolDiceDef { poolDie: string; actionDice: string[]; successOn: number; }
```

### Ergänzungen in Stufe 3

- **Glossar im Text (R2):** hervorgehoben werden die Begriffe aus `glossary` **und** die Namen aus `lists.conditions` (Farbe `condition`). Gleicher Schlüssel oder Name: der Glossar-Eintrag gewinnt. Erkannt werden ganze Wörter, Groß-/Kleinschreibung egal, längster Begriff zuerst.
- **Such-Links (R3):** `ruleLinks[].language` sagt, in welcher Sprache die Quelle sucht (D&D Beyond: `en`). Der Begriff wird dann in dieser Sprache eingesetzt (z. B. „Vergiftet“ → `Poisoned`).
- **Vorteil/Nachteil (W3):** `dice.advantage.die` (z. B. `"W20"`) schaltet in der Würfelleiste „Vorteil“/„Nachteil“ ein. Es gilt für den nächsten Wurf mit genau einem solchen Würfel.
- **Würfelpool (W3):** `dice.pool` zeigt in der Würfelleiste einen Pool: Anzahl `poolDie` plus wahlweise einer der `actionDice`; jeder Würfel ab `successOn` ist ein Erfolg. Noch kein mitgeliefertes Profil nutzt ihn (Wilderfeast folgt in Stufe 5).
- **Zugmodell (K2):** `turnModel.kind` `initiative` (einmal eintragen, sortieren), `free` (Haken „hat gehandelt“, „Neue Runde“ löscht sie) oder `fixed` (Reihenfolge nach dem Wert `turnModel.valueKey` aus dem Eintrag).
- **Helfer:** `encounter-dnd2024` erscheint rechts beim Planen einer Szene und bei einer angepinnten Kreatur. Er liest `cr` bzw. `xp` aus den Werten der Kreatur und die Stufe aus „Klasse & Stufe“ der Spielercharaktere.

### Ergänzungen in Stufe 4

- **Aktions-Tracker (SP3):** `actionEconomy` liefert die Marker; `count` wiederholt einen Marker (PF2e: Aktion × 3). Ohne `actionEconomy` erscheint kein Tracker.
- **Handlungskarten (SP4):** `lists.actions`; Antippen zeigt `short`, optional `cost`, und die Such-Links (`ruleLinks`, Begriff in der Sprache der Quelle).
- **Charakter-Karte (X6):** `characterCard` in der Vorlage `player-character` nennt die Bausteine, die eine Charakter-Karte zum Meister trägt. Fehlt die Liste, sind es alle Bausteine (ganzer, spielbarer Bogen) – so bei D&D 2024 und „Eigenes“.
- **Inventar (SP5):** Baustein `inventory` (Zähler) in der Vorlage `player-character` von D&D 2024 und „Eigenes“.
- **Spielerbogen:** „Spielen“ zeigt alle Ressourcen-Bausteine der Vorlage mit +/−, die Werte-Bausteine aus `compact` als Schnellwerte, den Zustände-Baustein und alle ausgefüllten Fähigkeiten-Bausteine; „Bogen“ zeigt alles aus `full`.

### Ergänzungen in Stufe 5

- **Mitgeliefert:** `dnd-2024`, `dnd-2014`, `pf2e`, `cthulhu`, `wilderfeast`, `custom`. Jede Vorlage „Spielercharakter“ ist ein ganzer, spielbarer Bogen (Pregen); die Charakter-Karte trägt ihn vollständig.
- **D&D 2024 1.1.0:** Bogen ergänzt um Übungsbonus, Rettungswürfe, Fertigkeiten, Trefferwürfel, Todesrettungswürfe, Inspiration, Angriffe, Zauberwirken, Zauberplätze, Zauber, Übung, Münzen und Herkunft. Alle Schlüssel aus Stufe 1–4 bleiben, vorhandene Werte gehen nicht verloren. Kreaturen haben zusätzlich Bonusaktionen, Reaktionen und legendäre Aktionen.
- **`BlockDef.inCombat: false`** hält einen Ressourcen-Baustein aus dem Kampf-Tracker heraus (Zauberplätze, Trefferwürfel). Leere Ressourcen (0 von 0) kommen ebenfalls nicht in den Kampf, außer der ersten.
- **`BlockDef.brokenText`** (Ressourcen): Jedes Item hat einen Text „Wenn gebrochen“. Steht es bei 0 (mit Maximum), gilt es als gebrochen; Kompakt und Kampf-Tracker zeigen den Text. Solche Ressourcen sind **Teile** und entscheiden nie über „besiegt“ – das tut die erste andere Ressource (Ausdauer).
- **`BlockDef.clock`** (Zähler): neue Einträge sind Fortschrittsuhren. Eine Uhr ist ein Zähler mit `segments` (= Maximum); jeder Zähler mit Maximum lässt sich per Haken zur Uhr machen.
- **`EntryTypeTemplate.statusOptions`:** Schnellwahl für den Status eines Eintrags (Cthulhu-Hinweis: „offen“/„gefunden“). Kartenfeld `status` zeigt ihn in Listen.
- **`combat.extras`:** Zahl pro Kämpfer mit Grenzen, optional nur für eine Seite (Wilderfeast: Strides 0–4 für die Gruppe). `labelOne` ist der Name bei 1 („1 Schritt“). `floor` setzt einen Schalter daneben: Ist er an, liegt der Wert mindestens bei `atLeast` (Wilderfeast: Terrainwechsel); Ausschalten ändert den Wert nicht. **`combat.target`:** Gegner wählen ein Ziel aus der Gruppe (Monster-Ziel).
- **`common`** an einem Baustein `abilities`: Fähigkeiten, die jeder Eintrag des Typs hat (Wilderfeast: Schneid, Verständnis). Sie werden angezeigt, stehen aber nicht im Eintrag; eine eigene Fähigkeit gleichen Namens ersetzt sie.
- **`combat.rowStats`:** Schlüssel von Werten, die in jeder Zeile der Reihenfolge stehen (D&D und PF2e: `ac`, also „RK 15“).
- **Werte mit langen Namen** (z. B. Fertigkeiten) erscheinen beim Bearbeiten als Liste statt als Kacheln.
- **`BlockDef.itemText`** (Ressourcen): Jedes Item hat eine Beschreibung, solange es heil ist. Ist es gebrochen, steht dort stattdessen der Text „Wenn gebrochen“ (`brokenText`).
- **`BlockDef.sharesDamage`** (Ressourcen-Teile): Schaden an einem Teil senkt die Haupt-Ressource (Kondition) um denselben Betrag, auch wenn das Teil schon zerstört ist. Heilen eines Teils heilt die Haupt-Ressource nicht.
- **`BlockItemDef.hint`:** kurzer Hinweis beim Darüberfahren (Name: Hinweis); bei errechneten Werten der Rechenweg in Kurzform, z. B. „10 + Wahrnehmung (WEI-Mod + ÜB, falls geübt)“. Nur Kurzformeln in eigenen Worten, keine Regeltexte.
- **`BlockDef.addLabel`:** eigener Text für den Hinzufügen-Knopf, z. B. „Technik hinzufügen“.
- **`BlockDef.foldEmpty`** (Ressourcen): Feste Items mit 0 von 0 stehen hinter „Leere anzeigen“ (Zauberplätze).
- **`EntryTypeTemplate.classLevelLabel`:** anderer Name für das Feld „Klasse & Stufe“ (Cthulhu: „Beruf“, Wilderfeast: „Fachgebiet“).
- **`partyResources`:** Werte, die der ganzen Gruppe gehören (Wilderfeast: Harmonie, Maximum 3). Sie stehen in der Gruppenleiste am Tisch und im Status des Spielercharakters; gespeichert in `Campaign.partyResources`.
- **`pool.replacing`:** Aktionswürfel, die einen Poolwürfel ersetzen (Wilderfeast: Wild werden, W20 statt eines W6). Der Aktionswürfel zählt **nie** als Erfolg, er zeigt nur, wie gut ein Erfolg ist.
- **Wilderfeast 1.1.0** ist mit dem Material des Nutzers abgestimmt: feste Stile (Mächtig, Präzise, Schnell, Trickreich) und zwölf Fertigkeiten, Kondition, Werkzeug und Segmente mit Beständigkeit, Techniken, Eigenschaften, Zustände, Kampfoptionen, Harmonie und Schritte 0–4. Es enthält nur Namen und Struktur, keine Regeltexte. Der Festmahl-Vergleich ordnet feste Werte über ihren Schlüssel zu und lässt Werte weg, die beide Seiten leer lassen.
- **Call of Cthulhu 1.1.0** ist mit dem deutschen Ermittlerbogen (Pegasus) abgeglichen: Fertigkeiten heißen und stehen wie dort, dazu Steuern und Schweres Gerät; Angaben zur Person; Hintergrund in den Feldern des Bogens; Geld & Anlagenbesitz; Zustände wie auf dem Bogen (Schwere Wunde, Im Sterben, Bewusstlos, Umnachtet, Geistesgestört, Wahnsinnig); Kampfoptionen Gegenschlag und Kampfmanöver. Nur Namen und Struktur, keine Grundwerte der Fertigkeiten und keine Regeltexte.

### Ergänzungen in Stufe 6

- **`tables`** (ZG1): Zufallstabellen mit `key`, `name`, optional `dice` und `rows`. Eine Zeile hat `text` und wahlweise `weight` oder `from`/`to`. Im Text würfelt `[2W6 × 10]` eine Zahl, `{{table:<Schlüssel>}}` würfelt auf einer anderen Tabelle des Profils weiter. `item` ergänzt, was ein Gegenstand daraus übernimmt (`name`, `summary`, `values` nach den Schlüsseln der Vorlage „Gegenstand“).
- **`generators.loot`** (ZG2): `variants` sind die Auswahl (z. B. „Hort, Stufe 1–4“). Jede Zeile in `lines` würfelt auf `table`, `times`-mal (Zahl oder Formel), mit `chance` in Prozent; `money` markiert Geld, aus dem kein Gegenstand wird.
- **`generators.npc`** (ZG3): `fields` mit Tabelle und Ziel (`name`, `summary` oder ein Text-Baustein der Vorlage „Person“; gibt es ihn nicht, landet der Text im ausführlichen Text). `variants` tauschen Tabellen aus, z. B. Namen und Volk passend zueinander.
- Die Tabellen liegen unter `src/profiles/tables/` und werden in `src/core/profiles/registry.ts` an die Profile gehängt, weil sich Systeme Tabellen teilen (`fantasy.json`: D&D, PF2e, Eigenes; `dnd.json`: beide D&D-Fassungen).
- **Herkunft der Inhalte (ZG4):** Namen, Personen, Kleinkram, Wertsachen und Geldmengen sind erfunden. Magische Gegenstände bei D&D: nur Namen und Seltenheit aus dem SRD (CC-BY-4.0). PF2e: Namen, Stufen und Preise von Gegenständen (ORC), deutsche Namen selbst übersetzt. Cthulhu und Wilderfeast: vollständig erfunden.
- `validateProfile` prüft, dass Generatoren und Tabellen nur auf vorhandene Tabellen und Gegenstandswerte verweisen.

### Ergänzungen in Stufe 10

- **`calendar`** (Z2): Voreinstellung der Zeitrechnung mit `kind` (`months`, `gregorian`, `journeys`), `startYear` und bei Reisen `phases`. Fehlt es, gilt `months` ohne Monate; die Kampagne richtet sie selbst ein. Sobald eine Kampagne ihre Zeitrechnung ändert, gilt nur noch die eigene.
- Cthulhu: `gregorian` ab 1925. Wilderfeast: `journeys` mit Pfad, Jagd, Festmahl und Freizeit (nur Namen). Die vier Jahreszeiten kommen aus der App, nicht aus dem Profil.

## Beispiel: D&D 5e (2024) – gekürzt

Begriffe in der deutschen Fassung; Werte und Regeln für mitgelieferte Inhalte aus dem **SRD 5.2** (CC-BY-4.0).

```json
{
  "id": "dnd-2024",
  "name": "D&D 5e (2024)",
  "version": "1.0.0",
  "formatVersion": 1,
  "license": { "text": "Enthält Material aus dem System Reference Document 5.2 von Wizards of the Coast LLC, lizenziert unter CC-BY-4.0.", "url": "https://creativecommons.org/licenses/by/4.0/" },
  "presets": { "modules": ["entries", "sessions", "combat", "dice"], "accent": "#e3a94f" },

  "types": [
    {
      "type": "creature",
      "label": "Kreatur",
      "cardFields": ["cr"],
      "compact": ["defense", "hp", "conditions", "actions:2", "behavior"],
      "full": ["defense", "hp", "abilities", "actions", "behavior", "habitat"],
      "blocks": [
        { "key": "defense", "kind": "values", "label": "Kampfwerte", "items": [
          { "key": "ac", "label": "Rüstungsklasse", "short": "RK" },
          { "key": "init", "label": "Initiative", "short": "Ini", "format": "modifier" },
          { "key": "speed", "label": "Bewegung", "format": "text" },
          { "key": "cr", "label": "Herausforderungsgrad", "short": "HG", "format": "text" }
        ] },
        { "key": "hp", "kind": "resources", "label": "Trefferpunkte", "items": [ { "key": "hp", "label": "TP" } ] },
        { "key": "abilities", "kind": "values", "label": "Attribute", "items": [
          { "key": "str", "label": "Stärke", "short": "STÄ", "format": "number" },
          { "key": "dex", "label": "Geschicklichkeit", "short": "GES", "format": "number" },
          { "key": "con", "label": "Konstitution", "short": "KON", "format": "number" },
          { "key": "int", "label": "Intelligenz", "short": "INT", "format": "number" },
          { "key": "wis", "label": "Weisheit", "short": "WEI", "format": "number" },
          { "key": "cha", "label": "Charisma", "short": "CHA", "format": "number" }
        ] },
        { "key": "actions", "kind": "abilities", "label": "Aktionen" },
        { "key": "conditions", "kind": "conditions", "label": "Zustände" },
        { "key": "behavior", "kind": "text", "label": "Verhalten" },
        { "key": "habitat", "kind": "text", "label": "Lebensraum" }
      ]
    },
    {
      "type": "player-character",
      "label": "Spielercharakter",
      "cardFields": ["classLevel"],
      "compact": ["defense", "hp", "conditions"],
      "full": ["defense", "hp", "senses", "conditions", "goals"],
      "blocks": [
        { "key": "defense", "kind": "values", "label": "Kampfwerte", "items": [
          { "key": "ac", "label": "Rüstungsklasse", "short": "RK" },
          { "key": "init", "label": "Initiative", "short": "Ini", "format": "modifier" }
        ] },
        { "key": "hp", "kind": "resources", "label": "Trefferpunkte", "items": [ { "key": "hp", "label": "TP" } ] },
        { "key": "senses", "kind": "values", "label": "Sinne", "items": [ { "key": "pp", "label": "Passive Wahrnehmung", "short": "PW" } ] },
        { "key": "conditions", "kind": "conditions", "label": "Zustände" },
        { "key": "goals", "kind": "text", "label": "Ziele & Haken" }
      ]
    }
  ],

  "glossary": [
    { "key": "advantage", "term": "Vorteil", "short": "Zwei W20 würfeln, das höhere Ergebnis zählt.", "color": "neutral" },
    { "key": "grappled", "term": "Gepackt", "short": "Bewegungsrate 0; endet, wenn der Packende außer Reichweite ist.", "color": "condition" }
  ],

  "lists": {
    "conditions": [
      { "key": "blinded", "label": "Blind", "short": "Kann nicht sehen; Angriffe gegen dich mit Vorteil, deine mit Nachteil." },
      { "key": "exhaustion", "label": "Erschöpfung", "short": "Jede Stufe senkt W20-Würfe; Stufe 6 ist tödlich.", "maxLevel": 6 },
      { "key": "frightened", "label": "Verängstigt", "short": "Nachteil, solange die Quelle sichtbar ist; nicht näher heran." },
      { "key": "grappled", "label": "Gepackt", "short": "Bewegungsrate 0." },
      { "key": "poisoned", "label": "Vergiftet", "short": "Nachteil bei Angriffen und Attributswürfen." },
      { "key": "prone", "label": "Liegend", "short": "Nahkampfangriffe gegen dich mit Vorteil." }
    ],
    "actions": [
      { "key": "attack", "label": "Angriff", "short": "Einen Waffenangriff oder waffenlosen Schlag ausführen." },
      { "key": "dash", "label": "Spurt", "short": "Zusätzliche Bewegung in Höhe deiner Geschwindigkeit." },
      { "key": "disengage", "label": "Rückzug", "short": "Bewegen, ohne Gelegenheitsangriffe auszulösen." },
      { "key": "dodge", "label": "Ausweichen", "short": "Angriffe gegen dich mit Nachteil bis zu deinem nächsten Zug." },
      { "key": "help", "label": "Helfen", "short": "Einem Verbündeten Vorteil verschaffen." },
      { "key": "hide", "label": "Verstecken", "short": "Heimlichkeit würfeln, um unbemerkt zu bleiben." },
      { "key": "influence", "label": "Beeinflussen", "short": "Eine Kreatur durch Worte zu etwas bewegen." },
      { "key": "magic", "label": "Magie", "short": "Zauber wirken oder magischen Gegenstand einsetzen." },
      { "key": "ready", "label": "Bereithalten", "short": "Eine Aktion für einen Auslöser aufheben." },
      { "key": "search", "label": "Suchen", "short": "Mit Weisheit etwas aufspüren." },
      { "key": "study", "label": "Studieren", "short": "Mit Intelligenz untersuchen oder Wissen abrufen." },
      { "key": "utilize", "label": "Verwenden", "short": "Einen Gegenstand benutzen." }
    ]
  },

  "actionEconomy": [
    { "key": "action", "label": "Aktion" },
    { "key": "bonus", "label": "Bonusaktion" },
    { "key": "reaction", "label": "Reaktion" },
    { "key": "move", "label": "Bewegung" }
  ],
  "turnModel": { "kind": "initiative", "label": "Initiative" },
  "dice": { "quick": ["W20", "W12", "W10", "W8", "W6", "W4"], "formulaSyntax": "standard" },
  "ruleLinks": [ { "label": "D&D Beyond", "urlTemplate": "https://www.dndbeyond.com/search?q={term}" } ],
  "helpers": ["encounter-dnd2024"]
}
```

Die Kurztexte oben sind eigene Formulierungen. Vor dem Ausliefern gegen das SRD 5.2 prüfen und die URL-Vorlage einmal testen.

## Helfer

| Schlüssel | Stufe | Was er tut |
|---|---|---|
| `encounter-dnd2024` | 3 | EP-Budget pro Charakter je Stufe (Niedrig/Mittel/Hoch) × Anzahl Charaktere; Summe der EP der Gegner; Einordnung als Balken. Tabelle aus dem SRD 5.2 übernehmen. Beispiel Stufe 3: 150 / 225 / 400 EP pro Charakter. |
| `encounter-dnd2014` | 5 | EP-Schwellen (leicht/mittel/schwer/tödlich) und Multiplikator nach Gegneranzahl, angepasst an die Gruppengröße (unter 3: nächsthöher, ab 6: nächstniedriger). Die Schwellen stehen nicht im SRD 5.1, sondern in den Begegnungsregeln von 2014; übernommen sind nur Zahlen. |
| `encounter-pf2e` | 5 | EP-Budget nach Stufenunterschied der Kreaturen zur Gruppe (ORC); Elite/Schwach verschiebt die Stufe um ±1 (pro Szene gespeichert in `Scene.foeAdjustments`). Liest die Stufe aus dem Wert `level` der Kreatur. |
| `feast-wilderfeast` | 5 | Vergleicht Styles und Skills (gemeinsame Werte-Bausteine) eines angepinnten Monsters mit einem Wilder und hebt hervor, wo das Monster mehr Stufen hat; listet Traits, die nur das Monster hat. |

## Hinweise für die übrigen Profile (Stufe 5)

- **D&D 2014:** wie 2024, ohne Initiative im Werteblock der Kreatur, andere Standardaktionen, eigener Begegnungsrechner.
- **Pathfinder 2e:** Aktionskosten als Symbole (1, 2, 3 Aktionen, Reaktion, frei); Aktions-Tracker „3 Aktionen + 1 Reaktion“; Such-Link Archives of Nethys.
- **Call of Cthulhu:** Fertigkeiten in Prozent; Ressourcen TP, Stabilität, Magiepunkte, Glück; Zugmodell `fixed` nach GE; Typ „Hinweis“ mit Status gefunden/offen; Fortschrittsuhren.
- **Wilderfeast:** Styles (Stufen), Skills (Boni), Traits mit Kosten (z. B. „1 Erfolg“, „passiv“); Teile als wiederholbare Ressourcen mit Text „wenn gebrochen“; Werkzeug als Teil bei Wildern; Zustände mit Stufen (Wounded 1–3, Frightened n); Gruppenressource Harmonie; Zugmodell `free`; Abstand 0–4 Strides; Würfelpool aus W6 nach Style plus Aktionswürfel W8 oder W20, Erfolg ab 5. Details mit dem Nutzer und seinem Material abstimmen.
- **Eigenes:** nur Grundtypen, Werte und Ressourcen frei benennbar, Würfel W20/W6, Zugmodell `initiative`.

### Ergänzungen nach der Testphase (Spielermodus)

- **`dice.howTo`:** Erklärung einer Probe in eigenen Worten: `steps` und `modifiers`, je mit `title` und `text`. Ohne Angabe fehlt der Knopf.
- **`pool.advantageOn` / `disadvantageOn`:** Erfolgsschwelle mit Vorteil und Nachteil. **`pool.countBlock` / `bonusBlock`:** Werte-Bausteine, aus denen sich der Pool füllt (Wilderfeast: Stile geben die Anzahl W6, Fertigkeiten die Punkte zum Verteilen). Nennt ein Text beides, z. B. „Trickreiches Handwerk“, wird es im Spielermodus antippbar; in Regeltexten (Fähigkeiten, Handlungskarten) auch einzeln.
- **`BlockDef.inPlay`:** Werte-Baustein, der auch unter „Spielen“ steht.
- **`ActionCardDef.use`:** was „Einsetzen“ vermerkt: `slots` (verbrauchte Marker), `nextTurn` (zusätzliche Marker nur im nächsten Zug), `restore` (Punkte einer Ressource zurück), `condition` (Zustand einschalten).
- **`ConditionDef.helpful`:** hilfreicher Zustand, eigene Gruppe.
- **`partyResources`:** zusätzlich `short`, `atZero` (Hinweis bei 0) und `maxEditable`.
- **`partyBase`:** schaltet den Reiter für Gruppe, Unterkunft und Projekte frei (Wilderfeast: Rudel, Bau, Freizeit).

### Icons und Auswirkungen

- **`icon`** (Profil, Zustände, Handlungskarten): Name aus `src/core/icons/icons.ts`. Ein unbekannter Name zeigt kein Icon; die Tests prüfen die mitgelieferten Profile.
- **`ConditionDef.effects`:** Kurztexte in eigenen Worten, was der Zustand bewirkt, je einem Bereich zugeordnet (`rolls` Würfe, `actions` Aktionen, `movement` Bewegung, `damage` Schaden und Trefferpunkte, `target` Angriffe gegen dich, `other` Sonstiges). `tone` sagt, ob es für den Betroffenen gut oder schlecht ist. Die App sammelt die Texte nur, sie rechnet nichts. Gleichlautende Texte zweier Zustände werden zusammengefasst, deshalb dieselbe Formulierung verwenden.
- **`fromLevel` / `toLevel`:** Auswirkung nur ab bzw. bis zu dieser Stufe (D&D 2014: Erschöpfung).
