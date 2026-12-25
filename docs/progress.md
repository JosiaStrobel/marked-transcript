# Fortschritt

_Aktueller Stand, kurz gehalten. Details erledigter Schritte und ältere Notizen stehen in `docs/history.md`._

## Aktueller Schritt

- [x] Plugin aus Preset angelegt (2026-12-02)
- [x] Konzept in `docs/konzept.md` festgelegt (2026-12-02)
- [x] Teilschritt 1: Aufnahme, Fenster, Einfügen und Verlinken (ohne Transkription) – getestet 2026-12-02
- [x] Teilschritt 2: Online-Engine (Mistral, Groq, eigener Endpunkt)
  - [x] 2a: Einstellungen, `TranscriptionEngine`, `OnlineEngine` (`src/transcription/`) – getestet
    2026-12-02 (Einstellungsseite; echter Upload erst mit 2b)
  - [x] 2b: Knopf je Anbieter im Fenster, Fortschritt, Abbrechen, Größengrenzen – getestet
    2026-12-02 (Desktop)
- [ ] Teilschritt 3: Offline-Engine Whisper – zurückgestellt (Analyse und offene Entscheidungen im
  Konzept, „Offen“)
- [x] Teilschritt 4: Ersetzungsliste
  - [x] 4a: Liste lesen und ersetzen, Einstellung, Hinweis im Fenster – getestet 2026-12-03
  - [x] 4b: Begriffe an die Anbieter senden – getestet 2026-12-03 (Groq, Mistral)
  - [x] 4c: Knopf „Zur Liste“ – getestet 2026-12-03
  - [x] 4d: Ersetzte Wörter markieren, gehörtes Wort per Hover/Cursor – getestet 2026-12-03
    (Desktop, hell und dunkel; Handy/Tablet im Alltag)
  - [x] 4e: Listenbegriffe vom Modell gepunktet unterstreichen, gelöschte Wörter rot – getestet
    2026-12-03 (Desktop; Handy/Tablet im Alltag)
  - [x] 4f: Abschnitt `replace-only`, Schalter „senden“ in „Zur Liste“, Hinweis bei Limit –
    getestet 2026-12-03
- [x] Teilschritt 5: Vorhandene Audiodateien transkribieren (Kontextmenü, Befehl mit Suchliste und
  Dateiauswahl vom Gerät, Audio-Player im Fenster) – getestet 2026-12-03 (Desktop und Tablet)
- [x] API für andere Plugins (`src/api.ts`, `plugin.api`, Version 1; Fenster mit `insert_only`; `on_recording_change`) –
  mit journal-prayer getestet (Desktop)
- [ ] Teilschritt 7: Gedankenablage
  - [x] 7a: Knopf im Fenster, Einstellung, Eintrag mit Zeitstempel – getestet 2026-12-03 (Desktop)
  - [x] 7a2: Eintrag als Callout (`> [!tip] Zeit`), Einstellung Callout-Typ – getestet 2026-12-03
  - 7b entfällt; Idee „Schnellmodus“ im Konzept (abwarten, Knopf erst im Alltag nutzen)

- [ ] Teilschritt 8: Audioordner nach Notizordner
  - [x] 8a: `src/audio_folder_rules.ts` (mit Tests), Einstellung `audioFolderRules`, Regelliste mit
    Ordnervorschlägen (`src/views/folder_suggest.ts`), Zeile „Notizordner → Audio-Ordner“ mit
    Löschknopf; Gruppe „Audio“ (Speichern, Verlinken, Ordner, Regeln, „Add rule“ darunter) –
    Einstellungsseite getestet 2026-12-14 (Desktop)
  - [x] 8b: `save_audio` nutzt die Zielnotiz, API-Feld `note_path` – Gebets-Eindruck mit
    journal-prayer getestet 2026-12-14 (Desktop)

- [x] Befehl „Transcribe audio file“: Ordner durchklicken ohne Suchtext (Start im Audio-Ordner, „..“ zurück, nur Ordner mit Audio; `src/audio_browse.ts` mit Tests), Suche wie bisher – Desktop getestet 2026-12-14

- [x] Teilschritt 9: Knopf „Transcribe here“ am eingebetteten Audio-Player, Text unter die Einbettung, „Link audio“ aus – Desktop getestet 2026-12-14, Handy/Tablet im Alltag

- [ ] Teilschritt 10: Sprungmarker `[[Datei.m4a#t=1:23|1:23]]`
  - [x] 10a: Marker anspringen (`src/audio_marker.ts` mit Tests, `src/views/audio_markers.ts`), Player wird ins Bild gescrollt – Desktop getestet 2026-12-14, Handy/Tablet im Alltag
  - [x] 10b: Knopf „Add jump marker“, Befehl „Insert audio marker“ – Desktop getestet 2026-12-14, Handy/Tablet im Alltag
  - [x] 10d: Knopf ▶/⏸ hinter jedem Marker, spielt ohne Scrollen (`src/views/marker_buttons.ts`, `src/views/marker_playback.ts`; `@codemirror/view`/`state` als devDependency) – Desktop getestet 2026-12-14, Handy/Tablet im Alltag
  - [ ] 10c: Marker für nicht eingebettete Dateien (später)

- [x] Teilschritt 12: Schwebender Aufnahmeknopf (`src/views/record_button.ts`)
  - [x] 12a: Knopf, Einstellung, Sichtbarkeit, Aufnahmezustand
  - [x] 12b: Verschieben, Position pro Gerät (`src/fab_position.ts` mit Tests), Ausweichen vor
    Tastatur und Navigationsleiste, an der aktiven Notiz ausgerichtet, Desktop-Variante;
    Einstellung als Zeile mit Knöpfen Phone/Tablet/Desktop – Desktop, Handy und Tablet
    getestet 2026-12-23
  - [x] 12c: Start rechts mittig, frei ziehen, rastet am näheren Rand ein – getestet 2026-12-23;
    danach alle vier Kanten (`schemaVersion` 3, migriert Version 2) – getestet 2026-12-23

- [x] Aufnahmeknopf am Handy beim Wischen in die Seitenleisten ausblenden (ohne „Native interface“
  landete er in der Bildschirmmitte) – Handy getestet 2026-12-25

- [x] Aufnahmeknopf auch im leeren Tab (alle Notizen geschlossen) – ohne Springen beim
  Schließen (`margin-top` des leeren Tabs) – Handy getestet 2026-12-25

- [x] Eintrag im „+“-Menü der Navigationsleiste am Handy (`src/views/new_menu_item.ts` mit Tests) –
  Handy getestet 2026-12-25

- [x] Bildschirm bleibt während der Aufnahme an (`src/keep_awake.ts` mit Tests), damit die automatische
  Sperre die Aufnahme nicht abbricht; Sperren per Einschalttaste lässt sich nicht verhindern –
  Handy getestet 2026-12-25

- [x] Review-Fenster: Papierkorb in der Titelzeile links neben × (Desktop und Tablet,
  `src/views/header_button.ts`), am Handy unten wie bisher – Desktop und Tablet getestet 2026-12-23

- [x] Teilschritt 11: Marker beim Transkribieren
  - [x] 11a: Zeitstempel anfordern und lesen, Absätze mit `[m:ss]`, Umwandlung in Links (`src/transcript_marks.ts`, Tests) – Transkription wie bisher getestet 2026-12-14 (Groq, Mistral), im Fenster noch nicht genutzt
  - [x] 11b: Einstellung (jetzt `autoSplit`), Schalter im Fenster, Links beim Einfügen (`resolve_marks` in `insert_target.ts`, auch API) – Desktop getestet 2026-12-14 (Groq, Mistral), Handy/Tablet und API (journal-prayer) im Alltag
  - [x] 11c: Teilung auch am Satzende (gleiche Dichte bei Groq und Mistral), Absätze etwa 60–90 s – Desktop getestet 2026-12-14
  - [x] 11d: Abschnittsgrenzen im Textfeld (immer, wenn Audio gespeichert), Knopf „Marker hier“ (`extract_boundaries`, `mark_position`, `time_at`, `insert_mark` in `src/transcript_marks.ts`), Knopf „Teilen“ mit Menü (jeder Abschnitt, 30 s – 5 min, eigene Länge `src/views/split_length_modal.ts`, „Mit neuem Absatz“/inline mit Einstellung `markerParagraphs`, „Sprungmarker entfernen“, „Rückgängig“-Knopf mit Verlauf `src/edit_history.ts`, pausierter Player folgt dem Cursor; `split_points`, `all_boundary_points`, `apply_splits`, `remove_marks`), automatisch nur mit Option `autoSplit`; „Marker hier“ erst nach Setzen des Cursors sichtbar und hervorgehoben, wenn er auf eine Grenze springt (`snap_boundary`), kein Tooltip an Grenzen – Desktop getestet 2026-12-14, Handy/Tablet im Alltag

## Veröffentlichen

ID `voice-notes` und Name „Voice Notes“ sind im Katalog vergeben (jhm531). Entschieden 2026-12-22:
neue ID **`marked-transcript`**, Name „Marked Transcript“ (im Katalog frei). Umzug in PluginDev
am Desktop getestet 2026-12-23 (mit journal-prayer).

- [x] Code: `manifest.json` (ID, Name, Beschreibung ohne Whisper, etwa „Record voice notes, review
  and correct the transcript, and transcribe online with Mistral, Groq or a custom endpoint."),
  `package.json`, `src/api.ts`-Kommentar, CLAUDE.md, Doku-Überschriften
- [x] Interne Namen auf `marked-transcript` (Empfehlung): CSS-Klassen `voice-notes-*`, Präfix in
  `console.error`, Typ `VoiceNotesApi`
- [x] Standardordner `Voice Notes` behalten (Empfehlung: beschreibt den Inhalt)
- [x] `LICENSE` aus dem Preset (nennt noch Dynalist Inc.), `version-bump.mjs` (Zeilenumbruch am
  Ende) und `release.yml` (`checkout@v7`, `setup-node@v7`) an das Preset angleichen
- [x] journal-prayer (umgestellt 2026-12-23, Desktop getestet; einziges Plugin mit Kopplung; die übrigen nicht betroffen, moc-tree nennt
  voice-notes nur in einem Kommentar in `src/file_actions.ts`), neue Version gemeinsam mit diesem
  Plugin übertragen:
  - `getPlugin('voice-notes')` in `src/shared/voice_notes.ts` → neue ID (Empfehlung: ohne Rückfall)
  - Befehls-ID `voice-notes:toggle-recording` in `src/journal/voice_note.ts` (`RECORD_COMMAND`) →
    `marked-transcript:toggle-recording` (Befehls-IDs tragen die Plugin-ID als Präfix)
  - Tooltips „(voice-notes)“ in `src/i18n/en.ts`/`de.ts`, Konzept und Kommentare
- [x] Umbenennen (2026-12-23, Desktop getestet; offen: Tablet-Ordner von Hand): GitHub-Repo → `JosiaStrobel/marked-transcript` (User, dann `origin` anpassen),
  Ordner in PluginDev, `PluginDev/.stignore`, `PluginDev/.obsidian/community-plugins.json`,
  `~/.claude/CLAUDE.md` (Plugin-Liste), `PLUGINS` in `sync-plugin-claude.py`. Am Tablet (PluginDev
  per Syncthing) Ordner von Hand umbenennen. `data.json` wandert mit, API-Keys (SecretStorage, per
  Name) bleiben. Danach neuen Ordner in VS Code öffnen, neuer Chat.
  Dazu shared-Muster im Preset (Vorlage „aus marked-transcript (vormals voice-notes)“) per
  Sync-Skript in alle CLAUDE.md übernommen (den echten Vault committet der User).
- [x] Echter Vault (umgestellt und committet 2026-12-23; Plugin-Ordner
  dort per Git versioniert, inkl. `data.json`; User committet): `git mv .obsidian/plugins/voice-notes .obsidian/plugins/marked-transcript`,
  in `.obsidian/community-plugins.json` `"voice-notes"` → `"marked-transcript"` (sonst ist das
  Plugin aus), neue journal-prayer-Version – alles in **einem** Commit. `workspace.json`
  (Ribbon-Eintrag `voice-notes:Start/stop recording`) schreibt Obsidian selbst neu; Hotkeys und
  mobile Toolbar ohne Einträge; Pfade in `data.json` (`media/audios`, `Voice Notes/Replacements.md`)
  bleiben. Andere Geräte bekommen es per Git, kein Umbenennen von Hand; nach dem Pull „Reload app
  without saving“.
- [x] Tablet-Durchlauf: entfällt, Plugin seit Wochen am Handy und Tablet im Alltag genutzt,
  keine Probleme aufgefallen (Stand 2026-12-23; Auffälligkeiten meldet der User)
- [x] README auf Englisch mit Screenshots (`docs/images/`), Abschnitt „Network use and privacy“
  (2026-12-23). Standardwerte für den Katalog: Language leer (automatisch), Thought dump
  `Voice Notes/Thought dump.md`; im frischen Vault (BRAT-Test) prüfen
- [x] Release 0.1.0 (2026-12-23): Tag von Hand (Version stand schon), Workflow brauchte ein
  öffentliches Repo (Attestation geht nicht bei privaten User-Repos), Draft geprüft und
  veröffentlicht; BRAT-Test in `BratTest` erfolgreich (Standardwerte, Aufnahme, Einfügen,
  Gedankenablage)
- [x] Erste Prüfung im Katalog (0.1.0) fehlgeschlagen: Attestation mit GitHubs interner
  Sigstore-Instanz signiert (Workflow per `gh run rerun` nach dem Umstellen auf öffentlich lief
  noch im privaten Kontext; künftig neuen Tag statt Rerun), Lizenz nicht erkannt (MIT-Hinweis in
  `LICENSE` → `THIRD_PARTY_NOTICES.md`), CSS-Warnungen `:has` (durch Klassen ersetzt).
  Warnung `text-decoration` bewusst gelassen (Chromium kann es). 0.1.1 am Desktop und Handy
  getestet 2026-12-23
- [x] Release 0.1.1 veröffentlicht (2026-12-23; Attestation mit Eintrag im öffentlichen
  Transparenz-Log, also öffentliches Sigstore)
- [x] 0.1.1 im Katalog geprüft (Completed) und gelistet (2026-12-23). Übrig nur Empfehlungen
  (Vault Enumeration, Clipboard; beide im README erklärt) und die Warnung `text-decoration`

## Bekannte Probleme

- Bildschirm anlassen bei der Aufnahme: nutzt das interne Capacitor-Plugin `KeepAwake`
  (`window.Capacitor.Plugins`, Stand 1.16.2), Rückfall `navigator.wakeLock`; nach Obsidian-Updates
  prüfen.

- `src/views/review_modal.ts` hat ~650 Zeilen: Marker-Knöpfe (Teilen, Marker hier) und Audio-Schalter in eigene Dateien auslagern.

- Sprungmarker: `workspace.openLinkText` wird ersetzt (öffentliche Methode, aber Monkey-Patch); dass Live Preview Links darüber öffnet, ist nicht dokumentiert. `setEphemeralState({ line })` zum Scrollen. Nach Obsidian-Updates prüfen.

- Knopf am Player nutzt das interne `editor.cm` (Live Preview) und die Klassen `.internal-embed.media-embed` (Stand 1.15.1); nach Obsidian-Updates prüfen.

- Schwebender Aufnahmeknopf: Grenze unten über die interne Klasse `.mobile-navbar` und
  `--safe-area-inset-bottom` (Tastaturhöhe am Android-Handy), Stand 1.15.1; nach Obsidian-Updates
  prüfen.

- Schwebender Aufnahmeknopf: erkennt die offene Seitenleiste am Handy an der internen Klasse
  `is-sliding-sidebar` an `.mod-root`, Stand 1.16.2; nach Obsidian-Updates prüfen.

- Eintrag im „+“-Menü: erweitert die internen Methoden `nativeChrome.getAndroidToolbar` (Android,
  „Native interface“) und `mobileNavbar.createNewMenu` (sonst), Stand 1.16.2; fehlen sie, fehlt nur
  der Eintrag. Nach Obsidian-Updates prüfen.

- Mistral-Modell fest auf `voxtral-mini-transcribe-3` (wegen `context_bias`): wird es veraltet,
  Namen in `src/transcription/providers.ts` nachziehen (Mistral-Docs, „Models Overview“).

- Review-Fenster am Handy: Höhe über der Tastatur über `--safe-area-inset-bottom` (intern, Obsidian trägt dort am Android-Handy die Tastaturhöhe ein; `visualViewport` ändert sich dort nicht), Stand 1.15.1; nach Obsidian-Updates prüfen.

- Papierkorb in der Titelzeile (Desktop und Tablet, `src/views/header_button.ts`): sucht das interne ×
  (`.modal-header-button` ab 1.16, `.modal-close-button` davor) und misst seine Lage; fehlt es,
  bleibt der Knopf unten. Nach Obsidian-Updates prüfen.

## Zu prüfen

- SecretStorage am Desktop pro Vault getrennt (BRAT-Test 2026-12-23: Key im neuen Vault neu
  eingeben, keine Auswahl vorhandener Keys anderer Vaults). Verhalten auf Android offen.

## Offen

- Keine offenen Tests (Stand 2026-12-25).

## Nächster Schritt

0.2.1 (Korrekturen am Aufnahmeknopf: Seitenleisten, leerer Tab; Eintrag im „+“-Menü) veröffentlicht
2026-12-25, Katalog-Prüfung durchgelaufen.

0.2.0 (Teilschritt 12, Papierkorb in der Titelzeile) veröffentlicht 2026-12-23, mit
Release-Notizen. Teilschritt 3 (Offline) zurückgestellt; vor Beginn die
Entscheidungen im Konzept („Offen“) bestätigen.

## Notizen zur Sitzung 2026-12-03

- 4f umgesetzt: `src/list_sections.ts` (Abschnitte erkennen, Zeilen einfügen, rein, mit Tests),
  Parser nutzt `scan_lines`; `select_terms` in `openai_format.ts`, `count_sent_terms` an der
  Engine, `TermsSent` an `on_result`; Dialog „Zur Liste“ mit Symbol-Schalter `send` je Zeile
  (bei Begriffen und Löschungen gesperrt), `ReplacementNote.append(sent, replace_only)`.

- 7a umgesetzt: `append_dump_entry` in `voice_note_format.ts` (mit Tests), `deliver_text` in
  `insert_target.ts` (Cursor, neue Notiz, Gedankenablage; ersetzt die doppelte Einfüge-Logik in
  `recording_session.ts` und `audio_file_review.ts`), `InsertChoice.dest` statt `new_note`,
  `create_with_folder` auch für die Ersetzungsliste.
- Fenster kompakter: Audio-Zeile mit Symbol-Schaltknöpfen `save`/`link` („verlinken“ nur bei
  „speichern“), „Zur Liste“ rechts in der Anbieter-Zeile,
  Kopieren, Neue Notiz und Einfügen als Symbol plus ein Wort, wenn die Zeile breit genug ist
  (Container-Query); Desktop: 1,5-fache Breite, Textfeld wächst mit dem Text bis zur maximalen
  Dialoghöhe; Handy ohne Titelzeile und ×, Knopfzeile ohne Zusatzabstand, Textfeld 2 Zeilen höher;
  Textfeld-Ecken `--radius-s` – getestet 2026-12-03 (Desktop, Handy).
- 7a2: Formatvergleich in `Voice Notes/Format-Test Gedankenablage.md` (Test-Vault) → Callout `tip`;
  `dumpCallout` mit `clean_callout` (Buchstaben, Ziffern, Bindestrich).

- 4d umgesetzt: `src/text_marks.ts` (Markierungen verschieben, rein, mit Tests),
  `apply_replacements` liefert `marks` (Platzhalterzeichen U+E000/U+E001 überstehen das
  Aufräumen), `src/views/marked_text_area.ts` (Hinterlegung, Tooltip, Cursor-Hinweis).
  Obsidian 1.15 kennt `--text-highlight-bg` nicht mehr → `--highlight-background`; Tooltip mit
  Obsidians `--tooltip-*`-Variablen.
- 4e umgesetzt: `mark_terms` in `replacements.ts` (mit Tests), Klasse `mod-term`.
- Gelöschte Wörter: Platzhalter U+E002, `TextMark.kind` (`replaced`, `deleted`, `term`) statt
  `from: null`; Leerzeichen rot bzw. schmaler Balken (`mod-deleted`).

- Ersetzungsliste im Konzept festgelegt (Notiz im Vault, Listenzeilen, 4a–4c).
- 4a umgesetzt: `src/replacements.ts` (rein, mit Tests), `src/replacement_note.ts` (liest die Notiz
  bei jeder Transkription neu), Einstellung `replacementsFile`, Hinweis „n Ersetzungen“ im Fenster,
  `LICENSE` ergänzt.
- 4b umgesetzt: `vocabulary_fields` in `openai_format.ts` (Mistral: je Begriff ein Feld
  `context_bias`, max. 100; Groq/eigener Endpunkt: `prompt`, max. 450 Zeichen, ganze Begriffe),
  Multipart-Felder als Liste (wiederholbare Namen), Einstellung `sendTerms`.
- Test 4b: Groq wirkt; Mistral mit `voxtral-mini-latest` ignoriert `context_bias` → Modell auf
  `voxtral-mini-transcribe-3` umgestellt, damit getestet.
- 4c umgesetzt: `src/list_suggestions.ts` (Wortvergleich per LCS, Zeilen formatieren und
  anhängen, mit Tests), `src/views/add_to_list_modal.ts`, `ReplacementNote` (Klasse statt
  Einzelfunktionen) in `src/replacement_note.ts`.

## Notizen zur Sitzung 2026-12-02 (3)

- Mistral-Key: Hinweis auf aktiven Plan in den Einstellungen.
- Offline-Engine zurückgestellt, Analyse von voice-scribe im Konzept.
- Teilschritt 5 umgesetzt: `src/audio_file_review.ts` (Kontextmenü, Befehl, Dateiauswahl),
  `src/views/audio_file_suggest.ts`, `src/audio_store.ts` und `src/transcription/engine_choices.ts`
  aus `RecordingSession` ausgelagert. `ReviewModal` mit `audio_toggles` (`save-and-link`,
  `link-only`, `none`) und `discards_audio`. `capture_target` fällt auf den zuletzt aktiven Tab
  zurück (Rechtsklick im Dateiexplorer).
- Audio-Player oben im Prüffenster (über den Transkriptions-Knöpfen), spielt neue Aufnahme bzw.
  gewählte Datei. Teilschritt 5 am 2026-12-03 auf Desktop und Tablet getestet.

## Notizen zur Sitzung 2026-12-02 (2)

- Repo mit GitHub verbunden (`origin`, Branch `main`).
- API-Key über `SecretStorage` entschieden (Konzept), `minAppVersion` → 1.13.2.
- 2a umgesetzt: Einstellungen Sprache, Anbieter, API-Key (`secret`), eigener Endpunkt;
  `src/transcription/` (Schnittstelle, Anbieter-Tabelle, Multipart-Format, `OnlineEngine`).
- Konzept geändert: Anbieter erst im Fenster wählen (Knopf je eingerichtetem Anbieter), kein
  Dropdown mehr. 2b umgesetzt: `src/views/transcribe_bar.ts`, `src/transcription/merge.ts`
  (ersetzen oder anhängen), Größenprüfung vor dem Upload. `menu_tooltips.ts` gelöscht.
- Einstellungen: eine gemeinsame Erklärung zu API-Keys, je Anbieter Link „Key erstellen“.
- Mistral nimmt m4a an (Desktop-Test).
- Mistral-API braucht einen aktiven Plan (Pay-as-you-go), Guthaben allein ergibt „you need a
  subscription to use this key“. Hinweis dazu in den Einstellungen beim Mistral-Key, Link „Key erstellen“ in eigener
  Zeile – getestet (Desktop).
