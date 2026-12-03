import {
	type App,
	PluginSettingTab,
	type SettingDefinition,
	type SettingDefinitionItem,
} from 'obsidian';
import { t } from './i18n';
import type MainPlugin from './main';
import { PROVIDER_PRESETS } from './transcription/providers';
import { clean_callout, clean_language, is_valid_url, type OnlineProvider, parse_settings } from './settings';

/** Settings fields holding API key secret names. */
type SecretKey = `${OnlineProvider}Secret`;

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
				name: t('settings.dump_file.name'),
				desc: t('settings.dump_file.desc'),
				control: {
					type: 'file',
					key: 'dumpFile',
					placeholder: 'Voice Notes/Gedankenablage.md',
					filter: (file) => file.extension === 'md',
				},
			},
			{
				name: t('settings.dump_callout.name'),
				desc: t('settings.dump_callout.desc'),
				control: {
					type: 'text',
					key: 'dumpCallout',
					placeholder: 'tip',
					validate: (value) =>
						clean_callout(value) === null ? t('settings.dump_callout.invalid') : undefined,
				},
			},
			{
				name: t('settings.replacements_file.name'),
				desc: t('settings.replacements_file.desc'),
				control: {
					type: 'file',
					key: 'replacementsFile',
					placeholder: 'Voice Notes/Replacements.md',
					filter: (file) => file.extension === 'md',
				},
			},
			{
				name: t('settings.send_terms.name'),
				desc: t('settings.send_terms.desc'),
				control: { type: 'toggle', key: 'sendTerms' },
			},
			{
				type: 'group',
				heading: t('settings.api_keys.heading'),
				items: [
					{ name: t('settings.api_keys.info_name'), desc: t('settings.api_keys.info_desc') },
					this.key_item(
						'mistralSecret',
						t('settings.mistral.name'),
						PROVIDER_PRESETS.mistral.key_page,
						t('settings.mistral.hint'),
					),
					this.key_item(
						'groqSecret',
						t('settings.groq.name'),
						PROVIDER_PRESETS.groq.key_page,
					),
				],
			},
			{
				type: 'group',
				heading: t('settings.custom.heading'),
				items: this.custom_items(),
			},
		];
	}

	/** API key field of a built-in provider with an optional hint and a link to its key page. */
	private key_item(
		key: SecretKey,
		name: string,
		key_page: string,
		hint?: string,
	): SettingDefinition {
		const desc = createFragment((frag) => {
			if (hint) frag.createDiv({ text: hint });
			frag.createDiv().createEl('a', { href: key_page, text: t('settings.api_key.create_link') });
		});
		return { name, desc, control: { type: 'secret', key } };
	}

	/** Name, URL, model and optional key of the custom endpoint. */
	private custom_items(): SettingDefinition[] {
		return [
			{
				name: t('settings.custom_name.name'),
				desc: t('settings.custom_name.desc'),
				control: { type: 'text', key: 'customName', placeholder: t('review.engine_custom') },
			},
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
			},
			{
				name: t('settings.custom_model.name'),
				desc: t('settings.custom_model.desc'),
				control: { type: 'text', key: 'customModel', placeholder: 'whisper-1' },
			},
			{
				name: t('settings.api_key.name'),
				desc: t('settings.api_key.desc_optional'),
				control: { type: 'secret', key: 'customSecret' },
			},
		];
	}

	/** Validate the changed value together with all settings, then persist. */
	async setControlValue(key: string, value: unknown): Promise<void> {
		this.plugin.settings = parse_settings({ ...this.plugin.settings, [key]: value });
		await this.plugin.save_settings();
	}
}
