import { type App, requestUrl, type RequestUrlResponse } from 'obsidian';
import {
	throw_if_aborted,
	type TranscribeOptions,
	type Transcript,
	type TranscriptionEngine,
	TranscriptionError,
} from './engine';
import {
	audio_extension,
	build_multipart,
	error_message,
	parse_segments,
	parse_transcription,
	select_terms,
	transcription_fields,
} from './openai_format';
import type { OnlineEndpoint } from './providers';

/**
 * Engine for OpenAI-compatible transcription endpoints (Mistral, Groq, custom).
 * Uses `requestUrl` (no CORS limits, works on mobile), which cannot be cancelled:
 * aborting only discards the result.
 */
export class OnlineEngine implements TranscriptionEngine {
	readonly id = 'online';

	constructor(
		private readonly app: App,
		private readonly endpoint: OnlineEndpoint,
	) {}

	/** Upload the recording and return the transcript (with segments if asked for and delivered). */
	async transcribe(audio: Blob, opts: TranscribeOptions): Promise<Transcript> {
		const headers = this.auth_headers();
		const { max_bytes } = this.endpoint;
		if (max_bytes !== null && audio.size > max_bytes) {
			throw new TranscriptionError('too-large', `${audio.size} bytes > ${max_bytes} bytes`);
		}
		throw_if_aborted(opts.signal);
		opts.on_progress?.({ phase: 'uploading' });
		const { body, content_type } = build_multipart(
			transcription_fields(
				this.endpoint.model,
				opts.language,
				opts.terms,
				this.endpoint.vocabulary,
				opts.timestamps ? this.endpoint.timestamps : null,
			),
			{
				name: 'file',
				file_name: `audio.${audio_extension(audio.type)}`,
				content_type: audio.type || 'application/octet-stream',
				data: await audio.arrayBuffer(),
			},
		);
		const response = await this.post(body, content_type, headers, opts.signal);
		throw_if_aborted(opts.signal);
		return this.read_transcript(response, opts.timestamps === true);
	}

	/** How many of the terms fit into the endpoint's limit. */
	count_sent_terms(terms: readonly string[]): number {
		return select_terms(terms, this.endpoint.vocabulary).length;
	}

	/** Authorization header from SecretStorage; throws if a required key is missing. */
	private auth_headers(): Record<string, string> {
		const name = this.endpoint.secret_name;
		const key = name ? this.app.secretStorage.getSecret(name) : null;
		if (key) return { Authorization: `Bearer ${key}` };
		if (this.endpoint.key_required) {
			throw new TranscriptionError('missing-key', `No API key in secret "${name}"`);
		}
		return {};
	}

	/** POST the body; resolves early with an abort error if the signal fires. */
	private async post(
		body: ArrayBuffer,
		content_type: string,
		headers: Record<string, string>,
		signal: AbortSignal,
	): Promise<RequestUrlResponse> {
		const request = requestUrl({
			url: this.endpoint.url,
			method: 'POST',
			contentType: content_type,
			headers,
			body,
			throw: false,
		});
		let on_abort = (): void => {};
		const aborted = new Promise<never>((_, reject) => {
			on_abort = () => reject(new TranscriptionError('aborted', 'Transcription aborted'));
			signal.addEventListener('abort', on_abort, { once: true });
		});
		try {
			return await Promise.race([request, aborted]);
		} catch (e) {
			if (e instanceof TranscriptionError) throw e;
			throw new TranscriptionError('network', e instanceof Error ? e.message : String(e));
		} finally {
			signal.removeEventListener('abort', on_abort);
		}
	}

	/** Extract the transcript or turn an error response into a TranscriptionError. */
	private read_transcript(response: RequestUrlResponse, timestamps: boolean): Transcript {
		const json = parse_json(response.text);
		if (response.status >= 400) {
			const message = error_message(json, response.text.slice(0, 300) || 'HTTP error');
			throw new TranscriptionError('http', message, response.status);
		}
		const text = parse_transcription(json);
		if (text === null) {
			throw new TranscriptionError('bad-response', response.text.slice(0, 300));
		}
		return { text, segments: timestamps ? parse_segments(json) : null };
	}
}

/** Parse JSON, or undefined for non-JSON bodies. */
function parse_json(text: string): unknown {
	try {
		return JSON.parse(text);
	} catch {
		return undefined;
	}
}
