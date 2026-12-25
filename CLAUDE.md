# Marked Transcript – Obsidian-Plugin

Record voice notes, correct the transcript with your own word list and jump from text to audio with time markers. Transcribes online via Mistral, Groq or a custom endpoint.

Erstellt aus dem eigenen Obsidian-Plugin-Preset (basiert auf dem Obsidian Sample-Plugin).

**Konzept und Entscheidungen stehen in `docs/konzept.md`.** Vor größeren Änderungen dort nachlesen. Bei Unklarheiten oder Abweichungen vom Konzept erst nachfragen.

<!-- shared:begin technik -->
## Technik

- TypeScript (`"strict": true`) → gebündelt zu `main.js` mit esbuild; Typen aus `obsidian`. Paketmanager: npm.
- `npm install` · `npm run dev` (Watch) · `npm run build` (Produktion inkl. Typprüfung) · `npm run lint` (ESLint mit `eslint-plugin-obsidianmd`) · `npm test` (Vitest, Testdateien `*.test.ts` neben dem Code)
- Abhängigkeiten aktuell halten, nicht an die Versionen der Sample-Vorlage gebunden. Grenzen durch Peer-Abhängigkeiten: TypeScript ≤ 6.0 (`typescript-eslint`), ESLint 9 (`eslint-plugin-obsidianmd`).
- Einstiegspunkt `src/main.ts`. Release-Dateien: `main.js`, `manifest.json`, `styles.css`.
- Build-Artefakte (`node_modules/`, `main.js`) nicht committen.
- Kein `npm audit fix --force` (stuft `eslint-plugin-obsidianmd` zurück); Audit-Meldungen aus dem Lint-Plugin betreffen nur das Linting.
<!-- shared:end -->

## Feste Regeln

- **Mobile ist Pflicht:** `isDesktopOnly: false`. Keine Node.js-/Electron-APIs (`fs`, `path`, `child_process` …); Dateizugriff nur über `app.vault` / `app.vault.adapter`.
- **Bedienung per Touch und Stift** mitdenken: Hover-Funktionen brauchen immer eine Alternative per Tippen oder Gedrückthalten, Drag & Drop eine Alternative per Menü (Muster in `docs/patterns.md`).
- **Offline:** Keine Netzwerkzugriffe, keine Telemetrie, kein Nachladen von Code. Nur im Vault lesen und schreiben.
- **Nutzerdaten nie überschreiben:** Notizen nur dort ändern, wo nötig, und nur bei echter Änderung schreiben. Fremde Properties (auch die anderer Plugins) unverändert lassen.
- **Urheberrecht:** Geschützte Inhalte nie ins Repo, in Tests oder Beispieldaten; nur per Import durch den Nutzer. Für Tests gemeinfreie Daten.

## Struktur

- `src/main.ts` klein halten: nur Lebenszyklus (`onload`/`onunload`), Registrieren von Befehlen, Views und Einstellungen. Logik in Module auslagern.
- Eine klare Aufgabe pro Datei; ab ca. 200–300 Zeilen aufteilen.
- Logik von Obsidian trennen: reine Funktionen ohne Obsidian-Abhängigkeit, mit Unit-Tests (Vitest).

<!-- shared:begin coding-stil -->
## Coding-Stil

- Alle Listener und Intervalle über `this.registerEvent()`, `this.registerDomEvent()`, `this.registerInterval()`, damit beim Deaktivieren nichts zurückbleibt. Code so schreiben, dass Neuladen keine Listener verdoppelt.
- Kein `innerHTML`; DOM über `createEl()` / `createDiv()` aufbauen.
- Immer `this.app`, nie das globale `app`.
- Keine Inline-Styles; CSS-Klassen in `styles.css` mit Obsidian-CSS-Variablen (`--text-normal`, `--background-primary` …), damit Hell-/Dunkelmodus und Themes funktionieren.
- Pfade mit `normalizePath()`; Plattform-Unterschiede über `Platform` (z. B. `Platform.isMobile`).
- `async/await` statt Promise-Ketten; kein `any` ohne Begründung im Kommentar.
- Start schlank halten: keine schwere Arbeit in `onload`, Lazy Initialization. Teure Reaktionen auf Datei-Events debouncen.
- Neue npm-Abhängigkeiten nur nach Rückfrage; nur browser-kompatible, kleine Pakete.
- Alle gespeicherten Formate tragen eine `schemaVersion`; beim Laden alter Versionen migrieren statt fehlerhaft lesen.
- Einstellungen mit Standardwerten und Validierung; laden/speichern über `this.loadData()` / `this.saveData()`. Einstellungsseite mit der deklarativen API (`getSettingDefinitions`, ab `minAppVersion` 1.13.0).
- `data.json` wird zwischen Geräten synchronisiert: gerätespezifischen Zustand (Aufklappen, Scrollposition …) per `this.app.saveLocalStorage` / `loadLocalStorage` speichern, ebenfalls mit `schemaVersion`.
- Befehle über `this.addCommand()` mit stabilen IDs (nicht umbenennen).
- Fehler für den Nutzer über `new Notice(...)`, technische Details per `console.error`.
- UI-Texte mehrsprachig (Deutsch und Englisch), kurz und klar; nie direkt im Code, sondern über `t('schlüssel')` aus `src/i18n/`. `en.ts` ist die Referenz, jede weitere Sprache braucht alle Schlüssel. Satzstil: Englisch nur erstes Wort groß (prüft ESLint), Deutsch nur erstes Wort groß außer Substantive. (Grund für `src/i18n/`: Die Lint-Regel `sentence-case` passt nicht zu deutschen Texten im Code.) `t()` fällt bei fehlendem Schlüssel auf Englisch bzw. den Schlüssel zurück, weil `npm run dev` auch Zwischenstände baut.
<!-- shared:end -->

<!-- shared:begin erprobte-muster -->
## Erprobte Muster

Details, Begründungen und Vorlagen stehen in `docs/patterns.md`. **Vor Arbeiten an einem dieser Themen den passenden Abschnitt lesen** (Überschriften mit `grep -n '^##' docs/patterns.md`, dann nur diesen Abschnitt):

- **Frontmatter schreiben:** Notizen lesen oder ändern, neue Felder und Werte, Migration
- **Touch, Stift, Tablet:** Gesten, Menüs, Tooltips, Dialoge, Textfelder, Bildschirmtastatur, schwebende Knöpfe, Navigationsleiste am Handy, „Native interface“, Drag & Drop
- **Textsuche:** Suche in Notizen, Ausschnitte, Sprung zur Fundstelle
- **Obsidian-Eigenheiten:** Symbole, Start und Index, große Daten, Live Preview, offen bleibende Menüs und Untermenüs, `file-menu`, Teilen und Dateien öffnen, interne APIs
- **Zusammenspiel mit meinen anderen Plugins und KI:** Plugin-API, Formatbeschreibung in `.ai-context`

Immer gültig, auch ohne Nachlesen:

- Kein `processFrontMatter` für Notizen, die dem Nutzer gehören; zeilenweise per `this.app.vault.process` ändern.
- Feld- und Wertnamen im Frontmatter auf Englisch, kebab-case, ohne Umlaute.
- Alles mit Texteingabe auf Mobilgeräten oben statt mittig anzeigen.
- Am Handy nichts unten an den Rand legen, ohne die schwebende Navigationsleiste zu beachten.
- Menüs mit Tooltips, Symbolfarben oder Wiederöffnen mit `dom_menu()` erzeugen.
- Interne, undokumentierte APIs nur mit Rückfall und unter „Bekannte Probleme“ in `progress.md` notiert.

Neue Muster in `docs/patterns.md` ergänzen, nicht hier.
<!-- shared:end -->

<!-- shared:begin manifest -->
## Manifest und Veröffentlichen

- Plugin-ID `marked-transcript` – stabil halten, entspricht dem Ordnernamen im Vault. `version` nach SemVer; `minAppVersion` aktuell halten, wenn neuere APIs genutzt werden.
- **Keine privaten Angaben im Repo** (gilt ab dem ersten Push, auch für noch private Repos, die später öffentlich werden sollen; die Git-Historie bleibt nach dem Löschen sichtbar): in Doku (`docs/*.md`, README, CLAUDE.md), Code, Tests, Beispieldaten und Screenshots keine Namen privater Vaults und Repos (stattdessen „echter Vault“), keine absoluten oder persönlichen Pfade (`/home/…`, `~/repos/…`), keine E-Mail-Adressen, Arbeitgeber, Arbeitszeiten, Namen echter Personen und keine Angaben zu eigenen Daten (Inhalte, Anzahl importierter Notizen, Gebetsanliegen, Tagebuch). Testdaten und Screenshots nur mit erfundenen Inhalten. Commits mit der GitHub-noreply-Adresse. Vor dem Veröffentlichen eines Repos Dateien und Historie danach durchsuchen.
- **Veröffentlichen** (Stand 2026-12, erprobt mit MOC Tree 0.2.0):
  - Vorher: `LICENSE` auf den eigenen Namen (ältere Plugins nennen noch Dynalist Inc. aus der Sample-Vorlage), `version-bump.mjs` mit abschließendem Zeilenumbruch und `release.yml` auf den Stand des Presets bringen; README auf Englisch mit Screenshots; `manifest.json`: Beschreibung endet mit Punkt, ohne „Obsidian“, ID ohne „obsidian“ und im Katalog noch frei.
  - Version: `npm version x.y.z` (Tag ohne „v“ wegen `.npmrc`; braucht einen sauberen Arbeitsbaum, sonst `--no-git-tag-version` und Commit und Tag von Hand), dann `git push origin main --follow-tags`. Der Workflow `release.yml` erstellt ein **Draft**-Release; auf GitHub prüfen, Release-Notizen (Englisch, kurze Liste der Änderungen aus Nutzersicht; Claude bereitet den Text vor) in den Draft schreiben und „Publish release“ (BRAT und Katalog sehen keine Drafts; ohne Notizen meldet die Katalog-Prüfung eine Empfehlung). Notizen lassen sich auch nachträglich ändern (`gh release edit <tag> --notes …`), Dateien und Attestation bleiben.
  - Mit BRAT („Add a beta plugin for testing“) in einem **leeren Test-Vault** prüfen, nie in PluginDev oder im echten Vault (BRAT überschreibt den Plugin-Ordner).
  - Einreichen über https://community.obsidian.md (Obsidian-Account, GitHub verknüpfen, „Add your plugin“), **kein PR mehr an `obsidianmd/obsidian-releases`**. Die automatische Prüfung liest `manifest.json` vom Default-Branch; Korrekturen nur per neuem Release mit höherer Version.
  - Listing-Seite im Katalog (beim Einreichen auszufüllen; Claude bereitet Vorschläge auf Englisch vor): drei **Categories** (Liste: https://community.obsidian.md/categories, z. B. MOC Tree: Navigation, Sidebar, Links), **Short description** (bisher automatisch aus `manifest.json` übernommen), **Long description**, bis zu 5 **Screenshots** und 5 **Mobile screenshots**.
  - Eigene Seitenleisten-Ansicht beim Einschalten öffnen: `onUserEnable()` (ab 1.7.2; nur bei Aktivierung durch den Nutzer, nicht bei jedem Start), darin `workspace.onLayoutReady` und die Ansicht wie der Befehl öffnen.
<!-- shared:end -->

<!-- shared:begin testen -->
## Testen in Obsidian

- Entwickelt wird im **Test-Vault `PluginDev`**, nicht im echten Studien-Vault.
- Das Projekt liegt direkt in `PluginDev/.obsidian/plugins/marked-transcript/`; `npm run dev` baut bei jeder Änderung automatisch, das Plugin „Hot Reload“ lädt es danach selbst neu.
- Node.js ≥ 18. Neue Obsidian-API-Versionen mit `npm update`.
- Regelmäßig auch auf dem Android-Tablet testen: Syncthing überträgt `main.js`, `manifest.json` und `styles.css` (Muster in `PluginDev/.stignore` um das neue Plugin ergänzen, auf dem Tablet ebenso). Auf Mobile gibt es kein Hot Reload: Plugin aus- und einschalten.
- Tests in Obsidian kann Claude nicht selbst ausführen: konkrete Testschritte (Desktop und Tablet) mit erwartetem Ergebnis nennen und auf Rückmeldung warten. Ungetestetes in `progress.md` als offen vermerken.
- Für Testdaten eine Beispieldatei im Test-Vault anlegen, die alle Fälle abdeckt (auch fehlerhafte).
<!-- shared:end -->

## Arbeitsweise

- **Zu Beginn jeder Sitzung `docs/progress.md` lesen**, um den aktuellen Stand zu kennen.
- **Am Ende jeder Sitzung `docs/progress.md` aktualisieren und kurz halten** (Überblick abhaken, nächste Schritte, offene Punkte, bekannte Probleme, Notizen zur Sitzung). Details erledigter Schritte und ältere Sitzungsnotizen (alles außer den letzten 2–3) wörtlich nach `docs/history.md` verschieben.
- **Nichts doppelt pflegen:** aktueller Stand nur in `docs/progress.md`, Verlauf nur in `docs/history.md` (nicht bei jedem Sitzungsbeginn lesen, bei Bedarf durchsuchen; offene Punkte nur in `progress.md`), Konzept und Entscheidungen nur in `docs/konzept.md`, Arbeitsregeln nur hier.
- Größere Funktionen erst im Konzept abstimmen, dann in nummerierte Teilschritte (z. B. 3a, 3b …) zerlegen.
- In kleinen Schritten arbeiten; nach jedem Schritt muss das Plugin bauen (`npm run build`), Linting und Tests bestehen (`npm run lint`, `npm test`) und in Obsidian laufen. Erst nach dem Test in Obsidian committen.
- Neue Konzeptentscheidungen in `docs/konzept.md` nachtragen.

## Referenzen

- API-Dokumentation: https://docs.obsidian.md
- Plugin-Richtlinien: https://docs.obsidian.md/Plugins/Releasing/Plugin+guidelines
