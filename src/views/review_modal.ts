import { type App, ButtonComponent, Modal, Notice, Setting, TextAreaComponent, type TFile } from 'obsidian';
import { t } from '../i18n';
import { merge_transcript } from '../transcription/merge';
import { LongPressLabels } from './long_press_labels';
import { type EngineChoice, TranscribeBar } from './transcribe_bar';

/** How the review window was closed. */
export type ReviewOutcome =
	/** Text inserted; the audio follows the "save audio" toggle. */
	| { kind: 'inserted'; save_audio: boolean }
	/** Discarded with the trash button: text and audio are thrown away. */
	| { kind: 'discarded' }
	/** Closed with Esc or ×: the audio is kept. */
	| { kind: 'dismissed' };

/** Inputs and callbacks of the review window. */
export interface ReviewOptions {
	/** Recording already written to the vault, or null if saving failed. */
	audio: TFile | null;
	/** Recorded audio for transcription (also available if saving failed). */
	recording: Blob;
	/** One button per set-up engine. */
	engines: EngineChoice[];
	/** Spoken language passed to the engines. */
	language: string;
	save_audio: boolean;
	link_audio: boolean;
	/**
	 * Insert the text at the remembered cursor, or into a new note if `new_note` is set.
	 * `link_audio` is already combined with "save audio".
	 */
	on_insert: (text: string, link_audio: boolean, new_note: boolean) => Promise<void>;
	/** Called once when the window closes. */
	on_close: (outcome: ReviewOutcome) => void;
}

/** Window after a recording: edit the text, choose what happens with the audio, insert. */
export class ReviewModal extends Modal {
	private text = '';
	/** Text field content that is still an unchanged transcript (replaced by the next run). */
	private untouched: string | null = null;
	private transcribe_bar: TranscribeBar | null = null;
	private text_area: TextAreaComponent | null = null;
	private save_audio: boolean;
	private link_audio: boolean;
	private busy = false;
	private outcome: ReviewOutcome = { kind: 'dismissed' };

	constructor(
		app: App,
		private readonly opts: ReviewOptions,
	) {
		super(app);
		this.save_audio = opts.save_audio && opts.audio !== null;
		this.link_audio = opts.link_audio;
	}

	/** Build the window content. */
	onOpen(): void {
		this.containerEl.addClass('voice-notes-top-modal');
		this.modalEl.addClass('voice-notes-review');
		this.setTitle(t('review.title'));
		const { contentEl } = this;

		this.transcribe_bar = new TranscribeBar(contentEl, {
			choices: this.opts.engines,
			recording: this.opts.recording,
			language: this.opts.language,
			on_result: (transcript) => this.apply_transcript(transcript),
		});
		const text_area = new TextAreaComponent(contentEl)
			.setPlaceholder(t('review.text_placeholder'))
			.onChange((value) => (this.text = value));
		text_area.inputEl.addClass('voice-notes-review-text');
		this.text_area = text_area;

		if (this.opts.audio) this.add_audio_toggles(contentEl);
		this.add_buttons(contentEl);

		this.scope.register(['Mod'], 'Enter', () => {
			void this.insert(false);
			return false;
		});
		text_area.inputEl.focus();
	}

	/** Report how the window was closed. */
	onClose(): void {
		this.transcribe_bar?.abort();
		this.contentEl.empty();
		this.opts.on_close(this.outcome);
	}

	/** Put a transcript into the text field (replace or append, see merge_transcript). */
	private apply_transcript(transcript: string): void {
		const merged = merge_transcript(this.text, this.untouched, transcript);
		this.text = merged.text;
		this.untouched = merged.untouched;
		this.text_area?.setValue(merged.text);
		this.text_area?.inputEl.focus();
	}

	/** Toggles "save audio" and "link audio" (link only while saving). */
	private add_audio_toggles(parent: HTMLElement): void {
		let link_setting: Setting | null = null;
		new Setting(parent).setName(t('review.save_audio')).addToggle((toggle) =>
			toggle.setValue(this.save_audio).onChange((value) => {
				this.save_audio = value;
				link_setting?.setDisabled(!value);
			}),
		);
		link_setting = new Setting(parent)
			.setName(t('review.link_audio'))
			.addToggle((toggle) =>
				toggle.setValue(this.link_audio).onChange((value) => (this.link_audio = value)),
			)
			.setDisabled(!this.save_audio);
	}

	/** Trash button on the left, apart from the insert buttons on the right. */
	private add_buttons(parent: HTMLElement): void {
		const buttons = parent.createDiv({ cls: 'modal-button-container voice-notes-review-buttons' });
		const labels = new LongPressLabels(buttons, '.voice-notes-icon-button');
		new ButtonComponent(buttons)
			.setIcon('trash-2')
			.setTooltip(t('review.discard'))
			.setClass('voice-notes-icon-button')
			.setClass('voice-notes-discard')
			.setDestructive()
			.onClick(() => {
				if (!labels.consume_click()) this.discard();
			});
		new ButtonComponent(buttons).setButtonText(t('review.copy')).onClick(() => void this.copy());
		new ButtonComponent(buttons)
			.setButtonText(t('review.new_note'))
			.setTooltip(t('review.new_note_tooltip'))
			.onClick(() => void this.insert(true));
		new ButtonComponent(buttons)
			.setButtonText(t('review.insert'))
			.setTooltip(t('review.insert_tooltip'))
			.setCta()
			.onClick(() => void this.insert(false));
	}

	/** Insert text (and audio embed) and close. */
	private async insert(new_note: boolean): Promise<void> {
		if (this.busy) return;
		const link = this.save_audio && this.link_audio;
		if (!this.text.trim() && !link) {
			new Notice(t('notice.nothing_to_insert'));
			return;
		}
		this.busy = true;
		try {
			await this.opts.on_insert(this.text, link, new_note);
			this.outcome = { kind: 'inserted', save_audio: this.save_audio };
			this.close();
		} catch (e) {
			console.error('voice-notes: insert failed', e);
			new Notice(t('notice.insert_failed'));
		} finally {
			this.busy = false;
		}
	}

	/** Throw away text and recording. */
	private discard(): void {
		this.outcome = { kind: 'discarded' };
		this.close();
	}

	/** Copy the text to the clipboard; the window stays open. */
	private async copy(): Promise<void> {
		try {
			await navigator.clipboard.writeText(this.text.trim());
			new Notice(t('notice.copied'));
		} catch (e) {
			console.error('voice-notes: copy failed', e);
			new Notice(t('notice.copy_failed'));
		}
	}
}
