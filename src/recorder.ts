/*
 * Microphone recording via getUserMedia + MediaRecorder.
 * Adapted from voice-scribe by mrrepac (MIT License, see LICENSE).
 */

import { keep_screen_on } from './keep_awake';

/** Finished recording. */
export interface RecordingResult {
	blob: Blob;
	mime: string;
}

/** Prefer m4a (plays natively in Obsidian), otherwise webm/opus. */
function pick_mime(): string {
	for (const mime of ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm']) {
		try {
			if (MediaRecorder.isTypeSupported(mime)) return mime;
		} catch {
			// Old engines without isTypeSupported: use the default.
		}
	}
	return '';
}

/** Time after which stop() gives up waiting for MediaRecorder's onstop, in ms. */
const STOP_GUARD_MS = 4000;
/** Interval of MediaRecorder data chunks, in ms. */
const CHUNK_MS = 500;

/** Records one take at a time from the default microphone. */
export class Recorder {
	private stream: MediaStream | null = null;
	private recorder: MediaRecorder | null = null;
	private chunks: Blob[] = [];
	private mime = '';
	private started_at_ms = 0;
	private allow_screen_off: (() => void) | null = null;

	/** True while a take is running. */
	get is_recording(): boolean {
		return this.recorder !== null;
	}

	/** Elapsed time of the current take in seconds (0 when idle). */
	get duration_s(): number {
		return this.recorder ? Math.max(0, (Date.now() - this.started_at_ms) / 1000) : 0;
	}

	/** Request the microphone and start recording; throws if it is unavailable. */
	async start(): Promise<void> {
		if (this.recorder) return;
		this.stream = await navigator.mediaDevices.getUserMedia({
			audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
		});
		this.chunks = [];
		const mime = pick_mime();
		const recorder = mime
			? new MediaRecorder(this.stream, { mimeType: mime })
			: new MediaRecorder(this.stream);
		this.mime = recorder.mimeType || mime || 'audio/webm';
		recorder.ondataavailable = (e) => {
			if (e.data.size > 0) this.chunks.push(e.data);
		};
		recorder.start(CHUNK_MS);
		this.recorder = recorder;
		this.started_at_ms = Date.now();
		this.allow_screen_off = keep_screen_on();
	}

	/** Stop and return the take, or null if nothing was recorded. */
	stop(): Promise<RecordingResult | null> {
		const recorder = this.recorder;
		if (!recorder) return Promise.resolve(null);
		return new Promise((resolve) => {
			let settled = false;
			const finish = (): void => {
				if (settled) return;
				settled = true;
				window.clearTimeout(guard);
				this.release();
				const blob = new Blob(this.chunks, { type: this.mime });
				this.chunks = [];
				resolve(blob.size > 0 ? { blob, mime: this.mime } : null);
			};
			// onstop may never fire (seen on Android when the source drops out):
			// fall back to the chunks collected so far.
			const guard = window.setTimeout(finish, STOP_GUARD_MS);
			recorder.onstop = finish;
			try {
				recorder.stop();
			} catch {
				finish();
			}
		});
	}

	/** Abort and discard the current take. */
	cancel(): void {
		const recorder = this.recorder;
		if (recorder && recorder.state !== 'inactive') {
			recorder.onstop = null;
			try {
				recorder.stop();
			} catch {
				// Already stopped.
			}
		}
		this.release();
		this.chunks = [];
	}

	/** Release the microphone and let the screen turn off again. */
	private release(): void {
		this.allow_screen_off?.();
		this.allow_screen_off = null;
		this.stream?.getTracks().forEach((track) => track.stop());
		this.stream = null;
		this.recorder = null;
	}
}
