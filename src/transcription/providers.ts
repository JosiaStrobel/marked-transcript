import { ONLINE_PROVIDERS, type OnlineProvider, type PluginSettings } from '../settings';
import type { TimestampStyle, VocabularyStyle } from './openai_format';

/** Fixed endpoint of a built-in provider. */
interface ProviderPreset {
	url: string;
	model: string;
	/** Upload limit in bytes (provider docs, 2026-12). */
	max_bytes: number;
	/** How vocabulary terms are sent. */
	vocabulary: VocabularyStyle;
	/** How segment timestamps are asked for. */
	timestamps: TimestampStyle;
	/** Page where users create an API key. */
	key_page: string;
}

/** Built-in OpenAI-compatible transcription endpoints. */
export const PROVIDER_PRESETS: Readonly<Record<Exclude<OnlineProvider, 'custom'>, ProviderPreset>> =
	{
		mistral: {
			url: 'https://api.mistral.ai/v1/audio/transcriptions',
			model: 'voxtral-mini-transcribe-3',
			max_bytes: 500 * 1000 * 1000,
			vocabulary: 'context_bias',
			timestamps: 'mistral',
			key_page: 'https://console.mistral.ai/api-keys',
		},
		groq: {
			url: 'https://api.groq.com/openai/v1/audio/transcriptions',
			model: 'whisper-large-v3-turbo',
			// Free tier; the paid tier allows more only via URL upload.
			max_bytes: 25 * 1024 * 1024,
			vocabulary: 'prompt',
			timestamps: 'openai',
			key_page: 'https://console.groq.com/keys',
		},
	};

/** Everything needed for one request to a provider. */
export interface OnlineEndpoint {
	provider: OnlineProvider;
	url: string;
	model: string;
	/** Name of the API key in SecretStorage; empty means no key. */
	secret_name: string;
	/** Built-in providers always need a key, a custom endpoint (e.g. local server) may not. */
	key_required: boolean;
	/** Upload limit in bytes; null if unknown. */
	max_bytes: number | null;
	/** How vocabulary terms are sent; OpenAI-compatible custom endpoints take a `prompt`. */
	vocabulary: VocabularyStyle;
	/** How segment timestamps are asked for; custom endpoints follow OpenAI. */
	timestamps: TimestampStyle;
}

/** Endpoint of a provider, or null if it is not set up (key missing, URL or model empty). */
export function resolve_endpoint(
	settings: PluginSettings,
	provider: OnlineProvider,
	has_secret: (name: string) => boolean,
): OnlineEndpoint | null {
	const secret_name = settings[`${provider}Secret`];
	if (provider === 'custom') {
		if (!settings.customUrl || !settings.customModel) return null;
		return {
			provider,
			url: settings.customUrl,
			model: settings.customModel,
			secret_name,
			key_required: false,
			max_bytes: null,
			vocabulary: 'prompt',
			timestamps: 'openai',
		};
	}
	if (!secret_name || !has_secret(secret_name)) return null;
	const { url, model, max_bytes, vocabulary, timestamps } = PROVIDER_PRESETS[provider];
	return { provider, url, model, max_bytes, vocabulary, timestamps, secret_name, key_required: true };
}

/** All set-up providers in fixed order, one button each in the review window. */
export function configured_endpoints(
	settings: PluginSettings,
	has_secret: (name: string) => boolean,
): OnlineEndpoint[] {
	return ONLINE_PROVIDERS.map((p) => resolve_endpoint(settings, p, has_secret)).filter(
		(e): e is OnlineEndpoint => e !== null,
	);
}
