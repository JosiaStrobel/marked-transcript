import { describe, expect, it } from 'vitest';
import {
	append_lines,
	format_list_line,
	is_in_list,
	MAX_GROUP_WORDS,
	suggest_rules,
	words,
} from './list_suggestions';

describe('words', () => {
	it('strips surrounding punctuation and drops pure punctuation', () => {
		expect(words('„Hallo, Welt!“ – C++ ok')).toEqual(['Hallo', 'Welt', 'C', 'ok']);
	});
});

describe('suggest_rules', () => {
	it('returns nothing for unchanged text or punctuation-only changes', () => {
		expect(suggest_rules('Hallo Welt.', 'Hallo Welt.')).toEqual([]);
		expect(suggest_rules('Hallo Welt', 'Hallo, Welt!')).toEqual([]);
	});

	it('turns changed word groups into rules, also case changes', () => {
		expect(
			suggest_rules('Ich nutze obsi dian mit whisper.', 'Ich nutze Obsidian mit Whisper.'),
		).toEqual([
			{ from: 'obsi dian', to: 'Obsidian' },
			{ from: 'whisper', to: 'Whisper' },
		]);
	});

	it('suggests deletions and skips pure insertions', () => {
		expect(suggest_rules('Also äh das', 'Also das')).toEqual([{ from: 'äh', to: '' }]);
		expect(suggest_rules('Also das', 'Also gut das')).toEqual([]);
	});

	it('skips long rewrites and duplicates', () => {
		const long = Array.from({ length: MAX_GROUP_WORDS + 1 }, (_, i) => `w${i}`).join(' ');
		expect(suggest_rules(`a ${long} b`, 'a neu b')).toEqual([]);
		expect(suggest_rules('x quilara y quilara', 'x Quillara y Quillara')).toEqual([
			{ from: 'quilara', to: 'Quillara' },
		]);
	});

	it('skips left sides that contain a separator', () => {
		expect(suggest_rules('a x->y b', 'a z b')).toEqual([]);
		expect(suggest_rules('a x=y b', 'a z b')).toEqual([]);
	});
});

describe('format_list_line', () => {
	it('writes rules, deletions and terms', () => {
		expect(format_list_line({ from: 'a b', to: 'AB' })).toBe('- a b -> AB');
		expect(format_list_line({ from: 'äh', to: '' })).toBe('- äh ->');
		expect(format_list_line({ from: '', to: 'Quillara' })).toBe('- Quillara');
	});
});

describe('is_in_list', () => {
	const list = { rules: [{ from: 'Obsi Dian', to: 'Obsidian' }], terms: ['Obsidian', 'Josias'] };

	it('finds rules case-insensitively on the left and terms exactly', () => {
		expect(is_in_list(list, { from: 'obsi dian', to: 'Obsidian' })).toBe(true);
		expect(is_in_list(list, { from: 'obsi dian', to: 'Obsidians' })).toBe(false);
		expect(is_in_list(list, { from: '', to: 'Josias' })).toBe(true);
		expect(is_in_list(list, { from: '', to: 'josias' })).toBe(false);
	});
});

describe('append_lines', () => {
	it('adds a line break only where needed and keeps CRLF', () => {
		expect(append_lines('', ['- a'])).toBe('- a\n');
		expect(append_lines('# L\n', ['- a', '- b'])).toBe('# L\n- a\n- b\n');
		expect(append_lines('# L', ['- a'])).toBe('# L\n- a\n');
		expect(append_lines('# L\r\n', ['- a'])).toBe('# L\r\n- a\r\n');
		expect(append_lines('x', [])).toBe('x');
	});
});
