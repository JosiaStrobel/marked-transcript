import { type App, normalizePath } from 'obsidian';
import {
	apply_replacements,
	compile_replacements,
	parse_replacement_list,
	type ReplacementResult,
} from './replacements';

/** Post-processing of a raw transcript before it enters the review window. */
export type TranscriptPostprocess = (raw: string) => Promise<ReplacementResult>;

/**
 * Post-processing with the replacement note at `path`. The note is read on every call, so edits
 * apply to the next transcription; a missing or unreadable note means no replacements.
 */
export function replacement_postprocess(app: App, path: string): TranscriptPostprocess {
	return async (raw) => {
		const file = app.vault.getFileByPath(normalizePath(path));
		if (!file) return { text: raw, count: 0 };
		try {
			const list = parse_replacement_list(await app.vault.cachedRead(file));
			return apply_replacements(raw, compile_replacements(list.rules));
		} catch (e) {
			console.error('voice-notes: reading the replacement list failed', e);
			return { text: raw, count: 0 };
		}
	};
}
