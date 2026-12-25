# Konzept Marked Transcript (vormals Voice Notes)

_Einzige Stelle für Konzept und Entscheidungen._

## Ziel

Sprachnotizen aufnehmen und **nach** der Aufnahme entscheiden, wie transkribiert wird:
offline mit Whisper `small` (langsam, ohne Internet) oder online mit Mistral Voxtral Mini
(schnell, genauer). Das Transkript wird vor dem Einfügen geprüft und korrigiert.

## Ablauf

1. **Aufnehmen**: Ribbon-Icon oder Befehl startet, erneut stoppt. Statusleiste zeigt Timer.
2. **Fenster nach der Aufnahme** (Modal, auf Mobile oben):
   - Knöpfe **Offline** und je Online-Anbieter einer; während der Transkription Fortschritt und Abbrechen.
   - Danach im selben Fenster:
     - editierbares Textfeld mit dem Transkript, darunter der Hinweis (Ersetzungen, gehörtes Wort);
       Knopf **Zur Liste** ganz rechts in der Zeile der Anbieter-Knöpfe (2026-12-03, spart eine Zeile)
     - Zeile „Audio“ mit zwei Symbol-Schaltknöpfen **speichern** (`save`) und **verlinken**
       (`link`, nur sichtbar, wenn gespeichert wird), bei genug Breite plus ein Wort;
       an = Akzentfarbe (2026-12-03, passt auch am Handy in eine Zeile)
     - Desktop: Fenster 1,5-fache Dialogbreite; das Textfeld wächst mit dem Text
       (`field-sizing: content`), bis das Fenster die maximale Dialoghöhe erreicht, dann scrollt es
     - Handy: ohne Titelzeile und × (Schließen mit Zurück oder Tippen daneben), kein zusätzlicher
       Abstand um die Knopfzeile
     - Handy: Fenster füllt die sichtbare Höhe (Bildschirm minus Tastatur, per `visualViewport`),
       das Textfeld nimmt den Rest; Cursorzeile bleibt beim Öffnen der Tastatur sichtbar
       (2026-12-14, statt fester Höhe passend zu einer Tastatur und ohne Einstellung)
     - Mobilgeräte: Bildschirmtastatur nur per Schalter (Tastatur-Symbol, `inputmode="none"`), damit
       Tippen in den Text nur den Cursor setzt (Marker); Startzustand per Einstellung
       `keyboardOnTap` (Standard aus), kein Speichern pro Gerät. Am Handy sitzen „Rückgängig“ und
       der Schalter rechts in der Audio-Zeile (2026-12-14)
     - Knöpfe (Symbol, bei genug Breite plus ein Wort; Tooltip bzw. Label beim Gedrückthalten)
       **Einfügen** (Strg+Enter), **Neue Notiz**, **Gedankenablage**, **Kopieren**,
       **Verwerfen** (Mülleimer)
   - Erneut transkribieren mit der anderen Engine bleibt möglich.
3. **Einfügen** an der Cursor-Position, die beim Start der Aufnahme aktiv war; ist keine Notiz
   offen, eine neue Notiz anlegen. Bei „verlinken“ folgt `![[audio]]` unter dem Text.

## Engines

Gemeinsame Schnittstelle, damit weitere Anbieter ohne Umbau dazukommen:

```ts
interface TranscriptionEngine {
	id: string;
	transcribe(audio: Blob, opts: { language: string; signal: AbortSignal;
		on_progress?: (info: ProgressInfo) => void }): Promise<string>;
}
```

- **Offline**: Whisper `small` über `@huggingface/transformers` (WASM, CPU), Code und Erfahrungen
  aus voice-scribe übernehmen. Modell wird einmalig von Hugging Face geladen und lokal gecacht.
  Auf dem Tablet ggf. nur `base` (Speicher), im Test klären.
- **Online**: eine Engine für OpenAI-kompatible Endpunkte (`multipart/form-data` mit `file`,
  `model`, `language`; Antwort `{ text }`), Aufruf über Obsidians `requestUrl` (kein CORS, auch
  Mobile). Anbieter als Voreinstellung wählbar, Anbieter offen gehalten:

  | Anbieter | URL | Modell |
  |---|---|---|
  | Mistral | `https://api.mistral.ai/v1/audio/transcriptions` | `voxtral-mini-transcribe-3` |
  | Groq | `https://api.groq.com/openai/v1/audio/transcriptions` | `whisper-large-v3-turbo` |
  | Eigener Endpunkt | frei (z. B. lokaler whisper.cpp-Server) | frei |

  API-Key je Anbieter. Vorlage: `mistralTranscriber.ts` und `obsidianFetch.ts` aus Scribe.
  Größengrenzen je Anbieter beachten; bei Bedarf Aufteilen in Stücke (Vorlage:
  `audioDataToChunkedFiles.ts` aus Scribe).

## Entscheidungen

- **Eigenes Plugin statt Fork** (2026-12-02): Upstream voice-scribe ist für lokale Engines gebaut,
  Struktur passt nicht zum Preset. Übernommen werden gezielt Aufnahme (`recorder.ts`),
  Text-Nachbearbeitung (`clean.ts`), lokale Whisper-Engine und Einfügen an der Cursor-Position.
  Lizenz MIT: Copyright-Hinweis von mrrepac in `LICENSE` ergänzen, sobald Code übernommen wird.
- **Scribe als Vorlage** (2026-12-02): [mikodin/obsidian-scribe](https://github.com/mikodin/obsidian-scribe)
  (MIT, v2.4.3) kann Aufnahme mit Pause, viele Online-Anbieter (auch Mistral) und KI-Zusammenfassung,
  aber kein Review vor dem Einfügen, keine Wahl der Engine nach der Aufnahme, keine Offline-Engine
  und kein Einfügen am Cursor. Daher eigenes Plugin; übernommen werden Online-Transkription und
  ggf. Pause/Fortsetzen (`audioRecord.ts`). UI dort in React, passt nicht zum Preset.
- **Online-Anbieter offen** (2026-12-02): Mistral Voxtral Mini und Groq Whisper large-v3-turbo
  werden beide unterstützt.
- **Anbieter erst im Fenster wählen** (2026-12-02, ersetzt Auswahl in den Einstellungen): Im Fenster
  nach der Aufnahme ein Knopf je eingerichtetem Anbieter (`Mistral`, `Groq`, eigener Endpunkt mit
  frei wählbarem Namen; später `Offline`) in einer eigenen Zeile über dem Textfeld. Eingerichtet =
  Key in `SecretStorage` vorhanden bzw. URL und Modell gesetzt. Kein Standard-Anbieter.
- **Text bei erneuter Transkription** (2026-12-02): ist das Textfeld leer oder unverändert seit der
  letzten Transkription, wird ersetzt; hat der Nutzer etwas geschrieben oder geändert, wird das neue
  Transkript mit Leerzeile angehängt (nichts geht verloren).
- **Größengrenzen** (2026-12-02, Doku-Stand): Groq Free Tier 25 MiB, Mistral 500 MB bzw. 60 min.
  Vor dem Upload prüfen, zu große Dateien gar nicht senden. Aufteilen in Stücke vorerst nicht
  (25 MiB ≈ über 1 h Sprache bei Opus/AAC mit niedriger Bitrate).
- **Netzwerk** (Ausnahme von der Preset-Regel „Offline“): nur bei Klick auf **Online** und für den
  einmaligen Modell-Download. Keine automatischen Online-Aufrufe.
- **API-Key in Obsidians `SecretStorage`** (2026-12-02, ersetzt `saveLocalStorage`): Einstellung
  über den deklarativen Control-Typ `secret`; `data.json` enthält nur den Namen des Secrets (z. B.
  `mistral-api-key`), den Key holt das Plugin über `app.secretStorage.getSecret()`. Laut Code von
  Obsidian 1.15.1 liegen die Secrets außerhalb des Vaults (Desktop: localStorage der App, per
  Electron `safeStorage` verschlüsselt; Mobile: nativer Speicher), werden also nicht per Git
  synchronisiert. Auf jedem Gerät den Key einmal unter demselben Namen anlegen. Vorteil: fertige
  Auswahl in den Einstellungen, Key auch für andere Plugins nutzbar. Braucht `minAppVersion` 1.13.2.
- **Abbrechen online**: `requestUrl` kennt kein `AbortSignal`; Abbrechen verwirft nur das Ergebnis,
  die Anfrage läuft im Hintergrund zu Ende.
- **Audio** wird direkt nach der Aufnahme in den Audio-Ordner geschrieben (geht bei Absturz nicht
  verloren); bei „Audio speichern“ aus wird die Datei nach dem Fenster in den Papierkorb verschoben.
  Dateiname `voice-YYYY-MM-DD-HH-mm-ss.<ext>`, Format m4a wenn unterstützt, sonst webm.
- **Schließen und Verwerfen** (2026-12-02): Esc oder × schließt ohne Einfügen und behält die
  Aufnahme immer. Nur der Mülleimer-Knopf (links, abseits von „Einfügen“) verwirft Text **und**
  Aufnahme (Papierkorb). Beim Einfügen entscheidet der Schalter „Audio speichern“.
- **Neue Notiz** als eigener Knopf neben „Einfügen“ (2026-12-02): fügt in eine neue Notiz ein,
  unabhängig von der Cursor-Position beim Start.
- **Einbettung** über `fileManager.generateMarkdownLink` mit `!` (folgt der Link-Einstellung des
  Nutzers: Wikilink oder Markdown).
- **Neue Notiz**, wenn beim Start keine Notiz offen war: Ordner für neue Notizen aus den
  Obsidian-Einstellungen, Name `Sprachnotiz YYYY-MM-DD HH-mm-ss` (Sprache der Oberfläche).
- **Mobile-Anzeige** (2026-12-02): keine Statusleiste auf Mobile, stattdessen dauerhafte Notice mit
  Timer; Tippen darauf stoppt.

- **Vorhandene Audiodateien transkribieren** (2026-12-02): Einstieg über das Kontextmenü einer
  Audiodatei im Vault („Transkribieren“, auch per Gedrückthalten) und den Befehl „Audiodatei
  transkribieren“ (ID `transcribe-audio-file`): Suchliste der Audiodateien im Vault (neueste
  zuerst), oben immer der Eintrag „Vom Gerät wählen …“ (Dateiauswahl des Systems). Audio = die
  Endungen, die Obsidian als Audio kennt (`mp3`, `m4a`, `wav`, `webm`, `ogg`, `flac`, `3gp`).
  Danach dasselbe Fenster wie nach einer Aufnahme, Titel = Dateiname, Ziel = Cursor der zuletzt
  aktiven Notiz. Vorhandene Dateien werden nie gelöscht:

  | | Datei aus dem Vault | Datei vom Gerät |
  |---|---|---|
  | „Audio speichern“ | ausgeblendet, Datei bleibt | sichtbar (Vorgabe aus Einstellungen); an = erst beim Einfügen in den Audio-Ordner kopieren (Originalname, bei Kollision `-2`, `-3` …) |
  | „Audio verlinken“ | bettet die vorhandene Datei ein | nur zusammen mit „Audio speichern“ |
  | Mülleimer | verwirft nur den Text | verwirft nur den Text |

- **Audio-Player im Fenster** (2026-12-02): `<audio controls>` über den Transkriptions-Knöpfen,
  spielt die Aufnahme bzw. Datei ab (Object-URL, beim Schließen freigegeben).

- **Ersetzungsliste** (2026-12-03): zwei Wege aus einer Liste. **Ersetzen** nach der Transkription
  im Plugin (wirkt bei allen Anbietern, Hauptweg) und **Begriffe an den Anbieter senden** vor der
  Transkription (Ergänzung, abschaltbar; Mistral `context_bias` ist für Englisch optimiert, Groq
  `prompt` max. 224 Tokens).
  - **Ort:** Notiz im Vault, Einstellung `replacementsFile`, Standard `Voice Notes/Replacements.md`
    (auf dem Tablet bearbeitbar, per Git versioniert, für KI lesbar). Das Plugin liest nur
    Listenzeilen (`- ` oder `* `), alles andere (Überschriften, Text) wird ignoriert. Fehlt die
    Notiz, gibt es keine Ersetzungen (kein Fehler).

    | Zeile | Bedeutung |
    |---|---|
    | `- a -> b` (auch `=`, `→`) | ersetzt `a` durch `b`; `b` ist zugleich Begriff |
    | `- a ->` (rechts leer) | löscht `a` (Füllwörter) |
    | `- Begriff` | nur Begriff für den Anbieter |

  - **Ersetzen** automatisch nach jeder Transkription, bevor der Text ins Textfeld kommt; Hinweis
    „n Ersetzungen“ unter dem Textfeld, kein eigenes Rückgängig (Strg+Z im Textfeld). Ein Durchgang
    mit einem regulären Ausdruck, längere Regeln vor kürzeren, nur ganze Wörter, Leerraum innerhalb
    einer Regel beliebig, Großschreibung am Wortanfang übernommen (außer rechts steht schon ein
    Großbuchstabe). Übernommen aus `clean.ts` von voice-scribe (MIT).
  - **Begriffe senden** (4b): alleinstehende Begriffe und rechte Seiten der Ersetzungen; Mistral als
    `context_bias`, Groq und eigener Endpunkt als `prompt`. Einstellung „Begriffe an den Anbieter
    senden“, Standard an.
  - **Mistral-Modell `voxtral-mini-transcribe-3`** (2026-12-03, statt `voxtral-mini-latest`):
    `voxtral-mini-latest` nimmt `context_bias` ohne Fehler an, beachtet es aber nicht (Test);
    dokumentiert ist es nur für die Transcribe-3-Modelle.
  - **Aus dem Fenster übernehmen** (4c): Knopf „Zur Liste“ (`list-plus`) vergleicht den letzten
    Transkript-Stand wortweise mit dem korrigierten Text; jede geänderte Wortgruppe wird ein
    Vorschlag `falsch -> richtig` (reine Satzzeichen-Änderungen fallen weg). Dialog (Mobile oben) mit
    Häkchen und bearbeitbaren Feldern; „Übernehmen“ hängt die Zeilen per `vault.process` am Ende der
    Notiz an. Ohne Unterschiede, aber mit Markierung: markierter Text als Begriff.
  - **Ersetzte Wörter markieren** (4d, 2026-12-03): farbiger Hintergrund
    (`--highlight-background`; `--text-highlight-bg` gibt es in 1.15 nicht mehr, nur Rückfall)
    über eine Hinterlegung hinter dem transparenten `<textarea>` (gleiche Schrift, Polsterung,
    Umbruch, Scroll-Abgleich); das Textfeld bleibt echt (Undo, Einfügen, Tastatur). Statt
    `contenteditable`, weil dort Undo, HTML-Einfügen und Zeilenumbrüche auf Android unsicher sind.
    Gehörtes Wort: mit der Maus als Tooltip über dem Wort, steht der Cursor im Wort (Tippen, Stift)
    in der Hinweiszeile („Gehört: …“ statt „n Ersetzungen“). Nur Wörter, die sich ändern. Gelöschte
    Wörter (Regel `a ->`): das Leerzeichen an ihrer Stelle rot, ohne Leerzeichen (vor Satzzeichen,
    am Zeilenanfang) ein schmaler roter Balken, der keinen Platz braucht; „Gelöscht: …“,
    aufeinanderfolgende als eine Markierung. Die Markierungen wandern beim Bearbeiten mit; wird das
    markierte Wort selbst geändert, entfällt sie. Beim Anhängen eines weiteren Transkripts bleiben
    die alten erhalten.
  - **Listenbegriffe markieren** (4e, 2026-12-03): Werden die Begriffe gesendet, schreibt das
    Modell sie meist schon richtig, dann ersetzt das Plugin nichts. Solche Begriffe (ganze Wörter,
    Groß-/Kleinschreibung egal) werden gepunktet unterstrichen (`--text-accent`), Hover bzw. Cursor
    zeigt „Begriff aus der Ersetzungsliste“. Grund: Die Begriffe können das Modell auch zu falschen
    Treffern verleiten, die sonst unauffällig wären. Nur wenn „Begriffe senden“ an ist.
    Details (2026-12-03): Vergleich ohne Satzzeichen am Wortrand, Groß-/Kleinschreibung zählt;
    reine Einfügungen ergeben keinen Vorschlag, gelöschte Wörter eine Lösch-Regel; Gruppen über
    4 Wörter gelten als Umformulierung und fallen weg; Einträge, die schon in der Liste stehen,
    werden nicht angeboten. Fehlt die Notiz, wird sie samt Ordner angelegt.
  - **Nur ersetzen, nicht senden** (4f, 2026-12-03): Eine Ersetzung behebt einen gleichbleibenden
    Fehler auch ohne Senden; Senden lohnt nur für häufige oder wechselnd verhörte Wörter. Seltene
    Wörter kosten bei jeder Aufnahme Platz im Limit (Mistral 100 Begriffe, Groq 450 Zeichen).
    - Abschnitt per Überschrift `replace-only` (beliebige Ebene, Groß-/Kleinschreibung egal; Name
      englisch wie alle Namen, die das Plugin liest). Er reicht bis zur nächsten Überschrift gleicher
      oder höherer Ebene, Unterüberschriften zum Gruppieren sind erlaubt. Mehrere solche
      Abschnitte sind möglich.
    - Regeln darin werden angewendet, ihre rechten Seiten aber nicht gesendet und nicht als
      Listenbegriffe markiert (4e). Allein stehende Begriffe darin sind wirkungslos und werden
      ignoriert.
    - „Zur Liste“ (4c): je Zeile Schalter „senden“ (Standard an). An: wie bisher ans Ende der
      Notiz, außer das Ende liegt in einem `replace-only`-Abschnitt, dann direkt vor dessen
      Überschrift. Aus: ans Ende des letzten `replace-only`-Abschnitts; fehlt er, wird
      `## replace-only` am Ende der Notiz angelegt. Symbol-Schalter `send`; bei Begriffen (immer
      gesendet) und Löschungen (nichts zu senden) gesperrt.
    - Greift das Limit, zeigt die Hinweiszeile zusätzlich „n von m Begriffen gesendet“ (sonst
      wurde bisher still abgeschnitten, und zwar die neuesten Einträge am Ende zuerst).
  - Entfernen von Whisper-Halluzinationen (`cleanTranscript`) erst mit der Offline-Engine.

- **Gedankenablage** (2026-12-03): Notiz zum schnellen Sammeln von Gedanken, die später sortiert
  werden (engl. „Thought dump“). Symbol-Knopf `inbox` zwischen „Kopieren“ und „Neue Notiz“
  (Tooltip bzw. Label beim Gedrückthalten). Hängt den Text **unten** an die Notiz an (per
  `vault.process`, Bestehendes bleibt unverändert), Eintrag: Leerzeile, dann ein Callout
  `> [!tip] YYYY-MM-DD HH:mm` mit Text und ggf. Audio-Einbettung (Link relativ zur
  Gedankenablage). Callout statt `###`-Überschrift (2026-12-03, nach Vergleich im Test-Vault):
  `###` mit Leerzeile wirkt zu luftig, ohne zu gedrängt; Callouts trennen die Gedanken deutlich.
  Typ als Einstellung `dumpCallout` (Standard `tip`, auch eigene Typen). Die Notiz wird nicht
  geöffnet, nur Notice „In die Gedankenablage eingefügt“; fehlt sie, wird sie samt Ordner
  angelegt. Audio-Schalter wie beim Einfügen. Einstellung `dumpFile`, Standard
  `Voice Notes/Thought dump.md` (bis 2026-12-23 `Gedankenablage.md`; englisch für den Katalog).
- **API für andere Plugins (2026-12-09):** `plugin.api` (`src/api.ts`, `version: 1`):
  `is_recording()`, `record({ on_text })`, `on_recording_change(listener)` (Start/Ende melden, gibt die Abmeldung zurück). `record` startet eine Aufnahme, deren Text (und die
  Audiodatei bei „Speichern“ und „Verlinken“) nach dem Fenster an `on_text` geht; läuft schon eine,
  wird sie beendet (Text geht dorthin, wo sie gestartet wurde). Im Fenster dann nur „Einfügen“ (ohne
  neue Notiz und Gedankenablage). Erster Nutzer: journal-prayer (Eindrücke im Gebets-Detail).
  Inkompatible Änderungen nur mit neuer Versionsnummer.
- **Audioordner nach Notizordner (abgestimmt 2026-12-14):** Einstellung `audioFolderRules`, Liste
  von Regeln „Notizordner → Audioordner“, z. B. `Journal` → `media/audios/journal`. Maßgeblich ist
  die Notiz, in die der Text beim Start der Aufnahme gehen soll (`capture_target`): Liegt sie im
  Notizordner oder einem Unterordner davon, speichert `save_audio` die Datei im Audioordner der
  Regel, sonst im bisherigen `audioFolder` (Standard). Passen mehrere Regeln, gewinnt der längste
  Notizordner. Ohne Zielnotiz (kein Editor offen) gilt der Standard. Vorhandene Dateien werden nicht
  verschoben. Auswahl als reine Funktion mit Tests. Grund: Tagebuch-Aufnahmen (journal-prayer)
  getrennt ablegen, ohne neue Kopplung; gilt auch für Befehl und Ribbon in Tagebuchnotizen.
  - **API:** `record` bekommt das optionale Feld `note_path` (Notiz, in die der Text am Ende kommt);
    darauf gelten dieselben Regeln. Fehlt es, gilt der Standard. Abwärtskompatibel, `version`
    bleibt 1. Nutzer: journal-prayer gibt bei Eindrücken den Pfad des Gebetsanliegens mit.

- **Knopf am eingebetteten Player (abgestimmt 2026-12-14):** Das Menü mit den drei Punkten am
  Audio-Player gehört zu Chromium/WebView und ist nicht erweiterbar. Stattdessen ein Symbol-Knopf
  „Transcribe here“ rechts neben jedem eingebetteten Audio-Player (Live Preview und Lesemodus;
  Tooltip bzw. Label beim Gedrückthalten). Er öffnet das Fenster für vorhandene Dateien; „Insert“
  setzt den Text in eine neue Zeile unter der Einbettung. „Link audio“ ist dort standardmäßig aus
  (die Datei ist schon eingebettet). Zeile der Einbettung: im Lesemodus per Post-Processor
  (`getSectionInfo`), in Live Preview über das interne `editor.cm` (`posAtDOM`), Rückfall: erste
  Einbettung dieser Datei in der Notiz. Knöpfe per `MutationObserver` auf den Arbeitsbereich.

- **Sprungmarker (2026-12-14):** Ein Marker ist ein normaler Link mit Zeit und kurzem Anzeigetext,
  `[[Aufnahme.m4a#t=1:23|1:23]]` (Media Fragments; erzeugt über `generateMarkdownLink`, folgt also
  der Link-Einstellung des Nutzers). Zeit `m:ss` oder `h:mm:ss`, beim Lesen auch Sekunden und
  `#t=start,ende`. Vorteile: Obsidian passt den Link beim Umbenennen an, der Marker hängt nicht an
  seiner Stelle, ohne Plugin öffnet er die Datei; Media Extended versteht ihn auch. Kurzform `@1:23`
  verworfen (geht beim Verschieben von Text kaputt).
  - Tippen: Der eingebettete Player der Datei in dieser Notiz springt hin und spielt ab (der letzte
    über dem Marker, sonst der erste) und wird bei Bedarf ins Bild gescrollt; ist er nicht
    gerendert, wird erst zur Einbettung gescrollt.
    Strg/Cmd-Klick öffnet die Datei wie bisher. Umsetzung über `workspace.openLinkText` (gilt für
    Live Preview und Lesemodus). Ist die Datei nicht eingebettet, öffnet der Link die Datei (10c).
  - Setzen: Knopf „Add jump marker“ neben „Transcribe here“: aktuelle Abspielposition an den
    Cursor, wenn der Editor der Notiz den Fokus hat, sonst in eine neue Zeile unter der Einbettung
    (nach den Markerzeilen, die dort schon stehen). Befehl „Insert audio marker“: zuletzt
    abgespielter Player (sonst der erste in der Notiz), an den Cursor.
  - Im Lesemodus als kleiner Chip (Klasse `marked-transcript-marker`); in Live Preview normaler Link
    (dort fehlt das Linkziel im DOM).
  - Knopf ▶/⏸ direkt hinter jedem Marker (10d, 2026-12-14): spielt ab der Markerzeit **ohne zu
    scrollen** (Lesestelle bleibt) bzw. pausiert; zeigt ⏸, solange der Player von diesem Marker aus
    läuft. Tippen auf den Link springt dagegen mit Scrollen. Ist der Player nicht gerendert, wird
    auch beim Knopf zur Einbettung gescrollt. Live Preview über ein CodeMirror-ViewPlugin (Widget
    hinter dem Link, nicht im Quelltextmodus), Lesemodus per Post-Processor.

- **Marker beim Transkribieren (2026-12-14):** Wird die Audiodatei gespeichert, fordert jede
  Transkription Abschnitte mit Zeitstempeln an (Groq/OpenAI: `response_format=verbose_json` und
  `timestamp_granularities[]=segment`; Mistral: `timestamp_granularities=segment` bei normalem
  JSON, mit `language` und `context_bias` getestet; eigener Endpunkt wie OpenAI). Liefert der
  Anbieter keine, bleibt es beim reinen Text.
  - **Grenzen und „Marker hier“ (immer):** Im Textfeld markiert ein feiner Strich in Akzentfarbe
    jeden Abschnittsbeginn (Hover bzw. Cursor zeigt „Abschnitt ab 1:23“). Knopf „Marker hier“ (in
    der Anbieter-Zeile, nur sichtbar, solange es Grenzen gibt): neuer Absatz mit `[m:ss]` an der
    nächsten Abschnittsgrenze, wenn eine höchstens 3 Zeichen vom Cursor entfernt ist (verfehlte
    Tipper), sonst am Anfang des nächsten Worts (Cursor am Wortende oder zwischen Wörtern) bzw.
    des Worts, in dem der Cursor steht; Zeit anteilig nach Textposition im Abschnitt geschätzt,
    1 s früher, nicht vor dessen Beginn. Überflüssige Marken einfach löschen. Die Grenzen gehen als
    Platzhalter U+E003 durch die Ersetzungsliste (wie U+E000–E002); Ersetzungen über eine
    Abschnittsgrenze hinweg greifen dann nicht.
  - **Teilen (Knopf und Option):** Knopf „Teilen“ in der Anbieter-Zeile neben „Marker hier“
    (nur sichtbar, solange es Grenzen gibt) teilt den aktuellen Text jederzeit, auch nach
    Korrekturen: neuer Absatz an der ersten Grenze nach einem Satzende (`.`, `?`, `!`, `…`) oder
    einer Sprechpause ≥ 2 s, sobald der Absatz 60 s lang ist, spätestens nach 90 s; jeder Absatz
    beginnt mit `[m:ss]`, der erste nur, wenn überhaupt geteilt wird. Vorhandene Marken (auch von
    Hand) zählen als Absatzbeginn, zweimal Teilen ändert nichts. Einstellung „Transkript
    automatisch teilen“ (`autoSplit`, Standard aus): nach jeder Transkription automatisch teilen
    (ohne Meldung, wenn nichts zu teilen ist). Satzende statt nur Pausen, weil Groq/Whisper
    lückenlose Abschnitte liefert (dort griff die Pausenregel nie). Zuerst 20–60 s pro Absatz und
    ein Schalter im Fenster, auf Wunsch des Nutzers etwa eine Minute und Knopf statt Schalter.
  - **Menü am Knopf „Teilen“:** „Bei jedem Abschnitt“ (Marker an jeder Grenze ohne Marke),
    „Etwa alle 30 s / 1 min / 2 min / 5 min teilen“ (Obergrenze jeweils das 1,5-fache; Haken an der
    zuletzt gewählten Länge im Fenster, anfangs 1 min, auch für das automatische Teilen),
    „Andere Länge…“ (kleines Fenster, Sekunden mit −/+ in 10-s-Schritten, 10 s – 1 h, am Handy
    oben), Schalter „Mit neuem Absatz“ (Menü bleibt offen; Vorgabe aus der Einstellung
    `markerParagraphs`, Standard an; aus: Marke inline mit Leerzeichen, gilt auch für „Marker
    hier“) und „Sprungmarker entfernen“ (nimmt alle Marken heraus; Absätze, die eine Marke mit
    Leerzeile angelegt hat, werden mit Leerzeichen wieder zusammengefügt, ein einzelner
    Zeilenumbruch bleibt). Feiner teilen geht direkt, gröber über „entfernen“ und neu teilen.
  - **Rückgängig:** Knopf in der Anbieter-Zeile vor „Teilen“, immer sichtbar (auch ohne
    Zeitstempel), ausgegraut ohne Schritt; Tooltip bzw. Label „Rückgängig: <Aktion>“. (Zuerst im
    Menü von „Teilen“, auf Wunsch des Nutzers als eigener Knopf.) Eigener Verlauf im Textfeld
    (`src/edit_history.ts`), weil die Aktionen den Text per Programm setzen (der eingebaute
    Undo-Speicher geht dabei verloren) und am Handy Strg+Z fehlt: die letzten 30 Stände vor
    Transkription, Teilen, Marker hier, Marker entfernen und Tippen (Tippen zu Schüben
    zusammengefasst, neuer Schritt nach 1,5 s Pause).
  - **Player folgt dem Cursor:** Setzt der Nutzer den Cursor in den Text (Tippen, Klicken,
    Pfeiltasten; nicht das Fokussieren durch das Programm), springt der Player oben im Fenster an
    die geschätzte Zeit (wie „Marker hier“, 1 s früher), ohne abzuspielen. Nur wenn er pausiert ist
    (beim Hören korrigieren soll die Wiedergabe nicht springen) und nur mit Abschnittsgrenzen.
  - **Marken im Text:** `[m:ss]` bzw. `[h:mm:ss]` mit Leerraum oder Textanfang/-ende davor und
    danach, am Zeilenanfang wie inline; so erkannt beim Teilen (als Absatzbeginn), Entfernen und
    beim Einfügen (Links).
  - Im Prüffenster steht kurz `[1:23]` (Ersetzungsliste und Markierungen
    funktionieren weiter), beim Einfügen wird daraus der Link `[[Aufnahme.m4a#t=1:23|1:23]]`.
    Ohne gespeicherte Audiodatei werden vorhandene Marken beim Einfügen entfernt. Über die API
    (journal-prayer) kommen die Marken schon als Links an, relativ zu `note_path`.
- **Schwebender Aufnahmeknopf (entschieden 2026-12-23, nach voice-scribe `src/fab.ts`, MIT):**
  runder Mikrofon-Knopf am Rand des Inhaltsbereichs der aktiven Notiz (passt auch bei geteilten
  Ansichten und offener rechter Seitenleiste); Start rechts, senkrecht mittig, damit man ihn schnell
  findet (zuerst rechts oben, geändert 2026-12-23). Nicht unten in der Zeile der
  Navigationsleiste, weil journal-prayer in Tagebuchnotizen die unteren Ecken belegt. Zuerst nur mobil geplant; auf Wunsch des Nutzers auch am Desktop,
  mit eigener Einstellung je Variante.
  - Sichtbar, wenn eine Notiz oder ein leerer Tab aktiv ist (alle Notizen geschlossen, 2026-12-25;
    der Text kommt dann in eine neue Notiz); während der Aufnahme immer (Stoppen von überall).
  - Am Handy ausgeblendet, solange eine Seitenleiste die Notiz zur Seite schiebt (ohne „Native
    interface“); während der Aufnahme bleibt er sichtbar an seinem Platz (2026-12-25).
  - Tippen = Aufnahme starten/stoppen wie der Befehl (Ziel ist der Cursor; `pointerdown` mit
    `preventDefault`, damit Editor-Fokus und Tastatur bleiben). Gedrückt halten = Label.
  - Aufnahme läuft: rot, pulsierend, Stopp-Symbol; die Notice mit Timer bleibt.
  - Einstellung als eine Zeile mit drei Umschalt-Knöpfen „Phone“, „Tablet“, „Desktop“ (Akzentfarbe =
    an; `floatingButtonPhone`/`floatingButtonTablet` an, `floatingButtonDesktop` aus; nach
    `Platform.isPhone`/`isTablet`), wirkt sofort. Am Desktop Tooltip per Hovern.
  - 12b/c: frei verschiebbar (ab 10 px Bewegung), rastet beim Loslassen an der nächsten der vier
    Kanten ein (in Ecken gewinnen die Seiten; verdeckt so keinen Text in der Mitte). Pro Gerät per
    `saveLocalStorage` gespeichert (`schemaVersion` 3, Version 2 mit nur links/rechts wird
    übernommen): Kante und Position entlang der Kante als Anteil des freien Bereichs, damit es bei
    geteilten Ansichten und offener Tastatur passt (rückt dann anteilig nach oben, unten sitzt er
    über der Tastatur). Weicht Navigationsleiste und Tastatur aus.
- **Eintrag im „+“-Menü der Navigationsleiste (Handy, entschieden 2026-12-25):** „Record“
  bzw. „Stop recording“ neben Note, Base und Canvas; verhält sich wie der schwebende Knopf (Text an
  den Cursor, ohne offene Notiz in eine neue). Der schwebende Knopf bleibt unabhängig davon.

## Einstellungen

| Einstellung | Standard |
|---|---|
| Sprache | leer (Anbieter erkennt sie; bis 2026-12-23 `de`) |
| Audio-Ordner | `Voice Notes` |
| Audioordner nach Notizordner (Regeln) | leer |
| Audio speichern (Vorgabe im Fenster) | an |
| Audio verlinken (Vorgabe im Fenster) | an |
| Transkript automatisch teilen (nach jeder Transkription) | aus |
| Sprungmarker mit neuem Absatz (sonst inline) | an |
| API-Key je Anbieter (Name des Secrets in `SecretStorage`) | leer |
| URL, Modell und Name (nur eigener Endpunkt) | leer |
| Gedankenablage | `Voice Notes/Thought dump.md` |
| Callout-Typ der Gedankenablage | `tip` |
| Notiz mit Ersetzungsliste | `Voice Notes/Replacements.md` |
| Begriffe an den Anbieter senden | an |
| Schwebender Aufnahmeknopf: Handy, Tablet / Desktop | an / aus |
| Offline-Modell | `small` (Desktop) |

## Teilschritte

1. Aufnahme (Start/Stop, Statusleiste), Audio speichern, Fenster mit manuellem Text, Einfügen und
   Verlinken. Noch ohne Transkription.
2. Online-Engine (Mistral, Groq, eigener Endpunkt).
   - 2a: Einstellungen (Secrets, eigener Endpunkt, Sprache), Schnittstelle
     `TranscriptionEngine`, OpenAI-kompatible Engine über `requestUrl`.
   - 2b: Knöpfe je Anbieter im Fenster mit Fortschritt und Abbrechen; Größengrenzen prüfen.
3. Offline-Engine Whisper (neue Abhängigkeit `@huggingface/transformers`, vorher bestätigen).
4. Ersetzungsliste für Namen und Fachbegriffe (siehe Entscheidung „Ersetzungsliste“).
   - 4a: `replacements.ts` (Liste lesen, Ersetzen, mit Tests), Einstellung `replacementsFile`,
     automatisches Ersetzen nach der Transkription, Hinweis „n Ersetzungen“, `LICENSE`.
   - 4b: Begriffe an die Anbieter senden (`context_bias` / `prompt`), Einstellung dazu.
   - 4c: Knopf „Zur Liste“: Wortvergleich (rein, mit Tests), Dialog, Anhängen an die Notiz.
   - 4d: Ersetzte Wörter im Textfeld markieren, gehörtes Wort per Hover bzw. Cursor anzeigen.
   - 4e: Listenbegriffe, die das Modell selbst geschrieben hat, gepunktet unterstreichen.
   - 4f: Abschnitt `replace-only` (nur ersetzen, nicht senden), Schalter „senden“ im Dialog
     „Zur Liste“, Hinweis bei abgeschnittenen Begriffen.
5. Vorhandene Audiodateien transkribieren.
   - 5a: Fenster für vorhandene Dateien (Schalter, Mülleimer, Kopieren beim Einfügen).
   - 5b: Kontextmenü „Transkribieren“ an Audiodateien.
   - 5c: Befehl mit Suchliste (Vault-Dateien und „Vom Gerät wählen …“).
6. Tablet: Bedienung, Speicher, Modellgröße.
7. Gedankenablage.
   - 7a: Knopf im Fenster, Einstellung `dumpFile`, Eintrag mit Zeitstempel unten anhängen.
   - 7a2: Eintrag als Callout, Einstellung `dumpCallout`.
   - 7b entfällt (2026-12-03): Ein Befehl „Aufnahme in Gedankenablage“ spart gegenüber dem Knopf
     nur einen Klick. Stattdessen Idee „Schnellmodus“ (siehe „Ideen“).
8. Audioordner nach Notizordner (siehe Entscheidung „Audioordner nach Notizordner“).
   - 8a: reine Funktion Audioordner für Notizpfad (`src/audio_folder_rules.ts`, mit Tests),
     Einstellung `audioFolderRules` mit Validierung (neues Feld mit Standard, `schemaVersion`
     bleibt 1), Regelliste in den Einstellungen (Ordnervorschläge), i18n.
   - 8b: `save_audio` nutzt die Zielnotiz; API-Feld `note_path`.
9. Knopf „Transcribe here“ am eingebetteten Player (`src/embed_line.ts` mit Tests,
   `src/views/embed_buttons.ts`).
10. Sprungmarker: 10a Marker lesen und anspringen (`src/audio_marker.ts` mit Tests,
    `src/views/audio_markers.ts`), 10b Knopf „Add jump marker“ und Befehl „Insert audio marker“,
    10c (später) Marker für nicht eingebettete Dateien (z. B. kleiner schwebender Player),
    10d Knopf ▶/⏸ hinter jedem Marker (`src/views/marker_buttons.ts`, `src/views/marker_playback.ts`).
11. Marker beim Transkribieren: 11a Zeitstempel anfordern und lesen (`openai_format.ts`,
    `Transcript` in `engine.ts`), Absätze und Marken (`src/transcript_marks.ts` mit Tests);
    11b Einstellung, Schalter im Fenster, Marken beim Einfügen in Links umwandeln.
    11c Teilung auch am Satzende; 11d Grenzen im Textfeld und Knopf „Marker hier“, Zeitstempel
    immer, Knopf „Teilen“ (etwa 60 s), automatisch nur mit Option `autoSplit`.
12. Schwebender Aufnahmeknopf (siehe Entscheidung): 12a Knopf, Einstellung, Sichtbarkeit,
    Aufnahmezustand (`src/views/record_button.ts`); 12b Verschieben, gespeicherte Position
    (`src/fab_position.ts` mit Tests), Ausweichen vor Tastatur und Navigationsleiste,
    Desktop-Variante.

## Offen

- **Offline-Engine (Teilschritt 3, zurückgestellt 2026-12-02):** Analyse von voice-scribe (Whisper
  über transformers.js 3.8.1, ~1 900 Zeilen):
  - Rechnet in einem Web Worker, der beim Build als String in `main.js` eingebettet wird
    (`esbuild.config.mjs`, `asr-worker.ts`, `protocol.ts`); Node-Pakete `onnxruntime-node` und
    `sharp` per Stub ersetzt.
  - ORT-Runtime (`.wasm`, 21 MB) wird beim ersten Start von GitHub/jsDelivr geladen, die Glue-Datei
    gepatcht (Node-Erkennung in Electron aus). Verstößt gegen „kein Nachladen von Code“ und gegen
    die Store-Richtlinien; Alternative Einbetten (~29 MB `main.js`).
  - Modell-Cache am Desktop per Node `fs` unter `~/.cache` (verstößt gegen „keine Node-APIs“),
    Mobile per Cache API.
  - Vorschlag (nicht bestätigt): transformers.js 3.8.1 (aktuell 4.3.2, Patches dann neu), Runtime
    einmalig laden mit fester Version und SHA-256-Prüfung, Modell-Cache über die Cache API, gleich
    mit Worker. Teilschritte 3a Build/Audio-Dekodierung/Runtime, 3b Worker und `OfflineEngine`,
    3c Einstellung Modell (`small`/`base`) und Cache leeren.

## Ideen

- **Schnellmodus für die Gedankenablage** (2026-12-03, abwarten): aufnehmen, automatisch mit einem
  festen Anbieter transkribieren (inkl. Ersetzungsliste) und ohne Fenster direkt an die
  Gedankenablage anhängen. Widerspricht „kein Standard-Anbieter“ und „Prüfen vor dem Einfügen“;
  erst angehen, wenn sich im Alltag zeigt, dass fast nur noch in die Ablage gesprochen wird.

## Geklärt

- Mistral nimmt m4a an (Desktop-Test 2026-12-02), obwohl die Doku es nicht nennt.
- WebM/Opus geht direkt an Voxtral, keine Umwandlung nach WAV nötig (so macht es Scribe).
