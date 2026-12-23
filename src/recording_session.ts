import { Notice, Platform, type TFile } from 'obsidian';
import type { RecordRequest } from './api';
import { save_audio_file } from './audio_store';
import { t } from './i18n';
import { capture_target, deliver_text, type InsertTarget, resolve_marks } from './insert_target';
import type MainPlugin from './main';
import { Recorder, type RecordingResult } from './recorder';
import { ReplacementNote } from './replacement_note';
import { audio_folder_for } from './audio_folder_rules';
import { dump_note } from './settings';
import { engine_choices } from './transcription/engine_choices';
import { ReviewModal } from './views/review_modal';
import { audio_base_name, format_duration, mime_to_ext } from './voice_note_format';

/** Refresh interval of the recording timer, in ms. */
const TIMER_MS = 1000;

/** Where the text of a recording goes: remembered editor cursor, or another plugin (API). */
type Target = { kind: 'editor'; target: InsertTarget | null } | { kind: 'api'; request: RecordRequest };

/** Note the text of a recording will end up in, if known (decides the audio folder). */
function target_note(target: Target): string | null {
	if (target.kind === 'editor') return target.target?.file_path ?? null;
	const path = target.request.note_path;
	return typeof path === 'string' ? path : null;
}

/** Drives one recording at a time: start/stop, recording indicator, saving, review window. */
export class RecordingSession {
	private readonly recorder = new Recorder();
	private readonly status_el: HTMLElement;
	/** Sticky notice with timer on mobile (no status bar there). */
	private notice: Notice | null = null;
	private timer_id: number | null = null;
	private target: Target = { kind: 'editor', target: null };
	private stopping = false;
	/** True while the recording indicator is shown; changes are reported to `listeners`. */
	private indicator_on = false;
	private readonly listeners = new Set<(recording: boolean) => void>();

	constructor(
		private readonly plugin: MainPlugin,
		private readonly ribbon_el: HTMLElement,
	) {
		this.status_el = plugin.addStatusBarItem();
		this.status_el.addClass('marked-transcript-status', 'mod-clickable', 'marked-transcript-hidden');
		plugin.registerDomEvent(this.status_el, 'click', () => void this.toggle());
	}

	/** True while recording. */
	get is_recording(): boolean {
		return this.recorder.is_recording;
	}

	/**
	 * Start recording, or stop and open the review window. With `request` (API) the text goes to
	 * the caller instead of the editor.
	 */
	async toggle(request?: RecordRequest): Promise<void> {
		if (this.recorder.is_recording) await this.stop();
		else await this.start(request);
	}

	/** Start a recording and remember where the text will go. */
	async start(request?: RecordRequest): Promise<void> {
		if (this.recorder.is_recording || this.stopping) return;
		this.target = request
			? { kind: 'api', request }
			: { kind: 'editor', target: capture_target(this.plugin.app) };
		try {
			await this.recorder.start();
		} catch (e) {
			console.error('marked-transcript: microphone unavailable', e);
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
			const audio = await this.save_audio(result, target_note(this.target));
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

	/** Report when a recording starts or ends; returns the unsubscribe. */
	on_change(listener: (recording: boolean) => void): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	/** Tell the listeners about a change of the recording state. */
	private set_indicator_on(on: boolean): void {
		if (on === this.indicator_on) return;
		this.indicator_on = on;
		for (const listener of this.listeners) {
			try {
				listener(on);
			} catch (e) {
				console.error('marked-transcript: recording listener failed', e);
			}
		}
	}

	/** Release the microphone on plugin unload. */
	dispose(): void {
		this.recorder.cancel();
		this.hide_indicator();
	}

	/** Write the recording to the audio folder of `note_path` right away (survives crashes). */
	private async save_audio(result: RecordingResult, note_path: string | null): Promise<TFile | null> {
		const { audioFolderRules, audioFolder } = this.plugin.settings;
		try {
			return await save_audio_file(
				this.plugin.app,
				audio_folder_for(audioFolderRules, audioFolder, note_path),
				audio_base_name(new Date()),
				mime_to_ext(result.mime),
				await result.blob.arrayBuffer(),
			);
		} catch (e) {
			console.error('marked-transcript: saving audio failed', e);
			new Notice(t('notice.save_failed'));
			return null;
		}
	}

	/** Open the review window for a finished recording. */
	private open_review(audio: TFile | null, recording: Blob, target: Target): void {
		const { app, settings } = this.plugin;
		new ReviewModal(app, {
			recording,
			engines: engine_choices(app, settings),
			language: settings.language,
			replacements: new ReplacementNote(app, settings.replacementsFile),
			send_terms: settings.sendTerms,
			audio_toggles: audio ? 'save-and-link' : 'none',
			discards_audio: audio !== null,
			save_audio: settings.saveAudio,
			link_audio: settings.linkAudio,
			auto_split: settings.autoSplit,
			marker_paragraphs: settings.markerParagraphs,
			keyboard_on_tap: settings.keyboardOnTap,
			insert_only: target.kind === 'api',
			on_insert: async (text, choice) => {
				const saved = choice.save_audio ? audio : null;
				const linked = choice.link_audio ? audio : null;
				if (target.kind === 'api') {
					const marked = resolve_marks(app, text, saved, target_note(target) ?? '');
					await target.request.on_text(marked.trim(), linked);
				} else await deliver_text(app, choice.dest, target.target, dump_note(settings), text, linked, saved);
			},
			on_close: (outcome) => {
				// Esc/× keeps the recording; only an explicit discard or "don't save" removes it.
				const drop =
					outcome.kind === 'discarded' || (outcome.kind === 'inserted' && !outcome.save_audio);
				if (drop && audio) void this.trash(audio);
			},
		}).open();
	}

	/** Move an unwanted recording to the trash (respects Obsidian's "Deleted files" setting). */
	private async trash(audio: TFile): Promise<void> {
		try {
			await this.plugin.app.fileManager.trashFile(audio);
		} catch (e) {
			console.error('marked-transcript: trashing audio failed', e);
		}
	}

	/** Show the recording indicator (status bar, ribbon, notice on mobile) and start the timer. */
	private show_indicator(): void {
		this.ribbon_el.addClass('marked-transcript-recording');
		this.status_el.removeClass('marked-transcript-hidden');
		if (Platform.isMobile) {
			this.notice = new Notice(this.indicator_text(), 0);
			this.notice.containerEl.addEventListener('click', () => void this.stop());
		}
		this.update_indicator();
		this.timer_id = window.setInterval(() => this.update_indicator(), TIMER_MS);
		this.plugin.registerInterval(this.timer_id);
		this.set_indicator_on(true);
	}

	/** Hide the recording indicator and stop the timer. */
	private hide_indicator(): void {
		if (this.timer_id !== null) window.clearInterval(this.timer_id);
		this.timer_id = null;
		this.ribbon_el.removeClass('marked-transcript-recording');
		this.status_el.addClass('marked-transcript-hidden');
		this.notice?.hide();
		this.notice = null;
		this.set_indicator_on(false);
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
