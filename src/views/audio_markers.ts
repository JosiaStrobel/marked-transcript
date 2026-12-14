/** Jump markers in notes: tapping `[[file.m4a#t=1:23|1:23]]` seeks the embedded player; adding them. */

import { type Editor, getLinkpath, MarkdownView, Notice, type Plugin, type TFile, type Workspace } from 'obsidian';
import { format_time, marker_anchor_line, marker_subpath, parse_marker } from '../audio_marker';
import { t } from '../i18n';
import { type EmbedButton, locate_embed } from './embed_buttons';

const EMBEDS = '.internal-embed.media-embed';
const MARKER_CLS = 'voice-notes-marker';
/** How long to wait for a player to render after scrolling to it, in frames. */
const RENDER_WAIT_FRAMES = 30;

/** Markers: link handling, "Add jump marker" button and the "Insert audio marker" command. */
export class AudioMarkers {
	/** Element under the last pointer press: decides which player a marker belongs to. */
	private pressed: Element | null = null;
	/** Player that played last; target of the command. */
	private last_played: HTMLAudioElement | null = null;

	constructor(private readonly plugin: Plugin) {
		const opts = { capture: true };
		plugin.registerDomEvent(document, 'pointerdown', (evt) => {
			this.pressed = evt.target instanceof Element ? evt.target : null;
		}, opts);
		// `play` does not bubble, so listen while capturing.
		plugin.registerDomEvent(document, 'play', (evt) => {
			const audio = evt.target;
			if (audio instanceof HTMLAudioElement && audio.closest(EMBEDS)) this.last_played = audio;
		}, opts);
		plugin.register(() => {
			this.pressed = null;
			this.last_played = null;
		});

		// Reading view: style marker links.
		plugin.registerMarkdownPostProcessor((el) => {
			for (const a of Array.from(el.querySelectorAll('a.internal-link'))) {
				if (parse_marker(a.getAttribute('data-href') ?? '')) a.addClass(MARKER_CLS);
			}
		});

		this.patch_open_link();
		plugin.addCommand({
			id: 'insert-audio-marker',
			name: t('command.insert_marker'),
			editorCallback: (editor, ctx) => this.insert_at_cursor(editor, ctx.file),
		});
	}

	/** "Add jump marker" button on embedded players. */
	embed_button(): EmbedButton {
		return {
			icons: ['bookmark-plus', 'bookmark', 'map-pin'],
			tooltip: t('embed.add_marker'),
			run: (embed) => this.add_below_or_at_cursor(embed),
		};
	}

	/**
	 * Route marker links to the player. `openLinkText` serves Live Preview and the reading view
	 * alike; Ctrl/Cmd-click (new tab) still opens the file.
	 */
	private patch_open_link(): void {
		const ws: Workspace = this.plugin.app.workspace;
		// eslint-disable-next-line @typescript-eslint/unbound-method -- kept unbound to restore the same function; only called with `ws` as `this`
		const original = ws.openLinkText;
		let active = true;
		const patched: Workspace['openLinkText'] = (linktext, source_path, new_leaf, state) => {
			if (active && !new_leaf && this.jump(linktext, source_path)) return Promise.resolve();
			return original.call(ws, linktext, source_path, new_leaf, state);
		};
		ws.openLinkText = patched;
		this.plugin.register(() => {
			active = false;
			// Restore only if no other plugin patched on top of us (then `active` keeps us out).
			if (ws.openLinkText === patched) ws.openLinkText = original;
		});
	}

	/** Seek the player of a marker link; false if it is no marker or the audio is not embedded. */
	private jump(linktext: string, source_path: string): boolean {
		const marker = parse_marker(linktext);
		if (!marker) return false;
		const { app } = this.plugin;
		const file = app.metadataCache.getFirstLinkpathDest(getLinkpath(marker.path), source_path);
		const view = this.note_view(source_path);
		const note = view?.file;
		if (!file || !view || !note) return false;
		const audio = this.player_near(view, file);
		if (audio) {
			this.seek(audio, marker.seconds);
			return true;
		}
		// Not rendered (scrolled away): scroll to the embed, then wait for its player.
		const embed = app.metadataCache
			.getFileCache(note)
			?.embeds?.find((e) => app.metadataCache.getFirstLinkpathDest(getLinkpath(e.link), source_path) === file);
		if (!embed) return false;
		view.setEphemeralState({ line: embed.position.start.line });
		let frames = 0;
		const wait = (): void => {
			const found = this.player_near(view, file);
			if (found) this.seek(found, marker.seconds);
			else if (++frames < RENDER_WAIT_FRAMES) window.requestAnimationFrame(wait);
			else new Notice(t('notice.embed_not_found'));
		};
		window.requestAnimationFrame(wait);
		return true;
	}

	/** Note view showing `path`: the one that was just pressed, else the active one, else any. */
	private note_view(path: string): MarkdownView | null {
		const views = this.plugin.app.workspace
			.getLeavesOfType('markdown')
			.map((leaf) => leaf.view)
			.filter((v): v is MarkdownView => v instanceof MarkdownView && v.file?.path === path);
		const pressed = this.pressed;
		const active = this.plugin.app.workspace.getActiveViewOfType(MarkdownView);
		return (
			views.find((v) => pressed !== null && v.containerEl.contains(pressed)) ??
			views.find((v) => v === active) ??
			views[0] ??
			null
		);
	}

	/** Rendered player of `file` in `view`: the last one above the pressed marker, else the first. */
	private player_near(view: MarkdownView, file: TFile): HTMLAudioElement | null {
		const source = view.file?.path ?? '';
		const players = Array.from(view.containerEl.querySelectorAll<HTMLElement>(EMBEDS))
			.filter((embed) => {
				const src = embed.getAttribute('src') ?? '';
				return this.plugin.app.metadataCache.getFirstLinkpathDest(getLinkpath(src), source) === file;
			})
			.map((embed) => embed.querySelector('audio'))
			.filter((audio): audio is HTMLAudioElement => audio !== null);
		const pressed = this.pressed;
		const above =
			pressed && view.containerEl.contains(pressed)
				? players.filter((a) => a.compareDocumentPosition(pressed) & Node.DOCUMENT_POSITION_FOLLOWING)
				: [];
		return above[above.length - 1] ?? players[0] ?? null;
	}

	/** Start playing `audio` at `seconds` and scroll its player into view if it is outside. */
	private seek(audio: HTMLAudioElement, seconds: number): void {
		(audio.closest(EMBEDS) ?? audio).scrollIntoView({ block: 'nearest' });
		audio.currentTime = seconds;
		this.last_played = audio;
		audio.play().catch((e: unknown) => console.error('voice-notes: playback failed', e));
	}

	/** Marker link to `file` at the player's position, as seen from `source_path`. */
	private marker_link(file: TFile, source_path: string, seconds: number): string {
		const subpath = marker_subpath(seconds);
		return this.plugin.app.fileManager.generateMarkdownLink(file, source_path, subpath, format_time(seconds));
	}

	/** Button: at the cursor while the note's editor has the focus, else on a new line below the embed. */
	private add_below_or_at_cursor(embed: HTMLElement): void {
		const audio = embed.querySelector('audio');
		const place = locate_embed(this.plugin.app, embed);
		const source = place?.view.file;
		if (!audio || !place || !source) {
			new Notice(t('notice.embed_not_found'));
			return;
		}
		const link = this.marker_link(place.file, source.path, audio.currentTime);
		const editor = place.view.editor;
		if (place.view.getMode() === 'source' && editor.hasFocus()) {
			insert_at(editor, link);
			return;
		}
		const lines = editor.getValue().split('\n');
		const line = marker_anchor_line(lines, place.line);
		const text = `\n${link} `;
		const at = { line, ch: (lines[line] ?? '').length };
		editor.replaceRange(text, at);
		if (place.view.getMode() === 'source') {
			editor.setCursor({ line: line + 1, ch: text.length - 1 });
			editor.focus();
		}
	}

	/** Command: marker for the last played player (else the first one in this note) at the cursor. */
	private insert_at_cursor(editor: Editor, note: TFile | null): void {
		const view = this.plugin.app.workspace.getActiveViewOfType(MarkdownView);
		const audio = this.last_played?.isConnected
			? this.last_played
			: (view?.containerEl.querySelector<HTMLAudioElement>(`${EMBEDS} audio`) ?? null);
		const embed = audio?.closest<HTMLElement>(EMBEDS);
		const place = embed ? locate_embed(this.plugin.app, embed) : null;
		if (!audio || !place) {
			new Notice(t('notice.no_player'));
			return;
		}
		insert_at(editor, this.marker_link(place.file, note?.path ?? '', audio.currentTime));
	}
}

/** Replace the selection with `link` plus a space, with a space before it if the text needs one. */
function insert_at(editor: Editor, link: string): void {
	const cursor = editor.getCursor('from');
	const before = editor.getLine(cursor.line).slice(0, cursor.ch);
	const gap = before.length > 0 && !/\s$/.test(before) ? ' ' : '';
	editor.replaceSelection(`${gap}${link} `);
}
