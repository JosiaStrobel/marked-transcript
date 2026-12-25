import { getLanguage, Platform, Plugin } from 'obsidian';
import { create_api, type MarkedTranscriptApi } from './api';
import { register_audio_file_actions, transcribe_embed_button } from './audio_file_review';
import { set_language, t } from './i18n';
import { RecordingSession } from './recording_session';
import { DEFAULT_SETTINGS, parse_settings, type PluginSettings } from './settings';
import { SettingsTab } from './settings_tab';
import { AudioMarkers } from './views/audio_markers';
import { register_marker_buttons } from './views/marker_buttons';
import { MarkerPlayback } from './views/marker_playback';
import { register_embed_buttons } from './views/embed_buttons';
import { add_new_menu_item } from './views/new_menu_item';
import { RecordButton } from './views/record_button';

/** Plugin entry: lifecycle and registration only, logic lives in modules. */
export default class MainPlugin extends Plugin {
	settings: PluginSettings = { ...DEFAULT_SETTINGS };
	/** Versioned API for other plugins (e.g. journal-prayer); set in onload. */
	api: MarkedTranscriptApi | null = null;
	private record_button: RecordButton | null = null;

	async onload(): Promise<void> {
		set_language(getLanguage());
		await this.load_settings();
		this.addSettingTab(new SettingsTab(this.app, this));

		const ribbon_el = this.addRibbonIcon('mic', t('command.toggle_recording'), () => {
			void session.toggle();
		});
		const session = new RecordingSession(this, ribbon_el);
		this.register(() => session.dispose());
		this.api = create_api(session);
		this.register(() => (this.api = null));
		this.record_button = new RecordButton(this, session);
		this.register(() => (this.record_button = null));
		if (Platform.isMobile) this.register(add_new_menu_item(this.app, session));

		this.addCommand({
			id: 'toggle-recording',
			icon: 'mic',
			name: t('command.toggle_recording'),
			callback: () => void session.toggle(),
		});
		this.addCommand({
			id: 'cancel-recording',
			name: t('command.cancel_recording'),
			checkCallback: (checking) => {
				if (!session.is_recording) return false;
				if (!checking) session.cancel();
				return true;
			},
		});
		register_audio_file_actions(this);
		const playback = new MarkerPlayback(this);
		const markers = new AudioMarkers(this, playback);
		register_marker_buttons(this, playback);
		register_embed_buttons(this, [markers.embed_button(), transcribe_embed_button(this)]);
	}

	/** Load and validate settings from data.json. */
	async load_settings(): Promise<void> {
		this.settings = parse_settings(await this.loadData());
	}

	/** Apply changed settings that act at once (called after saving). */
	settings_changed(): void {
		this.record_button?.update();
	}

	/** Persist the current settings to data.json. */
	async save_settings(): Promise<void> {
		await this.saveData(this.settings);
	}
}
