/**
 * Floating record button over notes (idea and behaviour from voice-scribe's `fab.ts`, MIT, see
 * THIRD_PARTY_NOTICES.md).
 */

import { type App, getIcon, ItemView, MarkdownView, Platform, setIcon, setTooltip } from 'obsidian';
import { drag_xy, drop_place, type FabArea, type FabPlace, fab_position, fab_xy, parse_fab_place } from '../fab_position';
import { t } from '../i18n';
import type MainPlugin from '../main';
import type { RecordingSession } from '../recording_session';
import { LongPressLabels } from './long_press_labels';

const BUTTON_CLS = 'marked-transcript-fab';
const HIDDEN_CLS = 'marked-transcript-hidden';
/** Device-local storage key of the position (not synced with data.json). */
const STORE_KEY = 'marked-transcript-fab';
/** Icon candidates; names differ between Obsidian versions, the first available one is used. */
const IDLE_ICONS = ['mic', 'microphone'];
const RECORDING_ICONS = ['square', 'stop-circle'];
/** Movement that turns a press into a drag, in px. */
const DRAG_PX = 10;
/** Distance to the note's edges and to the keyboard or navbar, in px. */
const MARGIN_PX = 16;
/** The click that ends a drag arrives this late at most, in ms. */
const DRAG_CLICK_MS = 400;
/**
 * Set by Obsidian (internal, 1.16.2) on the main area of a phone while a sidebar pushes it aside: from
 * the first swipe movement until the sidebar is closed again. Without it the button stays visible.
 */
const SLIDING_CLS = 'is-sliding-sidebar';
/** Size before the first layout, in px (as in styles.css). */
const DEFAULT_SIZE_PX = 52;

/** First available icon of the candidates. */
function pick_icon(candidates: readonly string[]): string {
	return candidates.find((id) => getIcon(id) !== null) ?? candidates[0] ?? 'circle';
}

/** Active note, or the empty tab left when all notes are closed (the text then goes to a new note). */
function active_area(app: App): HTMLElement | null {
	const view = app.workspace.getActiveViewOfType(ItemView);
	return view && (view instanceof MarkdownView || view.getViewType() === 'empty') ? view.contentEl : null;
}

/** Height Obsidian reserves at the bottom (on Android phones it includes the keyboard), in px. */
function safe_area_bottom(): number {
	const value = getComputedStyle(activeDocument.body).getPropertyValue('--safe-area-inset-bottom');
	return parseFloat(value) || 0;
}

/**
 * Round microphone button at the edge of the active note (starts on the right, vertically centred):
 * tap starts or stops a recording, holding shows its label (hover on desktop), dragging moves it
 * anywhere and on release it snaps to the nearest edge (place kept per device). Shown while a note
 * or an empty tab is active, and always while recording (so it can be stopped from anywhere). While a phone sidebar
 * pushes the note aside it is hidden, or keeps its place while recording. Settings per device type.
 * Created once, then only shown, hidden and placed.
 */
export class RecordButton {
	private readonly button: HTMLButtonElement;
	private readonly labels: LongPressLabels;
	private readonly observer = new ResizeObserver(() => this.place());
	private readonly slide_observer = new MutationObserver(() => this.update());
	private recording = false;
	private icon = '';
	/** Content area of the active note the button sits in (kept while no note is active). */
	private anchor: HTMLElement | null = null;
	/** Main area around the anchor, which phone sidebars push aside. */
	private root: HTMLElement | null = null;
	/** Place chosen by dragging, and the top left corner shown now. */
	private place_choice: FabPlace;
	private xy = { x: 0, y: 0 };
	private ignore_click_until = 0;

	constructor(
		private readonly plugin: MainPlugin,
		private readonly session: RecordingSession,
	) {
		const button = activeDocument.body.createEl('button', { cls: `${BUTTON_CLS} ${HIDDEN_CLS}` });
		this.button = button;
		this.place_choice = parse_fab_place(plugin.app.loadLocalStorage(STORE_KEY));
		this.labels = new LongPressLabels(button, `.${BUTTON_CLS}`);
		this.add_drag();
		button.addEventListener('click', (evt) => {
			evt.preventDefault();
			if (this.labels.consume_click() || Date.now() < this.ignore_click_until) return;
			void this.session.toggle();
		});
		plugin.register(() => {
			this.observer.disconnect();
			this.slide_observer.disconnect();
			button.remove();
		});
		plugin.register(
			session.on_change((recording) => {
				this.recording = recording;
				this.update();
			}),
		);

		const { workspace } = plugin.app;
		plugin.registerEvent(workspace.on('active-leaf-change', () => this.update()));
		plugin.registerEvent(workspace.on('layout-change', () => this.update()));
		plugin.registerEvent(workspace.on('resize', () => this.place()));
		plugin.registerDomEvent(window, 'resize', () => this.place());
		const viewport = window.visualViewport;
		if (viewport) {
			const on_viewport = (): void => this.place();
			viewport.addEventListener('resize', on_viewport);
			plugin.register(() => viewport.removeEventListener('resize', on_viewport));
		}
		workspace.onLayoutReady(() => this.update());
	}

	/** Visibility, place, icon and label for the current settings, view and recording state. */
	update(): void {
		const { settings, app } = this.plugin;
		const enabled = Platform.isPhone
			? settings.floatingButtonPhone
			: Platform.isTablet
				? settings.floatingButtonTablet
				: settings.floatingButtonDesktop;
		const area = active_area(app);
		if (area) this.set_anchor(area);
		const show = enabled && (this.recording || (area !== null && !this.is_sliding()));
		this.button.toggleClass(HIDDEN_CLS, !show);
		if (!show) return;
		this.place();
		this.button.toggleClass('is-recording', this.recording);
		setTooltip(this.button, this.recording ? t('fab.stop') : t('fab.start'), { placement: 'left' });
		const icon = pick_icon(this.recording ? RECORDING_ICONS : IDLE_ICONS);
		if (icon !== this.icon) {
			this.icon = icon;
			this.button.empty();
			setIcon(this.button, icon);
		}
	}

	/** Follow size changes of a new note area (split views, sidebars, keyboard). */
	private set_anchor(el: HTMLElement): void {
		if (el === this.anchor) return;
		if (this.anchor) this.observer.unobserve(this.anchor);
		this.anchor = el;
		this.observer.observe(el);
		const root = el.closest<HTMLElement>('.mod-root');
		if (root === this.root) return;
		this.root = root;
		this.slide_observer.disconnect();
		if (root) this.slide_observer.observe(root, { attributeFilter: ['class'] });
	}

	/** True while a phone sidebar pushes the note aside (its screen position is off then). */
	private is_sliding(): boolean {
		return this.root?.hasClass(SLIDING_CLS) ?? false;
	}

	/** Free area of the note on screen: note content minus keyboard and navbar; null if hidden or pushed aside. */
	private free_area(): FabArea | null {
		if (!this.anchor?.isConnected || this.is_sliding()) return null;
		const rect = this.anchor.getBoundingClientRect();
		if (rect.width === 0 || rect.height === 0) return null;
		// On phones an empty tab starts below the header (margin), a note at the top: same area for both.
		const margin_top = parseFloat(getComputedStyle(this.anchor).marginTop) || 0;
		return { left: rect.left, right: rect.right, top: rect.top - margin_top, bottom: this.bottom_limit(rect.bottom) };
	}

	/** Button size in px. */
	private size(): number {
		return this.button.offsetHeight || DEFAULT_SIZE_PX;
	}

	/** Show the button at a top left corner. */
	private move_to(xy: { x: number; y: number }): void {
		this.xy = xy;
		this.button.setCssProps({
			'--marked-transcript-fab-left': `${xy.x}px`,
			'--marked-transcript-fab-top': `${xy.y}px`,
		});
	}

	/** Put the button at its chosen place in the note; keeps the last place while no note is visible. */
	private place(): void {
		if (this.button.hasClass(HIDDEN_CLS)) return;
		const area = this.free_area();
		if (area) this.move_to(fab_xy(area, this.size(), MARGIN_PX, this.place_choice));
	}

	/** Lowest free screen position: note area, keyboard (visual viewport or safe area), navbar. */
	private bottom_limit(area_bottom: number): number {
		let bottom = Math.min(area_bottom, activeWindow.innerHeight - safe_area_bottom());
		const viewport = activeWindow.visualViewport;
		if (viewport) bottom = Math.min(bottom, viewport.offsetTop + viewport.height);
		// `.mobile-navbar` is internal (Obsidian 1.15.1); without it only the other limits count.
		const navbar = activeDocument.querySelector('.mobile-navbar')?.getBoundingClientRect();
		if (navbar && navbar.height > 0 && navbar.top < bottom) bottom = navbar.top;
		return bottom;
	}

	/** Dragging in all directions; on release the button snaps to the nearest edge (stored per device). */
	private add_drag(): void {
		const button = this.button;
		let start = { px: 0, py: 0, x: 0, y: 0 };
		let dragging = false;
		button.addEventListener('pointerdown', (evt) => {
			// Keep the editor's focus: the cursor stays the insert target and the keyboard stays open.
			evt.preventDefault();
			button.setPointerCapture(evt.pointerId);
			start = { px: evt.clientX, py: evt.clientY, ...this.xy };
			dragging = false;
		});
		button.addEventListener('pointermove', (evt) => {
			if (!button.hasPointerCapture(evt.pointerId)) return;
			const dx = evt.clientX - start.px;
			const dy = evt.clientY - start.py;
			if (!dragging && Math.hypot(dx, dy) < DRAG_PX) return;
			const area = this.free_area();
			if (!area) return;
			if (!dragging) {
				dragging = true;
				this.labels.cancel();
				button.addClass('is-dragging');
			}
			this.move_to(drag_xy(area, this.size(), MARGIN_PX, start.x + dx, start.y + dy));
		});
		const finish = (): void => {
			if (!dragging) return;
			dragging = false;
			button.removeClass('is-dragging');
			this.ignore_click_until = Date.now() + DRAG_CLICK_MS;
			const area = this.free_area();
			if (area) this.place_choice = drop_place(area, this.size(), MARGIN_PX, this.xy.x, this.xy.y);
			this.plugin.app.saveLocalStorage(STORE_KEY, fab_position(this.place_choice));
			this.place();
		};
		button.addEventListener('pointerup', finish);
		button.addEventListener('pointercancel', finish);
	}
}
