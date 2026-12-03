import { TextAreaComponent } from 'obsidian';
import { t } from '../i18n';
import { type MarkKind, mark_at, shift_marks, type TextMark } from '../text_marks';

/** CSS class per mark kind. */
const MARK_CLASS: Record<MarkKind, string> = {
	replaced: 'voice-notes-mark',
	deleted: 'voice-notes-mark mod-deleted',
	term: 'voice-notes-mark mod-term',
};

/** Half width in px of the hover area of an empty mark (deleted words without a space left). */
const EMPTY_MARK_HOVER_PX = 5;

/** What a mark stands for: heard text, deleted text or a list term. */
export function mark_label(mark: TextMark): string {
	if (mark.kind === 'term') return t('review.list_term');
	if (mark.kind === 'deleted') return t('review.deleted', { text: mark.from });
	return t('review.heard', { text: mark.from });
}

/** Callbacks of the marked text field. */
export interface MarkedTextAreaOptions {
	placeholder: string;
	/** Text changed by the user. */
	on_change: (value: string) => void;
	/** Mark at the cursor changed (null: cursor not in a marked word). */
	on_cursor_mark: (mark: TextMark | null) => void;
}

/**
 * Text field that highlights marked words (replacements) on a backdrop behind the transparent
 * textarea, so editing, undo and the on-screen keyboard stay those of a normal textarea. Mouse hover
 * over a marked word shows what was heard or deleted (or that it is a list term); touch and pen use the cursor (`on_cursor_mark`).
 */
export class MarkedTextArea {
	readonly text_area: TextAreaComponent;
	private readonly backdrop: HTMLElement;
	private readonly tip: HTMLElement;
	private marks: TextMark[] = [];
	private value = '';
	private cursor_mark: TextMark | null = null;
	private hover_mark: TextMark | null = null;
	private readonly resize_observer: ResizeObserver;

	constructor(
		parent: HTMLElement,
		private readonly opts: MarkedTextAreaOptions,
	) {
		const wrap = parent.createDiv({ cls: 'voice-notes-marked' });
		this.backdrop = wrap.createDiv({ cls: 'voice-notes-marked-backdrop' });
		this.text_area = new TextAreaComponent(wrap)
			.setPlaceholder(opts.placeholder)
			.onChange((value) => this.on_input(value));
		this.tip = wrap.createDiv({ cls: 'voice-notes-mark-tip voice-notes-hidden' });

		const input = this.text_area.inputEl;
		input.addClass('voice-notes-review-text');
		input.addEventListener('scroll', () => this.sync_scroll());
		input.addEventListener('mousemove', (evt) => this.on_hover(evt));
		input.addEventListener('mouseleave', () => this.show_tip(null));
		for (const type of ['keyup', 'pointerup', 'focus', 'select']) {
			input.addEventListener(type, () => this.update_cursor_mark());
		}
		// Resizing by hand can scroll the textarea.
		this.resize_observer = new ResizeObserver(() => this.sync_scroll());
		this.resize_observer.observe(input);
	}

	/** Stop observing (window closed). */
	destroy(): void {
		this.resize_observer.disconnect();
	}

	/** Current text. */
	get_value(): string {
		return this.value;
	}

	/** Set text and marks (after a transcription). */
	set_value(value: string, marks: TextMark[]): void {
		this.value = value;
		this.marks = marks;
		this.text_area.setValue(value);
		this.render();
		// Always report once, so the hint shows the new state.
		this.cursor_mark = null;
		this.opts.on_cursor_mark(null);
		this.update_cursor_mark();
	}

	/** Marks of the current text. */
	get_marks(): TextMark[] {
		return this.marks;
	}

	/** User edit: carry the marks over, then report the new text. */
	private on_input(value: string): void {
		this.marks = shift_marks(this.value, value, this.marks);
		this.value = value;
		this.render();
		this.update_cursor_mark();
		this.opts.on_change(value);
	}

	/** Mirror the text into the backdrop with highlighted marks; a trailing space keeps a last empty line. */
	private render(): void {
		const el = this.backdrop;
		el.empty();
		let pos = 0;
		for (const mark of this.marks) {
			el.appendText(this.value.slice(pos, mark.start));
			el.createSpan({
				cls: MARK_CLASS[mark.kind],
				text: this.value.slice(mark.start, mark.end),
			});
			pos = mark.end;
		}
		el.appendText(`${this.value.slice(pos)} `);
		this.sync_scroll();
	}

	private sync_scroll(): void {
		this.backdrop.scrollTop = this.text_area.inputEl.scrollTop;
		this.backdrop.scrollLeft = this.text_area.inputEl.scrollLeft;
	}

	/** Report the mark at the cursor when it changes. */
	private update_cursor_mark(): void {
		const input = this.text_area.inputEl;
		const mark = input.selectionStart === input.selectionEnd ? mark_at(this.marks, input.selectionEnd) : null;
		if (mark === this.cursor_mark) return;
		this.cursor_mark = mark;
		this.opts.on_cursor_mark(mark);
	}

	/** Mouse only: find the highlighted word under the pointer (the textarea covers the spans). */
	private on_hover(evt: MouseEvent): void {
		const spans = Array.from(this.backdrop.querySelectorAll<HTMLElement>('.voice-notes-mark'));
		const i = spans.findIndex((span) =>
			Array.from(span.getClientRects()).some((r) => {
				const pad = r.width < 1 ? EMPTY_MARK_HOVER_PX : 0;
				return (
					evt.clientX >= r.left - pad &&
					evt.clientX <= r.right + pad &&
					evt.clientY >= r.top &&
					evt.clientY <= r.bottom
				);
			}),
		);
		const span = spans[i];
		this.show_tip(span ? { mark: this.marks[i] ?? null, span } : null);
	}

	/** Show what was heard above the hovered word, or hide the tip. */
	private show_tip(hit: { mark: TextMark | null; span: HTMLElement } | null): void {
		const mark = hit?.mark ?? null;
		if (mark === this.hover_mark) return;
		this.hover_mark = mark;
		this.tip.toggleClass('voice-notes-hidden', !hit || !mark);
		if (!hit || !mark) return;
		this.tip.setText(mark_label(mark));
		const box = this.tip.parentElement?.getBoundingClientRect();
		const rect = hit.span.getClientRects()[0];
		if (!box || !rect) return;
		this.tip.setCssProps({
			'--voice-notes-tip-left': `${rect.left - box.left}px`,
			'--voice-notes-tip-top': `${rect.top - box.top}px`,
		});
	}
}
