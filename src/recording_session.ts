import { Notice, normalizePath, Platform, type TFile } from 'obsidian';
import { t } from './i18n';
import { audio_embed, capture_target, insert_text, type InsertTarget } from './insert_target';
import type MainPlugin from './main';
import { Recorder, type RecordingResult } from './recorder';
import { OnlineEngine } from './transcription/online_engine';
import { configured_endpoints, type OnlineEndpoint } from './transcription/providers';
import { ReviewModal } from './views/review_modal';
import type { EngineChoice } from './views/transcribe_bar';
import {
	audio_base_name,
	available_path,
	build_insert_text,
	format_duration,
	mime_to_ext,
} from './voice_note_format';

/** Refresh interval of the recording timer, in ms. */
const TIMER_MS = 1000;

/** Drives one recording at a time: start/stop, recording indicator, saving, review window. */
export class RecordingSession {
	private readonly recorder = new Recorder();
	private readonly status_el: HTMLElement;
	/** Sticky notice with timer on mobile (no status bar there). */
	private notice: Notice | null = null;
	private timer_id: number | null = null;
	private target: InsertTarget | null = null;
	private stopping = false;

	constructor(
		private readonly plugin: MainPlugin,
		private readonly ribbon_el: HTMLElement,
	) {
		this.status_el = plugin.addStatusBarItem();
		this.status_el.addClass('voice-notes-status', 'mod-clickable', 'voice-notes-hidden');
		plugin.registerDomEvent(this.status_el, 'click', () => void this.toggle());
	}

	/** True while recording. */
	get is_recording(): boolean {
		return this.recorder.is_recording;
	}

	/** Start recording, or stop and open the review window. */
	async toggle(): Promise<void> {
		if (this.recorder.is_recording) await this.stop();
		else await this.start();
	}

	/** Start a recording and remember where the text will go. */
	async start(): Promise<void> {
		if (this.recorder.is_recording || this.stopping) return;
		this.target = capture_target(this.plugin.app);
		try {
			await this.recorder.start();
		} catch (e) {
			console.error('voice-notes: microphone unavailable', e);
			new Notice(t('notice.mic_error'));
			return;
		}
		this.show_indicator();
	}

	/** Stop, save the audio and open the review window. */
	async stop(): Promise<void> {
		if (!this.recorder.is_recording || this.stopping) return;
		this.stopping = true;
		try {
			const result = await this.recorder.stop();
			this.hide_indicator();
			if (!result) {
				new Notice(t('notice.nothing_recorded'));
				return;
			}
			const audio = await this.save_audio(result);
			this.open_review(audio, result.blob, this.target);
		} finally {
			this.stopping = false;
			this.hide_indicator();
		}
	}

	/** Abort the current recording without saving. */
	cancel(): void {
		if (!this.recorder.is_recording) return;
		this.recorder.cancel();
		this.hide_indicator();
		new Notice(t('notice.cancelled'));
	}

	/** Release the microphone on plugin unload. */
	dispose(): void {
		this.recorder.cancel();
		this.hide_indicator();
	}

	/** Write the recording to the audio folder right away (survives crashes). */
	private async save_audio(result: RecordingResult): Promise<TFile | null> {
		const { vault } = this.plugin.app;
		const folder = normalizePath(this.plugin.settings.audioFolder);
		try {
			await this.ensure_folder(folder);
			const path = available_path(
				normalizePath(`${folder}/${audio_base_name(new Date())}`),
				mime_to_ext(result.mime),
				(p) => vault.getAbstractFileByPath(p) !== null,
			);
			return await vault.createBinary(path, await result.blob.arrayBuffer());
		} catch (e) {
			console.error('voice-notes: saving audio failed', e);
			new Notice(t('notice.save_failed'));
			return null;
		}
	}

	/** Create the folder and its parents if missing. */
	private async ensure_folder(folder: string): Promise<void> {
		const { vault } = this.plugin.app;
		let path = '';
		for (const part of folder.split('/')) {
			path = path ? `${path}/${part}` : part;
			if (!vault.getFolderByPath(path)) await vault.createFolder(path);
		}
	}

	/** Open the review window for a finished recording. */
	private open_review(audio: TFile | null, recording: Blob, target: InsertTarget | null): void {
		const { app, settings } = this.plugin;
		new ReviewModal(app, {
			audio,
			recording,
			engines: this.engine_choices(),
			language: settings.language,
			save_audio: settings.saveAudio,
			link_audio: settings.linkAudio,
			on_insert: async (text, link, new_note) => {
				const dest = new_note ? null : target;
				const embed = link && audio ? audio_embed(app, audio, dest) : null;
				await insert_text(app, dest, build_insert_text(text, embed));
			},
			on_close: (outcome) => {
				// Esc/× keeps the recording; only an explicit discard or "don't save" removes it.
				const drop =
					outcome.kind === 'discarded' || (outcome.kind === 'inserted' && !outcome.save_audio);
				if (drop && audio) void this.trash(audio);
			},
		}).open();
	}

	/** One engine button per set-up online provider, in fixed order. */
	private engine_choices(): EngineChoice[] {
		const { app, settings } = this.plugin;
		const has_secret = (name: string) => app.secretStorage.getSecret(name) !== null;
		const label = (endpoint: OnlineEndpoint): string => {
			if (endpoint.provider === 'mistral') return 'Mistral';
			if (endpoint.provider === 'groq') return 'Groq';
			return settings.customName || t('review.engine_custom');
		};
		return configured_endpoints(settings, has_secret).map((endpoint) => ({
			label: label(endpoint),
			engine: new OnlineEngine(app, endpoint),
		}));
	}

	/** Move an unwanted recording to the trash (respects Obsidian's "Deleted files" setting). */
	private async trash(audio: TFile): Promise<void> {
		try {
			await this.plugin.app.fileManager.trashFile(audio);
		} catch (e) {
			console.error('voice-notes: trashing audio failed', e);
		}
	}

	/** Show the recording indicator (status bar, ribbon, notice on mobile) and start the timer. */
	private show_indicator(): void {
		this.ribbon_el.addClass('voice-notes-recording');
		this.status_el.removeClass('voice-notes-hidden');
		if (Platform.isMobile) {
			this.notice = new Notice(this.indicator_text(), 0);
			this.notice.containerEl.addEventListener('click', () => void this.stop());
		}
		this.update_indicator();
		this.timer_id = window.setInterval(() => this.update_indicator(), TIMER_MS);
		this.plugin.registerInterval(this.timer_id);
	}

	/** Hide the recording indicator and stop the timer. */
	private hide_indicator(): void {
		if (this.timer_id !== null) window.clearInterval(this.timer_id);
		this.timer_id = null;
		this.ribbon_el.removeClass('voice-notes-recording');
		this.status_el.addClass('voice-notes-hidden');
		this.notice?.hide();
		this.notice = null;
	}

	/** Current indicator text with elapsed time. */
	private indicator_text(): string {
		return t('status.recording', { time: format_duration(this.recorder.duration_s) });
	}

	/** Refresh the timer text. */
	private update_indicator(): void {
		const text = this.indicator_text();
		this.status_el.setText(text);
		this.notice?.setMessage(text);
	}
}
