import { TextAreaComponent } from 'obsidian';
import { format_time } from '../audio_marker';
import { type EditKind, EditHistory } from '../edit_history';
import { t } from '../i18n';
import { type MarkKind, mark_at, shift_marks, type TextMark } from '../text_marks';

/** CSS class per mark kind. */
const MARK_CLASS: Record<MarkKind, string> = {
	replaced: 'marked-transcript-mark',
	deleted: 'marked-transcript-mark mod-deleted',
	term: 'marked-transcript-mark mod-term',
	boundary: 'marked-transcript-mark mod-boundary',
};

/** Half width in px of the hover area of an empty mark (deleted words without a space left). */
const EMPTY_MARK_HOVER_PX = 5;

/** What a mark stands for: heard text, deleted text or a list term. */
export function mark_label(mark: TextMark): string {
	if (mark.kind === 'term') return t('review.list_term');
	if (mark.kind === 'boundary') return t('review.segment_at', { time: format_time(mark.seconds ?? 0) });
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
	/** The user put the cursor somewhere (tap, click or keys; not focusing by the program). */
	on_cursor_moved?: (pos: number) => void;
	/** Cursor position after any change of cursor or text (null: a range is selected). */
	on_cursor?: (pos: number | null) => void;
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
	/** States before edits, for `undo`. */
	private readonly history = new EditHistory<{ value: string; marks: TextMark[]; cursor: number }>();

	constructor(
		parent: HTMLElement,
		private readonly opts: MarkedTextAreaOptions,
	) {
		const wrap = parent.createDiv({ cls: 'marked-transcript-marked' });
		this.backdrop = wrap.createDiv({ cls: 'marked-transcript-marked-backdrop' });
		this.text_area = new TextAreaComponent(wrap)
			.setPlaceholder(opts.placeholder)
			.onChange((value) => this.on_input(value));
		this.tip = wrap.createDiv({ cls: 'marked-transcript-mark-tip marked-transcript-hidden' });

		const input = this.text_area.inputEl;
		input.addClass('marked-transcript-review-text');
		input.addEventListener('scroll', () => this.sync_scroll());
		input.addEventListener('mousemove', (evt) => this.on_hover(evt));
		input.addEventListener('mouseleave', () => this.show_tip(null));
		for (const type of ['keyup', 'pointerup'] as const) {
			input.addEventListener(type, () => {
				if (input.selectionStart === input.selectionEnd) opts.on_cursor_moved?.(input.selectionEnd);
			});
		}
		for (const type of ['keyup', 'pointerup', 'focus', 'select']) {
			input.addEventListener(type, () => this.update_cursor_mark());
		}
		// Resizing (by hand, or the phone keyboard shrinking the window) can hide the cursor.
		this.resize_observer = new ResizeObserver(() => {
			this.reveal_cursor();
			this.sync_scroll();
		});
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

	/** Set text and marks (after a transcription), cursor and view at `cursor`; undoable. */
	set_value(value: string, marks: TextMark[], cursor = 0): void {
		this.remember('transcript');
		this.value = value;
		this.marks = marks;
		this.text_area.setValue(value);
		this.render();
		this.put_cursor(Math.min(cursor, value.length));
		// Always report once, so the hint shows the new state.
		this.cursor_mark = null;
		this.opts.on_cursor_mark(null);
		this.update_cursor_mark();
	}

	/** Put the cursor at `pos` and scroll it into view (setting the value leaves it at the end). */
	private put_cursor(pos: number): void {
		const input = this.text_area.inputEl;
		input.setSelectionRange(pos, pos);
		input.scrollTop = pos === 0 ? 0 : this.line_top(pos);
		this.sync_scroll();
	}

	/** Scroll the cursor line into view if it is hidden (e.g. after the keyboard shrank the field). */
	reveal_cursor(): void {
		const input = this.text_area.inputEl;
		if (document.activeElement !== input) return;
		const top = this.line_top(input.selectionEnd);
		const line_px = parseFloat(getComputedStyle(input).lineHeight) || 20;
		const pad = parseFloat(getComputedStyle(input).paddingTop) || 0;
		const visible = input.clientHeight - 2 * pad;
		if (top >= input.scrollTop && top + line_px <= input.scrollTop + visible) return;
		input.scrollTop = Math.max(0, top - visible / 3);
		this.sync_scroll();
	}

	/** Marks of the current text. */
	get_marks(): TextMark[] {
		return this.marks;
	}

	/**
	 * Replace the text by the program (marks already carried over) and put the cursor at `cursor`;
	 * undoable as one step of `kind`.
	 */
	replace_value(value: string, marks: TextMark[], cursor: number, kind: EditKind): void {
		this.remember(kind);
		this.show(value, marks, cursor);
	}

	/** Kind of the edit `undo` takes back, or null if there is none. */
	undo_kind(): EditKind | null {
		return this.history.peek();
	}

	/** Go back to the state before the last edit (typing counts in bursts); false if none. */
	undo(): boolean {
		const entry = this.history.undo();
		if (!entry) return false;
		const { value, marks, cursor } = entry.state;
		this.show(value, marks, Math.min(cursor, value.length));
		return true;
	}

	/** Remember the current state before an edit of `kind`. */
	private remember(kind: EditKind): void {
		const cursor = this.text_area.inputEl.selectionStart;
		this.history.record({ value: this.value, marks: this.marks, cursor }, kind, Date.now());
	}

	/** Show text and marks, put the cursor at `cursor` and report the change. */
	private show(value: string, marks: TextMark[], cursor: number): void {
		this.value = value;
		this.marks = marks;
		this.text_area.setValue(value);
		this.render();
		const input = this.text_area.inputEl;
		input.focus();
		input.setSelectionRange(cursor, cursor);
		this.update_cursor_mark();
		this.opts.on_change(value);
	}

	/** User edit: remember the state before it, carry the marks over, then report the new text. */
	private on_input(value: string): void {
		this.history.record({ value: this.value, marks: this.marks, cursor: this.text_area.inputEl.selectionStart }, 'typing', Date.now());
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

	/** Scroll offset that puts the line of text position `pos` at the top, measured in the backdrop. */
	private line_top(pos: number): number {
		const el = this.backdrop;
		const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
		let rest = pos;
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			const len = node.textContent?.length ?? 0;
			if (rest > len) {
				rest -= len;
				continue;
			}
			const range = document.createRange();
			range.setStart(node, rest);
			range.setEnd(node, rest);
			const top = range.getBoundingClientRect().top - el.getBoundingClientRect().top;
			const padding = parseFloat(getComputedStyle(el).paddingTop) || 0;
			return Math.max(0, top + el.scrollTop - padding);
		}
		return 0;
	}

	private sync_scroll(): void {
		this.backdrop.scrollTop = this.text_area.inputEl.scrollTop;
		this.backdrop.scrollLeft = this.text_area.inputEl.scrollLeft;
	}

	/** Report the cursor position, and the mark at the cursor when it changes. */
	private update_cursor_mark(): void {
		const input = this.text_area.inputEl;
		const collapsed = input.selectionStart === input.selectionEnd;
		this.opts.on_cursor?.(collapsed ? input.selectionEnd : null);
		const mark = collapsed ? mark_at(this.marks, input.selectionEnd) : null;
		if (mark === this.cursor_mark) return;
		this.cursor_mark = mark;
		this.opts.on_cursor_mark(mark);
	}

	/** Mouse only: find the highlighted word under the pointer (the textarea covers the spans). */
	private on_hover(evt: MouseEvent): void {
		const spans = Array.from(this.backdrop.querySelectorAll<HTMLElement>('.marked-transcript-mark'));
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
		// Segment boundaries get no tip: it covers the text right where the cursor is placed.
		const found = hit?.mark ?? null;
		const mark = found?.kind === 'boundary' ? null : found;
		if (mark === this.hover_mark) return;
		this.hover_mark = mark;
		this.tip.toggleClass('marked-transcript-hidden', !hit || !mark);
		if (!hit || !mark) return;
		this.tip.setText(mark_label(mark));
		const box = this.tip.parentElement?.getBoundingClientRect();
		const rect = hit.span.getClientRects()[0];
		if (!box || !rect) return;
		this.tip.setCssProps({
			'--marked-transcript-tip-left': `${rect.left - box.left}px`,
			'--marked-transcript-tip-top': `${rect.top - box.top}px`,
		});
	}
}
