import {
	type App,
	PluginSettingTab,
	type SettingDefinition,
	type SettingDefinitionItem,
} from 'obsidian';
import { t } from './i18n';
import type MainPlugin from './main';
import { clean_language, is_valid_url, type OnlineProvider, parse_settings } from './settings';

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
			{
				name: t('settings.language.name'),
				desc: t('settings.language.desc'),
				control: {
					type: 'text',
					key: 'language',
					placeholder: 'de',
					validate: (value) =>
						clean_language(value) === null ? t('settings.language.invalid') : undefined,
				},
			},
			{
				type: 'group',
				heading: t('settings.online.heading'),
				items: this.online_items(),
			},
		];
	}

	/** Provider choice, its API key secret and the custom endpoint fields. */
	private online_items(): SettingDefinition[] {
		const is = (provider: OnlineProvider) => () =>
			this.plugin.settings.onlineProvider === provider;
		const secret = (provider: OnlineProvider): SettingDefinition => ({
			name: t('settings.api_key.name'),
			desc: t(provider === 'custom' ? 'settings.api_key.desc_optional' : 'settings.api_key.desc'),
			control: { type: 'secret', key: `${provider}Secret` },
			visible: is(provider),
		});
		return [
			{
				name: t('settings.provider.name'),
				desc: t('settings.provider.desc'),
				control: {
					type: 'dropdown',
					key: 'onlineProvider',
					options: {
						mistral: t('settings.provider.mistral'),
						groq: t('settings.provider.groq'),
						custom: t('settings.provider.custom'),
					},
				},
			},
			secret('mistral'),
			secret('groq'),
			secret('custom'),
			{
				name: t('settings.custom_url.name'),
				desc: t('settings.custom_url.desc'),
				control: {
					type: 'text',
					key: 'customUrl',
					placeholder: 'http://localhost:8080/v1/audio/transcriptions',
					validate: (value) =>
						is_valid_url(value.trim()) ? undefined : t('settings.custom_url.invalid'),
				},
				visible: is('custom'),
			},
			{
				name: t('settings.custom_model.name'),
				desc: t('settings.custom_model.desc'),
				control: { type: 'text', key: 'customModel', placeholder: 'whisper-1' },
				visible: is('custom'),
			},
		];
	}

	/** Validate the changed value together with all settings, then persist. */
	async setControlValue(key: string, value: unknown): Promise<void> {
		this.plugin.settings = parse_settings({ ...this.plugin.settings, [key]: value });
		await this.plugin.save_settings();
		if (key === 'onlineProvider') this.refreshDomState();
	}
}
