/** Buttons next to audio players embedded in notes (Live Preview and reading view). */

import { type App, getIcon, getLinkpath, MarkdownView, type Plugin, setIcon, setTooltip, type TFile } from 'obsidian';
import { embed_line } from '../embed_line';
import { is_audio_extension } from '../voice_note_format';
import { LongPressLabels } from './long_press_labels';

const BUTTON_CLS = 'marked-transcript-embed-button';
/** Set on embeds that got buttons (lays out player and buttons in a row). */
const EMBED_CLS = 'marked-transcript-embed-row';
/** Source line of an embed in the reading view, set by the post processor. */
const LINE_ATTR = 'data-marked-transcript-line';

/** One button shown next to every embedded audio player. */
export interface EmbedButton {
	/** Icon candidates; names differ between Obsidian versions, the first available one is used. */
	icons: readonly string[];
	tooltip: string;
	run(embed: HTMLElement): void;
}

/** Note view showing an embed, the embedded audio file and the embed's source line. */
export interface EmbedPlace {
	view: MarkdownView;
	file: TFile;
	line: number;
}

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

/** Add `buttons` (in this order) to all audio embeds, now and whenever new ones appear. */
export function register_embed_buttons(plugin: Plugin, buttons: readonly EmbedButton[]): void {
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

	const add_button = (embed: HTMLElement, def: EmbedButton): void => {
		const button = embed.createEl('button', { cls: `clickable-icon ${BUTTON_CLS}` });
		setIcon(button, def.icons.find((id) => getIcon(id) !== null) ?? def.icons[0] ?? 'circle');
		setTooltip(button, def.tooltip);
		const labels = new LongPressLabels(button, `.${BUTTON_CLS}`);
		// Keep Live Preview from moving the cursor into the embed; keep the editor's focus.
		button.addEventListener('pointerdown', (evt) => evt.stopPropagation());
		button.addEventListener('mousedown', (evt) => {
			evt.stopPropagation();
			evt.preventDefault();
		});
		button.addEventListener('click', (evt) => {
			evt.preventDefault();
			evt.stopPropagation();
			if (!labels.consume_click()) def.run(embed);
		});
	};

	let frame: number | null = null;
	const scan = (): void => {
		frame = null;
		for (const embed of Array.from(app.workspace.containerEl.querySelectorAll<HTMLElement>('.internal-embed.media-embed'))) {
			if (!embed.querySelector('audio') || embed.querySelector(`.${BUTTON_CLS}`)) continue;
			embed.addClass(EMBED_CLS);
			for (const def of buttons) add_button(embed, def);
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
		app.workspace.containerEl.querySelectorAll(`.${EMBED_CLS}`).forEach((el) => el.removeClass(EMBED_CLS));
	});
}

/** Note view, audio file and source line of an embed; null if not found. */
export function locate_embed(app: App, embed: HTMLElement): EmbedPlace | null {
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
	return line === null ? null : { view, file, line };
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
			console.error('marked-transcript: embed position not found', e);
		}
	}
	return embed_line(lines, src, 0);
}
