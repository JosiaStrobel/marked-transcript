/** Pure helpers for file names and inserted text (no Obsidian dependency). */

/** File extension for a recording MIME type. */
export function mime_to_ext(mime: string): string {
	if (mime.includes('mp4') || mime.includes('m4a')) return 'm4a';
	if (mime.includes('ogg')) return 'ogg';
	return 'webm';
}

/** Two-digit zero padding. */
function pad2(n: number): string {
	return String(n).padStart(2, '0');
}

/** Local timestamp "YYYY-MM-DD HH-mm-ss" (safe in file names). */
export function file_timestamp(date: Date): string {
	const day = `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
	const time = `${pad2(date.getHours())}-${pad2(date.getMinutes())}-${pad2(date.getSeconds())}`;
	return `${day} ${time}`;
}

/** Base name (without extension) of an audio file recorded at `date`. */
export function audio_base_name(date: Date): string {
	return `voice-${file_timestamp(date).replace(' ', '-')}`;
}

/** Elapsed time as "m:ss" or "h:mm:ss". */
export function format_duration(seconds: number): string {
	const total = Math.max(0, Math.floor(seconds));
	const h = Math.floor(total / 3600);
	const m = Math.floor((total % 3600) / 60);
	const s = total % 60;
	return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${m}:${pad2(s)}`;
}

/** Text to insert: the trimmed transcript, followed by the audio embed on its own line. */
export function build_insert_text(text: string, audio_embed: string | null): string {
	const body = text.trim();
	if (!audio_embed) return body;
	return body ? `${body}\n${audio_embed}` : audio_embed;
}

/** First free path: `base.ext`, then `base-2.ext`, `base-3.ext` … */
export function available_path(base: string, ext: string, exists: (path: string) => boolean): string {
	let path = `${base}.${ext}`;
	for (let i = 2; exists(path); i++) path = `${base}-${i}.${ext}`;
	return path;
}

/** Extensions Obsidian treats as audio, with the MIME type sent to transcription services. */
const AUDIO_MIME: Readonly<Record<string, string>> = {
	mp3: 'audio/mpeg',
	m4a: 'audio/mp4',
	wav: 'audio/wav',
	webm: 'audio/webm',
	ogg: 'audio/ogg',
	flac: 'audio/flac',
	'3gp': 'audio/3gpp',
};

/** Audio extensions for file pickers, e.g. ".mp3,.m4a". */
export const AUDIO_ACCEPT = Object.keys(AUDIO_MIME)
	.map((ext) => `.${ext}`)
	.join(',');

/** True if Obsidian treats files with this extension as audio (case-insensitive). */
export function is_audio_extension(ext: string): boolean {
	return Object.prototype.hasOwnProperty.call(AUDIO_MIME, ext.toLowerCase());
}

/** MIME type for an audio extension; empty string if unknown. */
export function audio_mime(ext: string): string {
	return AUDIO_MIME[ext.toLowerCase()] ?? '';
}

/** Split "name.ext" into base name and lower-case extension (empty if there is none). */
export function split_file_name(name: string): { base: string; ext: string } {
	const dot = name.lastIndexOf('.');
	if (dot <= 0) return { base: name, ext: '' };
	return { base: name.slice(0, dot), ext: name.slice(dot + 1).toLowerCase() };
}

/** Local time "YYYY-MM-DD HH:mm" for entry headings. */
export function heading_timestamp(date: Date): string {
	const day = `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
	return `${day} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

/**
 * Append `body` as a callout "> [!<callout>] <time>" at the end of a note, separated by a blank
 * line. Keeps the note's line endings and leaves the existing content untouched.
 */
export function append_dump_entry(
	content: string,
	date: Date,
	body: string,
	callout: string,
): string {
	const eol = content.includes('\r\n') ? '\r\n' : '\n';
	const lines = body.split(/\r?\n/).map((line) => (line ? `> ${line}` : '>'));
	const entry = [`> [!${callout}] ${heading_timestamp(date)}`, ...lines].join(eol) + eol;
	if (content.trim() === '') return content + entry;
	const trailing = /(\r?\n)*$/.exec(content)?.[0] ?? '';
	const breaks = trailing.split('\n').length - 1;
	return content + eol.repeat(Math.max(0, 2 - breaks)) + entry;
}
