import { describe, expect, it } from 'vitest';
import type { Segment } from './transcription/engine';
import { group_segments, marked_transcript, marks_to_links, strip_marks } from './transcript_marks';

/** Segments of `length_s` seconds each, one after another with `gap_s` pause. */
function speech(count: number, length_s: number, gap_s: number, from = 0): Segment[] {
	return Array.from({ length: count }, (_, i) => {
		const start = from + i * (length_s + gap_s);
		return { start, end: start + length_s, text: `s${i}` };
	});
}

const OPTS = { pause_s: 2, min_s: 20, max_s: 60 };

describe('group_segments', () => {
	it('ends a paragraph at a pause once it is long enough', () => {
		const segments = [...speech(5, 5, 0.5), { start: 30, end: 35, text: 'neu' }, { start: 35.5, end: 40, text: 'weiter' }];
		expect(group_segments(segments, OPTS)).toEqual([
			{ start: 0, text: 's0 s1 s2 s3 s4' },
			{ start: 30, text: 'neu weiter' },
		]);
	});

	it('keeps short paragraphs together despite pauses', () => {
		expect(group_segments(speech(3, 4, 3), OPTS)).toHaveLength(1);
	});

	it('splits continuous speech at max_s', () => {
		const starts = group_segments(speech(30, 5, 0), OPTS).map((p) => p.start);
		expect(starts).toEqual([0, 60, 120]);
	});

	it('handles missing ends and no segments', () => {
		expect(group_segments([{ start: 0, end: null, text: 'a' }, { start: 25, end: null, text: 'b' }], OPTS)).toEqual([
			{ start: 0, text: 'a' },
			{ start: 25, text: 'b' },
		]);
		expect(group_segments([], OPTS)).toEqual([]);
	});
});

describe('marked_transcript', () => {
	it('marks each paragraph', () => {
		expect(marked_transcript(speech(30, 5, 0), OPTS)?.split('\n\n').map((p) => p.slice(0, 7))).toEqual([
			'[0:00] ',
			'[1:00] ',
			'[2:00] ',
		]);
	});

	it('gives null for short recordings or a single paragraph', () => {
		expect(marked_transcript(speech(5, 5, 0), OPTS)).toBeNull();
		expect(marked_transcript([{ start: 0, end: 90, text: 'lang' }], OPTS)).toBeNull();
	});
});

describe('marks_to_links', () => {
	it('replaces marks at line starts only', () => {
		const text = '[0:00] Eins [2:00] bleibt\n\n[1:02:03] Zwei';
		expect(marks_to_links(text, (s) => `<${s}>`)).toBe('<0> Eins [2:00] bleibt\n\n<3723> Zwei');
	});
});

describe('strip_marks', () => {
	it('removes marks at line starts only', () => {
		expect(strip_marks('[0:00] Eins [2:00] bleibt\n\n[1:02:03] Zwei')).toBe('Eins [2:00] bleibt\n\nZwei');
	});
});
