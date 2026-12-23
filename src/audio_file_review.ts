import { getIcon, Notice, TFile } from 'obsidian';
import { save_audio_file } from './audio_store';
import { t } from './i18n';
import { capture_target, deliver_text, type InsertTarget } from './insert_target';
import type MainPlugin from './main';
import { ReplacementNote } from './replacement_note';
import { dump_note } from './settings';
import { engine_choices } from './transcription/engine_choices';
import { AudioFileSuggest } from './views/audio_file_suggest';
import { type EmbedButton, locate_embed } from './views/embed_buttons';
import { type AudioToggles, type InsertChoice, ReviewModal } from './views/review_modal';
import {
	AUDIO_ACCEPT,
	audio_mime,
	is_audio_extension,
	split_file_name,
} from './voice_note_format';

/** Menu icon; names differ between Obsidian versions, the first available one is used. */
const MENU_ICONS = ['audio-lines', 'file-audio', 'mic'];

/** Register the "Transcribe" file menu entry and the "Transcribe audio file" command. */
export function register_audio_file_actions(plugin: MainPlugin): void {
	const picker = new DevicePicker();
	plugin.register(() => picker.dispose());

	plugin.registerEvent(
		plugin.app.workspace.on('file-menu', (menu, file) => {
			if (!(file instanceof TFile) || !is_audio_extension(file.extension)) return;
			menu.addItem((item) =>
				item
					.setTitle(t('menu.transcribe'))
					.setIcon(MENU_ICONS.find((id) => getIcon(id) !== null) ?? null)
					.onClick(() => void review_vault_file(plugin, file)),
			);
		}),
	);

	plugin.addCommand({
		id: 'transcribe-audio-file',
		name: t('command.transcribe_file'),
		callback: () => {
			// Capture before the search list takes the focus.
			const target = capture_target(plugin.app);
			new AudioFileSuggest(
				plugin.app,
				plugin.settings.audioFolder,
				(file) => void review_vault_file(plugin, file, target),
				() => picker.pick((file) => void review_device_file(plugin, file, target)),
			).open();
		},
	});
}

/** "Transcribe here" button on embedded players: the text goes on a new line below the embed. */
export function transcribe_embed_button(plugin: MainPlugin): EmbedButton {
	return {
		icons: ['captions', 'text-quote', 'file-text'],
		tooltip: t('embed.transcribe'),
		run: (embed) => {
			const place = locate_embed(plugin.app, embed);
			const source = place?.view.file;
			if (!place || !source) {
				new Notice(t('notice.embed_not_found'));
				return;
			}
			const pos = { line: place.line, ch: place.view.editor.getLine(place.line).length };
			// The file is already embedded there, so linking it again is off by default.
			void review_vault_file(plugin, place.file, { file_path: source.path, pos, own_line: true }, false);
		},
	};
}

/** Review window for an audio file in the vault: the file is always kept. */
async function review_vault_file(
	plugin: MainPlugin,
	file: TFile,
	target: InsertTarget | null = capture_target(plugin.app),
	link_audio = plugin.settings.linkAudio,
): Promise<void> {
	const { app } = plugin;
	let recording: Blob;
	try {
		recording = new Blob([await app.vault.readBinary(file)], { type: audio_mime(file.extension) });
	} catch (e) {
		console.error('marked-transcript: reading audio failed', e);
		new Notice(t('notice.read_failed'));
		return;
	}
	open_review(plugin, file.name, recording, 'link-only', link_audio, async (text, choice) => {
		const linked = choice.link_audio ? file : null;
		await deliver_text(app, choice.dest, target, dump_note(plugin.settings), text, linked, file);
	});
}

/** Review window for a file from the device: copied to the audio folder only when inserting. */
function review_device_file(plugin: MainPlugin, file: File, target: InsertTarget | null): void {
	const { app, settings } = plugin;
	const { base, ext } = split_file_name(file.name);
	// Android often reports no MIME type; the extension tells the server the format.
	const recording = new Blob([file], { type: file.type || audio_mime(ext) });
	open_review(plugin, file.name, recording, 'save-and-link', plugin.settings.linkAudio, async (text, choice) => {
		let saved: TFile | null = null;
		if (choice.save_audio) {
			try {
				saved = await save_audio_file(app, settings.audioFolder, base, ext, await file.arrayBuffer());
			} catch (e) {
				new Notice(t('notice.save_failed'));
				throw e;
			}
		}
		const linked = choice.link_audio ? saved : null;
		await deliver_text(app, choice.dest, target, dump_note(settings), text, linked, saved);
	});
}

/** Open the review window for an existing file; nothing happens to the file on close. */
function open_review(
	plugin: MainPlugin,
	title: string,
	recording: Blob,
	audio_toggles: AudioToggles,
	link_audio: boolean,
	on_insert: (text: string, choice: InsertChoice) => Promise<void>,
): void {
	const { app, settings } = plugin;
	new ReviewModal(app, {
		title,
		recording,
		engines: engine_choices(app, settings),
		language: settings.language,
		replacements: new ReplacementNote(app, settings.replacementsFile),
		send_terms: settings.sendTerms,
		audio_toggles,
		discards_audio: false,
		save_audio: settings.saveAudio,
		link_audio,
		auto_split: settings.autoSplit,
		marker_paragraphs: settings.markerParagraphs,
		keyboard_on_tap: settings.keyboardOnTap,
		on_insert,
		on_close: () => {},
	}).open();
}

/** System file picker for audio files (hidden file input, also works on Android). */
class DevicePicker {
	private input: HTMLInputElement | null = null;

	/** Open the picker; `on_file` receives the chosen file (nothing happens on cancel). */
	pick(on_file: (file: File) => void): void {
		this.dispose();
		const input = activeDocument.body.createEl('input', {
			type: 'file',
			cls: 'marked-transcript-hidden',
			attr: { accept: `audio/*,${AUDIO_ACCEPT}` },
		});
		input.addEventListener('change', () => {
			const file = input.files?.[0];
			this.dispose();
			if (file) on_file(file);
		});
		input.addEventListener('cancel', () => this.dispose());
		this.input = input;
		input.click();
	}

	/** Remove the hidden input. */
	dispose(): void {
		this.input?.remove();
		this.input = null;
	}
}
