import { describe, expect, it } from 'vitest';
import { merge_transcript } from './merge';

describe('merge_transcript', () => {
	it('fills an empty field', () => {
		expect(merge_transcript(' \n', null, 'Hallo')).toEqual({ text: 'Hallo', untouched: 'Hallo' });
	});

	it('replaces an unchanged previous transcript', () => {
		expect(merge_transcript('Alt', 'Alt', 'Neu')).toEqual({ text: 'Neu', untouched: 'Neu' });
	});

	it('appends after edited or typed text', () => {
		expect(merge_transcript('Alt, korrigiert\n', 'Alt', 'Neu')).toEqual({
			text: 'Alt, korrigiert\n\nNeu',
			untouched: null,
		});
		expect(merge_transcript('Getippt', null, 'Neu').text).toBe('Getippt\n\nNeu');
	});
});
