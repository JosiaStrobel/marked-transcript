import { getLanguage, Plugin } from 'obsidian';
import { register_audio_file_actions } from './audio_file_review';
import { set_language, t } from './i18n';
import { RecordingSession } from './recording_session';
import { DEFAULT_SETTINGS, parse_settings, type PluginSettings } from './settings';
import { SettingsTab } from './settings_tab';

/** Plugin entry: lifecycle and registration only, logic lives in modules. */
export default class MainPlugin extends Plugin {
	settings: PluginSettings = { ...DEFAULT_SETTINGS };

	async onload(): Promise<void> {
		set_language(getLanguage());
		await this.load_settings();
		this.addSettingTab(new SettingsTab(this.app, this));

		const ribbon_el = this.addRibbonIcon('mic', t('command.toggle_recording'), () => {
			void session.toggle();
		});
		const session = new RecordingSession(this, ribbon_el);
		this.register(() => session.dispose());

		this.addCommand({
			id: 'toggle-recording',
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
	}

	/** Load and validate settings from data.json. */
	async load_settings(): Promise<void> {
		this.settings = parse_settings(await this.loadData());
	}

	/** Persist the current settings to data.json. */
	async save_settings(): Promise<void> {
		await this.saveData(this.settings);
	}
}
