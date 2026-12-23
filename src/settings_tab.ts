import {
	type App,
	PluginSettingTab,
	type Setting,
	type SettingDefinition,
	type SettingDefinitionItem,
} from 'obsidian';
import { type MessageKey, t } from './i18n';
import type MainPlugin from './main';
import { PROVIDER_PRESETS } from './transcription/providers';
import type { AudioFolderRule } from './audio_folder_rules';
import { FolderSuggest } from './views/folder_suggest';
import {
	clean_callout,
	clean_language,
	type FabDeviceKey,
	is_valid_url,
	type OnlineProvider,
	parse_settings,
} from './settings';

/** Buttons of the floating record button setting: setting key and label. */
const FAB_DEVICES: readonly { key: FabDeviceKey; label: MessageKey }[] = [
	{ key: 'floatingButtonPhone', label: 'settings.floating_button.phone' },
	{ key: 'floatingButtonTablet', label: 'settings.floating_button.tablet' },
	{ key: 'floatingButtonDesktop', label: 'settings.floating_button.desktop' },
];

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
				type: 'group',
				heading: t('settings.audio.heading'),
				items: [
					{
						name: t('settings.floating_button.name'),
						desc: t('settings.floating_button.desc'),
						render: (setting: Setting) => this.render_fab_devices(setting),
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
						name: t('settings.auto_split.name'),
						desc: t('settings.auto_split.desc'),
						control: { type: 'toggle', key: 'autoSplit' },
					},
					{
						name: t('settings.marker_paragraphs.name'),
						desc: t('settings.marker_paragraphs.desc'),
						control: { type: 'toggle', key: 'markerParagraphs' },
					},
					{
						name: t('settings.keyboard_on_tap.name'),
						desc: t('settings.keyboard_on_tap.desc'),
						control: { type: 'toggle', key: 'keyboardOnTap' },
					},
					{
						name: t('settings.audio_folder.name'),
						desc: t('settings.audio_folder.desc'),
						control: { type: 'folder', key: 'audioFolder' },
					},
					{ name: t('settings.audio_rules.name'), desc: t('settings.audio_rules.desc') },
					...this.plugin.settings.audioFolderRules.map((rule, index) => ({
						// The name only serves the settings search; the row shows the two fields.
						name: `${rule.note_folder} ${rule.audio_folder}`,
						render: (setting: Setting) => this.render_rule(setting, index),
					})),
					{
						name: t('settings.audio_rules.add'),
						render: (setting: Setting) => {
							setting.settingEl.addClass('marked-transcript-rule-add');
							setting.addButton((button) =>
								button
									.setButtonText(t('settings.audio_rules.add'))
									.onClick(() =>
										void this.update_rules((rules) => rules.push({ note_folder: '', audio_folder: '' })),
									),
							);
						},
					},
				],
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
					placeholder: 'Voice Notes/Thought dump.md',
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

	/** Floating record button: one toggle button per device type (accent colour = on). */
	private render_fab_devices(setting: Setting): void {
		setting.setName(t('settings.floating_button.name')).setDesc(t('settings.floating_button.desc'));
		setting.settingEl.addClass('marked-transcript-fab-devices');
		for (const { key, label } of FAB_DEVICES) {
			setting.addButton((button) => {
				const show_state = (): void => {
					const on = this.plugin.settings[key];
					button.buttonEl.toggleClass('mod-cta', on);
					button.buttonEl.setAttr('aria-pressed', String(on));
				};
				button.setButtonText(t(label)).onClick(async () => {
					await this.setControlValue(key, !this.plugin.settings[key]);
					show_state();
				});
				show_state();
			});
		}
	}

	/** One rule row: note folder and audio folder as text fields with folder suggestions. */
	private render_rule(setting: Setting, index: number): void {
		setting.settingEl.addClass('marked-transcript-rule');
		const field = (key: keyof AudioFolderRule, placeholder: string) =>
			setting.addText((text) => {
				new FolderSuggest(this.app, text.inputEl);
				text
					.setPlaceholder(placeholder)
					.setValue(this.plugin.settings.audioFolderRules[index]?.[key] ?? '')
					.onChange(async (value) => {
						const rules = this.plugin.settings.audioFolderRules.map((r) => ({ ...r }));
						const rule = rules[index];
						if (!rule) return;
						rule[key] = value;
						this.plugin.settings = parse_settings({ ...this.plugin.settings, audioFolderRules: rules });
						await this.plugin.save_settings();
					});
			});
		field('note_folder', t('settings.audio_rules.note_folder'));
		setting.controlEl.createSpan({ cls: 'marked-transcript-rule-arrow', text: '→' });
		field('audio_folder', t('settings.audio_rules.audio_folder'));
		setting.addExtraButton((button) =>
			button
				.setIcon('trash-2')
				.setTooltip(t('settings.audio_rules.delete'))
				.onClick(() => void this.update_rules((rules) => rules.splice(index, 1))),
		);
	}

	/** Change the rules, save them and redraw the tab. */
	private async update_rules(change: (rules: AudioFolderRule[]) => void): Promise<void> {
		const rules = this.plugin.settings.audioFolderRules.map((r) => ({ ...r }));
		change(rules);
		this.plugin.settings = parse_settings({ ...this.plugin.settings, audioFolderRules: rules });
		await this.plugin.save_settings();
		this.update();
	}

	/** Validate the changed value together with all settings, then persist. */
	async setControlValue(key: string, value: unknown): Promise<void> {
		this.plugin.settings = parse_settings({ ...this.plugin.settings, [key]: value });
		await this.plugin.save_settings();
		this.plugin.settings_changed();
	}
}

