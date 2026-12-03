import { type App, normalizePath } from 'obsidian';
import {
	apply_replacements,
	compile_replacements,
	parse_replacement_list,
	type ReplacementList,
	type ReplacementResult,
} from './replacements';

/** Post-processing of a raw transcript before it enters the review window. */
export type TranscriptPostprocess = (raw: string) => Promise<ReplacementResult>;

/** Loads the vocabulary terms sent along with a transcription. */
export type TermsLoader = () => Promise<string[]>;

const EMPTY: ReplacementList = { rules: [], terms: [] };

/**
 * Read the replacement note at `path`. Read on every call, so edits apply to the next
 * transcription; a missing or unreadable note means an empty list.
 */
async function read_list(app: App, path: string): Promise<ReplacementList> {
	const file = app.vault.getFileByPath(normalizePath(path));
	if (!file) return EMPTY;
	try {
		return parse_replacement_list(await app.vault.cachedRead(file));
	} catch (e) {
		console.error('voice-notes: reading the replacement list failed', e);
		return EMPTY;
	}
}

/** Post-processing with the replacement note at `path`. */
export function replacement_postprocess(app: App, path: string): TranscriptPostprocess {
	return async (raw) => {
		const list = await read_list(app, path);
		return apply_replacements(raw, compile_replacements(list.rules));
	};
}

/** Terms of the replacement note at `path`; none if sending terms is switched off. */
export function terms_loader(app: App, path: string, enabled: boolean): TermsLoader {
	return async () => (enabled ? (await read_list(app, path)).terms : []);
}
