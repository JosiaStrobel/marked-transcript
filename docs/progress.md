# Fortschritt

_Aktueller Stand, kurz gehalten. Details erledigter Schritte und ältere Notizen stehen in `docs/history.md`._

## Aktueller Schritt

- [x] Plugin aus Preset angelegt (2026-12-02)
- [x] Konzept in `docs/konzept.md` festgelegt (2026-12-02)
- [x] Teilschritt 1: Aufnahme, Fenster, Einfügen und Verlinken (ohne Transkription) – getestet 2026-12-02
- [ ] Teilschritt 2: Online-Engine (Mistral, Groq, eigener Endpunkt)

## Bekannte Probleme

- keine

## Offen

- `src/views/menu_tooltips.ts` (aus Preset) noch ungenutzt: in Teilschritt 2 verwenden oder löschen
- Größengrenzen für Uploads (siehe Konzept, „Offen“)

## Nächster Schritt

Teilschritt 2: Online-Engine. Schnittstelle `TranscriptionEngine` laut Konzept, Knopf **Online** im
Fenster (`src/views/review_modal.ts`), Aufruf über `requestUrl`. Vorlage: `mistralTranscriber.ts` und
`obsidianFetch.ts` aus Scribe. Für den API-Key den deklarativen Control-Typ `secret`
(Obsidian 1.13, SecretStorage) als Alternative zu `saveLocalStorage` prüfen und im Konzept entscheiden.

## Notizen zur Sitzung 2026-12-02

- Teilschritt 1 umgesetzt und getestet; Details in `docs/history.md`.
- Fensterverhalten nach Rückmeldung: Esc/× behält die Aufnahme, Mülleimer verwirft Text und
  Aufnahme, eigener Knopf „Neue Notiz“. Wunsch für Teilschritt 4 (Korrekturen direkt in die
  Ersetzungsliste) im Konzept vermerkt.
