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
- **Bedienung per Touch und Stift** mitdenken: Hover-Funktionen brauchen immer eine Alternative per Tippen oder Gedrückthalten, Drag & Drop eine Alternative per Menü (Muster siehe unten).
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
## Erprobte Muster (aus MOC Tree, Ripe, Bible Annotating)

### Frontmatter schreiben

- **Kein `processFrontMatter` für Notizen, die dem Nutzer gehören.** Es schreibt das ganze Frontmatter neu, auch ohne Änderung (entfernt Kommentare, `007` → `7`, Flow-Listen → Block, `>` → `|`, Anführungszeichen und Einrückung vereinheitlicht).
- Stattdessen zeilenweise per `this.app.vault.process`: nur die betroffenen Zeilen ändern, Einrückung, Quoting und Zeilenenden übernehmen. Bei unsicheren Formen nicht schreiben, sondern überspringen und melden. Vorlage: `frontmatter_lines.ts` / `yaml_scalar.ts` aus MOC Tree (mit Tests) übernehmen statt neu schreiben.
- `processFrontMatter` nur für Dateien, die das Plugin vollständig selbst erzeugt und verwaltet.
- **Feld- und Wertnamen auf Englisch** (entschieden 2026-11-30, gilt für alle meine Plugins): Frontmatter-Felder, feste Werte und Namen von Code-Blöcken, die ein Plugin liest oder schreibt, englisch, kebab-case, ohne Umlaute. Allgemeine Wörter bekommen ein Präfix (`card-style` statt `style`). Als Werte die internen Namen aus dem Code, dann braucht es keine Übersetzungstabellen. Deutsch bleiben nur Inhalte (Namen, Titel) und Syntax im Notiztext, die zum deutschen Inhalt gehört (z. B. `b:Joh 3,16`).
- Vorhandene deutsche Felder werden pro Plugin **einmal ohne Übergangszeit** umgestellt: Zuordnung alt → neu im Konzept abstimmen, einmaliger Migrationsbefehl (zeilenweise, siehe oben), Umstellung an einem Termin gemeinsam mit dem Nutzer (`git diff` prüfen). Auf dem Tablet zuerst das Plugin aktualisieren, dann synchronisieren. Vorbild: bible-annotating, `docs/bibel-plugin-konzept.md`, Abschnitt „Frontmatter auf Englisch“; Code des Migrationsbefehls (allgemeine Logik plus Tabelle, mit Tests) dort im Commit `bdc1c46` (`src/data/english_migration.ts`, `src/commands/english_migration.ts`), danach entfernt.

### Touch, Stift, Tablet

- Standard-Geste: kurz tippen = Hauptaktion, gedrückt halten (0,4–0,5 s, kurze Vibration) = Menü oder Details; Rechtsklick und Hovern mit Maus zeigen dasselbe. Abbruch bei Bewegung > 10 px.
- Klicks per `addEventListener('click')` bzw. `registerDomEvent(…, 'click', …)`, nicht `onClickEvent` (reagiert auch auf Rechtsklick über `auxclick`).
- Wird nach Gedrückthalten neu gezeichnet, landen Androids nachfolgendes `click` und Long-Press-`contextmenu` auf dem Element, das jetzt dort liegt: `click` nur nach eigenem `pointerdown` werten, `contextmenu` kurz nach einem Touch-/Stift-Druck ignorieren.
- Menüpunkte, Schalter und Knöpfe, die nicht selbsterklärend sind, bekommen einen kurzen Tooltip: am PC per Hovern (`setTooltip`), am Tablet per Gedrückthalten (Label einblenden, der Klick nach dem Gedrückthalten löst nichts aus). Bei Obsidian-Menüs braucht das das interne `MenuItem.dom`/`Menu.dom` (mit Rückfall: ohne Tooltip). Fertig in `src/views/menu_tooltips.ts` (`item_tooltip`, `menu_tooltips`) und `src/views/long_press_labels.ts` (auch für reine Symbol-Knöpfe; im Preset enthalten, fehlen sie in einem älteren Plugin, von dort übernehmen); ungenutzte Dateien löschen. Menüs dafür mit `dom_menu()` erzeugen (siehe „Native interface“).
- Obsidians Hover-Popup zeigt mit Finger und Stift wenig: eigenes Feld unter dem Element, schließt beim Tippen daneben.
- Stift über `pointerType: 'pen'` bei `pointerdown` erkennen (Android-WebView liefert kein `touchType`). Während der Stift aufliegt Fingereingaben ignorieren (Handballen).
- Wisch- und Ziehgesten an Griffen oder Zeichenflächen nicht weiterreichen (sonst öffnet Obsidian die Seitenleisten); `touch-action: none` für Gleitgesten.
- Androids Zielkorrektur trifft gern das Nachbarelement: Trefferflächen großzügig, kleine Elemente nicht direkt nebeneinander.
- Alles mit Texteingabe (Dialoge, Eingabefelder in Panels oder Popups) auf Mobilgeräten **ganz oben statt mittig** anzeigen, damit die Bildschirmtastatur Platz hat und Feld und Bestätigen-Knopf sichtbar bleiben. Muster für Modals: Klasse an `this.containerEl`, dazu CSS `.is-mobile .modal-container.<klasse> { align-items: flex-start }` und für `.modal` `margin-top: calc(var(--safe-area-inset-top) + var(--size-4-4))`. Vorlage: `moc-tree-top-modal` in MOC Tree (`styles.css`).
- **Textfelder am Handy so hoch wie der Platz über der Tastatur** (statt fester Höhe, die nur zu einer Tastatur passt): Obsidian (Android, 1.15.1) verkleinert beim Öffnen der Tastatur weder `100dvh` noch `visualViewport`, sondern trägt die Tastaturhöhe in `--safe-area-inset-bottom` ein (intern, unter „Bekannte Probleme“ notieren). Fenster oben (siehe oben), Höhe `calc(min(var(--<plugin>-viewport-height, 100dvh), 100dvh - var(--safe-area-inset-bottom, 0px)) - var(--safe-area-inset-top) - var(--size-4-4))` als `height` und `max-height` (nur der obere Rand, unten kein Abstand, sonst bleibt eine Lücke über der Tastatur); `.modal` und `.modal-content` als Flex-Spalte (`min-height: 0`), übrige Zeilen `flex: 0 0 auto`, Textfeld `flex: 1 1 0`, `min-height: 0`, `resize: none`. Die Variable setzt ein `visualViewport`-`resize`-Listener für Plattformen, auf denen die Tastatur den Viewport verkleinert; `min()` verhindert doppeltes Abziehen. Cursor nach dem Schrumpfen ins Bild holen: `ResizeObserver` am Textfeld, liegt die Cursorzeile außerhalb, dorthin scrollen (Zeilenposition über eine gespiegelte Ebene oder ein verstecktes Spiegel-Element messen). Am Handy getestet 2026-12-14. Vorlage: `src/views/viewport_fit.ts`, `reveal_cursor` in `src/views/marked_text_area.ts` und `.is-phone .modal.marked-transcript-review` in `styles.css` aus marked-transcript (vormals voice-notes).
- **Bildschirmtastatur nur per Schalter** (für Textfelder, in denen man oft nur den Cursor setzt, z. B. Marker oder Auswahl): `inputmode="none"` am Textfeld unterdrückt die Tastatur, Cursor, Auswahl und Kontextmenü (Einfügen) funktionieren weiter, Hardware-Tastaturen auch. Schalter mit Tastatur-Symbol (`keyboard`, Akzentfarbe = an) nur bei `Platform.isMobile`: Attribut entfernen bzw. setzen, dann `blur()` und `focus()`, damit die Tastatur sofort auf- bzw. zugeht (Cursor bleibt). Startzustand als Einstellung (Standard aus), der Schalter gilt nur fürs offene Fenster; kein Speichern pro Gerät. Am Handy getestet 2026-12-14. Vorlage: `src/views/keyboard_toggle.ts` und `add_edit_tools` in `src/views/review_modal.ts` aus marked-transcript (vormals voice-notes), Einstellung `keyboardOnTap`.
- Zahlen mit −/+ statt nur Tippen; lange Ansichten unten mit Platz zum Weiterscrollen.
- **Navigationsleiste am Handy:** Obsidian legt am Handy unten eine schwebende Leiste über den Inhalt. Im Editor (z. B. Tagesnotiz) verschwindet sie beim Scrollen nach unten und kommt beim Scrollen nach oben wieder; in eigenen Ansichten (`ItemView`, z. B. Übersichten) ist sie dauerhaft da. Alles unten am Rand (Knopfleisten, letzte Einträge) wird sonst verdeckt – am Handy von Anfang an mitdenken und testen. Lösung, bevorzugt: Knöpfe als runde, schwebende Knöpfe an die Seiten legen (Container mit `pointer-events: none`, nur die Knöpfe `auto`, damit der Text dazwischen erreichbar bleibt). Sonst: Leiste fest über die Navigationsleiste legen, immer im selben Abstand (auch wenn die Navigationsleiste im Editor ausgeblendet ist, sonst springt sie). Abstand nur für `.is-phone:is(.is-floating-nav, .auto-full-screen)`, immer als `var(--phone-buttons-bottom, calc(var(--navbar-bottom-offset) + var(--navbar-height) + var(--size-4-2)))` (interne Variablen und Klassen, Stand 1.15.1, unter „Bekannte Probleme“ notieren). Der Nutzer verwendet dauerhaft das CSS-Snippet `phone-navbar-no-search-new-tab.css` (Vorlage in `PluginDev/.obsidian/snippets/`): Es blendet Suche und „+“ der Navigationsleiste aus (Knöpfe `.mobile-navbar-action-<back|forward|quick-switcher|new-tab|tabs|menu>`), die Leiste wird schmaler, und es setzt `--phone-buttons-bottom`, damit runde Knöpfe links und rechts in ihrer Zeile liegen statt darüber. Eigene schwebende Knöpfe daher nur an die Seiten, nicht unten in die Mitte. Bei Leisten unten im Editor (CodeMirror-Panel) kein `margin-bottom` am Panel: Das reserviert einen Streifen, unter dem kein Text erscheint, auch wenn die Navigationsleiste ausgeblendet ist. Schwebende Knöpfe stattdessen mit `position: fixed` wie die Navigationsleiste am Bildschirm ausrichten (`bottom` mit dem Abstand oben): Das Panel endet am Handy schon über der Navigationsleiste, ein `bottom` relativ zum Panel zählt den Abstand doppelt. Obsidian gibt dem unteren Panel-Container (`.cm-panels-bottom`) `margin-bottom: var(--safe-area-inset-bottom)`; am Android-Handy enthält dieser Wert bei offener Tastatur die Tastaturhöhe, der Editor schrumpft dann doppelt und scrollt den Cursor beim Tippen aus dem Bild (nur in Notizen mit unterem Panel): am eigenen Panel-Container `margin-bottom: 0` setzen, mit einem Selektor, der Obsidians `.markdown-source-view.mod-cm6 .cm-panels.cm-panels-bottom` schlägt (`.is-phone .markdown-source-view.mod-cm6 .cm-panels.cm-panels-bottom.<klasse>`; ein kürzerer verlor mit 1.16.2, der Editor schrumpfte auf einen Streifen; am Handy getestet 2026-12-25). Panel-Container nie per `display: none` ausblenden (CodeMirror misst daran den Scroll-Rand und hält den ganzen Editor für verdeckt), nur den Inhalt. Bei `position: sticky` zählt das `padding-bottom` des Scroll-Containers mit: Abstand nur einmal setzen, sonst sitzt die Leiste doppelt so hoch; keine `min-height` über 100 % am Scroll-Container (schneidet unten ab). Unten Platz zum Weiterscrollen, am Handy etwa eine halbe Seite mehr. Vorlage: journal-prayer (`styles.css`, `is-floating`: Tagebuch-Leiste und „Due“-Detail).
- **„Native interface“** (ab Obsidian 1.16, „Settings → Interface“, Standard an; Android nur am Handy, nicht am Tablet; Stand 1.16.2, Lösung am Handy getestet 2026-12-25): Das System zeichnet Navigationsleiste, Kopfleisten-Knöpfe, Menüs und reine Text-Hinweise über die Seite, CSS und DOM-Zugriffe wirken dort nicht. Erkennbar an der internen Klasse `has-native-chrome` am `body`.
  - Menüs mit Tooltips, Symbolfarben, Stapeln oder Wiederöffnen mit `dom_menu()` aus `src/views/menu_tooltips.ts` erzeugen (`new Menu().setUseNativeMenu(false)`, öffentliche API); einfache Menüs dürfen nativ bleiben.
  - **Ausnahme Seitenleiste am Handy:** Sie ist dort eine eigene Web-View (interne Klasse `is-sidebar-web-view` am `body`). Ein DOM-Menü klappt die Seitenleiste zu und erscheint über der letzten Notiz. `dom_menu()` lässt das Menü dort deshalb nativ (`in_sidebar_web_view()`): ohne Tooltips und Farben, nicht stapelbar, Untermenüs nicht per Code zu öffnen. Statt zu stapeln erst nach dem Schließen neu öffnen, statt eines Untermenüs dessen Einträge als flaches Menü zeigen. Vorlage: `show_entry_menu` in `src/tree_menu.ts` aus MOC Tree, am Handy getestet 2026-12-25.
  - Untermenüs übernehmen `setUseNativeMenu(false)` nicht vom Hauptmenü: nach dem Anzeigen für jedes `MenuItem.submenu` (intern) setzen, sonst öffnen sie nativ (`dom_submenus`). Ein Untermenü am Handy per Code (wieder) öffnen: `MenuItem.handleEvent(new MouseEvent('click'))` statt `openSubmenu`, weil Menüs dort als Sheet erscheinen. Vorlage: `src/menu_submenus.ts` aus MOC Tree, am Handy getestet 2026-12-25.
  - Schwebende Knöpfe über die native Leiste legen, nicht in ihre Zeile (sie liegt am Handy links, „+“ rechts, und verdeckt sie): `body.is-phone.has-native-chrome { --phone-buttons-bottom: calc(var(--navbar-bottom-offset) + var(--navbar-height) + var(--size-4-2)); }` überstimmt auch das Snippet. Vorlage: journal-prayer (`styles.css`).
  - Am Handy mit ein- und ausgeschaltetem Native interface testen, auch in der Seitenleiste.
- Drag & Drop nur am Desktop. Unter Wayland liefern Drag-Events keine Tastenzustände: Modifier beim `pointerdown` merken.

### Textsuche

- **Satzzeichen als Wortgrenze:** Text und Suchwörter falten (Groß-/Kleinschreibung, Akzente), dann jede Folge aus Nicht-Buchstaben/-Ziffern zu einem Leerzeichen, mit Abbildung auf die Originalpositionen (für Hervorhebung und Sprung). So findet `"herr mein gott"` auch „Herr, mein Gott“, Wortgruppen gelten über Zeilenumbrüche.
- **Kurze Wörter** (bis 3 Buchstaben) nur als ganzes Wort (`du` nicht in „durch“), längere auch als Wortteil.
- **Nähe-Regel** bei Freitext (Notizen, Tagebuch; nicht nötig, wo ein Treffer ohnehin kurz ist, z. B. ein Vers): Die Suchwörter müssen nah beieinander stehen (Anfänge höchstens 12 Wörter auseinander, fest, keine Einstellung); nur wenn kein Dokument das erfüllt, gelten Treffer mit den Wörtern irgendwo (Rückfall). Im echten Vault fiel „Gott sei du mein Gott“ damit von 388 auf etwa 5 Notizen. Fundstelle (Ausschnitt mit Markierung) an der nahen Stelle.
- **Sprung zur Fundstelle:** Klick auf den Treffer oder den Ausschnitt öffnet die Notiz dort. Position aus dem aufbereiteten Suchtext auf Zeile/Spalte der Rohdatei zurückrechnen (Frontmatter, zusammengefasste Leerräume, CRLF), dann `openFile(file, { eState: { line } })`, im Editor `setSelection` und `scrollIntoView(…, true)`, im Lesemodus `previewMode.applyScroll(line)`. Am Handy kein `editor.focus()` (öffnet die Tastatur; die Auswahl ist auch ohne Fokus sichtbar). Ausschnitt: kein Sprung, wenn darin Text markiert ist. Am PC und Handy getestet 2026-12-22.
- Vorlage aus MOC Tree (mit Tests): `src/text_search.ts` (`word_fold`, `term_positions`, `near_window`, `text_snippet`, `text_hit_span`), `src/text_hit.ts` (Rückrechnung auf die Rohdatei), `src/open_text_hit.ts`; `fold`/`fold_indexed` aus `src/search_query.ts`.

### Obsidian-Eigenheiten

- Symbolnamen unterscheiden sich zwischen Obsidian-Versionen: Kandidatenliste mit `getIcon()` prüfen und das erste vorhandene nehmen.
- Schwere Arbeit (Index aufbauen, Dateien scannen) erst nach `workspace.onLayoutReady`; Reaktionen auf `metadataCache`-/Vault-Events entprellen (300 ms – 3 s).
- Große Daten stückweise laden und cachen, nie alles auf einmal (Speicher auf dem Tablet).
- Live Preview über ein CodeMirror-ViewPlugin; `@codemirror/*` nur als devDependency, Versionen an die von `obsidian` angleichen.
- Menüs, die offen bleiben (Schalter umschalten, Auswahl-Zeile „Bezeichnung: Wert“, Tippen öffnet die Optionen darüber): Obsidian schließt ein `Menu` bei jedem Eintrag-Klick, `setSubmenu` ist intern. Muster: im `onClick` das Menü sofort neu öffnen, Zustand dabei neu lesen (Menü über eine `build()`-Funktion statt Momentaufnahme). Auswahl-Zeile: Hauptmenü sofort neu öffnen, Auswahlmenü per `setTimeout` darüber an der Zeile; `mousedown`/`click` im Auswahlmenü per `stopPropagation` vom Fenster fernhalten (sonst schließt das Hauptmenü als „Klick außerhalb“); in `onHide` altes Hauptmenü schließen und neu öffnen, im selben Schritt (kein Flackern). Schwäche: braucht das interne `Menu.dom`; fehlt es, flackert es nur kurz. Hilfsfunktionen fertig in `src/views/menu_tooltips.ts` (`keep_menus_below`, im Preset enthalten); Beispiel: `open_card_menu` / `add_choice_item` in bible-annotating, `src/views/reader_header.ts`.
- Untermenüs, Faustregel: Einträge nur gruppieren (Klick führt eine Aktion aus, danach ist das Menü fertig) → Obsidians internes `Menu.setSectionSubmenu(section, { title, icon })`, mit Rückfall auf ein flaches Menü (Vorlage: `src/file_actions.ts` in MOC Tree). Werte einstellen, Menü soll offen bleiben (Auswahl-Zeilen, Schalter) → eigenes Muster oben (`add_choice_item`); Obsidians Untermenü schließt beim Klick das ganze Menü und öffnet per Hovern statt Tippen. Ausnahme für einzelne wiederholte Aktionen im Untermenü (z. B. „Move up“/„Move down“): im `onClick` das ganze Menü neu aufbauen (Zustand neu lesen) und nach `showAtMouseEvent` das Untermenü per `open_submenu(menu, titel)` wieder öffnen (interne `Menu.items`, `MenuItem.submenu`/`titleEl`, `MenuItem.openSubmenu` bzw. `Menu.openSubmenu`; Rückfall: nur Hauptmenü). Die Zeile, zu der das Menü gehört, solange markieren (Klasse per Positionsschlüssel, übersteht Neuzeichnen; Zähler, damit das Schließen des alten Menüs das neue nicht entmarkiert; `menu.onHide`). Am PC und Tablet getestet. Vorlage: `src/menu_submenus.ts`, `show_entry_menu` in `src/tree_menu.ts`, `mark_menu_row` in `src/tree_entries.ts` aus MOC Tree.
- **`file-menu` selbst auslösen** (`workspace.trigger('file-menu', …)`): Ab 1.16 ergänzt Obsidian dabei selbst Open, Rename, Move und Delete (am Handy auch den Dateinamen als Titel). Eigene gleiche Einträge weglassen oder die von Obsidian ausblenden, erkannt an Abschnitt und Symbol (Titel sind sprachabhängig), nicht am Symbol allein (sonst verschwinden Einträge anderer Plugins). Für Ordner das eigene Rename behalten, bei `link-context-menu` kommt kein Delete. Vorlage: `src/file_item_kind.ts` (mit Tests) und `collect_file_menu_items` in `src/file_actions.ts` aus MOC Tree.
- **Teilen und Dateien öffnen am Handy** (Android, Obsidian 1.15.1, getestet 2026-12-09): `navigator.share`/`navigator.canShare` fehlen (auch am Linux-Desktop), und Obsidians Capacitor hat kein `Share`-Plugin (vorhanden u. a. App, Browser, Clipboard, Filesystem). Dateien lassen sich daher nicht über das Teilen-Menü von Android schicken. Was funktioniert: Text per `window.open('https://wa.me/?text=' + encodeURIComponent(text))` (öffnet WhatsApp, Kontakt dort wählen), `navigator.clipboard.writeText`, das interne `app.openWithDefaultApp(path)` (öffnet die Datei in der Standard-App, von dort teilbar; auch Desktop) und `adapter.getFullPath(path)`. Das interne `app.showInFolder(path)` gibt es auf Android, es tut dort aber nichts: nur bei `Platform.isDesktopApp` anbieten. Für Dateimanager am Handy den Dateinamen kopieren statt des Pfads (sie suchen nur nach Namen). `navigator.share` trotzdem per Feature-Abfrage anbieten (für andere Plattformen). Vorlage: `src/prayer/impression_share.ts` in journal-prayer.
- Interne, undokumentierte APIs nur mit Rückfall verwenden und unter „Bekannte Probleme“ in `progress.md` notieren (nach Obsidian-Updates prüfen).

### Zusammenspiel mit meinen anderen Plugins und KI

- Kopplung an andere eigene Plugins nur über Frontmatter-Konventionen (z. B. `title` und `aliases` für MOC Tree) oder deren kleine versionierte API (`MocTreeApi`), optional: ohne das andere Plugin muss alles funktionieren.
- Speichert das Plugin Daten in Notizen, eine Formatbeschreibung für KI-Werkzeuge nach `.ai-context/<plugin-id>/format.md` schreiben (Ordner als Einstellung `aiFolder`, Standard `.ai-context`, wird nie indexiert). Statische Beschreibung statt berechnetem Stand; nur schreiben, wenn sich der Inhalt gegenüber der Datei auf dem Gerät ändert (Git-Sync über mehrere Geräte), feste Sortierung, klein halten.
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
