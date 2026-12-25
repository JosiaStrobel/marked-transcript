import type { App } from 'obsidian';
import { describe, expect, it, vi } from 'vitest';
import { add_new_menu_item, type MobileInternals } from './new_menu_item';

const ID = 'marked-transcript:toggle-recording';

/** Session stand-in that counts toggles. */
function fake_session() {
	const listeners = new Set<(recording: boolean) => void>();
	return {
		is_recording: false,
		toggle: vi.fn(() => Promise.resolve()),
		on_change: (listener: (recording: boolean) => void) => {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
		listeners,
	};
}

/** Android "Native interface" stand-in: a new button per state, like Obsidian. */
function fake_chrome() {
	const picked: string[] = [];
	const chrome = {
		sources: new Map<string, { pick(id: string): void }>(),
		requestPost: vi.fn(),
		getOptions: (source: { options: { id: string; title: string }[] }) =>
			source.options.map(({ id, title }) => ({ id, title })),
		getAndroidToolbar() {
			this.sources.set('navbar:new', { pick: (id) => picked.push(id) });
			return { fab: { options: [{ id: 'note', title: 'Note' }] } };
		},
	};
	return { chrome, picked };
}

const as_app = (internals: object): App => internals as unknown as App;

describe('add_new_menu_item', () => {
	it('adds the entry to the native menu and keeps the other entries working', () => {
		const { chrome, picked } = fake_chrome();
		const session = fake_session();
		add_new_menu_item(as_app({ nativeChrome: chrome }), session);
		expect(chrome.getAndroidToolbar().fab.options.map((o) => o.id)).toEqual(['note', ID]);
		chrome.sources.get('navbar:new')?.pick('note');
		expect(picked).toEqual(['note']);
		expect(session.toggle).not.toHaveBeenCalled();
		chrome.sources.get('navbar:new')?.pick(ID);
		expect(session.toggle).toHaveBeenCalledTimes(1);
		expect(picked).toEqual(['note']);
	});

	it('changes the title while recording and sends the state again', () => {
		const { chrome } = fake_chrome();
		const session = fake_session();
		add_new_menu_item(as_app({ nativeChrome: chrome }), session);
		const before = chrome.getAndroidToolbar().fab.options[1]?.title;
		chrome.requestPost.mockClear();
		session.is_recording = true;
		session.listeners.forEach((listener) => listener(true));
		expect(chrome.requestPost).toHaveBeenCalled();
		expect(chrome.getAndroidToolbar().fab.options[1]?.title).not.toBe(before);
	});

	it('restores everything on undo', () => {
		const { chrome } = fake_chrome();
		const session = fake_session();
		add_new_menu_item(as_app({ nativeChrome: chrome }), session)();
		expect(chrome.getAndroidToolbar().fab.options).toHaveLength(1);
		expect(session.listeners.size).toBe(0);
	});

	it('leaves the menu alone when internals are missing or fail', () => {
		const session = fake_session();
		const none: MobileInternals = { nativeChrome: null, mobileNavbar: null };
		expect(() => add_new_menu_item(as_app(none), session)()).not.toThrow();
		expect(() => add_new_menu_item(as_app({ nativeChrome: {}, mobileNavbar: {} }), session)()).not.toThrow();
		const { chrome } = fake_chrome();
		chrome.getOptions = () => {
			throw new Error('changed');
		};
		const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		add_new_menu_item(as_app({ nativeChrome: chrome }), session);
		expect(chrome.getAndroidToolbar().fab.options).toHaveLength(1);
		log.mockRestore();
	});

	it('adds the entry to the menu drawn by the page', () => {
		const clicks: (() => void)[] = [];
		const item = {
			setTitle: () => item,
			setIcon: () => item,
			onClick: (run: () => void) => (clicks.push(run), item),
		};
		const navbar = { createNewMenu: () => ({ addItem: (build: (i: typeof item) => void) => build(item) }) };
		const session = fake_session();
		add_new_menu_item(as_app({ mobileNavbar: navbar }), session);
		navbar.createNewMenu();
		clicks[0]?.();
		expect(session.toggle).toHaveBeenCalledTimes(1);
	});
});
