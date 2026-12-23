import { type App, ButtonComponent, getIcon, Menu, Modal, Notice, Platform, setIcon, setTooltip } from 'obsidian';
import type { EditKind } from '../edit_history';
import { type MessageKey, t } from '../i18n';
import { is_in_list, suggest_rules } from '../list_suggestions';
import type { ReplacementNote } from '../replacement_note';
import type { ReplacementRule } from '../replacements';
import { offset_marks, type TextMark, shift_marks } from '../text_marks';
import {
	all_boundary_points,
	apply_splits,
	extract_boundaries,
	insert_mark,
	mark_position,
	remove_marks,
	type SplitPoint,
	type SegmentTime,
	SPLIT_CHOICES_S,
	SPLIT_DEFAULT_S,
	split_options,
	snap_boundary,
	split_points,
	time_at,
} from '../transcript_marks';
import type { InsertDest } from '../insert_target';
import { AddToListModal } from './add_to_list_modal';
import { merge_transcript } from '../transcription/merge';
import { add_header_button } from './header_button';
import { LongPressLabels } from './long_press_labels';
import { MarkedTextArea, mark_label } from './marked_text_area';
import { SplitLengthModal } from './split_length_modal';
import { type EngineChoice, TranscribeBar, type TermsSent } from './transcribe_bar';
import { apply_keyboard } from './keyboard_toggle';
import { fit_to_viewport } from './viewport_fit';

/** Button icons; names differ between Obsidian versions, the first available one is used. */
const INSERT_ICONS = ['text-cursor-input', 'text-cursor', 'corner-down-left'];
const NEW_NOTE_ICONS = ['file-plus', 'file-plus-2', 'square-pen'];
const AUDIO_ICONS = ['file-audio', 'file-audio-2', 'file-music', 'file'];
const SPLIT_ICONS = ['pilcrow', 'wrap-text', 'text'];
const MARK_HERE_ICONS = ['bookmark-plus', 'bookmark', 'map-pin'];
const UNDO_ICONS = ['undo-2', 'undo', 'rotate-ccw'];
const KEYBOARD_ICONS = ['keyboard', 'type'];
/** The paused player is moved to the cursor only if it is at least this far off, in seconds. */
const CUE_TOLERANCE_S = 0.5;

/** First icon of `candidates` this Obsidian version knows. */
function first_icon(candidates: readonly string[]): string {
	return candidates.find((id) => getIcon(id) !== null) ?? candidates[0] ?? '';
}

/** Name of each undoable edit in "undo: …". */
const UNDO_LABELS: Record<EditKind, MessageKey> = {
	typing: 'undo.typing',
	transcript: 'undo.transcript',
	split: 'undo.split',
	mark: 'undo.mark',
	remove: 'undo.remove',
};

/** "30 s", "2 min" or "1:30 min" for a paragraph length in seconds. */
function duration_label(seconds: number): string {
	if (seconds < 60) return `${seconds} s`;
	const rest = seconds % 60;
	return rest === 0 ? `${seconds / 60} min` : `${Math.floor(seconds / 60)}:${String(rest).padStart(2, '0')} min`;
}

/** Word behind a button icon; hidden by CSS while its row is narrow. */
function add_word(button: ButtonComponent, word: string): void {
	if (word) button.buttonEl.createSpan({ cls: 'marked-transcript-button-word', text: word });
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
	/** Split into paragraphs with time marks right after each transcription. */
	auto_split: boolean;
	/** Default: marks start a new paragraph (else inline). */
	marker_paragraphs: boolean;
	/** Mobile, default of the keyboard switch: the on-screen keyboard opens on tap. */
	keyboard_on_tap: boolean;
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
	private split_button: HTMLElement | null = null;
	/** Stops fitting the window to the viewport (phone). */
	private stop_fit: (() => void) | null = null;
	/** The user has put the cursor into the text since the last transcription. */
	private cursor_set = false;
	/** "Jump marker here", highlighted while the cursor is near a segment boundary. */
	private mark_here_button: HTMLElement | null = null;
	private undo_button: HTMLButtonElement | null = null;
	/** On-screen keyboard opens on tap (mobile; default from the settings, for this window). */
	private keyboard_on = true;
	/** Player of the recording at the top. */
	private player: HTMLAudioElement | null = null;
	/** Paragraph length last chosen for splitting, in seconds. */
	private split_s: number = SPLIT_DEFAULT_S;
	/** Marks start a new paragraph (else inline); changed in the split menu. */
	private paragraphs: boolean;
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
		this.paragraphs = opts.marker_paragraphs;
	}

	/** Build the window content. */
	onOpen(): void {
		this.containerEl.addClass('marked-transcript-top-modal', 'marked-transcript-review-container');
		this.modalEl.addClass('marked-transcript-review');
		this.keyboard_on = !Platform.isMobile || this.opts.keyboard_on_tap;
		this.setTitle(this.opts.title ?? t('review.title'));
		const { contentEl } = this;

		this.add_player(contentEl);
		this.transcribe_bar = new TranscribeBar(contentEl, {
			choices: this.opts.engines,
			recording: this.opts.recording,
			language: this.opts.language,
			load_terms: async () =>
				this.opts.send_terms ? (await this.opts.replacements.read()).terms : [],
			// Boundaries and marks only make sense with a saved file to jump into.
			timestamps: () => this.save_audio,
			on_result: (transcript, terms, times) => void this.apply_transcript(transcript, terms, times),
		});
		this.add_mark_buttons(this.transcribe_bar.bar_el);
		this.add_list_button(this.transcribe_bar.bar_el);
		const text_area = new MarkedTextArea(contentEl, {
			placeholder: t('review.text_placeholder'),
			on_change: (value) => {
				this.text = value;
				this.show_mark_buttons();
			},
			on_cursor_mark: (mark) => this.show_hint(mark),
			on_cursor_moved: (pos) => {
				this.cursor_set = true;
				this.show_mark_buttons();
				this.cue_player(pos);
			},
			on_cursor: (pos) => this.show_snap(pos),
		});
		this.text_area = text_area;
		this.replaced_el = contentEl.createDiv({ cls: 'marked-transcript-hint marked-transcript-hidden' });

		this.add_audio_toggles(contentEl);
		this.add_buttons(contentEl);

		this.scope.register(['Mod'], 'Enter', () => {
			void this.insert('cursor');
			return false;
		});
		apply_keyboard(text_area.text_area.inputEl, this.keyboard_on, false);
		text_area.text_area.inputEl.focus();
		// Phone: the window fills the room above the keyboard (styles.css).
		if (Platform.isPhone) this.stop_fit = fit_to_viewport(this.modalEl);
	}

	/** Report how the window was closed. */
	onClose(): void {
		this.stop_fit?.();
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
		this.player = parent.createEl('audio', {
			cls: 'marked-transcript-player',
			attr: { controls: '', preload: 'metadata', src: this.audio_url },
		});
	}

	/**
	 * Apply the replacement list, turn the segment placeholders into boundary marks, then put the
	 * transcript into the text field (merge_transcript).
	 */
	private async apply_transcript(raw: string, terms: TermsSent, times: SegmentTime[]): Promise<void> {
		const processed = await this.opts.replacements.postprocess(raw, this.opts.send_terms);
		const { count } = processed;
		const { text: transcript, marks } = extract_boundaries(processed.text, processed.marks, times);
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
		this.cursor_set = false;
		this.last_transcript = merged.text;
		this.replaced_count = count;
		this.terms_sent = terms;
		// Cursor and view at the start of the new transcript (also when appended to own text).
		this.text_area?.set_value(merged.text, all_marks, merged.text.length - transcript.length);
		this.text_area?.text_area.inputEl.focus();
		this.show_mark_buttons();
		if (this.opts.auto_split) this.split_every(this.split_s, false);
	}

	/**
	 * "Split" and "jump marker here" in the engine row, shown while the text has segment
	 * boundaries.
	 */
	private add_mark_buttons(bar: HTMLElement): void {
		const labels = new LongPressLabels(bar, '.marked-transcript-icon-button');
		const add = (icons: readonly string[], tooltip: string, action: (evt: MouseEvent) => void) =>
			new ButtonComponent(bar)
				.setIcon(first_icon(icons))
				.setTooltip(tooltip)
				.setClass('marked-transcript-icon-button')
				.onClick((evt) => {
					if (!labels.consume_click()) action(evt);
				}).buttonEl;
		// Phone: "undo" and the keyboard switch sit at the right end of the audio row, if there is one.
		if (!Platform.isPhone || this.opts.audio_toggles === 'none') this.add_edit_tools(bar, labels);
		this.split_button = add(SPLIT_ICONS, t('review.split'), (evt) => this.open_split_menu({ x: evt.clientX, y: evt.clientY }));
		this.mark_here_button = add(MARK_HERE_ICONS, t('review.mark_here'), () => this.mark_here());
		this.show_mark_buttons();
	}

	/** "Undo" and, on mobile, the switch for the on-screen keyboard. */
	private add_edit_tools(parent: HTMLElement, labels: LongPressLabels): void {
		this.undo_button = new ButtonComponent(parent)
			.setIcon(first_icon(UNDO_ICONS))
			.setTooltip(t('review.undo_none'))
			.setClass('marked-transcript-icon-button')
			.onClick(() => {
				if (!labels.consume_click()) this.undo();
			}).buttonEl;
		if (!Platform.isMobile) return;
		const look = { icon: first_icon(KEYBOARD_ICONS), word: '', tooltip: t('review.keyboard') };
		this.add_toggle_button(parent, labels, look, this.keyboard_on, (on) => {
			this.keyboard_on = on;
			const input = this.text_area?.text_area.inputEl;
			if (input) apply_keyboard(input, on, true);
		});
		this.show_mark_buttons();
	}

	/**
	 * Show the marker buttons only while there are boundaries to take the times from ("jump marker
	 * here" also only once the user has put the cursor into the text); "undo" names
	 * the edit it takes back and is greyed out without one.
	 */
	private show_mark_buttons(): void {
		const has = this.marks().some((m) => m.kind === 'boundary');
		this.split_button?.toggleClass('marked-transcript-hidden', !has);
		this.mark_here_button?.toggleClass('marked-transcript-hidden', !has || !this.cursor_set);
		const button = this.undo_button;
		if (!button) return;
		const kind = this.text_area?.undo_kind() ?? null;
		button.disabled = kind === null;
		setTooltip(button, kind ? t('review.undo', { action: t(UNDO_LABELS[kind]) }) : t('review.undo_none'));
	}

	/** Highlight "jump marker here" while the cursor is within reach of a segment boundary. */
	private show_snap(pos: number | null): void {
		const near = pos !== null && snap_boundary(this.marks(), pos) !== null;
		this.mark_here_button?.toggleClass('is-active', near);
	}

	/**
	 * Move the paused player to the recording time at text position `pos` (estimated from the
	 * segment boundaries, a bit early); a playing player is left alone.
	 */
	private cue_player(pos: number): void {
		const player = this.player;
		if (!player || !player.paused) return;
		const seconds = time_at(this.marks(), this.text.length, pos);
		if (seconds !== null && Math.abs(player.currentTime - seconds) >= CUE_TOLERANCE_S) player.currentTime = seconds;
	}

	/** Take back the last edit of the text field. */
	private undo(): void {
		this.text_area?.undo();
		this.show_mark_buttons();
	}

	/**
	 * Menu of "split": at every segment, paragraph lengths (last one checked), a length of one's
	 * own, "new paragraph" (the menu stays open) and removing all marks.
	 */
	private open_split_menu(at: { x: number; y: number }): void {
		const menu = new Menu();
		menu.addItem((item) =>
			item.setTitle(t('review.split_all')).onClick(() => this.apply_points(all_boundary_points, true)),
		);
		const choices: number[] = [...SPLIT_CHOICES_S];
		if (!choices.includes(this.split_s)) choices.push(this.split_s);
		for (const seconds of choices.sort((a, b) => a - b)) {
			menu.addItem((item) =>
				item
					.setTitle(t('review.split_every', { time: duration_label(seconds) }))
					.setChecked(seconds === this.split_s)
					.onClick(() => this.split_every(seconds, true)),
			);
		}
		menu.addItem((item) =>
			item.setTitle(t('review.split_custom')).onClick(() => {
				new SplitLengthModal(this.app, this.split_s, (seconds) => this.split_every(seconds, true)).open();
			}),
		);
		menu.addSeparator();
		menu.addItem((item) =>
			item
				.setTitle(t('review.marker_paragraphs'))
				.setChecked(this.paragraphs)
				.onClick(() => {
					this.paragraphs = !this.paragraphs;
					this.open_split_menu(at);
				}),
		);
		menu.addSeparator();
		menu.addItem((item) => item.setTitle(t('review.remove_marks')).onClick(() => this.remove_all_marks()));
		menu.showAtPosition(at);
	}

	/** Split into paragraphs of about `seconds` (remembered for the next split). */
	private split_every(seconds: number, tell: boolean): void {
		this.split_s = seconds;
		const opts = split_options(seconds);
		this.apply_points((text, marks) => split_points(text, marks, opts), tell);
	}

	/** Insert marks where `find` says (new paragraph or inline); `tell`: notice if there is none. */
	private apply_points(find: (text: string, marks: TextMark[]) => SplitPoint[], tell: boolean): void {
		const area = this.text_area;
		if (!area) return;
		const text = area.get_value();
		const points = find(text, this.marks());
		if (points.length === 0) {
			if (tell) new Notice(t('notice.nothing_to_split'));
			return;
		}
		const next = apply_splits(text, this.marks(), points, this.paragraphs);
		area.replace_value(next.text, next.marks, area.text_area.inputEl.selectionStart, 'split');
	}

	/** Remove all time marks and join the paragraphs they started. */
	private remove_all_marks(): void {
		const area = this.text_area;
		if (!area) return;
		const next = remove_marks(area.get_value(), this.marks());
		area.replace_value(next.text, next.marks, Math.min(area.text_area.inputEl.selectionStart, next.text.length), 'remove');
	}

	/** New paragraph with a time mark at the cursor (snapped to a boundary or word start). */
	private mark_here(): void {
		const area = this.text_area;
		if (!area) return;
		const text = area.get_value();
		const pos = mark_position(text, this.marks(), area.text_area.inputEl.selectionStart);
		const seconds = time_at(this.marks(), text.length, pos);
		if (seconds === null) return;
		const next = insert_mark(text, pos, seconds, this.paragraphs);
		area.replace_value(next.text, shift_marks(text, next.text, this.marks()), next.cursor, 'mark');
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
		el.toggleClass('marked-transcript-hidden', parts.length === 0);
		el.setText(parts.join(' · '));
	}

	/** "Add to list" at the right end of the engine row (it compares the transcripts). */
	private add_list_button(bar: HTMLElement): void {
		const labels = new LongPressLabels(bar, '.marked-transcript-icon-button');
		new ButtonComponent(bar)
			.setIcon('list-plus')
			.setTooltip(t('review.add_to_list'))
			.setClass('marked-transcript-icon-button')
			.setClass('marked-transcript-add-to-list')
			.onClick(() => {
				if (!labels.consume_click()) void this.add_to_list();
			});
	}

	/**
	 * Row "Audio" with on/off icon buttons "save" and "link"; "link" only while saving.
	 * Buttons as far as they apply.
	 */
	private add_audio_toggles(parent: HTMLElement): void {
		const toggles = this.opts.audio_toggles;
		if (toggles === 'none') return;
		const wrap = parent.createDiv({ cls: 'marked-transcript-words-wrap' });
		const row = wrap.createDiv({ cls: 'marked-transcript-audio-toggles' });
		const head = row.createDiv({ cls: 'marked-transcript-audio-label' });
		setIcon(head.createSpan({ cls: 'marked-transcript-audio-icon' }), first_icon(AUDIO_ICONS));
		head.createSpan({ text: t('review.word_audio') });
		const labels = new LongPressLabels(row, '.marked-transcript-icon-button');
		// "Link" needs a saved file: shown only while saving.
		const needs_save: HTMLElement[] = [];
		if (toggles === 'save-and-link') {
			const save = { icon: 'save', word: t('review.word_save'), tooltip: t('review.save_audio') };
			this.add_toggle_button(row, labels, save, this.save_audio, (on) => {
				this.save_audio = on;
				for (const el of needs_save) el.toggleClass('marked-transcript-hidden', !on);
			});
		}
		const link_look = { icon: 'link', word: t('review.word_link'), tooltip: t('review.link_audio') };
		needs_save.push(
			this.add_toggle_button(row, labels, link_look, this.link_audio, (on) => {
				this.link_audio = on;
			}),
		);
		for (const el of needs_save) el.toggleClass('marked-transcript-hidden', !this.save_audio);
		if (Platform.isPhone) this.add_edit_tools(row.createDiv({ cls: 'marked-transcript-row-end' }), labels);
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
			.setClass('marked-transcript-icon-button')
			.setClass('marked-transcript-toggle-button');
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

	/** Trash button on the left (desktop, tablet: in the title row), apart from the insert buttons. */
	private add_buttons(parent: HTMLElement): void {
		const wrap = parent.createDiv({ cls: 'marked-transcript-words-wrap' });
		const buttons = wrap.createDiv({ cls: 'modal-button-container marked-transcript-review-buttons' });
		const labels = new LongPressLabels(buttons, '.marked-transcript-icon-button');
		const add = (icon: string, word: string, tooltip: string, action: () => void) =>
			new ButtonComponent(buttons)
				.setIcon(icon)
				.setTooltip(tooltip)
				.setClass('marked-transcript-icon-button')
				.then((button) => add_word(button, word))
				.onClick(() => {
					if (!labels.consume_click()) action();
				});
		const discard = t(this.opts.discards_audio ? 'review.discard' : 'review.discard_text');
		// Desktop and tablet: in the title row left of ×; phone (or × not found): in this row.
		const in_header =
			!Platform.isPhone &&
			add_header_button(this.modalEl, 'trash-2', discard, 'marked-transcript-discard', () =>
				this.discard(),
			);
		if (!in_header) {
			add('trash-2', '', discard, () => this.discard())
				.setClass('marked-transcript-discard')
				.setDestructive();
		}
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
			console.error('marked-transcript: insert failed', e);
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
			console.error('marked-transcript: copy failed', e);
			new Notice(t('notice.copy_failed'));
		}
	}
}
