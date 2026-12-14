/*
 * Marked ranges in the text field: what the replacement list changed or deleted, with what was
 * heard, list terms the model wrote itself, and segment boundaries of a timed transcript. They follow edits of the text and disappear once
 * the marked text itself is edited. No Obsidian dependency.
 */

/**
 * replaced: word written by a rule; deleted: place of deleted words (the space there, or empty);
 * term: list term the model wrote itself; boundary: start of a timed segment (empty).
 */
export type MarkKind = 'replaced' | 'deleted' | 'term' | 'boundary';

/** Range [start, end) of the text with its kind and the heard text (empty for terms, boundaries). */
export interface TextMark {
	start: number;
	end: number;
	kind: MarkKind;
	from: string;
	/** Boundaries only: start of the segment and where it ends, in seconds of the recording. */
	seconds?: number;
	until?: number | null;
}

/** Move marks by `delta` characters (transcript appended after existing text). */
export function offset_marks(marks: readonly TextMark[], delta: number): TextMark[] {
	return marks.map((m) => ({ ...m, start: m.start + delta, end: m.end + delta }));
}

/**
 * Carry marks over an edit from `before` to `after`: the edit is the part between the common
 * prefix and suffix. Marks before it stay, marks after it move, marks it touches are dropped.
 */
export function shift_marks(before: string, after: string, marks: readonly TextMark[]): TextMark[] {
	if (before === after || marks.length === 0) return [...marks];
	const max = Math.min(before.length, after.length);
	let prefix = 0;
	while (prefix < max && before[prefix] === after[prefix]) prefix++;
	let suffix = 0;
	while (
		suffix < max - prefix &&
		before[before.length - 1 - suffix] === after[after.length - 1 - suffix]
	)
		suffix++;
	const edit_end = before.length - suffix;
	const delta = after.length - before.length;
	const out: TextMark[] = [];
	for (const m of marks) {
		if (m.end <= prefix) out.push(m);
		else if (m.start >= edit_end) out.push({ ...m, start: m.start + delta, end: m.end + delta });
	}
	return out;
}

/**
 * Mark containing the position (cursor right after a word counts as in it), or null. Word marks
 * win over a segment boundary at the same place.
 */
export function mark_at(marks: readonly TextMark[], pos: number): TextMark | null {
	const hits = marks.filter((m) => m.start <= pos && pos <= m.end);
	return hits.find((m) => m.kind !== 'boundary') ?? hits[0] ?? null;
}
