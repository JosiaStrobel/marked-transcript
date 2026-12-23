import { displayTooltip } from 'obsidian';

/** Time an icon-only button has to be pressed before its label shows, in ms. */
const LONG_PRESS_MS = 500;

/** Icon-only buttons of a toolbar (holding a button with choices opens them instead). */
const ICON_BUTTONS = '.is-icon-only:not(.has-choices)';

/**
 * Labels of icon-only buttons (or other elements matching `selector`, with an aria-label) on mobile,
 * which has no hover tooltips: pressing an element for a moment shows its label; moving to another
 * one while still pressed shows that one's label instead.
 */
export class LongPressLabels {
	private timer: number | null = null;
	private current: HTMLElement | null = null;
	private active = false;
	private ended_long_press = false;

	constructor(
		private readonly toolbar: HTMLElement,
		private readonly selector = ICON_BUTTONS,
	) {
		toolbar.addEventListener('pointerdown', (evt) => this.on_down(evt));
		toolbar.addEventListener('pointermove', (evt) => this.on_move(evt));
		toolbar.addEventListener('pointerup', () => this.end());
		toolbar.addEventListener('pointercancel', () => this.end());
		// Android opens a context menu on long press.
		toolbar.addEventListener('contextmenu', (evt) => evt.preventDefault());
	}

	/** True once for the click that ends a long press; that click must not run the action. */
	consume_click(): boolean {
		const ended = this.ended_long_press;
		this.ended_long_press = false;
		return ended;
	}

	/** Stop without a label, e.g. when the press turns into a drag. */
	cancel(): void {
		if (this.timer !== null) window.clearTimeout(this.timer);
		this.timer = null;
		this.active = false;
		this.current = null;
	}

	/** Start the timer on an icon-only button. */
	private on_down(evt: PointerEvent): void {
		this.end();
		this.ended_long_press = false;
		this.current = this.button_at(evt.clientX, evt.clientY);
		if (!this.current) return;
		this.timer = window.setTimeout(() => {
			this.timer = null;
			this.active = true;
			this.show_label();
		}, LONG_PRESS_MS);
	}

	/** Follow the pointer to another button (touch keeps sending events to the first one). */
	private on_move(evt: PointerEvent): void {
		if (!this.current) return;
		const button = this.button_at(evt.clientX, evt.clientY);
		if (!button || button === this.current) return;
		this.current = button;
		if (this.active) this.show_label();
	}

	/** Stop on release; remember a long press so its click is ignored. */
	private end(): void {
		if (this.timer !== null) window.clearTimeout(this.timer);
		this.timer = null;
		if (this.active) this.ended_long_press = true;
		this.active = false;
		this.current = null;
	}

	private show_label(): void {
		const label = this.current?.getAttr('aria-label');
		if (this.current?.isConnected && label) displayTooltip(this.current, label, { placement: 'top' });
	}

	/** Element matching the selector in this toolbar at a screen position. */
	private button_at(x: number, y: number): HTMLElement | null {
		const button = this.toolbar.doc.elementFromPoint(x, y)?.closest<HTMLElement>(this.selector);
		return button && this.toolbar.contains(button) ? button : null;
	}
}
