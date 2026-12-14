/** Audio folder by the folder of the note a recording belongs to (pure, no Obsidian). */

/** One rule: recordings for notes in `note_folder` (or below) go to `audio_folder`. */
export interface AudioFolderRule {
	note_folder: string;
	audio_folder: string;
}

/** Trim a folder path and strip surrounding slashes; "" for non-strings or "/". */
export function clean_rule_folder(value: unknown): string {
	return typeof value === 'string' ? value.trim().replace(/^\/+|\/+$/g, '') : '';
}

/**
 * Validate stored rules. Rows with empty fields are kept (they are being edited in the settings)
 * but never match.
 */
export function parse_rules(raw: unknown): AudioFolderRule[] {
	if (!Array.isArray(raw)) return [];
	return raw
		.filter((r): r is Record<string, unknown> => typeof r === 'object' && r !== null && !Array.isArray(r))
		.map((r) => ({
			note_folder: clean_rule_folder(r.note_folder),
			audio_folder: clean_rule_folder(r.audio_folder),
		}));
}

/** True if `path` is `folder` itself or lies below it. */
function in_folder(path: string, folder: string): boolean {
	return path === folder || path.startsWith(`${folder}/`);
}

/**
 * Audio folder for a recording that belongs to `note_path`: the rule with the longest matching
 * note folder wins; without a note or a match the default folder.
 */
export function audio_folder_for(
	rules: readonly AudioFolderRule[],
	fallback: string,
	note_path: string | null,
): string {
	if (!note_path) return fallback;
	let best: AudioFolderRule | null = null;
	for (const rule of rules) {
		if (!rule.note_folder || !rule.audio_folder || !in_folder(note_path, rule.note_folder)) continue;
		if (!best || rule.note_folder.length > best.note_folder.length) best = rule;
	}
	return best?.audio_folder ?? fallback;
}
