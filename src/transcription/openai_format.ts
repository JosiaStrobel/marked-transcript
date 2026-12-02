/** Request and response format of OpenAI-compatible /audio/transcriptions endpoints. */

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
	return `----VoiceNotes${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

/** Escape a value for a quoted Content-Disposition parameter. */
function quote(value: string): string {
	return value.replace(/["\\\r\n]/g, (c) => encodeURIComponent(c));
}

/** Encode text fields and one file as multipart/form-data. */
export function build_multipart(
	fields: Record<string, string>,
	file: MultipartFile,
	boundary: string = random_boundary(),
): MultipartBody {
	const encoder = new TextEncoder();
	let head = '';
	for (const [name, value] of Object.entries(fields)) {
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

/** Form fields of a transcription request; an empty language is left out (auto detection). */
export function transcription_fields(model: string, language: string): Record<string, string> {
	const fields: Record<string, string> = { model, response_format: 'json' };
	if (language) fields.language = language;
	return fields;
}

/** True for plain objects. */
function is_record(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Text of a successful response `{ "text": "…" }`, or null if the shape is unexpected. */
export function parse_transcription(json: unknown): string | null {
	return is_record(json) && typeof json.text === 'string' ? json.text.trim() : null;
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
