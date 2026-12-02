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
