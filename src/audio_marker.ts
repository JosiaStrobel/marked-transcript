/** Jump markers into audio files: links like `[[file.m4a#t=1:23|1:23]]` (pure, no Obsidian). */

import { is_audio_extension } from './voice_note_format';

/** Fragment key of a marker (Media Fragments: `#t=start[,end]`). */
const FRAGMENT = '#t=';

/** Seconds of "83", "83.5", "1:23" or "1:02:03"; null if the text is no valid time. */
export function parse_time(text: string): number | null {
	const parts = text.trim().split(':');
	if (parts.length > 3 || parts.some((p) => !/^\d+(\.\d+)?$/.test(p))) return null;
	const nums = parts.map(Number);
	// Only the last part may have a fraction, the others count whole minutes/hours.
	if (nums.slice(0, -1).some((n) => !Number.isInteger(n))) return null;
	if (nums.length > 1 && nums.slice(1).some((n) => n >= 60)) return null;
	return nums.reduce((sum, n) => sum * 60 + n, 0);
}

/** Whole seconds as "m:ss" or "h:mm:ss". */
export function format_time(seconds: number): string {
	const total = Math.max(0, Math.floor(seconds));
	const s = String(total % 60).padStart(2, '0');
	const m = Math.floor(total / 60) % 60;
	const h = Math.floor(total / 3600);
	return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** Subpath of a marker link for `seconds`, e.g. "#t=1:23". */
export function marker_subpath(seconds: number): string {
	return `${FRAGMENT}${format_time(seconds)}`;
}

/** Link path and start time of a marker link text such as "a.m4a#t=1:23"; null if none. */
export function parse_marker(linktext: string): { path: string; seconds: number } | null {
	let text = linktext;
	try {
		text = decodeURIComponent(linktext);
	} catch {
		// Not URL-encoded (a literal "%"), keep as is.
	}
	const at = text.lastIndexOf(FRAGMENT);
	if (at <= 0) return null;
	const path = text.slice(0, at);
	const ext = path.split('.').pop() ?? '';
	if (!path.includes('.') || !is_audio_extension(ext)) return null;
	const start = text.slice(at + FRAGMENT.length).split(',')[0] ?? '';
	const seconds = parse_time(start);
	return seconds === null ? null : { path, seconds };
}

/** Line that starts with a marker link (wikilink or markdown link), optionally as list item. */
const MARKER_LINE = /^\s*(?:[-*+]\s+)?(?:\[\[[^\]]*#t=|\[[^\]]*\]\([^)]*#t=)/;

/** True if the line starts with a marker link. */
export function is_marker_line(line: string): boolean {
	return MARKER_LINE.test(line);
}

/**
 * Line after which a new marker goes when it is added below the embed on line `embed`: after the
 * embed and the marker lines that already follow it, so markers stay in order.
 */
export function marker_anchor_line(lines: readonly string[], embed: number): number {
	let line = embed;
	while (line + 1 < lines.length && is_marker_line(lines[line + 1] ?? '')) line++;
	return line;
}
