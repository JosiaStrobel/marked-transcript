/** Current version of the stored settings format. */
export const SETTINGS_SCHEMA_VERSION = 1;

/** Plugin settings as stored in data.json. */
export interface PluginSettings {
	schemaVersion: number;
	/** Vault folder for recordings. */
	audioFolder: string;
	/** Default of the "save audio" toggle in the review window. */
	saveAudio: boolean;
	/** Default of the "link audio" toggle in the review window. */
	linkAudio: boolean;
}

/** Defaults for missing or invalid settings. */
export const DEFAULT_SETTINGS: Readonly<PluginSettings> = {
	schemaVersion: SETTINGS_SCHEMA_VERSION,
	audioFolder: 'Voice Notes',
	saveAudio: true,
	linkAudio: true,
};

/** True for plain objects. */
function is_record(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Trim a folder path and strip surrounding slashes; empty or "/" means the default. */
export function clean_folder(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const folder = value.trim().replace(/^\/+|\/+$/g, '');
	return folder || null;
}

/** Validate raw stored data, migrate old schema versions and fill in defaults. */
export function parse_settings(raw: unknown): PluginSettings {
	const settings: PluginSettings = { ...DEFAULT_SETTINGS };
	if (!is_record(raw)) return settings;
	// Migrate older schema versions here, then copy validated fields from raw.
	settings.audioFolder = clean_folder(raw.audioFolder) ?? settings.audioFolder;
	if (typeof raw.saveAudio === 'boolean') settings.saveAudio = raw.saveAudio;
	if (typeof raw.linkAudio === 'boolean') settings.linkAudio = raw.linkAudio;
	return settings;
}
