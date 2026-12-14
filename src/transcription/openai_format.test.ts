import { describe, expect, it } from 'vitest';
import {
	audio_extension,
	build_multipart,
	error_message,
	MAX_BIAS_TERMS,
	MAX_PROMPT_CHARS,
	parse_segments,
	parse_transcription,
	select_terms,
	transcription_fields,
	vocabulary_fields,
} from './openai_format';

describe('build_multipart', () => {
	it('encodes fields and file with CRLF and the given boundary', () => {
		const data = new TextEncoder().encode('AUDIO').buffer;
		const { body, content_type } = build_multipart(
			[
				['model', 'm'],
				['language', 'de'],
			],
			{ name: 'file', file_name: 'audio.webm', content_type: 'audio/webm', data },
			'B',
		);
		expect(content_type).toBe('multipart/form-data; boundary=B');
		expect(new TextDecoder().decode(body)).toBe(
			'--B\r\nContent-Disposition: form-data; name="model"\r\n\r\nm\r\n' +
				'--B\r\nContent-Disposition: form-data; name="language"\r\n\r\nde\r\n' +
				'--B\r\nContent-Disposition: form-data; name="file"; filename="audio.webm"\r\n' +
				'Content-Type: audio/webm\r\n\r\nAUDIO\r\n--B--\r\n',
		);
	});

	it('keeps binary file data unchanged', () => {
		const bytes = new Uint8Array([0, 255, 13, 10, 128]);
		const { body } = build_multipart(
			[],
			{ name: 'file', file_name: 'a.webm', content_type: 'audio/webm', data: bytes.buffer },
			'B',
		);
		const all = new Uint8Array(body);
		const head_length = all.length - bytes.length - '\r\n--B--\r\n'.length;
		expect(all.slice(head_length, head_length + bytes.length)).toEqual(bytes);
	});

	it('escapes quotes in names', () => {
		const { body } = build_multipart(
			[],
			{ name: 'file', file_name: 'a"b.webm', content_type: 'audio/webm', data: new ArrayBuffer(0) },
			'B',
		);
		expect(new TextDecoder().decode(body)).toContain('filename="a%22b.webm"');
	});

	it('uses a random boundary by default', () => {
		const file = { name: 'file', file_name: 'a', content_type: 'x', data: new ArrayBuffer(0) };
		expect(build_multipart([], file).content_type).not.toBe(build_multipart([], file).content_type);
	});
});

describe('audio_extension', () => {
	it('maps recorder MIME types including codec parameters', () => {
		expect(audio_extension('audio/webm;codecs=opus')).toBe('webm');
		expect(audio_extension('audio/mp4')).toBe('m4a');
		expect(audio_extension('')).toBe('webm');
	});
});

describe('transcription_fields', () => {
	it('omits an empty language', () => {
		expect(transcription_fields('m', '')).toEqual([
			['model', 'm'],
			['response_format', 'json'],
		]);
		expect(transcription_fields('m', 'de')).toContainEqual(['language', 'de']);
	});

	it('adds vocabulary terms in the style of the endpoint', () => {
		expect(transcription_fields('m', 'de', ['A', 'B C'], 'context_bias').slice(3)).toEqual([
			['context_bias', 'A'],
			['context_bias', 'B C'],
		]);
		expect(transcription_fields('m', '', ['A', 'B'], 'prompt')).toContainEqual(['prompt', 'A, B']);
	});

	it('asks for segment timestamps in the style of the endpoint', () => {
		expect(transcription_fields('m', 'de', [], 'prompt', 'openai')).toEqual([
			['model', 'm'],
			['response_format', 'verbose_json'],
			['language', 'de'],
			['timestamp_granularities[]', 'segment'],
		]);
		expect(transcription_fields('m', '', [], 'context_bias', 'mistral')).toEqual([
			['model', 'm'],
			['response_format', 'json'],
			['timestamp_granularities', 'segment'],
		]);
	});
});

describe('vocabulary_fields', () => {
	it('returns nothing without terms', () => {
		expect(vocabulary_fields([], 'prompt')).toEqual([]);
		expect(vocabulary_fields([' ', ''], 'context_bias')).toEqual([]);
	});

	it('normalizes whitespace and caps the number of bias terms', () => {
		expect(vocabulary_fields([' a \n b '], 'context_bias')).toEqual([['context_bias', 'a b']]);
		const many = Array.from({ length: MAX_BIAS_TERMS + 5 }, (_, i) => `t${i}`);
		expect(vocabulary_fields(many, 'context_bias')).toHaveLength(MAX_BIAS_TERMS);
	});

	it('keeps the prompt within budget, whole terms only', () => {
		const term = 'x'.repeat(100);
		const [field] = vocabulary_fields(Array(10).fill(term), 'prompt');
		expect(field?.[1].length).toBeLessThanOrEqual(MAX_PROMPT_CHARS);
		expect(field?.[1].split(', ').every((part) => part === term)).toBe(true);
	});
});

describe('select_terms', () => {
	it('counts what fits into the limit', () => {
		const many = Array.from({ length: MAX_BIAS_TERMS + 5 }, (_, i) => `t${i}`);
		expect(select_terms(many, 'context_bias')).toHaveLength(MAX_BIAS_TERMS);
		const long = Array.from({ length: 100 }, () => 'abcdefghi');
		const sent = select_terms(long, 'prompt');
		expect(sent.join(', ').length).toBeLessThanOrEqual(MAX_PROMPT_CHARS);
		expect([...sent, 'abcdefghi'].join(', ').length).toBeGreaterThan(MAX_PROMPT_CHARS);
	});
});

describe('parse_transcription', () => {
	it('returns the trimmed text', () => {
		expect(parse_transcription({ text: ' Hallo Welt \n' })).toBe('Hallo Welt');
	});

	it('rejects unexpected shapes', () => {
		expect(parse_transcription(undefined)).toBeNull();
		expect(parse_transcription({ result: 'x' })).toBeNull();
	});
});

describe('error_message', () => {
	it('reads common error shapes', () => {
		expect(error_message({ error: { message: 'Invalid API key' } }, 'f')).toBe('Invalid API key');
		expect(error_message({ message: 'Unauthorized' }, 'f')).toBe('Unauthorized');
		expect(error_message({ detail: 'Too large' }, 'f')).toBe('Too large');
		expect(error_message({ detail: [{ msg: 'x' }] }, 'f')).toBe('[{"msg":"x"}]');
	});

	it('falls back for unknown bodies', () => {
		expect(error_message(undefined, 'HTTP 500')).toBe('HTTP 500');
		expect(error_message({}, 'HTTP 500')).toBe('HTTP 500');
	});
});

describe('parse_segments', () => {
	it('reads start, end and trimmed text in time order', () => {
		const json = {
			text: 'x',
			segments: [
				{ id: 1, start: 4.5, end: null, text: ' zwei ' },
				{ id: 0, start: 0, end: 4.2, text: 'eins' },
			],
		};
		expect(parse_segments(json)).toEqual([
			{ start: 0, end: 4.2, text: 'eins' },
			{ start: 4.5, end: null, text: 'zwei' },
		]);
	});

	it('skips broken entries and returns null without segments', () => {
		expect(parse_segments({ segments: [{ start: -1, text: 'a' }, { start: 1, text: ' ' }, 'x'] })).toBeNull();
		expect(parse_segments({ text: 'x' })).toBeNull();
		expect(parse_segments(null)).toBeNull();
	});
});
