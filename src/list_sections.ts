/*
 * Sections of the replacement list note: rules under a heading "replace-only" are applied but
 * their terms are not sent to the provider. Also places new list lines into the right section.
 * No Obsidian dependency.
 */
import { append_lines } from './list_suggestions';

/** Heading text of the sections whose terms are not sent (case-insensitive). */
export const REPLACE_ONLY = 'replace-only';

/** ATX heading: level and text (closing hashes removed). */
const HEADING_RE = /^ {0,3}(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/;
const FENCE_RE = /^\s*(```|~~~)/;

/** One body line of the note (not frontmatter, not inside a code block). */
export interface BodyLine {
	/** Line index in the note. */
	index: number;
	text: string;
	/** Heading level 1–6, or 0 for no heading. */
	level: number;
	/** Inside a replace-only section (the heading itself included). */
	replace_only: boolean;
}

/** Split note content into lines, keeping the line ending style. */
function split_lines(content: string): { lines: string[]; eol: string } {
	const eol = content.includes('\r\n') ? '\r\n' : '\n';
	return { lines: content.split(/\r?\n/), eol };
}

/** Body lines with heading level and section flag. */
export function scan_lines(lines: readonly string[]): BodyLine[] {
	let start = 0;
	if (lines[0]?.trim() === '---') {
		const end = lines.findIndex((line, i) => i > 0 && line.trim() === '---');
		if (end > 0) start = end + 1;
	}
	const out: BodyLine[] = [];
	let in_fence = false;
	// Level of the open replace-only heading, 0 if outside.
	let section_level = 0;
	for (let index = start; index < lines.length; index++) {
		const text = lines[index] ?? '';
		if (FENCE_RE.test(text)) {
			in_fence = !in_fence;
			continue;
		}
		if (in_fence) continue;
		const heading = HEADING_RE.exec(text);
		const level = heading?.[1]?.length ?? 0;
		if (level > 0) {
			if (section_level > 0 && level <= section_level) section_level = 0;
			if (section_level === 0 && heading?.[2]?.trim().toLowerCase() === REPLACE_ONLY) {
				section_level = level;
			}
		}
		out.push({ index, text, level, replace_only: section_level > 0 });
	}
	return out;
}

/** Index of the last item matching `test`, or -1 (Array.findLastIndex needs ES2023). */
function last_index<T>(items: readonly T[], test: (item: T) => boolean): number {
	for (let i = items.length - 1; i >= 0; i--) if (test(items[i] as T)) return i;
	return -1;
}

/** Index of the last non-blank line in [from, to), or from - 1 if all are blank. */
function last_filled(lines: readonly string[], from: number, to: number): number {
	let i = to - 1;
	while (i >= from && !lines[i]?.trim()) i--;
	return i;
}

/** Index of the heading that opens the replace-only section holding body line `at`. */
function section_heading(body: readonly BodyLine[], at: number): number {
	let i = at;
	while (i > 0 && !(body[i]?.level && body[i]?.replace_only)) i--;
	return body[i]?.index ?? 0;
}

/**
 * Add list lines whose terms are sent: at the end of the note, unless the end lies in a
 * replace-only section; then before that section's heading, separated by a blank line.
 */
export function insert_sent_lines(content: string, new_lines: readonly string[]): string {
	if (new_lines.length === 0) return content;
	const { lines, eol } = split_lines(content);
	const body = scan_lines(lines);
	const end = last_filled(lines, 0, lines.length);
	const last = last_index(body, (line) => line.index <= end);
	if (end < 0 || last < 0 || !body[last]?.replace_only) return append_lines(content, new_lines);
	const heading = section_heading(body, last);
	const at = last_filled(lines, 0, heading) + 1;
	const gap = at === heading ? [''] : [];
	lines.splice(at, 0, ...new_lines, ...gap);
	return lines.join(eol);
}

/**
 * Add list lines whose terms are not sent: at the end of the last replace-only section; without
 * one, a heading "## replace-only" is added at the end of the note.
 */
export function insert_replace_only_lines(content: string, new_lines: readonly string[]): string {
	if (new_lines.length === 0) return content;
	const { lines, eol } = split_lines(content);
	const body = scan_lines(lines);
	const last = last_index(body, (line) => line.replace_only);
	if (last < 0) {
		const filled = content.trim() !== '';
		return append_lines(content, [...(filled ? [''] : []), `## ${REPLACE_ONLY}`, ...new_lines]);
	}
	const heading = section_heading(body, last);
	const section_end = (body[last]?.index ?? heading) + 1;
	const at = last_filled(lines, heading, section_end) + 1;
	lines.splice(at, 0, ...new_lines);
	return lines.join(eol);
}
