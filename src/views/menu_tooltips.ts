import { type Menu, type MenuItem, Platform, setTooltip } from 'obsidian';
import { LongPressLabels } from './long_press_labels';

/** Undocumented element of a menu or menu item (`dom`); null if Obsidian no longer has it. */
function dom_of(part: Menu | MenuItem): HTMLElement | null {
	const dom = (part as unknown as { dom?: unknown }).dom;
	return dom instanceof HTMLElement ? dom : null;
}

/** Tooltip of a menu item: shown on hover, and on mobile on long press (see `menu_tooltips`). */
export function item_tooltip(item: MenuItem, text: string): void {
	const dom = dom_of(item);
	if (dom) setTooltip(dom, text, { placement: 'left' });
}

/**
 * Make item tooltips of `menu` reachable on mobile: holding an item shows its tooltip, and the
 * click that ends the long press does not run the item. Without the menu element, nothing happens.
 */
export function menu_tooltips(menu: Menu): void {
	const dom = dom_of(menu);
	if (!dom || !Platform.isMobile) return;
	const labels = new LongPressLabels(dom, '.menu-item[aria-label]');
	// Capture phase: stop the click before it reaches the item.
	dom.addEventListener(
		'click',
		(evt) => {
			if (!labels.consume_click()) return;
			evt.stopPropagation();
			evt.preventDefault();
		},
		true,
	);
}

/**
 * Keep presses in `menu` from reaching the window, where open menus below take them as a click
 * outside and close. Without the menu element, the menus below close as usual.
 */
export function keep_menus_below(menu: Menu): void {
	const dom = dom_of(menu);
	if (!dom) return;
	for (const type of ['mousedown', 'click'] as const) {
		// The element is discarded with the menu, so the listeners need no removal.
		dom.addEventListener(type, (evt) => evt.stopPropagation());
	}
}
