/**
 * Recording entry in the "+" menu of the phone's navigation bar (next to note, base, canvas).
 * Obsidian has no API for this menu: the internal methods that build it are wrapped (1.16.2). If they
 * are missing or changed, only the entry is missing.
 */

import type { App, Menu } from 'obsidian';
import { t } from '../i18n';

const ITEM_ID = 'marked-transcript:toggle-recording';
const ITEM_ICON = 'mic';

/** Entry of the native "+" menu; the icon is already converted for the system. */
interface NativeOption {
	id: string;
	title: string;
}

/** Native button; `pick` runs the chosen entry of its menu. */
interface NativeButton {
	pick(id: string): void;
}

/** Internal: draws bars and menus with the system ("Native interface"). */
interface NativeChrome {
	/** State of the Android navigation bar, sent to the system. */
	getAndroidToolbar?(...args: unknown[]): { fab?: { options?: NativeOption[] } } | null;
	/** Converts entries with an icon name for the system. */
	getOptions?(source: { options: { id: string; title: string; icon: string }[] }): NativeOption[];
	sources?: Map<string, NativeButton>;
	/** Sends the state again if it changed (debounced). */
	requestPost?(): void;
}

/** Internal: navigation bar drawn by the page; its menu is also used by the native bar on iOS. */
interface MobileNavbar {
	createNewMenu?(): Menu;
}

export interface MobileInternals {
	nativeChrome?: NativeChrome | null;
	mobileNavbar?: MobileNavbar | null;
}

/** What the entry needs from the recording session. */
export interface RecordingToggle {
	readonly is_recording: boolean;
	toggle(): Promise<void>;
	on_change(listener: (recording: boolean) => void): () => void;
}

/** Replace a method by `wrap(original)`; returns the undo (kept if someone else wrapped it since). */
function wrap_method<K extends string, F>(target: { [P in K]?: F }, key: K, wrap: (original: F) => F): () => void {
	const original: F | undefined = target[key];
	if (typeof original !== 'function') return () => undefined;
	const patched: F = wrap(original);
	target[key] = patched;
	return () => {
		if (target[key] === patched) target[key] = original;
	};
}

/** Add the recording entry to the "+" menu of the navigation bar; returns the undo. */
export function add_new_menu_item(app: App, session: RecordingToggle): () => void {
	const { nativeChrome: chrome, mobileNavbar: navbar } = app as unknown as MobileInternals;
	let active = true;
	const title = (): string => t(session.is_recording ? 'fab.stop' : 'new_menu.record');
	const undo: (() => void)[] = [];

	/** Run an addition; a failure must never break Obsidian's own menu. */
	const guarded = (add: () => void): void => {
		if (!active) return;
		try {
			add();
		} catch (e) {
			console.error('marked-transcript: adding to the "+" menu failed', e);
		}
	};

	if (navbar) {
		undo.push(
			wrap_method<'createNewMenu', () => Menu>(navbar, 'createNewMenu', (original) => () => {
				const menu = original.call(navbar);
				guarded(() => {
					menu.addItem((item) =>
						item.setTitle(title()).setIcon(ITEM_ICON).onClick(() => void session.toggle()),
					);
				});
				return menu;
			}),
		);
	}

	if (chrome) {
		type GetToolbar = NonNullable<NativeChrome['getAndroidToolbar']>;
		undo.push(
			wrap_method<'getAndroidToolbar', GetToolbar>(chrome, 'getAndroidToolbar', (original) => (...args) => {
				const toolbar = original.apply(chrome, args);
				guarded(() => {
					const options = toolbar?.fab?.options;
					// Obsidian creates this button anew for every state, so it is wrapped only once.
					const button = chrome.sources?.get('navbar:new');
					const added = chrome.getOptions?.({ options: [{ id: ITEM_ID, title: title(), icon: ITEM_ICON }] });
					if (!Array.isArray(options) || !button || typeof button.pick !== 'function' || !added) return;
					const pick = button.pick.bind(button);
					button.pick = (id) => {
						if (id === ITEM_ID) void session.toggle();
						else pick(id);
					};
					options.push(...added);
				});
				return toolbar;
			}),
		);
		// The system keeps the entries it got last: send them again when the title changes.
		undo.push(session.on_change(() => chrome.requestPost?.()));
		chrome.requestPost?.();
	}

	return () => {
		active = false;
		for (const run of undo) run();
		chrome?.requestPost?.();
	};
}
