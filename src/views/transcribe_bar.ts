import { ButtonComponent, Notice } from 'obsidian';
import { t } from '../i18n';
import { type SegmentTime, timed_transcript } from '../transcript_marks';
import { type TranscriptionEngine, TranscriptionError } from '../transcription/engine';

/** Refresh interval of the elapsed-time display, in ms. */
const TICK_MS = 1000;

/** One engine button in the review window. */
export interface EngineChoice {
	label: string;
	engine: TranscriptionEngine;
}

/** Inputs of the transcription bar. */
export interface TranscribeBarOptions {
	choices: EngineChoice[];
	recording: Blob;
	language: string;
	/** Vocabulary terms for the engine, loaded before each run. */
	load_terms: () => Promise<readonly string[]>;
	/** Ask for timestamps (segment boundaries in the text); read before each run. */
	timestamps: () => boolean;
	/**
	 * Receives the transcript of a successful run, how many terms were sent of how many, and the
	 * segment times (one per `BOUNDARY` in the text; empty without timestamps).
	 */
	on_result: (text: string, terms: TermsSent, times: SegmentTime[]) => void;
}

/** Terms sent with a run: `sent` of `total` (fewer if the endpoint's limit cut the list). */
export interface TermsSent {
	sent: number;
	total: number;
}

/** Row of engine buttons; while running, a status line with elapsed time and a cancel button. */
export class TranscribeBar {
	/** Row of engine buttons; callers may add own buttons at its end. */
	readonly bar_el: HTMLElement;
	private readonly buttons: ButtonComponent[] = [];
	private readonly status_el: HTMLElement;
	private readonly status_text: HTMLElement;
	private controller: AbortController | null = null;
	private timer_id: number | null = null;

	constructor(
		parent: HTMLElement,
		private readonly opts: TranscribeBarOptions,
	) {
		const bar = parent.createDiv({ cls: 'marked-transcript-transcribe-bar' });
		this.bar_el = bar;
		if (opts.choices.length === 0) {
			bar.createDiv({ cls: 'marked-transcript-hint', text: t('review.no_engine') });
		}
		for (const choice of opts.choices) {
			const button = new ButtonComponent(bar)
				.setButtonText(choice.label)
				.setTooltip(t('review.transcribe_tooltip', { name: choice.label }))
				.onClick(() => void this.run(choice));
			this.buttons.push(button);
		}
		this.status_el = parent.createDiv({ cls: 'marked-transcript-transcribe-status marked-transcript-hidden' });
		this.status_text = this.status_el.createSpan();
		new ButtonComponent(this.status_el)
			.setButtonText(t('review.cancel_transcription'))
			.onClick(() => this.abort());
	}

	/** True while a transcription runs. */
	get running(): boolean {
		return this.controller !== null;
	}

	/** Cancel a running transcription; its result is discarded. */
	abort(): void {
		this.controller?.abort();
	}

	/** Transcribe the recording with one engine and hand over the text. */
	private async run(choice: EngineChoice): Promise<void> {
		if (this.controller) return;
		const controller = new AbortController();
		this.controller = controller;
		this.set_running(choice.label);
		try {
			const terms = await this.opts.load_terms();
			const timestamps = this.opts.timestamps();
			const transcript = await choice.engine.transcribe(this.opts.recording, {
				language: this.opts.language,
				signal: controller.signal,
				terms,
				timestamps,
			});
			const timed = timestamps && transcript.segments ? timed_transcript(transcript.segments) : null;
			const text = timed?.text ?? transcript.text;
			if (controller.signal.aborted) return;
			const sent = choice.engine.count_sent_terms?.(terms) ?? 0;
			if (text) this.opts.on_result(text, { sent, total: terms.length }, timed?.times ?? []);
			else new Notice(t('notice.transcript_empty'));
		} catch (e) {
			this.report(e, choice.label);
		} finally {
			this.controller = null;
			this.set_idle();
		}
	}

	/** Show a user message for a failed run; aborts stay silent. */
	private report(e: unknown, name: string): void {
		if (e instanceof TranscriptionError && e.kind === 'aborted') return;
		console.error(`marked-transcript: transcription with ${name} failed`, e);
		if (!(e instanceof TranscriptionError)) {
			new Notice(t('notice.transcription_failed', { name }));
			return;
		}
		switch (e.kind) {
			case 'missing-key':
				new Notice(t('notice.missing_key', { name }));
				break;
			case 'too-large':
				new Notice(t('notice.too_large', { name }));
				break;
			case 'network':
				new Notice(t('notice.network', { name }));
				break;
			case 'http':
				new Notice(t('notice.http', { name, status: e.status ?? '?', message: e.message }), 10000);
				break;
			case 'bad-response':
				new Notice(t('notice.bad_response', { name }));
				break;
		}
	}

	/** Disable the buttons and show the status line with a running timer. */
	private set_running(name: string): void {
		for (const button of this.buttons) button.setDisabled(true);
		this.status_el.removeClass('marked-transcript-hidden');
		const started = Date.now();
		const update = () => {
			const seconds = Math.floor((Date.now() - started) / 1000);
			this.status_text.setText(t('review.transcribing', { name, seconds }));
		};
		update();
		this.timer_id = window.setInterval(update, TICK_MS);
	}

	/** Enable the buttons and hide the status line. */
	private set_idle(): void {
		if (this.timer_id !== null) window.clearInterval(this.timer_id);
		this.timer_id = null;
		for (const button of this.buttons) button.setDisabled(false);
		this.status_el.addClass('marked-transcript-hidden');
	}
}
