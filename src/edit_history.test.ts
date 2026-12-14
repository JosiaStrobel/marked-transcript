import { describe, expect, it } from 'vitest';
import { EditHistory, TYPING_PAUSE_MS } from './edit_history';

describe('EditHistory', () => {
	it('goes back step by step, newest first', () => {
		const h = new EditHistory<string>();
		h.record('a', 'transcript', 0);
		h.record('b', 'split', 10);
		expect(h.peek()).toBe('split');
		expect(h.undo()?.state).toBe('b');
		expect(h.undo()?.state).toBe('a');
		expect(h.undo()).toBeNull();
		expect(h.peek()).toBeNull();
	});

	it('groups typing into bursts separated by pauses', () => {
		const h = new EditHistory<string>();
		h.record('x', 'typing', 0);
		h.record('xy', 'typing', 500);
		h.record('xyz', 'typing', 1500);
		h.record('xyz!', 'typing', 1500 + TYPING_PAUSE_MS);
		expect(h.undo()?.state).toBe('xyz!');
		expect(h.undo()?.state).toBe('x');
	});

	it('does not group typing across other edits', () => {
		const h = new EditHistory<string>();
		h.record('a', 'typing', 0);
		h.record('ab', 'mark', 100);
		h.record('ab1', 'typing', 200);
		expect(h.undo()?.kind).toBe('typing');
		expect(h.undo()?.kind).toBe('mark');
	});

	it('keeps only the newest entries', () => {
		const h = new EditHistory<number>(3);
		for (let i = 0; i < 5; i++) h.record(i, 'split', i);
		expect([h.undo()?.state, h.undo()?.state, h.undo()?.state, h.undo()]).toEqual([4, 3, 2, null]);
	});
});
