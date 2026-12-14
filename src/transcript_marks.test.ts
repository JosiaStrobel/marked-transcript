import { describe, expect, it } from 'vitest';
import type { TextMark } from './text_marks';
import type { Segment } from './transcription/engine';
import {
	all_boundary_points,
	apply_splits,
	BOUNDARY,
	extract_boundaries,
	insert_mark,
	mark_position,
	marks_to_links,
	remove_marks,
	snap_boundary,
	split_options,
	split_points,
	strip_marks,
	time_at,
	timed_transcript,
} from './transcript_marks';

/** Segments of `length_s` seconds each, one after another with `gap_s` pause; text without sentence end. */
function speech(count: number, length_s: number, gap_s: number, from = 0): Segment[] {
	return Array.from({ length: count }, (_, i) => {
		const start = from + i * (length_s + gap_s);
		return { start, end: start + length_s, text: `s${i}` };
	});
}

const OPTS = { pause_s: 2, min_s: 20, max_s: 60 };

/** Review text with boundary marks, as the window gets it. */
function review(segments: Segment[]): { text: string; marks: TextMark[] } {
	const timed = timed_transcript(segments);
	return extract_boundaries(timed.text, [], timed.times);
}

/** Times where `split_points` starts paragraphs. */
function split_times(segments: Segment[]): number[] {
	const { text, marks } = review(segments);
	return split_points(text, marks, OPTS).map((p) => p.seconds);
}

describe('timed_transcript', () => {
	it('puts a boundary before each segment and keeps the times', () => {
		const timed = timed_transcript([{ start: 0, end: null, text: ' a ' }, { start: 4, end: 6, text: 'b' }]);
		expect(timed.text).toBe(`${BOUNDARY}a ${BOUNDARY}b`);
		expect(timed.times).toEqual([{ seconds: 0, until: 4 }, { seconds: 4, until: 6 }]);
	});
});

describe('split_points', () => {
	it('splits at a pause once the paragraph is long enough, with a mark at the start', () => {
		expect(split_times([...speech(5, 5, 0.5), { start: 30, end: 35, text: 'neu' }])).toEqual([0, 30]);
	});

	it('splits after a sentence end once long enough (no gaps, like Whisper)', () => {
		const segments = speech(12, 5, 0).map((s, i) => (i === 1 || i === 5 ? { ...s, text: `${s.text}.` } : s));
		expect(split_times(segments)).toEqual([0, 30]);
		expect(split_times([{ start: 0, end: 25, text: 'Er sagte: „Ja.“' }, { start: 25, end: 30, text: 'b' }])).toEqual([0, 25]);
	});

	it('keeps short text together and splits continuous speech at max_s', () => {
		expect(split_times(speech(3, 4, 3))).toEqual([]);
		expect(split_times(speech(30, 5, 0))).toEqual([0, 60, 120]);
	});

	it('counts existing marks as paragraph starts, so splitting twice changes nothing', () => {
		const { text, marks } = review(speech(30, 5, 0));
		const once = apply_splits(text, marks, split_points(text, marks, OPTS));
		expect(once.text.split('\n\n').map((p) => p.slice(0, 7))).toEqual(['[0:00] ', '[1:00] ', '[2:00] ']);
		expect(split_points(once.text, once.marks, OPTS)).toEqual([]);
	});

	it('measures from a mark set by hand', () => {
		const { text, marks } = review(speech(30, 5, 0));
		// Mark by hand at 0:40 (segment 8): the next split comes 60 s later, at 1:40.
		const at = marks.filter((m) => m.kind === 'boundary')[8]?.start ?? 0;
		const hand = insert_mark(text, at, 40);
		const shifted = apply_splits(text, marks, []).marks.map((m) =>
			m.start >= at ? { ...m, start: m.start + hand.text.length - text.length, end: m.end + hand.text.length - text.length } : m,
		);
		expect(split_points(hand.text, shifted, OPTS).map((p) => p.seconds)).toEqual([0, 100]);
	});
});

describe('extract_boundaries', () => {
	it('turns placeholders into boundary marks and moves the other marks', () => {
		const text = `${BOUNDARY}Hallo ${BOUNDARY}Welt`;
		const word: TextMark = { start: 8, end: 12, kind: 'replaced', from: 'Weld' };
		const times = [{ seconds: 0, until: 2 }, { seconds: 2, until: 4 }];
		expect(extract_boundaries(text, [word], times)).toEqual({
			text: 'Hallo Welt',
			marks: [
				{ start: 0, end: 0, kind: 'boundary', from: '', seconds: 0, until: 2 },
				{ start: 6, end: 6, kind: 'boundary', from: '', seconds: 2, until: 4 },
				{ start: 6, end: 10, kind: 'replaced', from: 'Weld' },
			],
		});
	});

	it('leaves text without placeholders alone', () => {
		expect(extract_boundaries('abc', [], [])).toEqual({ text: 'abc', marks: [] });
	});
});

describe('marks by hand', () => {
	// "aaaa bbbb": segments at 0 s (0–10 s) and 10 s (10–20 s).
	const marks: TextMark[] = [
		{ start: 0, end: 0, kind: 'boundary', from: '', seconds: 0, until: 10 },
		{ start: 5, end: 5, kind: 'boundary', from: '', seconds: 10, until: 20 },
	];

	it('snaps to a nearby boundary, else to the next or current word start', () => {
		const text = 'Erster Satz. Zweiter Satz geht weiter';
		const bound: TextMark[] = [{ start: 13, end: 13, kind: 'boundary', from: '', seconds: 5, until: 9 }];
		// Cursor right after "Satz." (before the space) or on the dot: the boundary.
		expect(mark_position(text, bound, 12)).toBe(13);
		expect(mark_position(text, bound, 11)).toBe(13);
		expect(mark_position(text, bound, 15)).toBe(13);
		// Far from it: inside a word its start, at a word end the next word.
		expect(mark_position(text, bound, 23)).toBe(21);
		expect(mark_position(text, bound, 25)).toBe(26);
		expect(mark_position(text, [], 2)).toBe(0);
		expect(mark_position(text, [], 6)).toBe(7);
		expect(snap_boundary(bound, 16)).toBe(13);
		expect(snap_boundary(bound, 17)).toBeNull();
		expect(snap_boundary([], 13)).toBeNull();
	});

	it('estimates the time within a segment, a bit early but not before its start', () => {
		expect(time_at(marks, 9, 5)).toBe(10);
		expect(time_at(marks, 9, 7)).toBe(14);
		expect(time_at(marks, 9, 0)).toBe(0);
		expect(time_at([], 9, 3)).toBeNull();
	});

	it('inserts a new paragraph with the mark', () => {
		expect(insert_mark('aaaa bbbb', 5, 10)).toEqual({ text: 'aaaa\n\n[0:10] bbbb', cursor: 13 });
		expect(insert_mark('aaaa\nbbbb', 5, 10).text).toBe('aaaa\n\n[0:10] bbbb');
		expect(insert_mark('bbbb', 0, 0)).toEqual({ text: '[0:00] bbbb', cursor: 7 });
	});
});

describe('marks_to_links', () => {
	it('replaces marks at line starts and inline, not inside other text', () => {
		const text = '[0:00] Eins [2:00] auch\n\n[1:02:03] Zwei x[0:05] [0:7]';
		expect(marks_to_links(text, (s) => `<${s}>`)).toBe('<0> Eins <120> auch\n\n<3723> Zwei x[0:05] [0:7]');
	});
});

describe('strip_marks', () => {
	it('removes marks with the space after them', () => {
		expect(strip_marks('[0:00] Eins [2:00] auch\n\n[1:02:03] Zwei')).toBe('Eins auch\n\nZwei');
	});
});

describe('inline marks', () => {
	it('inserts a mark inline with spaces around it', () => {
		expect(insert_mark('aaaa bbbb', 5, 10, false)).toEqual({ text: 'aaaa [0:10] bbbb', cursor: 12 });
		expect(insert_mark('bbbb', 0, 0, false).text).toBe('[0:00] bbbb');
		expect(insert_mark('aaaa\nbbbb', 5, 10, false).text).toBe('aaaa\n[0:10] bbbb');
	});

	it('splits inline, counts inline marks and removes them again', () => {
		const { text, marks } = review(speech(30, 5, 0));
		const split = apply_splits(text, marks, split_points(text, marks, OPTS), false);
		expect(split.text).not.toContain('\n');
		expect(split.text.match(/\[\d+:\d{2}\]/g)).toEqual(['[0:00]', '[1:00]', '[2:00]']);
		expect(split_points(split.text, split.marks, OPTS)).toEqual([]);
		const back = remove_marks(split.text, split.marks);
		expect(back).toEqual({ text, marks });
	});
});

describe('all_boundary_points', () => {
	it('takes every boundary without a mark', () => {
		const { text, marks } = review(speech(4, 5, 0));
		expect(all_boundary_points(text, marks).map((p) => p.seconds)).toEqual([0, 5, 10, 15]);
		const once = apply_splits(text, marks, all_boundary_points(text, marks));
		expect(all_boundary_points(once.text, once.marks)).toEqual([]);
	});
});

describe('remove_marks', () => {
	it('removes marks and joins the paragraphs they started', () => {
		const { text, marks } = review(speech(30, 5, 0));
		const split = apply_splits(text, marks, split_points(text, marks, OPTS));
		const back = remove_marks(split.text, split.marks);
		expect(back.text).toBe(text);
		expect(back.marks).toEqual(marks);
	});

	it('keeps line breaks that were there and text without marks', () => {
		expect(remove_marks('Eins\n[0:10] Zwei', []).text).toBe('Eins\nZwei');
		expect(remove_marks('ohne x[0:10] Marke', []).text).toBe('ohne x[0:10] Marke');
	});
});

describe('split_options', () => {
	it('allows paragraphs up to 1.5 times the length', () => {
		expect(split_options(60)).toEqual({ pause_s: 2, min_s: 60, max_s: 90 });
	});
});
