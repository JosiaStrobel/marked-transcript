import { type AudioFolderRule, parse_rules } from './audio_folder_rules';

/** Current version of the stored settings format. */
export const SETTINGS_SCHEMA_VERSION = 1;

/** Online transcription providers; each configured one gets a button in the review window. */
export const ONLINE_PROVIDERS = ['mistral', 'groq', 'custom'] as const;
export type OnlineProvider = (typeof ONLINE_PROVIDERS)[number];

/** Settings switching the floating record button on per device type. */
export const FAB_DEVICE_KEYS = ['floatingButtonPhone', 'floatingButtonTablet', 'floatingButtonDesktop'] as const;
export type FabDeviceKey = (typeof FAB_DEVICE_KEYS)[number];

/** Plugin settings as stored in data.json. */
export interface PluginSettings {
	schemaVersion: number;
	/** Vault folder for recordings. */
	audioFolder: string;
	/** Audio folders by the folder of the note a recording belongs to (longest match wins). */
	audioFolderRules: AudioFolderRule[];
	/** Default of the "save audio" toggle in the review window. */
	saveAudio: boolean;
	/** Default of the "link audio" toggle in the review window. */
	linkAudio: boolean;
	/** Default of the "split" toggle: split transcripts into paragraphs with jump markers. */
	autoSplit: boolean;
	/** Jump markers in transcripts start a new paragraph (else they stand inline in the text). */
	markerParagraphs: boolean;
	/** Mobile: the on-screen keyboard opens when the review text is tapped (else via its switch). */
	keyboardOnTap: boolean;
	/** Floating record button over notes, per device type. */
	floatingButtonPhone: boolean;
	floatingButtonTablet: boolean;
	floatingButtonDesktop: boolean;
	/** Spoken language as ISO 639-1 code; empty lets the provider detect it. */
	language: string;
	/** Vault path of the note with the replacement list. */
	replacementsFile: string;
	/** Vault path of the thought dump note that collects quick thoughts. */
	dumpFile: string;
	/** Callout type of thought dump entries, e.g. "tip". */
	dumpCallout: string;
	/** Send the terms of the replacement list to the provider as spelling hints. */
	sendTerms: boolean;
	/** Names of the API key secrets in Obsidian's SecretStorage (never the key itself). */
	mistralSecret: string;
	groqSecret: string;
	customSecret: string;
	/** OpenAI-compatible transcription URL of the custom endpoint. */
	customUrl: string;
	/** Model name sent to the custom endpoint. */
	customModel: string;
	/** Button label of the custom endpoint; empty uses the default label. */
	customName: string;
}

/** Defaults for missing or invalid settings. */
export const DEFAULT_SETTINGS: Readonly<PluginSettings> = {
	schemaVersion: SETTINGS_SCHEMA_VERSION,
	audioFolder: 'Voice Notes',
	audioFolderRules: [],
	saveAudio: true,
	linkAudio: true,
	autoSplit: false,
	markerParagraphs: true,
	keyboardOnTap: false,
	floatingButtonPhone: true,
	floatingButtonTablet: true,
	floatingButtonDesktop: false,
	language: '',
	replacementsFile: 'Voice Notes/Replacements.md',
	dumpFile: 'Voice Notes/Thought dump.md',
	dumpCallout: 'tip',
	sendTerms: true,
	mistralSecret: '',
	groqSecret: '',
	customSecret: '',
	customUrl: '',
	customModel: '',
	customName: '',
};

/** True for plain objects. */
function is_record(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Trimmed string, or null for non-strings. */
function trimmed(value: unknown): string | null {
	return typeof value === 'string' ? value.trim() : null;
}

/** Trim a folder path and strip surrounding slashes; empty or "/" means the default. */
export function clean_folder(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const folder = value.trim().replace(/^\/+|\/+$/g, '');
	return folder || null;
}

/** Trim a note path, strip surrounding slashes and add ".md" if missing; null if empty. */
export function clean_note_path(value: unknown): string | null {
	const folder = clean_folder(value);
	if (!folder) return null;
	return folder.toLowerCase().endsWith('.md') ? folder : `${folder}.md`;
}

/** Lowercase two- or three-letter language code, or "" for auto detection; null if invalid. */
export function clean_language(value: unknown): string | null {
	const code = trimmed(value)?.toLowerCase();
	if (code === undefined) return null;
	return code === '' || /^[a-z]{2,3}$/.test(code) ? code : null;
}

/** Lowercase callout type (letters, digits, hyphens); null if empty or invalid. */
export function clean_callout(value: unknown): string | null {
	const type = trimmed(value)?.toLowerCase();
	return type && /^[\p{L}\p{N}-]+$/u.test(type) ? type : null;
}

/** True for an absolute http(s) URL; empty counts as valid (not configured yet). */
export function is_valid_url(value: string): boolean {
	if (!value) return true;
	try {
		const url = new URL(value);
		return url.protocol === 'https:' || url.protocol === 'http:';
	} catch {
		return false;
	}
}

/** Thought dump note and callout type, as needed for appending entries. */
export function dump_note(settings: PluginSettings): { path: string; callout: string } {
	return { path: settings.dumpFile, callout: settings.dumpCallout };
}

/** Validate raw stored data, migrate old schema versions and fill in defaults. */
export function parse_settings(raw: unknown): PluginSettings {
	const settings: PluginSettings = { ...DEFAULT_SETTINGS };
	if (!is_record(raw)) return settings;
	// Migrate older schema versions here, then copy validated fields from raw.
	settings.audioFolder = clean_folder(raw.audioFolder) ?? settings.audioFolder;
	settings.audioFolderRules = parse_rules(raw.audioFolderRules);
	if (typeof raw.saveAudio === 'boolean') settings.saveAudio = raw.saveAudio;
	if (typeof raw.linkAudio === 'boolean') settings.linkAudio = raw.linkAudio;
	if (typeof raw.autoSplit === 'boolean') settings.autoSplit = raw.autoSplit;
	if (typeof raw.markerParagraphs === 'boolean') settings.markerParagraphs = raw.markerParagraphs;
	if (typeof raw.keyboardOnTap === 'boolean') settings.keyboardOnTap = raw.keyboardOnTap;
	for (const key of FAB_DEVICE_KEYS) {
		const value = raw[key];
		if (typeof value === 'boolean') settings[key] = value;
	}
	settings.language = clean_language(raw.language) ?? settings.language;
	settings.replacementsFile = clean_note_path(raw.replacementsFile) ?? settings.replacementsFile;
	settings.dumpFile = clean_note_path(raw.dumpFile) ?? settings.dumpFile;
	settings.dumpCallout = clean_callout(raw.dumpCallout) ?? settings.dumpCallout;
	if (typeof raw.sendTerms === 'boolean') settings.sendTerms = raw.sendTerms;
	settings.mistralSecret = trimmed(raw.mistralSecret) ?? settings.mistralSecret;
	settings.groqSecret = trimmed(raw.groqSecret) ?? settings.groqSecret;
	settings.customSecret = trimmed(raw.customSecret) ?? settings.customSecret;
	const url = trimmed(raw.customUrl);
	if (url !== null && is_valid_url(url)) settings.customUrl = url;
	settings.customModel = trimmed(raw.customModel) ?? settings.customModel;
	settings.customName = trimmed(raw.customName) ?? settings.customName;
	return settings;
}
