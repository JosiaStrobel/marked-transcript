# Fortschritt

_Aktueller Stand, kurz gehalten. Details erledigter Schritte und ältere Notizen stehen in `docs/history.md`._

## Aktueller Schritt

- [x] Plugin aus Preset angelegt (2026-12-02)
- [x] Konzept in `docs/konzept.md` festgelegt (2026-12-02)
- [x] Teilschritt 1: Aufnahme, Fenster, Einfügen und Verlinken (ohne Transkription) – getestet 2026-12-02
- [ ] Teilschritt 2: Online-Engine (Mistral, Groq, eigener Endpunkt)
  - [x] 2a: Einstellungen, `TranscriptionEngine`, `OnlineEngine` (`src/transcription/`) – getestet
    2026-12-02 (Einstellungsseite; echter Upload erst mit 2b)
  - [ ] 2b: Knopf **Online** im Fenster, Fortschritt, Abbrechen, Größengrenzen

## Bekannte Probleme

- keine

## Zu prüfen

- SecretStorage: pro Vault getrennt? (Desktop-Code legt es per `saveLocalStorage` ab.) Verhalten
  auf Android.

## Offen

- `src/views/menu_tooltips.ts` (aus Preset) noch ungenutzt: in Teilschritt 2 verwenden oder löschen
- Größengrenzen für Uploads (siehe Konzept, „Offen“)

## Nächster Schritt

2b: Knopf **Online** in
`src/views/review_modal.ts`, Audio aus dem Vault lesen, `resolve_endpoint` + `OnlineEngine`
aufrufen, Fehlerarten (`TranscriptionError.kind`) auf Notices abbilden.

## Notizen zur Sitzung 2026-12-02 (2)

- Repo mit GitHub verbunden (`origin`, Branch `main`).
- API-Key über `SecretStorage` entschieden (Konzept), `minAppVersion` → 1.13.2.
- 2a umgesetzt: Einstellungen Sprache, Anbieter, API-Key (`secret`), eigener Endpunkt;
  `src/transcription/` (Schnittstelle, Anbieter-Tabelle, Multipart-Format, `OnlineEngine`).

## Notizen zur Sitzung 2026-12-02

- Teilschritt 1 umgesetzt und getestet; Details in `docs/history.md`.
- Fensterverhalten nach Rückmeldung: Esc/× behält die Aufnahme, Mülleimer verwirft Text und
  Aufnahme, eigener Knopf „Neue Notiz“. Wunsch für Teilschritt 4 (Korrekturen direkt in die
  Ersetzungsliste) im Konzept vermerkt.
