import { type App, ButtonComponent, getIcon, Modal, Notice, setIcon } from 'obsidian';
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
import { type EngineChoice, TranscribeBar, type TermsSent } from './transcribe_bar';

/** Button icons; names differ between Obsidian versions, the first available one is used. */
const INSERT_ICONS = ['text-cursor-input', 'text-cursor', 'corner-down-left'];
const NEW_NOTE_ICONS = ['file-plus', 'file-plus-2', 'square-pen'];
const AUDIO_ICONS = ['file-audio', 'file-audio-2', 'file-music', 'file'];
const MARKER_ICONS = ['bookmark', 'map-pin'];

/** First icon of `candidates` this Obsidian version knows. */
function first_icon(candidates: readonly string[]): string {
	return candidates.find((id) => getIcon(id) !== null) ?? candidates[0] ?? '';
}

/** Word behind a button icon; hidden by CSS while its row is narrow. */
function add_word(button: ButtonComponent, word: string): void {
	if (word) button.buttonEl.createSpan({ cls: 'voice-notes-button-word', text: word });
}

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
	/** Default of the "markers" toggle (timestamps while the audio is saved). */
	markers: boolean;
	/** Only "Insert" (text goes back to another plugin through the API), no new note or dump. */
	insert_only?: boolean;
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
	/** Terms of the last run, to tell when the provider's limit cut the list. */
	private terms_sent: TermsSent = { sent: 0, total: 0 };
	/** Text field content right after the last transcription; base for list suggestions. */
	private last_transcript: string | null = null;
	private save_audio: boolean;
	private link_audio: boolean;
	private markers: boolean;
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
		this.markers = opts.markers;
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
			markers: () => this.markers && this.save_audio,
			on_result: (transcript, terms) => void this.apply_transcript(transcript, terms),
		});
		this.add_list_button(this.transcribe_bar.bar_el);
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
	private async apply_transcript(raw: string, terms: TermsSent): Promise<void> {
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
		this.terms_sent = terms;
		this.text_area?.set_value(merged.text, all_marks);
		this.text_area?.text_area.inputEl.focus();
	}

	/** Marks of the text field. */
	private marks(): TextMark[] {
		return this.text_area?.get_marks() ?? [];
	}

	/**
	 * Heard word of the mark at the cursor, else how many replacements and, if the provider's limit
	 * cut the terms, how many were sent; hidden for none.
	 */
	private show_hint(mark: TextMark | null): void {
		const el = this.replaced_el;
		if (!el) return;
		const count = this.replaced_count;
		const { sent, total } = this.terms_sent;
		const parts: string[] = [];
		if (mark) parts.push(mark_label(mark));
		else {
			if (count === 1) parts.push(t('review.replaced_one'));
			else if (count > 1) parts.push(t('review.replaced_many', { count }));
			if (sent < total) parts.push(t('review.terms_cut', { sent, total }));
		}
		el.toggleClass('voice-notes-hidden', parts.length === 0);
		el.setText(parts.join(' · '));
	}

	/** "Add to list" at the right end of the engine row (it compares the transcripts). */
	private add_list_button(bar: HTMLElement): void {
		const labels = new LongPressLabels(bar, '.voice-notes-icon-button');
		new ButtonComponent(bar)
			.setIcon('list-plus')
			.setTooltip(t('review.add_to_list'))
			.setClass('voice-notes-icon-button')
			.setClass('voice-notes-add-to-list')
			.onClick(() => {
				if (!labels.consume_click()) void this.add_to_list();
			});
	}

	/**
	 * Row "Audio" with on/off icon buttons "save", "link" and "markers"; the last two only while saving.
	 * Buttons as far as they apply.
	 */
	private add_audio_toggles(parent: HTMLElement): void {
		const toggles = this.opts.audio_toggles;
		if (toggles === 'none') return;
		const wrap = parent.createDiv({ cls: 'voice-notes-words-wrap' });
		const row = wrap.createDiv({ cls: 'voice-notes-audio-toggles' });
		const head = row.createDiv({ cls: 'voice-notes-audio-label' });
		setIcon(head.createSpan({ cls: 'voice-notes-audio-icon' }), first_icon(AUDIO_ICONS));
		head.createSpan({ text: t('review.word_audio') });
		const labels = new LongPressLabels(row, '.voice-notes-icon-button');
		// "Link" and "markers" need a saved file: shown only while saving.
		const needs_save: HTMLElement[] = [];
		if (toggles === 'save-and-link') {
			const save = { icon: 'save', word: t('review.word_save'), tooltip: t('review.save_audio') };
			this.add_toggle_button(row, labels, save, this.save_audio, (on) => {
				this.save_audio = on;
				for (const el of needs_save) el.toggleClass('voice-notes-hidden', !on);
			});
		}
		const link_look = { icon: 'link', word: t('review.word_link'), tooltip: t('review.link_audio') };
		needs_save.push(
			this.add_toggle_button(row, labels, link_look, this.link_audio, (on) => {
				this.link_audio = on;
			}),
		);
		const markers_look = { icon: first_icon(MARKER_ICONS), word: t('review.word_markers'), tooltip: t('review.markers') };
		needs_save.push(
			this.add_toggle_button(row, labels, markers_look, this.markers, (on) => {
				this.markers = on;
			}),
		);
		for (const el of needs_save) el.toggleClass('voice-notes-hidden', !this.save_audio);
	}

	/** Icon button that switches on and off (accent color while on); returns its element. */
	private add_toggle_button(
		row: HTMLElement,
		labels: LongPressLabels,
		look: { icon: string; word: string; tooltip: string },
		value: boolean,
		on_change: (on: boolean) => void,
	): HTMLElement {
		let on = value;
		const button = new ButtonComponent(row)
			.setIcon(look.icon)
			.setTooltip(look.tooltip)
			.setClass('voice-notes-icon-button')
			.setClass('voice-notes-toggle-button');
		add_word(button, look.word);
		const el = button.buttonEl;
		const show = () => {
			el.toggleClass('is-active', on);
			el.setAttr('aria-pressed', String(on));
		};
		button.onClick(() => {
			if (labels.consume_click()) return;
			on = !on;
			show();
			on_change(on);
		});
		show();
		return el;
	}

	/** Trash button on the left, apart from the insert buttons on the right. */
	private add_buttons(parent: HTMLElement): void {
		const wrap = parent.createDiv({ cls: 'voice-notes-words-wrap' });
		const buttons = wrap.createDiv({ cls: 'modal-button-container voice-notes-review-buttons' });
		const labels = new LongPressLabels(buttons, '.voice-notes-icon-button');
		const add = (icon: string, word: string, tooltip: string, action: () => void) =>
			new ButtonComponent(buttons)
				.setIcon(icon)
				.setTooltip(tooltip)
				.setClass('voice-notes-icon-button')
				.then((button) => add_word(button, word))
				.onClick(() => {
					if (!labels.consume_click()) action();
				});
		const discard = this.opts.discards_audio ? 'review.discard' : 'review.discard_text';
		add('trash-2', '', t(discard), () => this.discard())
			.setClass('voice-notes-discard')
			.setDestructive();
		add('copy', t('review.word_copy'), t('review.copy'), () => void this.copy());
		const only = this.opts.insert_only === true;
		if (!only) {
			add('inbox', t('review.word_dump'), t('review.dump_tooltip'), () => void this.insert('dump'));
			add(first_icon(NEW_NOTE_ICONS), t('review.word_note'), t('review.new_note_tooltip'), () =>
				void this.insert('new-note'),
			);
		}
		const insert_tooltip = t(only ? 'review.insert_api_tooltip' : 'review.insert_tooltip');
		add(first_icon(INSERT_ICONS), t('review.word_insert'), insert_tooltip, () =>
			void this.insert('cursor'),
		).setCta();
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
			on_add: async (sent, replace_only) => {
				await note.append(sent, replace_only);
				new Notice(t('notice.list_added', { count: sent.length + replace_only.length }));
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
