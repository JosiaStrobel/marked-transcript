import { describe, expect, it } from 'vitest';
import { folders_with_audio, list_folder, parent_folder, start_folder } from './audio_browse';

const PATHS = [
	'media/audios/journal/b.webm',
	'media/audios/a.m4a',
	'media/audios/journal/a.webm',
	'media/audios/prayer/2026/c.webm',
	'root.mp3',
];

describe('parent_folder', () => {
	it('returns the folder or the root', () => {
		expect(parent_folder('a/b/c.m4a')).toBe('a/b');
		expect(parent_folder('c.m4a')).toBe('');
	});
});

describe('folders_with_audio', () => {
	it('collects all ancestor folders', () => {
		expect([...folders_with_audio(PATHS)].sort()).toEqual([
			'media',
			'media/audios',
			'media/audios/journal',
			'media/audios/prayer',
			'media/audios/prayer/2026',
		]);
	});
});

describe('list_folder', () => {
	it('lists subfolders A–Z and files in the given order', () => {
		expect(list_folder('media/audios', PATHS)).toEqual({
			folders: ['media/audios/journal', 'media/audios/prayer'],
			files: ['media/audios/a.m4a'],
		});
		expect(list_folder('media/audios/journal', PATHS).files).toEqual([
			'media/audios/journal/b.webm',
			'media/audios/journal/a.webm',
		]);
	});

	it('lists the root', () => {
		expect(list_folder('', PATHS)).toEqual({ folders: ['media'], files: ['root.mp3'] });
	});
});

describe('start_folder', () => {
	it('uses the preferred folder only if it holds audio', () => {
		expect(start_folder('media/audios', PATHS)).toBe('media/audios');
		expect(start_folder('Voice Notes', PATHS)).toBe('');
	});
});
