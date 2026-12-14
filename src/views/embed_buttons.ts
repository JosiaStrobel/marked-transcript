/** "Transcribe here" button on audio players embedded in notes (Live Preview and reading view). */

import { type App, getIcon, getLinkpath, MarkdownView, Notice, type Plugin, setIcon, setTooltip, type TFile } from 'obsidian';
import { embed_line } from '../embed_line';
import { t } from '../i18n';
import type { InsertTarget } from '../insert_target';
import { is_audio_extension } from '../voice_note_format';
import { LongPressLabels } from './long_press_labels';

/** Button icon; names differ between Obsidian versions, the first available one is used. */
const ICONS = ['captions', 'text-quote', 'file-text'];
const BUTTON_CLS = 'voice-notes-embed-button';
/** Source line of an embed in the reading view, set by the post processor. */
const LINE_ATTR = 'data-voice-notes-line';

/** Part of CodeMirror's EditorView used here (`editor.cm` is internal). */
interface CmView {
	posAtDOM(node: Node): number;
	state: { doc: { lineAt(pos: number): { number: number } } };
}

/** True for an embed whose `src` names an audio file. */
function is_audio_embed(embed: Element): boolean {
	const src = embed.getAttribute('src') ?? '';
	const ext = getLinkpath(src).split('.').pop() ?? '';
	return is_audio_extension(ext.toLowerCase());
}

/** Add buttons to audio embeds; `on_transcribe` gets the file and where its text goes. */
export function register_embed_buttons(
	plugin: Plugin,
	on_transcribe: (file: TFile, target: InsertTarget) => void,
): void {
	const { app } = plugin;

	// Reading view: remember each audio embed's source line (Live Preview asks CodeMirror instead).
	plugin.registerMarkdownPostProcessor((el, ctx) => {
		const embeds = Array.from(el.querySelectorAll('.internal-embed')).filter(is_audio_embed);
		if (embeds.length === 0) return;
		const info = ctx.getSectionInfo(el);
		if (!info) return;
		const lines = info.text.split('\n');
		const seen = new Map<string, number>();
		for (const embed of embeds) {
			const src = embed.getAttribute('src') ?? '';
			const n = seen.get(src) ?? 0;
			seen.set(src, n + 1);
			const line = embed_line(lines, src, n, info.lineStart, info.lineEnd);
			if (line !== null) embed.setAttribute(LINE_ATTR, String(line));
		}
	});

	const add_button = (embed: HTMLElement): void => {
		const button = embed.createEl('button', { cls: `clickable-icon ${BUTTON_CLS}` });
		setIcon(button, ICONS.find((id) => getIcon(id) !== null) ?? 'file-text');
		setTooltip(button, t('embed.transcribe'));
		const labels = new LongPressLabels(button, `.${BUTTON_CLS}`);
		// Keep Live Preview from moving the cursor into the embed.
		for (const type of ['pointerdown', 'mousedown'] as const) {
			button.addEventListener(type, (evt) => evt.stopPropagation());
		}
		button.addEventListener('click', (evt) => {
			evt.preventDefault();
			evt.stopPropagation();
			if (labels.consume_click()) return;
			const found = locate(app, embed);
			if (found) on_transcribe(found.file, found.target);
			else new Notice(t('notice.embed_not_found'));
		});
	};

	let frame: number | null = null;
	const scan = (): void => {
		frame = null;
		for (const embed of Array.from(app.workspace.containerEl.querySelectorAll<HTMLElement>('.internal-embed.media-embed'))) {
			if (embed.querySelector('audio') && !embed.querySelector(`.${BUTTON_CLS}`)) add_button(embed);
		}
	};
	const observer = new MutationObserver(() => {
		frame ??= window.requestAnimationFrame(scan);
	});
	app.workspace.onLayoutReady(() => {
		observer.observe(app.workspace.containerEl, { childList: true, subtree: true });
		scan();
	});
	plugin.register(() => {
		observer.disconnect();
		if (frame !== null) window.cancelAnimationFrame(frame);
		app.workspace.containerEl.querySelectorAll(`.${BUTTON_CLS}`).forEach((el) => el.remove());
	});
}

/** Audio file of an embed and the end of its line in the note that shows it; null if not found. */
function locate(app: App, embed: HTMLElement): { file: TFile; target: InsertTarget } | null {
	const view = app.workspace
		.getLeavesOfType('markdown')
		.map((leaf) => leaf.view)
		.find((v): v is MarkdownView => v instanceof MarkdownView && v.containerEl.contains(embed));
	const source = view?.file;
	const src = embed.getAttribute('src') ?? '';
	if (!view || !source || !src) return null;
	const file = app.metadataCache.getFirstLinkpathDest(getLinkpath(src), source.path);
	if (!file) return null;
	const lines = view.editor.getValue().split('\n');
	const line = embed_source_line(view, embed, lines, src);
	if (line === null) return null;
	const pos = { line, ch: (lines[line] ?? '').length };
	return { file, target: { file_path: source.path, pos, own_line: true } };
}

/** Line of the embed: from the post processor, from CodeMirror, else its first occurrence. */
function embed_source_line(view: MarkdownView, embed: HTMLElement, lines: string[], src: string): number | null {
	const holds = (line: number) => embed_line(lines, src, 0, line, line) !== null;
	const tagged = Number(embed.getAttribute(LINE_ATTR) ?? NaN);
	if (Number.isInteger(tagged) && holds(tagged)) return tagged;
	if (view.getMode() === 'source') {
		// `editor.cm` is internal; without it the first occurrence is used.
		const cm = (view.editor as { cm?: CmView }).cm;
		try {
			const line = cm ? cm.state.doc.lineAt(cm.posAtDOM(embed)).number - 1 : null;
			if (line !== null && holds(line)) return line;
		} catch (e) {
			console.error('voice-notes: embed position not found', e);
		}
	}
	return embed_line(lines, src, 0);
}
