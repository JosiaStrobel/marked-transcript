import type { OnlineProvider, PluginSettings } from '../settings';

/** Fixed endpoint of a built-in provider. */
interface ProviderPreset {
	url: string;
	model: string;
}

/** Built-in OpenAI-compatible transcription endpoints. */
export const PROVIDER_PRESETS: Readonly<Record<Exclude<OnlineProvider, 'custom'>, ProviderPreset>> =
	{
		mistral: {
			url: 'https://api.mistral.ai/v1/audio/transcriptions',
			model: 'voxtral-mini-latest',
		},
		groq: {
			url: 'https://api.groq.com/openai/v1/audio/transcriptions',
			model: 'whisper-large-v3-turbo',
		},
	};

/** Everything needed for one request to the selected provider. */
export interface OnlineEndpoint {
	provider: OnlineProvider;
	url: string;
	model: string;
	/** Name of the API key in SecretStorage; empty means no key. */
	secret_name: string;
	/** Built-in providers always need a key, a custom endpoint (e.g. local server) may not. */
	key_required: boolean;
}

/** Endpoint of the selected provider, or null if the custom endpoint lacks URL or model. */
export function resolve_endpoint(settings: PluginSettings): OnlineEndpoint | null {
	const provider = settings.onlineProvider;
	const secret_name = settings[`${provider}Secret`];
	if (provider === 'custom') {
		if (!settings.customUrl || !settings.customModel) return null;
		return {
			provider,
			url: settings.customUrl,
			model: settings.customModel,
			secret_name,
			key_required: false,
		};
	}
	return { provider, ...PROVIDER_PRESETS[provider], secret_name, key_required: true };
}
