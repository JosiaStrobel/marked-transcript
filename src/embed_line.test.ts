import { describe, expect, it } from 'vitest';
import { embed_line } from './embed_line';

const LINES = [
	'# Day',
	'![[Voice 1.webm]]',
	'Text',
	'![[Voice 1.webm]] and ![[Voice 2.webm|alias]]',
	'![](media/Voice%203.webm)',
	'![](<media/Voice 4.webm>)',
];

describe('embed_line', () => {
	it('finds wikilink embeds by occurrence', () => {
		expect(embed_line(LINES, 'Voice 1.webm', 0)).toBe(1);
		expect(embed_line(LINES, 'Voice 1.webm', 1)).toBe(3);
		expect(embed_line(LINES, 'Voice 1.webm', 2)).toBeNull();
		expect(embed_line(LINES, 'Voice 2.webm', 0)).toBe(3);
	});

	it('finds markdown embeds, encoded or in angle brackets', () => {
		expect(embed_line(LINES, 'media/Voice 3.webm', 0)).toBe(4);
		expect(embed_line(LINES, 'media/Voice 4.webm', 0)).toBe(5);
	});

	it('searches only the given range', () => {
		expect(embed_line(LINES, 'Voice 1.webm', 0, 2, 5)).toBe(3);
		expect(embed_line(LINES, 'Voice 1.webm', 0, 4)).toBeNull();
	});

	it('returns null for an empty src', () => {
		expect(embed_line(LINES, '', 0)).toBeNull();
	});
});
