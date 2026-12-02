import { describe, expect, it } from 'vitest';
import {
	audio_base_name,
	available_path,
	build_insert_text,
	file_timestamp,
	format_duration,
	mime_to_ext,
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
