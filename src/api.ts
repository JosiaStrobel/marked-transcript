import type { TFile } from 'obsidian';
import type { RecordingSession } from './recording_session';

/** Version of the API; raised only on incompatible changes. */
export const API_VERSION = 1;

/** What another plugin passes to `record`. */
export interface RecordRequest {
	/**
	 * Receives the reviewed text and the saved audio file if "save" and "link" were on (else null).
	 * The review window shows only "Insert" (no cursor, new note or thought dump).
	 */
	on_text: (text: string, audio: TFile | null) => void | Promise<void>;
	/**
	 * Vault path of the note the text will end up in (optional); the audio folder rules apply to
	 * it. Without it the recording goes to the default audio folder.
	 */
	note_path?: string;
}

/** Small versioned API for other plugins: `app.plugins.getPlugin('marked-transcript').api`. */
export interface MarkedTranscriptApi {
	readonly version: number;
	/** True while a recording runs. */
	is_recording(): boolean;
	/**
	 * Start a recording whose text goes to `request.on_text`; if one is running, stop it instead
	 * (its text goes where that recording was started).
	 */
	record(request: RecordRequest): Promise<void>;
	/** Call `listener` whenever a recording starts (true) or ends (false); returns the unsubscribe. */
	on_recording_change(listener: (recording: boolean) => void): () => void;
}

/** API object backed by the plugin's recording session. */
export function create_api(session: RecordingSession): MarkedTranscriptApi {
	return {
		version: API_VERSION,
		is_recording: () => session.is_recording,
		record: (request) => session.toggle(request),
		on_recording_change: (listener) => session.on_change(listener),
	};
}
