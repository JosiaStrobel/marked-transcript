/** Jump markers in notes: tapping `[[file.m4a#t=1:23|1:23]]` jumps to the embedded player; adding them. */

import { type Editor, Notice, type Plugin, type TFile, type Workspace } from 'obsidian';
import { format_time, marker_anchor_line, marker_subpath } from '../audio_marker';
import { t } from '../i18n';
import { type EmbedButton, locate_embed } from './embed_buttons';
import { EMBEDS, type MarkerPlayback } from './marker_playback';

/** Markers: link handling, "Add jump marker" button and the "Insert audio marker" command. */
export class AudioMarkers {
	constructor(
		private readonly plugin: Plugin,
		private readonly playback: MarkerPlayback,
	) {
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
			if (active && !new_leaf && this.playback.play(linktext, source_path, true)) return Promise.resolve();
			return original.call(ws, linktext, source_path, new_leaf, state);
		};
		ws.openLinkText = patched;
		this.plugin.register(() => {
			active = false;
			// Restore only if no other plugin patched on top of us (then `active` keeps us out).
			if (ws.openLinkText === patched) ws.openLinkText = original;
		});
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
		const audio = this.playback.current_player();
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
