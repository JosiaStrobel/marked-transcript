import { type App, type EditorPosition, MarkdownView, normalizePath, type TFile } from 'obsidian';
import { t } from './i18n';
import { file_timestamp } from './voice_note_format';

/** Note and cursor position that were active when the recording started. */
export interface InsertTarget {
	file_path: string;
	pos: EditorPosition;
}

/**
 * Remember the active note and cursor; null if no note is open in an editor. Falls back to the most
 * recent note tab, e.g. while the file explorer has the focus.
 */
export function capture_target(app: App): InsertTarget | null {
	const recent = app.workspace.getMostRecentLeaf()?.view;
	const view =
		app.workspace.getActiveViewOfType(MarkdownView) ??
		(recent instanceof MarkdownView ? recent : null);
	const file = view?.file;
	if (!view || !file) return null;
	return { file_path: file.path, pos: view.editor.getCursor('head') };
}

/** Open markdown view showing the file, if any. */
function find_view(app: App, file: TFile): MarkdownView | null {
	for (const leaf of app.workspace.getLeavesOfType('markdown')) {
		if (leaf.view instanceof MarkdownView && leaf.view.file === file) return leaf.view;
	}
	return null;
}

/** Insert `text` into `view` at `pos` (clamped to the document) and move the cursor behind it. */
function insert_in_view(app: App, view: MarkdownView, pos: EditorPosition, text: string): void {
	const editor = view.editor;
	const line = Math.min(Math.max(pos.line, 0), editor.lastLine());
	const ch = Math.min(Math.max(pos.ch, 0), editor.getLine(line).length);
	const at = { line, ch };
	editor.replaceRange(text, at);
	editor.setCursor(editor.offsetToPos(editor.posToOffset(at) + text.length));
	app.workspace.setActiveLeaf(view.leaf, { focus: true });
}

/**
 * Insert text at the remembered position. If the note is no longer open it is reopened;
 * if there is no target (or the note is gone) a new note is created. Pass null to force a new note.
 * Returns the note that received the text.
 */
export async function insert_text(app: App, target: InsertTarget | null, text: string): Promise<TFile> {
	const file = target ? app.vault.getFileByPath(target.file_path) : null;
	if (target && file) {
		let view = find_view(app, file);
		if (!view) {
			const leaf = app.workspace.getLeaf(false);
			await leaf.openFile(file);
			view = leaf.view instanceof MarkdownView ? leaf.view : null;
		}
		if (view) {
			insert_in_view(app, view, target.pos, text);
			return file;
		}
	}
	return create_note(app, text);
}

/** Create a new note with `text` in the default folder for new notes and open it. */
async function create_note(app: App, text: string): Promise<TFile> {
	const parent = app.fileManager.getNewFileParent('');
	const base = `${t('note.new_name')} ${file_timestamp(new Date())}`;
	let path = normalizePath(`${parent.path}/${base}.md`);
	for (let i = 2; app.vault.getAbstractFileByPath(path); i++) {
		path = normalizePath(`${parent.path}/${base} ${i}.md`);
	}
	const file = await app.vault.create(path, text);
	await app.workspace.getLeaf(false).openFile(file);
	return file;
}

/** Embed for an audio file, following the user's link format settings. */
export function audio_embed(app: App, audio: TFile, source: InsertTarget | null): string {
	const link = app.fileManager.generateMarkdownLink(audio, source?.file_path ?? '');
	return link.startsWith('!') ? link : `!${link}`;
}
