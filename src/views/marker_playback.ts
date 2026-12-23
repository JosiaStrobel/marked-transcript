/** Playing embedded audio from jump markers, and which marker is playing right now. */

import { getLinkpath, MarkdownView, Notice, type Plugin, type TFile } from 'obsidian';
import { marker_key, parse_marker } from '../audio_marker';
import { t } from '../i18n';

export const EMBEDS = '.internal-embed.media-embed';
/** How long to wait for a player to render after scrolling to it, in frames. */
const RENDER_WAIT_FRAMES = 30;

/** Finds the player of a marker, seeks and plays it, and tracks the playing marker. */
export class MarkerPlayback {
	/** Element under the last pointer press: decides which player a marker belongs to. */
	private pressed: Element | null = null;
	/** Player that played last; target of the "Insert audio marker" command. */
	private last_played: HTMLAudioElement | null = null;
	/** Marker the player was last started from (key from `marker_key`). */
	private active: { key: string; audio: HTMLAudioElement } | null = null;
	private readonly listeners = new Set<() => void>();

	constructor(private readonly plugin: Plugin) {
		const opts = { capture: true };
		plugin.registerDomEvent(document, 'pointerdown', (evt) => {
			this.pressed = evt.target instanceof Element ? evt.target : null;
		}, opts);
		// Media events do not bubble, so listen while capturing.
		plugin.registerDomEvent(document, 'play', (evt) => {
			const audio = evt.target;
			if (!(audio instanceof HTMLAudioElement) || !audio.closest(EMBEDS)) return;
			this.last_played = audio;
			if (this.active && this.active.audio !== audio) this.active = null;
			this.changed();
		}, opts);
		for (const type of ['pause', 'ended'] as const) {
			plugin.registerDomEvent(document, type, (evt) => {
				if (evt.target === this.active?.audio) this.changed();
			}, opts);
		}
		plugin.register(() => {
			this.pressed = null;
			this.last_played = null;
			this.active = null;
			this.listeners.clear();
		});
	}

	/** Call `listener` whenever the playing marker may have changed. */
	on_change(listener: () => void): void {
		this.listeners.add(listener);
	}

	/** True while the player plays from the marker with this key. */
	is_playing(key: string): boolean {
		return this.active?.key === key && !this.active.audio.paused && this.active.audio.isConnected;
	}

	/** Last played player if still shown, else the first player in the active note. */
	current_player(): HTMLAudioElement | null {
		if (this.last_played?.isConnected) return this.last_played;
		const view = this.plugin.app.workspace.getActiveViewOfType(MarkdownView);
		return view?.containerEl.querySelector<HTMLAudioElement>(`${EMBEDS} audio`) ?? null;
	}

	/** Pause if this marker is playing, else play from it without scrolling. */
	toggle(linktext: string, source_path: string): void {
		const key = marker_key(linktext);
		if (key && this.active && this.is_playing(key)) {
			this.active.audio.pause();
			return;
		}
		if (!this.play(linktext, source_path, false)) new Notice(t('notice.embed_not_found'));
	}

	/**
	 * Play the embedded player of a marker link from its time; with `scroll` the player is brought
	 * into view. A player that is not rendered is always scrolled to first. False if `linktext` is
	 * no marker or its audio is not embedded in the note.
	 */
	play(linktext: string, source_path: string, scroll: boolean): boolean {
		const marker = parse_marker(linktext);
		const key = marker_key(linktext);
		if (!marker || !key) return false;
		const { metadataCache } = this.plugin.app;
		const file = metadataCache.getFirstLinkpathDest(getLinkpath(marker.path), source_path);
		const view = this.note_view(source_path);
		const note = view?.file;
		if (!file || !view || !note) return false;
		const start = (audio: HTMLAudioElement): void => {
			if (scroll) (audio.closest(EMBEDS) ?? audio).scrollIntoView({ block: 'nearest' });
			this.seek(audio, marker.seconds, key);
		};
		const audio = this.player_near(view, file);
		if (audio) {
			start(audio);
			return true;
		}
		// Not rendered (scrolled away): scroll to the embed, then wait for its player.
		const embed = metadataCache
			.getFileCache(note)
			?.embeds?.find((e) => metadataCache.getFirstLinkpathDest(getLinkpath(e.link), source_path) === file);
		if (!embed) return false;
		view.setEphemeralState({ line: embed.position.start.line });
		let frames = 0;
		const wait = (): void => {
			const found = this.player_near(view, file);
			if (found) start(found);
			else if (++frames < RENDER_WAIT_FRAMES) window.requestAnimationFrame(wait);
			else new Notice(t('notice.embed_not_found'));
		};
		window.requestAnimationFrame(wait);
		return true;
	}

	/** Note view showing `path`: the one that was just pressed, else the active one, else any. */
	private note_view(path: string): MarkdownView | null {
		const views = this.plugin.app.workspace
			.getLeavesOfType('markdown')
			.map((leaf) => leaf.view)
			.filter((v): v is MarkdownView => v instanceof MarkdownView && v.file?.path === path);
		const pressed = this.pressed;
		const active = this.plugin.app.workspace.getActiveViewOfType(MarkdownView);
		return (
			views.find((v) => pressed !== null && v.containerEl.contains(pressed)) ??
			views.find((v) => v === active) ??
			views[0] ??
			null
		);
	}

	/** Rendered player of `file` in `view`: the last one above the pressed marker, else the first. */
	private player_near(view: MarkdownView, file: TFile): HTMLAudioElement | null {
		const source = view.file?.path ?? '';
		const players = Array.from(view.containerEl.querySelectorAll<HTMLElement>(EMBEDS))
			.filter((embed) => {
				const src = embed.getAttribute('src') ?? '';
				return this.plugin.app.metadataCache.getFirstLinkpathDest(getLinkpath(src), source) === file;
			})
			.map((embed) => embed.querySelector('audio'))
			.filter((audio): audio is HTMLAudioElement => audio !== null);
		const pressed = this.pressed;
		const above =
			pressed && view.containerEl.contains(pressed)
				? players.filter((a) => a.compareDocumentPosition(pressed) & Node.DOCUMENT_POSITION_FOLLOWING)
				: [];
		return above[above.length - 1] ?? players[0] ?? null;
	}

	/** Start playing `audio` at `seconds` as the marker with `key`. */
	private seek(audio: HTMLAudioElement, seconds: number, key: string): void {
		this.active = { key, audio };
		this.last_played = audio;
		audio.currentTime = seconds;
		audio.play().catch((e: unknown) => console.error('marked-transcript: playback failed', e));
		this.changed();
	}

	/** Notify listeners. */
	private changed(): void {
		for (const listener of this.listeners) listener();
	}
}
