/** Request and response format of OpenAI-compatible /audio/transcriptions endpoints. */

import type { Segment } from './engine';

/** Text field of a multipart body as [name, value]; names may repeat. */
export type FormField = readonly [string, string];

/** How an endpoint takes vocabulary terms: one `context_bias` field each (Mistral) or a `prompt`. */
export type VocabularyStyle = 'context_bias' | 'prompt';

/**
 * How an endpoint gives segment timestamps: OpenAI/Groq need `response_format=verbose_json` and
 * `timestamp_granularities[]`, Mistral takes `timestamp_granularities` with its plain JSON answer.
 */
export type TimestampStyle = 'openai' | 'mistral';

/** At most this many `context_bias` entries (older Mistral docs: up to 100). */
export const MAX_BIAS_TERMS = 100;
/** Character budget of the Whisper prompt (limit 224 tokens; ~2–3 characters per token). */
export const MAX_PROMPT_CHARS = 450;

/** File part of a multipart body. */
export interface MultipartFile {
	name: string;
	file_name: string;
	content_type: string;
	data: ArrayBuffer;
}

/** Encoded multipart/form-data body with its content type header. */
export interface MultipartBody {
	body: ArrayBuffer;
	content_type: string;
}

/** Random boundary that will not occur in text fields or (practically) in audio data. */
export function random_boundary(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(12));
	return `----MarkedTranscript${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

/** Escape a value for a quoted Content-Disposition parameter. */
function quote(value: string): string {
	return value.replace(/["\\\r\n]/g, (c) => encodeURIComponent(c));
}

/** Encode text fields and one file as multipart/form-data. */
export function build_multipart(
	fields: readonly FormField[],
	file: MultipartFile,
	boundary: string = random_boundary(),
): MultipartBody {
	const encoder = new TextEncoder();
	let head = '';
	for (const [name, value] of fields) {
		head += `--${boundary}\r\nContent-Disposition: form-data; name="${quote(name)}"\r\n\r\n`;
		head += `${value}\r\n`;
	}
	head +=
		`--${boundary}\r\nContent-Disposition: form-data; name="${quote(file.name)}"; ` +
		`filename="${quote(file.file_name)}"\r\nContent-Type: ${file.content_type}\r\n\r\n`;
	const parts = [
		encoder.encode(head),
		new Uint8Array(file.data),
		encoder.encode(`\r\n--${boundary}--\r\n`),
	];
	const body = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
	let offset = 0;
	for (const part of parts) {
		body.set(part, offset);
		offset += part.length;
	}
	return { body: body.buffer, content_type: `multipart/form-data; boundary=${boundary}` };
}

/** File extension for an audio MIME type, so the server can detect the format. */
export function audio_extension(mime_type: string): string {
	const base = mime_type.split(';')[0]?.trim().toLowerCase() ?? '';
	const known: Record<string, string> = {
		'audio/webm': 'webm',
		'audio/mp4': 'm4a',
		'audio/x-m4a': 'm4a',
		'audio/aac': 'aac',
		'audio/ogg': 'ogg',
		'audio/mpeg': 'mp3',
		'audio/wav': 'wav',
		'audio/x-wav': 'wav',
		'audio/flac': 'flac',
		'audio/3gpp': '3gp',
	};
	return known[base] ?? 'webm';
}

/**
 * Form fields of a transcription request; an empty language is left out (auto detection).
 * With `timestamps`, segment timestamps are asked for in that endpoint's style.
 */
export function transcription_fields(
	model: string,
	language: string,
	terms: readonly string[] = [],
	style: VocabularyStyle = 'prompt',
	timestamps: TimestampStyle | null = null,
): FormField[] {
	const fields: FormField[] = [
		['model', model],
		['response_format', timestamps === 'openai' ? 'verbose_json' : 'json'],
	];
	if (language) fields.push(['language', language]);
	if (timestamps === 'openai') fields.push(['timestamp_granularities[]', 'segment']);
	if (timestamps === 'mistral') fields.push(['timestamp_granularities', 'segment']);
	return fields.concat(vocabulary_fields(terms, style));
}

/** Terms within the endpoint's limit, in list order: what is actually sent. */
export function select_terms(terms: readonly string[], style: VocabularyStyle): string[] {
	const clean = terms.map((term) => term.replace(/\s+/g, ' ').trim()).filter(Boolean);
	if (style === 'context_bias') return clean.slice(0, MAX_BIAS_TERMS);
	const out: string[] = [];
	let length = 0;
	for (const term of clean) {
		const next = length + (out.length > 0 ? 2 : 0) + term.length;
		if (next > MAX_PROMPT_CHARS) break;
		out.push(term);
		length = next;
	}
	return out;
}

/** Vocabulary terms as `context_bias` fields or as one comma-separated `prompt` within budget. */
export function vocabulary_fields(terms: readonly string[], style: VocabularyStyle): FormField[] {
	const selected = select_terms(terms, style);
	if (style === 'context_bias') return selected.map((term): FormField => ['context_bias', term]);
	return selected.length > 0 ? [['prompt', selected.join(', ')]] : [];
}

/** True for plain objects. */
function is_record(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Text of a successful response `{ "text": "…" }`, or null if the shape is unexpected. */
export function parse_transcription(json: unknown): string | null {
	return is_record(json) && typeof json.text === 'string' ? json.text.trim() : null;
}

/** Finite, non-negative number or null. */
function seconds(value: unknown): number | null {
	return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

/**
 * Segments `{ start, end, text }` (seconds) of a response, in time order; entries without start or
 * text are skipped. Null if there are none.
 */
export function parse_segments(json: unknown): Segment[] | null {
	if (!is_record(json) || !Array.isArray(json.segments)) return null;
	const list: Segment[] = [];
	for (const item of json.segments as unknown[]) {
		if (!is_record(item) || typeof item.text !== 'string') continue;
		const start = seconds(item.start);
		const text = item.text.trim();
		if (start === null || !text) continue;
		list.push({ start, end: seconds(item.end), text });
	}
	list.sort((a, b) => a.start - b.start);
	return list.length > 0 ? list : null;
}

/** Best-effort error message from an error response body (OpenAI, Mistral, FastAPI shapes). */
export function error_message(json: unknown, fallback: string): string {
	if (!is_record(json)) return fallback;
	const { error, message, detail } = json;
	if (is_record(error) && typeof error.message === 'string') return error.message;
	if (typeof error === 'string') return error;
	if (typeof message === 'string') return message;
	if (typeof detail === 'string') return detail;
	if (detail !== undefined) return JSON.stringify(detail);
	return fallback;
}
