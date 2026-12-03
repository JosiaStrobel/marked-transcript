import { describe, expect, it } from 'vitest';
import {
	apply_replacements,
	compile_replacements,
	parse_replacement_list,
	type ReplacementResult,
	type ReplacementRule,
} from './replacements';

/** Apply rules given as "from -> to" lines. */
function run(text: string, ...lines: string[]): ReplacementResult {
	const list = parse_replacement_list(lines.map((l) => `- ${l}`).join('\n'));
	return apply_replacements(text, compile_replacements(list.rules));
}

describe('parse_replacement_list', () => {
	it('reads rules, deletions and terms from list items only', () => {
		const note = [
			'# Names',
			'Some text -> not a rule',
			'- Obsi Dian -> Obsidian',
			'* aeh =',
			'+ Josias',
			'- Dresden → Dresden',
			'  - nested -> Nested',
			'-',
		].join('\n');
		expect(parse_replacement_list(note)).toEqual({
			rules: [
				{ from: 'Obsi Dian', to: 'Obsidian' },
				{ from: 'aeh', to: '' },
				{ from: 'Dresden', to: 'Dresden' },
				{ from: 'nested', to: 'Nested' },
			],
			terms: ['Obsidian', 'Josias', 'Dresden', 'Nested'],
		});
	});

	it('skips frontmatter, code blocks and rules without left side', () => {
		const note = ['---', 'tags:', '- voice', '---', '```', '- a -> b', '```', '- -> x'].join('\n');
		expect(parse_replacement_list(note)).toEqual({ rules: [], terms: [] });
	});

	it('handles CRLF line endings', () => {
		expect(parse_replacement_list('- a -> b\r\n- c').terms).toEqual(['b', 'c']);
	});
});

describe('apply_replacements', () => {
	it('returns the text unchanged without rules', () => {
		expect(apply_replacements(' x ', compile_replacements([]))).toEqual({
			text: ' x ',
			count: 0,
			marks: [],
		});
	});

	it('replaces whole words case-insensitively and counts', () => {
		expect(run('obsi dian und Obsi  Dian', 'obsi dian -> obsidian')).toEqual({
			text: 'obsidian und Obsidian',
			count: 2,
			marks: [
				{ start: 0, end: 8, from: 'obsi dian' },
				{ start: 13, end: 21, from: 'Obsi  Dian' },
			],
		});
	});

	it('keeps an uppercase target as written', () => {
		expect(run('die spb ist', 'spb -> SPb').text).toBe('die SPb ist');
	});

	it('does not match inside words, also with umlauts', () => {
		expect(run('Rapper rap Ärger', 'rap -> Rap', 'rger -> x').text).toBe('Rapper Rap Ärger');
	});

	it('prefers the longer rule and does not rewrite replacements', () => {
		const rules: ReplacementRule[] = [
			{ from: 'rap', to: 'Rap' },
			{ from: 'rap theater', to: 'Rap-Theater' },
			{ from: 'Rap-Theater', to: 'wrong' },
		];
		expect(apply_replacements('ein rap theater', compile_replacements(rules)).text).toBe(
			'ein Rap-Theater',
		);
	});

	it('deletes words and tidies spaces, keeps line breaks', () => {
		expect(run('Also äh , das\n\näh ist gut.', 'äh ->')).toEqual({
			text: 'Also, das\n\nist gut.',
			count: 2,
			marks: [],
		});
	});

	it('marks replaced words at their place after tidying, not unchanged ones', () => {
		const result = run('äh Dresden und äh ripe , gut', 'äh ->', 'Dresden -> Dresden', 'ripe -> Ripe');
		expect(result.text).toBe('Dresden und Ripe, gut');
		expect(result.count).toBe(4);
		expect(result.marks).toEqual([{ start: 12, end: 16, from: 'ripe' }]);
	});

	it('ignores mark characters in the transcript', () => {
		expect(run('a\uE000b ripe', 'ripe -> Ripe').text).toBe('ab Ripe');
	});

	it('escapes special characters in rules', () => {
		expect(run('C plus plus und c++', 'c++ -> C++').text).toBe('C plus plus und C++');
	});
});
