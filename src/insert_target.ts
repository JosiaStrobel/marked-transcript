import { type App, type EditorPosition, MarkdownView, normalizePath, Notice, type TFile } from 'obsidian';
import { t } from './i18n';
import { format_time, marker_subpath } from './audio_marker';
import { marks_to_links, strip_marks } from './transcript_marks';
import { append_dump_entry, build_insert_text, file_timestamp } from './voice_note_format';

/** Where the review window puts the text: remembered cursor, new note or thought dump. */
export type InsertDest = 'cursor' | 'new-note' | 'dump';

/** Note and cursor position that were active when the recording started. */
export interface InsertTarget {
	file_path: string;
	pos: EditorPosition;
	/** Put the text on a new line after `pos` (below an embed). */
	own_line?: boolean;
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
async function insert_text(app: App, target: InsertTarget | null, text: string): Promise<TFile> {
	const file = target ? app.vault.getFileByPath(target.file_path) : null;
	if (target && file) {
		let view = find_view(app, file);
		if (!view) {
			const leaf = app.workspace.getLeaf(false);
			await leaf.openFile(file);
			view = leaf.view instanceof MarkdownView ? leaf.view : null;
		}
		if (view) {
			insert_in_view(app, view, target.pos, target.own_line ? `\n${text}` : text);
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

/** Embed for an audio file linked from `source_path`, following the user's link settings. */
function audio_embed(app: App, audio: TFile, source_path: string): string {
	const link = app.fileManager.generateMarkdownLink(audio, source_path);
	return link.startsWith('!') ? link : `!${link}`;
}

/** Jump marker link to `audio` at `seconds`, as seen from `source_path` (user's link settings). */
export function marker_link(app: App, audio: TFile, source_path: string, seconds: number): string {
	return app.fileManager.generateMarkdownLink(audio, source_path, marker_subpath(seconds), format_time(seconds));
}

/** Turn "[m:ss]" marks at line starts into jump markers into `audio`; without audio drop them. */
export function resolve_marks(app: App, text: string, audio: TFile | null, source_path: string): string {
	return audio ? marks_to_links(text, (s) => marker_link(app, audio, source_path, s)) : strip_marks(text);
}

/** Create a note with `content`, including missing parent folders. */
export async function create_with_folder(app: App, path: string, content: string): Promise<TFile> {
	const slash = path.lastIndexOf('/');
	const folder = slash > 0 ? path.slice(0, slash) : '';
	if (folder && !app.vault.getFolderByPath(folder)) await app.vault.createFolder(folder);
	return app.vault.create(path, content);
}

/** Thought dump note and the callout type of its entries. */
export interface DumpNote {
	path: string;
	callout: string;
}

/** Append a timestamped callout to the thought dump note (created if missing); it is not opened. */
async function append_to_dump(app: App, dump: DumpNote, text: string): Promise<void> {
	const now = new Date();
	const add = (data: string) => append_dump_entry(data, now, text, dump.callout);
	const file = app.vault.getFileByPath(dump.path);
	if (file) await app.vault.process(file, add);
	else await create_with_folder(app, dump.path, add(''));
	new Notice(t('notice.dump_added'));
}

/**
 * Put the reviewed text and the optional audio embed where `dest` says: at the remembered cursor,
 * into a new note or at the end of the thought dump note. Time marks become jump markers into
 * `saved` (the saved audio, linked or not).
 */
export async function deliver_text(
	app: App,
	dest: InsertDest,
	target: InsertTarget | null,
	dump_note: DumpNote,
	text: string,
	audio: TFile | null,
	saved: TFile | null,
): Promise<void> {
	const dump = { ...dump_note, path: normalizePath(dump_note.path) };
	const cursor = dest === 'cursor' ? target : null;
	const source = dest === 'dump' ? dump.path : (cursor?.file_path ?? '');
	const body = resolve_marks(app, text, saved, source);
	const content = build_insert_text(body, audio ? audio_embed(app, audio, source) : null);
	if (dest === 'dump') await append_to_dump(app, dump, content);
	else await insert_text(app, cursor, content);
}
