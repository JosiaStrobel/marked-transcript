import { type App, ButtonComponent, Modal, Notice, Setting } from 'obsidian';
import { t } from '../i18n';
import { is_in_list, suggest_rules } from '../list_suggestions';
import type { ReplacementNote } from '../replacement_note';
import type { ReplacementRule } from '../replacements';
import { offset_marks, type TextMark } from '../text_marks';
import type { InsertDest } from '../insert_target';
import { AddToListModal } from './add_to_list_modal';
import { merge_transcript } from '../transcription/merge';
import { LongPressLabels } from './long_press_labels';
import { MarkedTextArea, mark_label } from './marked_text_area';
import { type EngineChoice, TranscribeBar } from './transcribe_bar';

/** How the review window was closed. */
export type ReviewOutcome =
	/** Text inserted; the audio follows the "save audio" toggle. */
	| { kind: 'inserted'; save_audio: boolean }
	/** Discarded with the trash button: text and audio are thrown away. */
	| { kind: 'discarded' }
	/** Closed with Esc or ×: the audio is kept. */
	| { kind: 'dismissed' };

/**
 * Audio toggles shown in the window: both (new recording, file from the device), only "link audio"
 * (file already in the vault, always kept) or none (saving the recording failed).
 */
export type AudioToggles = 'save-and-link' | 'link-only' | 'none';

/** State of the audio toggles and the chosen destination when inserting. */
export interface InsertChoice {
	save_audio: boolean;
	/** Already combined with "save audio". */
	link_audio: boolean;
	dest: InsertDest;
}

/** Inputs and callbacks of the review window. */
export interface ReviewOptions {
	/** Window title; defaults to "Voice note". */
	title?: string;
	/** Audio for transcription. */
	recording: Blob;
	audio_toggles: AudioToggles;
	/** True if the trash button also throws away the audio (new recordings only). */
	discards_audio: boolean;
	/** One button per set-up engine. */
	engines: EngineChoice[];
	/** Spoken language passed to the engines. */
	language: string;
	/** Replacement list: applied to every transcript, source of terms and new entries. */
	replacements: ReplacementNote;
	/** Send the terms of the list to the engines. */
	send_terms: boolean;
	save_audio: boolean;
	link_audio: boolean;
	/** Insert the text at the remembered cursor, into a new note or the thought dump. */
	on_insert: (text: string, choice: InsertChoice) => Promise<void>;
	/** Called once when the window closes. */
	on_close: (outcome: ReviewOutcome) => void;
}

/** Window after a recording: edit the text, choose what happens with the audio, insert. */
export class ReviewModal extends Modal {
	private text = '';
	/** Text field content that is still an unchanged transcript (replaced by the next run). */
	private untouched: string | null = null;
	private transcribe_bar: TranscribeBar | null = null;
	private text_area: MarkedTextArea | null = null;
	/** Hint below the text field: heard word at the cursor, else number of replacements. */
	private replaced_el: HTMLElement | null = null;
	/** Replacements in the last transcript, shown while the cursor is not in a marked word. */
	private replaced_count = 0;
	/** Text field content right after the last transcription; base for list suggestions. */
	private last_transcript: string | null = null;
	private save_audio: boolean;
	private link_audio: boolean;
	private busy = false;
	/** Object URL of the audio player, revoked on close. */
	private audio_url: string | null = null;
	private outcome: ReviewOutcome = { kind: 'dismissed' };

	constructor(
		app: App,
		private readonly opts: ReviewOptions,
	) {
		super(app);
		const toggles = opts.audio_toggles;
		this.save_audio = toggles === 'link-only' || (toggles === 'save-and-link' && opts.save_audio);
		this.link_audio = opts.link_audio;
	}

	/** Build the window content. */
	onOpen(): void {
		this.containerEl.addClass('voice-notes-top-modal');
		this.modalEl.addClass('voice-notes-review');
		this.setTitle(this.opts.title ?? t('review.title'));
		const { contentEl } = this;

		this.add_player(contentEl);
		this.transcribe_bar = new TranscribeBar(contentEl, {
			choices: this.opts.engines,
			recording: this.opts.recording,
			language: this.opts.language,
			load_terms: async () =>
				this.opts.send_terms ? (await this.opts.replacements.read()).terms : [],
			on_result: (transcript) => void this.apply_transcript(transcript),
		});
		const text_area = new MarkedTextArea(contentEl, {
			placeholder: t('review.text_placeholder'),
			on_change: (value) => (this.text = value),
			on_cursor_mark: (mark) => this.show_hint(mark),
		});
		this.text_area = text_area;
		this.replaced_el = contentEl.createDiv({ cls: 'voice-notes-hint voice-notes-hidden' });

		this.add_audio_toggles(contentEl);
		this.add_buttons(contentEl);

		this.scope.register(['Mod'], 'Enter', () => {
			void this.insert('cursor');
			return false;
		});
		text_area.text_area.inputEl.focus();
	}

	/** Report how the window was closed. */
	onClose(): void {
		this.transcribe_bar?.abort();
		this.text_area?.destroy();
		if (this.audio_url) URL.revokeObjectURL(this.audio_url);
		this.audio_url = null;
		this.contentEl.empty();
		this.opts.on_close(this.outcome);
	}

	/** Audio player for listening to the recording while correcting the text. */
	private add_player(parent: HTMLElement): void {
		this.audio_url = URL.createObjectURL(this.opts.recording);
		parent.createEl('audio', {
			cls: 'voice-notes-player',
			attr: { controls: '', preload: 'metadata', src: this.audio_url },
		});
	}

	/** Apply the replacement list, then put the transcript into the text field (merge_transcript). */
	private async apply_transcript(raw: string): Promise<void> {
		const { text: transcript, count, marks } = await this.opts.replacements.postprocess(
			raw,
			this.opts.send_terms,
		);
		const merged = merge_transcript(this.text, this.untouched, transcript);
		// Appended after user text: earlier marks stay, the new ones move behind that text.
		const all_marks: TextMark[] =
			merged.untouched === null
				? [
						...this.marks(),
						...offset_marks(marks, merged.text.length - transcript.length),
					]
				: marks;
		this.text = merged.text;
		this.untouched = merged.untouched;
		this.last_transcript = merged.text;
		this.replaced_count = count;
		this.text_area?.set_value(merged.text, all_marks);
		this.text_area?.text_area.inputEl.focus();
	}

	/** Marks of the text field. */
	private marks(): TextMark[] {
		return this.text_area?.get_marks() ?? [];
	}

	/** Heard word of the mark at the cursor, else how many replacements; hidden for none. */
	private show_hint(mark: TextMark | null): void {
		const el = this.replaced_el;
		if (!el) return;
		const count = this.replaced_count;
		el.toggleClass('voice-notes-hidden', !mark && count === 0);
		if (mark) el.setText(mark_label(mark));
		else el.setText(count === 1 ? t('review.replaced_one') : t('review.replaced_many', { count }));
	}

	/** Toggles "save audio" and "link audio" (link only while saving), as far as they apply. */
	private add_audio_toggles(parent: HTMLElement): void {
		const toggles = this.opts.audio_toggles;
		if (toggles === 'none') return;
		if (toggles === 'link-only') {
			new Setting(parent).setName(t('review.link_audio')).addToggle((toggle) =>
				toggle.setValue(this.link_audio).onChange((value) => (this.link_audio = value)),
			);
			return;
		}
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
			.setTooltip(t(this.opts.discards_audio ? 'review.discard' : 'review.discard_text'))
			.setClass('voice-notes-icon-button')
			.setClass('voice-notes-discard')
			.setDestructive()
			.onClick(() => {
				if (!labels.consume_click()) this.discard();
			});
		new ButtonComponent(buttons)
			.setIcon('list-plus')
			.setTooltip(t('review.add_to_list'))
			.setClass('voice-notes-icon-button')
			.onClick(() => {
				if (!labels.consume_click()) void this.add_to_list();
			});
		new ButtonComponent(buttons).setButtonText(t('review.copy')).onClick(() => void this.copy());
		new ButtonComponent(buttons)
			.setIcon('inbox')
			.setTooltip(t('review.dump_tooltip'))
			.setClass('voice-notes-icon-button')
			.onClick(() => {
				if (!labels.consume_click()) void this.insert('dump');
			});
		new ButtonComponent(buttons)
			.setButtonText(t('review.new_note'))
			.setTooltip(t('review.new_note_tooltip'))
			.onClick(() => void this.insert('new-note'));
		new ButtonComponent(buttons)
			.setButtonText(t('review.insert'))
			.setTooltip(t('review.insert_tooltip'))
			.setCta()
			.onClick(() => void this.insert('cursor'));
	}

	/** Insert text (and audio embed) at `dest` and close. */
	private async insert(dest: InsertDest): Promise<void> {
		if (this.busy) return;
		const link = this.save_audio && this.link_audio;
		if (!this.text.trim() && !link) {
			new Notice(t('notice.nothing_to_insert'));
			return;
		}
		this.busy = true;
		try {
			await this.opts.on_insert(this.text, { save_audio: this.save_audio, link_audio: link, dest });
			this.outcome = { kind: 'inserted', save_audio: this.save_audio };
			this.close();
		} catch (e) {
			console.error('voice-notes: insert failed', e);
			new Notice(t('notice.insert_failed'));
		} finally {
			this.busy = false;
		}
	}

	/**
	 * Suggest list entries from the corrections since the last transcript; without corrections, the
	 * selected text as a term. Entries already in the list are left out.
	 */
	private async add_to_list(): Promise<void> {
		const note = this.opts.replacements;
		let suggestions: ReplacementRule[] =
			this.last_transcript === null ? [] : suggest_rules(this.last_transcript, this.text);
		if (suggestions.length === 0) {
			const selected = this.selected_text();
			if (selected) suggestions = [{ from: '', to: selected }];
		}
		if (suggestions.length === 0) {
			new Notice(t('notice.list_nothing'));
			return;
		}
		const list = await note.read();
		const fresh = suggestions.filter((rule) => !is_in_list(list, rule));
		if (fresh.length === 0) {
			new Notice(t('notice.list_known'));
			return;
		}
		new AddToListModal(this.app, {
			suggestions: fresh,
			path: note.path,
			on_add: async (rules) => {
				await note.append(rules);
				new Notice(t('notice.list_added', { count: rules.length }));
			},
		}).open();
	}

	/** Selected text of the text field (kept while the field is not focused), trimmed. */
	private selected_text(): string {
		const input = this.text_area?.text_area.inputEl;
		if (!input) return '';
		return input.value.slice(input.selectionStart, input.selectionEnd).replace(/\s+/g, ' ').trim();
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
