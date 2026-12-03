import { describe, expect, it } from 'vitest';
import { mark_at, offset_marks, shift_marks, type TextMark } from './text_marks';

/** One mark on "Ripe" in "ein Ripe Test". */
const RIPE: TextMark = { start: 4, end: 8, kind: 'replaced', from: 'ripe' };

describe('shift_marks', () => {
	it('keeps marks before an edit', () => {
		expect(shift_marks('ein Ripe Test', 'ein Ripe Tests', [RIPE])).toEqual([RIPE]);
	});

	it('keeps a mark when typing right after it', () => {
		expect(shift_marks('ein Ripe Test', 'ein Ripe, Test', [RIPE])).toEqual([RIPE]);
	});

	it('moves marks after an edit', () => {
		expect(shift_marks('ein Ripe Test', 'Das ist ein Ripe Test', [RIPE])).toEqual([
			{ start: 12, end: 16, kind: 'replaced', from: 'ripe' },
		]);
		expect(shift_marks('ein Ripe Test', 'n Ripe Test', [RIPE])).toEqual([
			{ start: 2, end: 6, kind: 'replaced', from: 'ripe' },
		]);
	});

	it('drops a mark whose word is edited', () => {
		expect(shift_marks('ein Ripe Test', 'ein Rippe Test', [RIPE])).toEqual([]);
		expect(shift_marks('ein Ripe Test', 'ein  Test', [RIPE])).toEqual([]);
		expect(shift_marks('ein Ripe Test', '', [RIPE])).toEqual([]);
	});
});

describe('offset_marks and mark_at', () => {
	it('moves all marks', () => {
		expect(offset_marks([RIPE], 3)).toEqual([{ start: 7, end: 11, kind: 'replaced', from: 'ripe' }]);
	});

	it('finds the mark at a cursor inside or right after the word', () => {
		expect(mark_at([RIPE], 4)).toBe(RIPE);
		expect(mark_at([RIPE], 8)).toBe(RIPE);
		expect(mark_at([RIPE], 9)).toBeNull();
	});
});
