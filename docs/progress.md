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
- [ ] Teilschritt 4: Ersetzungsliste

## Bekannte Probleme

- keine

## Zu prüfen

- SecretStorage: pro Vault getrennt? (Desktop-Code legt es per `saveLocalStorage` ab.) Verhalten
  auf Android.

## Offen

- Tablet-Test von Teilschritt 2: Knöpfe umbrechen, Bildschirmtastatur verdeckt Knöpfe (Textfeld hat
  beim Öffnen den Fokus)?, webm-Upload, Schlüsselbund auf Android

## Nächster Schritt

Offen: Teilschritt 4 (Ersetzungsliste, Bedienung zuerst im Konzept abstimmen) oder Tablet-Test von
Teilschritt 2. Teilschritt 3 (Offline) zurückgestellt; vor Beginn die Entscheidungen im Konzept
(„Offen“) bestätigen.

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

## Notizen zur Sitzung 2026-12-02

- Teilschritt 1 umgesetzt und getestet; Details in `docs/history.md`.
- Fensterverhalten nach Rückmeldung: Esc/× behält die Aufnahme, Mülleimer verwirft Text und
  Aufnahme, eigener Knopf „Neue Notiz“. Wunsch für Teilschritt 4 (Korrekturen direkt in die
  Ersetzungsliste) im Konzept vermerkt.
