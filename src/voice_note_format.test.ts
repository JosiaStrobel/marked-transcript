import { describe, expect, it } from 'vitest';
import {
	audio_base_name,
	available_path,
	build_insert_text,
	file_timestamp,
	format_duration,
	heading_timestamp,
	append_dump_entry,
	is_audio_extension,
	audio_mime,
	mime_to_ext,
	split_file_name,
} from './voice_note_format';

describe('mime_to_ext', () => {
	it('maps recorder MIME types', () => {
		expect(mime_to_ext('audio/mp4')).toBe('m4a');
		expect(mime_to_ext('audio/webm;codecs=opus')).toBe('webm');
		expect(mime_to_ext('audio/ogg;codecs=opus')).toBe('ogg');
		expect(mime_to_ext('')).toBe('webm');
	});
});

describe('names', () => {
	const date = new Date(2026, 0, 5, 7, 8, 9);

	it('formats local timestamps', () => {
		expect(file_timestamp(date)).toBe('2026-01-05 07-08-09');
		expect(audio_base_name(date)).toBe('voice-2026-01-05-07-08-09');
	});

	it('finds a free path', () => {
		const taken = new Set(['a/x.webm', 'a/x-2.webm']);
		expect(available_path('a/x', 'webm', (p) => taken.has(p))).toBe('a/x-3.webm');
		expect(available_path('a/y', 'webm', (p) => taken.has(p))).toBe('a/y.webm');
	});
});

describe('format_duration', () => {
	it('formats minutes and hours', () => {
		expect(format_duration(0)).toBe('0:00');
		expect(format_duration(65.9)).toBe('1:05');
		expect(format_duration(3725)).toBe('1:02:05');
		expect(format_duration(-3)).toBe('0:00');
	});
});

describe('build_insert_text', () => {
	it('combines text and embed', () => {
		expect(build_insert_text('  Hallo \n', '![[a.webm]]')).toBe('Hallo\n![[a.webm]]');
		expect(build_insert_text('Hallo', null)).toBe('Hallo');
		expect(build_insert_text(' ', '![[a.webm]]')).toBe('![[a.webm]]');
		expect(build_insert_text('', null)).toBe('');
	});
});

describe('audio extensions', () => {
	it('recognises audio extensions case-insensitively', () => {
		expect(is_audio_extension('m4a')).toBe(true);
		expect(is_audio_extension('MP3')).toBe(true);
		expect(is_audio_extension('md')).toBe(false);
		expect(is_audio_extension('constructor')).toBe(false);
	});

	it('maps extensions to MIME types', () => {
		expect(audio_mime('m4a')).toBe('audio/mp4');
		expect(audio_mime('FLAC')).toBe('audio/flac');
		expect(audio_mime('txt')).toBe('');
	});
});

describe('split_file_name', () => {
	it('splits at the last dot', () => {
		expect(split_file_name('talk.2024.MP3')).toEqual({ base: 'talk.2024', ext: 'mp3' });
	});

	it('handles names without extension and dot files', () => {
		expect(split_file_name('recording')).toEqual({ base: 'recording', ext: '' });
		expect(split_file_name('.hidden')).toEqual({ base: '.hidden', ext: '' });
	});
});

describe('append_dump_entry', () => {
	const date = new Date(2026, 11, 3, 14, 5, 9);
	const entry = '> [!tip] 2026-12-03 14:05\n> Idee\n> ![[a.webm]]\n';
	const append = (content: string, body = 'Idee\n![[a.webm]]') =>
		append_dump_entry(content, date, body, 'tip');

	it('formats the heading time', () => {
		expect(heading_timestamp(date)).toBe('2026-12-03 14:05');
	});

	it('starts an empty note with the entry', () => {
		expect(append('')).toBe(entry);
	});

	it('separates entries by exactly one blank line', () => {
		expect(append('Alt')).toBe(`Alt\n\n${entry}`);
		expect(append('Alt\n')).toBe(`Alt\n\n${entry}`);
		expect(append('Alt\n\n')).toBe(`Alt\n\n${entry}`);
	});

	it('keeps existing content and extra blank lines', () => {
		expect(append('Alt\n\n\n', 'Idee')).toBe('Alt\n\n\n> [!tip] 2026-12-03 14:05\n> Idee\n');
	});

	it('keeps blank lines inside the callout', () => {
		expect(append('', 'a\n\nb')).toBe('> [!tip] 2026-12-03 14:05\n> a\n>\n> b\n');
	});

	it('uses the given callout type', () => {
		expect(append_dump_entry('', date, 'x', 'idee')).toBe('> [!idee] 2026-12-03 14:05\n> x\n');
	});

	it('keeps CRLF line endings', () => {
		expect(append('Alt\r\n', 'a\nb')).toBe(
			'Alt\r\n\r\n> [!tip] 2026-12-03 14:05\r\n> a\r\n> b\r\n',
		);
	});
});
