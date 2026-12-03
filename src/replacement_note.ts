import { type App, normalizePath } from 'obsidian';
import { append_lines, format_list_line } from './list_suggestions';
import {
	apply_replacements,
	compile_replacements,
	parse_replacement_list,
	type ReplacementList,
	type ReplacementResult,
	type ReplacementRule,
} from './replacements';

const EMPTY: ReplacementList = { rules: [], terms: [] };

/**
 * The note with the replacement list. Read on every use, so edits apply to the next
 * transcription; a missing or unreadable note means an empty list.
 */
export class ReplacementNote {
	readonly path: string;

	constructor(
		private readonly app: App,
		path: string,
	) {
		this.path = normalizePath(path);
	}

	/** Rules and terms of the note. */
	async read(): Promise<ReplacementList> {
		const file = this.app.vault.getFileByPath(this.path);
		if (!file) return EMPTY;
		try {
			return parse_replacement_list(await this.app.vault.cachedRead(file));
		} catch (e) {
			console.error('voice-notes: reading the replacement list failed', e);
			return EMPTY;
		}
	}

	/** Apply the list to a raw transcript. */
	async postprocess(raw: string): Promise<ReplacementResult> {
		const list = await this.read();
		return apply_replacements(raw, compile_replacements(list.rules));
	}

	/** Append rules as list lines at the end of the note; creates note and folder if missing. */
	async append(rules: readonly ReplacementRule[]): Promise<void> {
		const lines = rules.map(format_list_line);
		const file = this.app.vault.getFileByPath(this.path);
		if (file) {
			await this.app.vault.process(file, (data) => append_lines(data, lines));
			return;
		}
		const slash = this.path.lastIndexOf('/');
		const folder = slash > 0 ? this.path.slice(0, slash) : '';
		if (folder && !this.app.vault.getFolderByPath(folder)) {
			await this.app.vault.createFolder(folder);
		}
		await this.app.vault.create(this.path, append_lines('', lines));
	}
}
