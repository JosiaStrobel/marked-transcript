/**
 * Timed transcripts (pure): segment boundaries in the review text, paragraphs with "[m:ss]" marks
 * (split automatically or set by hand), and turning the marks into links.
 */

import { format_time, parse_time } from './audio_marker';
import { shift_marks, type TextMark } from './text_marks';
import type { Segment } from './transcription/engine';

/** Placeholder at each segment start; survives the replacement list, removed before display. */
export const BOUNDARY = '\uE003';

/** Limits for splitting into paragraphs, in seconds. */
export interface SplitOptions {
	/** After `min_s`, a pause this long or a sentence end ends the paragraph. */
	pause_s: number;
	min_s: number;
	/** A paragraph ends at the next segment after this length, in any case. */
	max_s: number;
}

/** Paragraph lengths offered for splitting, in seconds; the first default is `SPLIT_DEFAULT_S`. */
export const SPLIT_CHOICES_S = [30, 60, 120, 300] as const;
export const SPLIT_DEFAULT_S = 60;

/** Split limits for paragraphs of about `min_s`: at most 1.5 times as long. */
export function split_options(min_s: number): SplitOptions {
	return { pause_s: 2, min_s, max_s: min_s * 1.5 };
}

export const SPLIT_DEFAULTS: SplitOptions = split_options(SPLIT_DEFAULT_S);
/** A marker set by hand starts this much earlier than estimated, in seconds. */
export const MARK_LEAD_S = 1;

/** Text ends a sentence (closing quotes or brackets may follow). */
const SENTENCE_END = /[.!?…]["'»«“”‘’)\]]*$/;

/** Start of a segment and where it ends (its end, else the next start), in seconds. */
export interface SegmentTime {
	seconds: number;
	until: number | null;
}

/** Transcript with a `BOUNDARY` before each segment and the times of these boundaries, in order. */
export interface TimedText {
	text: string;
	times: SegmentTime[];
}

/** Transcript text from segments, a `BOUNDARY` before each one, and their times. */
export function timed_transcript(segments: readonly Segment[]): TimedText {
	const text = segments.map((s) => BOUNDARY + s.text.trim()).join(' ');
	const times = segments.map((s, i) => ({ seconds: s.start, until: s.end ?? segments[i + 1]?.start ?? null }));
	return { text, times };
}

/**
 * Remove the `BOUNDARY` characters: their places become empty "boundary" marks with the times
 * (in order); the other marks move with the text. Marks come back sorted.
 */
export function extract_boundaries(
	text: string,
	marks: readonly TextMark[],
	times: readonly SegmentTime[],
): { text: string; marks: TextMark[] } {
	// removed_before[i]: boundaries in text[0, i).
	const removed_before: number[] = [0];
	const out: TextMark[] = [];
	let clean = '';
	for (const ch of text) {
		const removed = removed_before[removed_before.length - 1] ?? 0;
		if (ch === BOUNDARY) {
			const time = times[removed];
			if (time) out.push({ start: clean.length, end: clean.length, kind: 'boundary', from: '', ...time });
			removed_before.push(removed + 1);
			continue;
		}
		clean += ch;
		for (let k = 0; k < ch.length; k++) removed_before.push(removed);
	}
	const at = (i: number) => i - (removed_before[Math.min(i, removed_before.length - 1)] ?? 0);
	for (const m of marks) out.push({ ...m, start: at(m.start), end: at(m.end) });
	out.sort((a, b) => a.start - b.start || a.end - b.end);
	return { text: clean, marks: out };
}

/** A segment boundary this close to the cursor is taken instead, in characters. */
export const SNAP_CHARS = 3;

/** True for whitespace or outside the text. */
function is_space(ch: string | undefined): boolean {
	return ch === undefined || /\s/.test(ch);
}

/** Position of the segment boundary nearest to `pos` within `SNAP_CHARS`, else null. */
export function snap_boundary(marks: readonly TextMark[], pos: number): number | null {
	let best: number | null = null;
	for (const m of marks) {
		if (m.kind !== 'boundary' || Math.abs(m.start - pos) > SNAP_CHARS) continue;
		if (best === null || Math.abs(m.start - pos) < Math.abs(best - pos)) best = m.start;
	}
	return best;
}

/**
 * Where a mark set at the cursor goes: the nearest segment boundary within `SNAP_CHARS`; else at a
 * word end or between words the start of the next word; inside a word its start.
 */
export function mark_position(text: string, marks: readonly TextMark[], cursor: number): number {
	const pos = Math.max(0, Math.min(cursor, text.length));
	const best = snap_boundary(marks, pos);
	if (best !== null) return best;
	let p = pos;
	if (is_space(text[p])) {
		while (p < text.length && is_space(text[p])) p++;
		return p;
	}
	while (p > 0 && !is_space(text[p - 1])) p--;
	return p;
}

/**
 * Recording time at text position `pos`: estimated within its segment by the share of its text,
 * `MARK_LEAD_S` earlier but not before the segment start. Null without boundaries.
 */
export function time_at(marks: readonly TextMark[], text_length: number, pos: number): number | null {
	const bounds = marks.filter((m) => m.kind === 'boundary' && m.seconds !== undefined);
	if (bounds.length === 0) return null;
	let i = bounds.findLastIndex((b) => b.start <= pos);
	if (i < 0) i = 0;
	const b = bounds[i];
	if (!b || b.seconds === undefined) return null;
	const next = bounds[i + 1];
	const chars = (next?.start ?? text_length) - b.start;
	const share = chars > 0 ? Math.min(Math.max((pos - b.start) / chars, 0), 1) : 0;
	const until = b.until ?? next?.seconds ?? b.seconds;
	return Math.max(b.seconds, b.seconds + share * (until - b.seconds) - MARK_LEAD_S);
}

/**
 * Insert "[m:ss] " at `pos`, spaces around it dropped: as start of a new paragraph, or inline with
 * a space before it. Returns text and cursor behind the mark.
 */
export function insert_mark(
	text: string,
	pos: number,
	seconds: number,
	paragraph = true,
): { text: string; cursor: number } {
	const before = text.slice(0, pos).replace(/[ \t]+$/, '');
	const after = text.slice(pos).replace(/^[ \t]+/, '');
	let sep = before === '' || /\n$/.test(before) ? '' : ' ';
	if (paragraph) sep = before === '' || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
	const head = `${before}${sep}[${format_time(seconds)}] `;
	return { text: head + after, cursor: head.length };
}

/** A time mark "[1:23]" or "[1:02:03]" with whitespace or text start/end around it. */
const MARK = /(?<!\S)\[(\d+:\d{2}(?::\d{2})?)\](?!\S)/g;

/** Where a new paragraph (or inline mark) goes: text position (a boundary) and its time. */
export interface SplitPoint {
	pos: number;
	seconds: number;
}

/** Positions of the time marks. */
function mark_positions(text: string): number[] {
	return Array.from(text.matchAll(MARK), (m) => m.index);
}

/**
 * Where to split the text: at the first boundary after a sentence end or a pause once the
 * paragraph is `min_s` long, at the latest after `max_s`. Existing marks start a paragraph; without
 * one before the first boundary it gets one too, if anything is split at all.
 */
export function split_points(text: string, marks: readonly TextMark[], opts: SplitOptions = SPLIT_DEFAULTS): SplitPoint[] {
	const bounds = marks.filter((m) => m.kind === 'boundary' && m.seconds !== undefined);
	const existing = mark_positions(text);
	const points: SplitPoint[] = [];
	let start: number | null = null;
	let prev: TextMark | null = null;
	for (const b of bounds) {
		const seconds = b.seconds ?? 0;
		const after = prev?.start ?? -1;
		if (start === null || !prev || existing.some((e) => e > after && e <= b.start)) {
			start = seconds;
		} else {
			const length = seconds - start;
			const pause = seconds - (prev.until ?? prev.seconds ?? seconds);
			const sentence_end = SENTENCE_END.test(text.slice(prev.start, b.start).trim());
			if (length >= opts.max_s || (length >= opts.min_s && (pause >= opts.pause_s || sentence_end))) {
				points.push({ pos: b.start, seconds });
				start = seconds;
			}
		}
		prev = b;
	}
	const first = bounds[0];
	if (points.length > 0 && first && !existing.some((e) => e <= first.start)) {
		points.unshift({ pos: first.start, seconds: first.seconds ?? 0 });
	}
	return points;
}

/** Every boundary that has no mark yet (a mark between it and the boundary before counts). */
export function all_boundary_points(text: string, marks: readonly TextMark[]): SplitPoint[] {
	const existing = mark_positions(text);
	const points: SplitPoint[] = [];
	let after = -1;
	for (const b of marks) {
		if (b.kind !== 'boundary' || b.seconds === undefined) continue;
		const from = after;
		if (!existing.some((e) => e > from && e <= b.start)) points.push({ pos: b.start, seconds: b.seconds });
		after = b.start;
	}
	return points;
}

/** Insert a mark at each split point (new paragraph or inline); marks move with the text. */
export function apply_splits(
	text: string,
	marks: readonly TextMark[],
	points: readonly SplitPoint[],
	paragraph = true,
): { text: string; marks: TextMark[] } {
	let out = { text, marks: [...marks] };
	// From the end, so the earlier positions stay valid.
	for (const point of [...points].sort((a, b) => b.pos - a.pos)) {
		const next = insert_mark(out.text, point.pos, point.seconds, paragraph);
		out = { text: next.text, marks: shift_marks(out.text, next.text, out.marks) };
	}
	return out;
}

/** A time mark with the blank line before it (paragraph mark) and one space after it. */
const MARK_WITH_BREAK = /(?:\n\n)?(?<!\S)\[\d+:\d{2}(?::\d{2})?\](?!\S) ?/g;

/**
 * Remove all time marks: paragraphs they started (as `insert_mark` made them) are joined with a
 * space again, inline marks just go. Marks of the text field move with the text.
 */
export function remove_marks(text: string, marks: readonly TextMark[]): { text: string; marks: TextMark[] } {
	const hits = Array.from(text.matchAll(MARK_WITH_BREAK), (m) => ({ at: m.index, length: m[0].length }));
	let out = { text, marks: [...marks] };
	for (const hit of hits.reverse()) {
		const before = out.text.slice(0, hit.at);
		const after = out.text.slice(hit.at + hit.length);
		const joint = before === '' || after === '' || /\s$/.test(before) ? '' : ' ';
		const next = before + joint + after;
		out = { text: next, marks: shift_marks(out.text, next, out.marks) };
	}
	return out;
}

/** Remove the time marks (and one space after them), e.g. when no audio is saved. */
export function strip_marks(text: string): string {
	return text.replace(/(?<!\S)\[\d+:\d{2}(?::\d{2})?\](?!\S) ?/g, '');
}

/** Replace the time marks with `link(seconds)` (e.g. a jump marker link). */
export function marks_to_links(text: string, link: (seconds: number) => string): string {
	return text.replace(MARK, (mark, time: string) => {
		const seconds = parse_time(time);
		return seconds === null ? mark : link(seconds);
	});
}
