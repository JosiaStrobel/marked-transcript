import { setIcon, setTooltip } from 'obsidian';
import { LongPressLabels } from './long_press_labels';

/** Gap in px between the extra header button and the close button. */
const GAP_PX = 4;

/**
 * Find a modal's close button (×). Obsidian ≥ 1.16: `.modal-header-button` without `mod-start`;
 * before: `.modal-close-button`. Internal markup, hence the fallback to null.
 */
function close_button(modal_el: HTMLElement): HTMLElement | null {
	for (const child of Array.from(modal_el.children)) {
		if (!child.instanceOf(HTMLElement)) continue;
		const cls = child.classList;
		const is_close =
			cls.contains('modal-close-button') ||
			(cls.contains('modal-header-button') && !cls.contains('mod-start') && !cls.contains('mod-cta'));
		if (is_close && child.offsetWidth > 0) return child;
	}
	return null;
}

/**
 * Put an icon button into the title row, just left of the close button, at its height.
 * Returns null (nothing added) if the close button is not found or not laid out.
 */
export function add_header_button(
	modal_el: HTMLElement,
	icon: string,
	tooltip: string,
	cls: string,
	action: () => void,
): HTMLElement | null {
	const close = close_button(modal_el);
	if (!close) return null;
	const end_px = modal_el.clientWidth - close.offsetLeft + GAP_PX;
	const button = modal_el.createDiv({ cls: `clickable-icon marked-transcript-header-button ${cls}` });
	setIcon(button, icon);
	setTooltip(button, tooltip);
	button.setAttr('aria-label', tooltip);
	button.setCssProps({
		'--marked-transcript-header-top': `${close.offsetTop}px`,
		'--marked-transcript-header-end': `${end_px}px`,
		'--marked-transcript-header-size': `${close.offsetHeight}px`,
	});
	// Tablet: pressing shows the label; that press must not run the action.
	const labels = new LongPressLabels(button, '.marked-transcript-header-button');
	button.addEventListener('click', () => {
		if (!labels.consume_click()) action();
	});
	return button;
}
