/** Play/pause button behind every jump marker (reading view and Live Preview); plays without scrolling. */

import { RangeSetBuilder } from '@codemirror/state';
import { Decoration, type DecorationSet, type EditorView, ViewPlugin, type ViewUpdate, WidgetType } from '@codemirror/view';
import { editorInfoField, editorLivePreviewField, type Plugin, setIcon, setTooltip } from 'obsidian';
import { find_marker_links, marker_key } from '../audio_marker';
import { t } from '../i18n';
import { LongPressLabels } from './long_press_labels';
import type { MarkerPlayback } from './marker_playback';

const BUTTON_CLS = 'marked-transcript-marker-play';
const MARKER_CLS = 'marked-transcript-marker';
const KEY_ATTR = 'data-marker-key';

/** Register the buttons and keep their play/pause state in step with the players. */
export function register_marker_buttons(plugin: Plugin, playback: MarkerPlayback): void {
	const create = (linktext: string, source_path: string): HTMLElement => {
		const button = createSpan({ cls: `clickable-icon ${BUTTON_CLS}`, attr: { role: 'button' } });
		button.setAttribute(KEY_ATTR, marker_key(linktext) ?? '');
		show_state(button, playback);
		const labels = new LongPressLabels(button, `.${BUTTON_CLS}`);
		// Keep Live Preview from moving the cursor here.
		button.addEventListener('mousedown', (evt) => {
			evt.preventDefault();
			evt.stopPropagation();
		});
		button.addEventListener('click', (evt) => {
			evt.preventDefault();
			evt.stopPropagation();
			if (!labels.consume_click()) playback.toggle(linktext, source_path);
		});
		return button;
	};

	playback.on_change(() => {
		document.querySelectorAll<HTMLElement>(`.${BUTTON_CLS}`).forEach((button) => show_state(button, playback));
	});

	// Reading view: chip style and a button behind each marker link.
	plugin.registerMarkdownPostProcessor((el, ctx) => {
		for (const a of Array.from(el.querySelectorAll('a.internal-link'))) {
			const linktext = a.getAttribute('data-href') ?? '';
			if (!marker_key(linktext)) continue;
			a.addClass(MARKER_CLS);
			a.after(create(linktext, ctx.sourcePath));
		}
	});

	plugin.registerEditorExtension(live_preview_buttons(create));
}

/** Play or pause icon and tooltip, depending on whether this button's marker is playing. */
function show_state(button: HTMLElement, playback: MarkerPlayback): void {
	const playing = playback.is_playing(button.getAttribute(KEY_ATTR) ?? '');
	if (button.hasClass('is-playing') === playing && button.hasChildNodes()) return;
	button.toggleClass('is-playing', playing);
	setIcon(button, playing ? 'pause' : 'play');
	setTooltip(button, t(playing ? 'marker.pause' : 'marker.play'));
}

type CreateButton = (linktext: string, source_path: string) => HTMLElement;

/** Widget with the button, placed right behind a marker link. */
class MarkerWidget extends WidgetType {
	constructor(
		private readonly linktext: string,
		private readonly source_path: string,
		private readonly create: CreateButton,
	) {
		super();
	}

	eq(other: MarkerWidget): boolean {
		return other.linktext === this.linktext && other.source_path === this.source_path;
	}

	toDOM(): HTMLElement {
		return this.create(this.linktext, this.source_path);
	}
}

/** Live Preview extension: a button widget behind each visible marker link (none in source mode). */
function live_preview_buttons(create: CreateButton): ViewPlugin<{ decorations: DecorationSet }> {
	const build = (view: EditorView): DecorationSet => {
		const builder = new RangeSetBuilder<Decoration>();
		if (!view.state.field(editorLivePreviewField)) return builder.finish();
		const source = view.state.field(editorInfoField).file?.path ?? '';
		for (const { from, to } of view.visibleRanges) {
			for (const link of find_marker_links(view.state.doc.sliceString(from, to))) {
				const widget = new MarkerWidget(link.linktext, source, create);
				builder.add(from + link.to, from + link.to, Decoration.widget({ widget, side: 1 }));
			}
		}
		return builder.finish();
	};
	return ViewPlugin.fromClass(
		class {
			decorations: DecorationSet;
			constructor(view: EditorView) {
				this.decorations = build(view);
			}
			update(update: ViewUpdate): void {
				const mode_changed =
					update.startState.field(editorLivePreviewField) !== update.state.field(editorLivePreviewField);
				if (update.docChanged || update.viewportChanged || mode_changed) this.decorations = build(update.view);
			}
		},
		{ decorations: (v) => v.decorations },
	);
}
