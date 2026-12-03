# Verlauf

_Archiv: abgeschlossene Schritte und ältere Notizen, wörtlich aus `progress.md` verschoben. Wird nur ergänzt und nicht zu Beginn jeder Sitzung gelesen, sondern bei Bedarf durchsucht. Aktueller Stand: `docs/progress.md`._

## Abgeschlossene Schritte

### Teilschritt 1: Aufnahme, Fenster, Einfügen und Verlinken (2026-12-02)

- Module: `recorder.ts` (aus voice-scribe, ohne Live-Tap/Pegel), `voice_note_format.ts` (rein, getestet),
  `insert_target.ts` (Cursor merken/einfügen/neue Notiz), `recording_session.ts` (Ablauf, Anzeige,
  Audio speichern/Papierkorb), `views/review_modal.ts`.
- Einstellungen auf deklarative API umgestellt (`getSettingDefinitions`, `setControlValue` validiert über `parse_settings`).
- Befehle: `toggle-recording`, `cancel-recording` (Beispielbefehl `hello` entfernt). Ribbon-Icon `mic`.
- Anzeige: Statusleiste mit Timer (Desktop), dauerhafte Notice mit Timer auf Mobile (Tippen stoppt).
- Fenster: Esc/× behält die Aufnahme, Mülleimer (links, Beschriftung per Hover/Gedrückthalten über
  `long_press_labels.ts`) verwirft Text und Aufnahme, Knöpfe Kopieren, Neue Notiz, Einfügen (Strg+Enter).
- MIT-Hinweis von mrrepac in `LICENSE` ergänzt; `PluginDev/.stignore` um voice-notes ergänzt.

## Ältere Sitzungsnotizen

### Notizen zur Sitzung 2026-12-02

- Teilschritt 1 umgesetzt und getestet; Details in `docs/history.md`.
- Fensterverhalten nach Rückmeldung: Esc/× behält die Aufnahme, Mülleimer verwirft Text und
  Aufnahme, eigener Knopf „Neue Notiz“. Wunsch für Teilschritt 4 (Korrekturen direkt in die
  Ersetzungsliste) im Konzept vermerkt.
