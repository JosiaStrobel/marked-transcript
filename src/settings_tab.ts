import { type App, PluginSettingTab, type SettingDefinitionItem } from 'obsidian';
import { t } from './i18n';
import type MainPlugin from './main';
import { parse_settings } from './settings';

/** Settings tab of the plugin (declarative settings API). */
export class SettingsTab extends PluginSettingTab {
	constructor(
		app: App,
		private readonly plugin: MainPlugin,
	) {
		super(app, plugin);
	}

	/** Describe the settings UI. */
	getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			{
				name: t('settings.audio_folder.name'),
				desc: t('settings.audio_folder.desc'),
				control: { type: 'folder', key: 'audioFolder' },
			},
			{
				name: t('settings.save_audio.name'),
				desc: t('settings.save_audio.desc'),
				control: { type: 'toggle', key: 'saveAudio' },
			},
			{
				name: t('settings.link_audio.name'),
				desc: t('settings.link_audio.desc'),
				control: { type: 'toggle', key: 'linkAudio' },
			},
		];
	}

	/** Validate the changed value together with all settings, then persist. */
	async setControlValue(key: string, value: unknown): Promise<void> {
		this.plugin.settings = parse_settings({ ...this.plugin.settings, [key]: value });
		await this.plugin.save_settings();
	}
}
