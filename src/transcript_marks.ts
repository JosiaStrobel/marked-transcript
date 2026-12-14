/** Paragraphs with time marks for a timed transcript, and turning the marks into links (pure). */

import { format_time, parse_time } from './audio_marker';
import type { Segment } from './transcription/engine';

/** A paragraph of the transcript and where it starts in the recording, in seconds. */
export interface Paragraph {
	start: number;
	text: string;
}

/** Limits for grouping segments into paragraphs, in seconds. */
export interface GroupOptions {
	/** A pause at least this long ends a paragraph once it is `min_s` long. */
	pause_s: number;
	min_s: number;
	/** A paragraph ends at the next segment after this length, pause or not. */
	max_s: number;
}

export const GROUP_DEFAULTS: GroupOptions = { pause_s: 2, min_s: 20, max_s: 60 };
/** Recordings shorter than this get no marks, in seconds. */
export const MIN_MARKED_S = 60;

/** Group time-ordered segments into paragraphs at speech pauses, at most `max_s` long. */
export function group_segments(segments: readonly Segment[], opts: GroupOptions = GROUP_DEFAULTS): Paragraph[] {
	const paragraphs: Paragraph[] = [];
	let current: { start: number; texts: string[] } | null = null;
	let prev_end: number | null = null;
	for (const seg of segments) {
		const pause = prev_end === null ? 0 : seg.start - prev_end;
		const length = current ? seg.start - current.start : 0;
		const ends = current && (length >= opts.max_s || (length >= opts.min_s && pause >= opts.pause_s));
		if (!current || ends) {
			if (current) paragraphs.push({ start: current.start, text: current.texts.join(' ') });
			current = { start: seg.start, texts: [] };
		}
		current.texts.push(seg.text.trim());
		prev_end = seg.end ?? seg.start;
	}
	if (current) paragraphs.push({ start: current.start, text: current.texts.join(' ') });
	return paragraphs;
}

/** Length of the timed part of a recording: end (else start) of the last segment, in seconds. */
function timed_length(segments: readonly Segment[]): number {
	return segments.reduce((max, s) => Math.max(max, s.end ?? s.start), 0);
}

/**
 * Transcript text with a mark such as "[1:23] " at the start of each paragraph, paragraphs separated
 * by blank lines. Null if the recording is too short or has only one paragraph: then the plain text
 * is used.
 */
export function marked_transcript(segments: readonly Segment[], opts: GroupOptions = GROUP_DEFAULTS): string | null {
	if (timed_length(segments) < MIN_MARKED_S) return null;
	const paragraphs = group_segments(segments, opts);
	if (paragraphs.length < 2) return null;
	return paragraphs.map((p) => `[${format_time(p.start)}] ${p.text}`).join('\n\n');
}

/** A time mark at the start of a line: "[1:23]" or "[1:02:03]". */
const LINE_MARK = /^\[(\d+:\d{2}(?::\d{2})?)\]/gm;

/** Remove the time marks (and one space after them) at line starts, e.g. when no audio is saved. */
export function strip_marks(text: string): string {
	return text.replace(/^\[\d+:\d{2}(?::\d{2})?\] ?/gm, '');
}

/** Replace the time marks at line starts with `link(seconds)` (e.g. a jump marker link). */
export function marks_to_links(text: string, link: (seconds: number) => string): string {
	return text.replace(LINE_MARK, (mark, time: string) => {
		const seconds = parse_time(time);
		return seconds === null ? mark : link(seconds);
	});
}
