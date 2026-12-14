import { describe, expect, it } from 'vitest';
import { audio_folder_for, parse_rules } from './audio_folder_rules';

const RULES = [
	{ note_folder: 'Journal', audio_folder: 'media/audios/journal' },
	{ note_folder: 'Journal/Dreams', audio_folder: 'media/audios/dreams' },
	{ note_folder: 'prayer', audio_folder: 'media/audios/prayer' },
	{ note_folder: 'Empty', audio_folder: '' },
];

describe('audio_folder_for', () => {
	const folder = (path: string | null) => audio_folder_for(RULES, 'media/audios', path);

	it('uses the rule of the note folder and its subfolders', () => {
		expect(folder('Journal/2026/2026-12-14.md')).toBe('media/audios/journal');
		expect(folder('prayer/Max.md')).toBe('media/audios/prayer');
	});

	it('prefers the longest matching note folder', () => {
		expect(folder('Journal/Dreams/2026-12-14.md')).toBe('media/audios/dreams');
	});

	it('matches whole folder names only', () => {
		expect(folder('Journaling/Idea.md')).toBe('media/audios');
	});

	it('falls back to the default folder', () => {
		expect(folder('Projects/Idea.md')).toBe('media/audios');
		expect(folder(null)).toBe('media/audios');
		expect(folder('')).toBe('media/audios');
		expect(folder('Empty/Note.md')).toBe('media/audios');
	});
});

describe('parse_rules', () => {
	it('cleans folders and keeps rows that are being edited', () => {
		expect(parse_rules([{ note_folder: ' /Journal/ ', audio_folder: 'media/audios/journal/' }, { note_folder: 3 }])).toEqual([
			{ note_folder: 'Journal', audio_folder: 'media/audios/journal' },
			{ note_folder: '', audio_folder: '' },
		]);
	});

	it('drops invalid data', () => {
		expect(parse_rules('Journal')).toEqual([]);
		expect(parse_rules([null, 'x', []])).toEqual([]);
	});
});
