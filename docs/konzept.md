# Konzept Voice Notes

_Einzige Stelle für Konzept und Entscheidungen._

## Ziel

Sprachnotizen aufnehmen und **nach** der Aufnahme entscheiden, wie transkribiert wird:
offline mit Whisper `small` (langsam, ohne Internet) oder online mit Mistral Voxtral Mini
(schnell, genauer). Das Transkript wird vor dem Einfügen geprüft und korrigiert.

## Ablauf

1. **Aufnehmen**: Ribbon-Icon oder Befehl startet, erneut stoppt. Statusleiste zeigt Timer.
2. **Fenster nach der Aufnahme** (Modal, auf Mobile oben):
   - Knöpfe **Offline** / **Online**; während der Transkription Fortschritt und Abbrechen.
   - Danach im selben Fenster:
     - editierbares Textfeld mit dem Transkript
     - Schalter **Audio speichern**
     - Schalter **Audio verlinken** (nur aktiv, wenn gespeichert wird)
     - Knöpfe **Einfügen** (Strg+Enter), **Neue Notiz**, **Kopieren**, **Verwerfen** (Mülleimer)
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
  | Mistral | `https://api.mistral.ai/v1/audio/transcriptions` | `voxtral-mini-latest` |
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
  werden beide unterstützt; Auswahl in den Einstellungen.
- **Netzwerk** (Ausnahme von der Preset-Regel „Offline“): nur bei Klick auf **Online** und für den
  einmaligen Modell-Download. Keine automatischen Online-Aufrufe.
- **API-Key** gerätelokal per `saveLocalStorage`, nie in `data.json` (Git-Sync).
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

## Einstellungen

| Einstellung | Standard |
|---|---|
| Sprache | `de` |
| Audio-Ordner | `Voice Notes` |
| Audio speichern (Vorgabe im Fenster) | an |
| Audio verlinken (Vorgabe im Fenster) | an |
| Online-Anbieter | Mistral |
| API-Key je Anbieter (gerätelokal) | leer |
| Offline-Modell | `small` (Desktop) |

## Teilschritte

1. Aufnahme (Start/Stop, Statusleiste), Audio speichern, Fenster mit manuellem Text, Einfügen und
   Verlinken. Noch ohne Transkription.
2. Online-Engine (Mistral, Groq, eigener Endpunkt).
3. Offline-Engine Whisper (neue Abhängigkeit `@huggingface/transformers`, vorher bestätigen).
4. Ersetzungsliste für Namen und Fachbegriffe (`clean.ts` aus voice-scribe). Beim Korrigieren im
   Fenster korrigierte Wörter direkt in die Ersetzungs- bzw. Eigennamenliste übernehmen können
   (Wunsch 2026-12-02; Bedienung im Konzept abstimmen, z. B. Wort markieren → Knopf/Menü „Zur
   Liste hinzufügen“ mit Vorschlag falsch → richtig aus dem Vergleich mit dem Original-Transkript).
5. Tablet: Bedienung, Speicher, Modellgröße.

## Offen

- Größengrenzen für Uploads bei Mistral und Groq (Free Tier) prüfen; ab welcher Länge aufteilen?

## Geklärt

- WebM/Opus geht direkt an Voxtral, keine Umwandlung nach WAV nötig (so macht es Scribe).
