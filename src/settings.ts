/** Current version of the stored settings format. */
export const SETTINGS_SCHEMA_VERSION = 1;

/** Online transcription providers selectable in the settings. */
export const ONLINE_PROVIDERS = ['mistral', 'groq', 'custom'] as const;
export type OnlineProvider = (typeof ONLINE_PROVIDERS)[number];

/** Plugin settings as stored in data.json. */
export interface PluginSettings {
	schemaVersion: number;
	/** Vault folder for recordings. */
	audioFolder: string;
	/** Default of the "save audio" toggle in the review window. */
	saveAudio: boolean;
	/** Default of the "link audio" toggle in the review window. */
	linkAudio: boolean;
	/** Spoken language as ISO 639-1 code; empty lets the provider detect it. */
	language: string;
	/** Provider used by the "online" button. */
	onlineProvider: OnlineProvider;
	/** Names of the API key secrets in Obsidian's SecretStorage (never the key itself). */
	mistralSecret: string;
	groqSecret: string;
	customSecret: string;
	/** OpenAI-compatible transcription URL of the custom endpoint. */
	customUrl: string;
	/** Model name sent to the custom endpoint. */
	customModel: string;
}

/** Defaults for missing or invalid settings. */
export const DEFAULT_SETTINGS: Readonly<PluginSettings> = {
	schemaVersion: SETTINGS_SCHEMA_VERSION,
	audioFolder: 'Voice Notes',
	saveAudio: true,
	linkAudio: true,
	language: 'de',
	onlineProvider: 'mistral',
	mistralSecret: '',
	groqSecret: '',
	customSecret: '',
	customUrl: '',
	customModel: '',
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

/** Lowercase two- or three-letter language code, or "" for auto detection; null if invalid. */
export function clean_language(value: unknown): string | null {
	const code = trimmed(value)?.toLowerCase();
	if (code === undefined) return null;
	return code === '' || /^[a-z]{2,3}$/.test(code) ? code : null;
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

/** True if the value names a known online provider. */
function is_provider(value: unknown): value is OnlineProvider {
	return ONLINE_PROVIDERS.includes(value as OnlineProvider);
}

/** Validate raw stored data, migrate old schema versions and fill in defaults. */
export function parse_settings(raw: unknown): PluginSettings {
	const settings: PluginSettings = { ...DEFAULT_SETTINGS };
	if (!is_record(raw)) return settings;
	// Migrate older schema versions here, then copy validated fields from raw.
	settings.audioFolder = clean_folder(raw.audioFolder) ?? settings.audioFolder;
	if (typeof raw.saveAudio === 'boolean') settings.saveAudio = raw.saveAudio;
	if (typeof raw.linkAudio === 'boolean') settings.linkAudio = raw.linkAudio;
	settings.language = clean_language(raw.language) ?? settings.language;
	if (is_provider(raw.onlineProvider)) settings.onlineProvider = raw.onlineProvider;
	settings.mistralSecret = trimmed(raw.mistralSecret) ?? settings.mistralSecret;
	settings.groqSecret = trimmed(raw.groqSecret) ?? settings.groqSecret;
	settings.customSecret = trimmed(raw.customSecret) ?? settings.customSecret;
	const url = trimmed(raw.customUrl);
	if (url !== null && is_valid_url(url)) settings.customUrl = url;
	settings.customModel = trimmed(raw.customModel) ?? settings.customModel;
	return settings;
}
