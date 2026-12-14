/** Progress report of a running transcription. */
export interface ProgressInfo {
	/** Current phase, shown in the review window. */
	phase: 'loading-model' | 'uploading' | 'transcribing';
	/** Completed share 0…1, if the engine can tell. */
	fraction?: number;
}

/** Options of a single transcription run. */
export interface TranscribeOptions {
	/** ISO 639-1 code; empty lets the engine detect the language. */
	language: string;
	/** Aborts the run; the engine rejects with a `TranscriptionError` of kind "aborted". */
	signal: AbortSignal;
	/** Names and terms the engine should spell this way, if it supports vocabulary hints. */
	terms?: readonly string[];
	/** Ask for segment timestamps (for jump markers); engines that cannot just leave them out. */
	timestamps?: boolean;
	on_progress?: (info: ProgressInfo) => void;
}

/** Part of a transcript with its start (and end, if known) in seconds of the recording. */
export interface Segment {
	start: number;
	end: number | null;
	text: string;
}

/** Result of a transcription. */
export interface Transcript {
	text: string;
	/** Timed segments if they were asked for and the engine delivered them, else null. */
	segments: Segment[] | null;
}

/** Common interface of offline and online engines. */
export interface TranscriptionEngine {
	readonly id: string;
	/** Transcribe a recording; segments only with `opts.timestamps`. */
	transcribe(audio: Blob, opts: TranscribeOptions): Promise<Transcript>;
	/** How many of the terms the engine sends (limits); missing: it ignores terms. */
	count_sent_terms?(terms: readonly string[]): number;
}

/** Error kinds the review window maps to user messages. */
export type TranscriptionErrorKind =
	| 'aborted'
	| 'missing-key'
	| 'too-large'
	| 'network'
	| 'http'
	| 'bad-response';

/** Failure of a transcription with a kind for the UI and technical details for the console. */
export class TranscriptionError extends Error {
	constructor(
		readonly kind: TranscriptionErrorKind,
		message: string,
		/** HTTP status for kind "http". */
		readonly status?: number,
	) {
		super(message);
		this.name = 'TranscriptionError';
	}
}

/** Throw a TranscriptionError of kind "aborted" if the signal is aborted. */
export function throw_if_aborted(signal: AbortSignal): void {
	if (signal.aborted) throw new TranscriptionError('aborted', 'Transcription aborted');
}
