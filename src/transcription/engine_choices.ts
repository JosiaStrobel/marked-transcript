import type { App } from 'obsidian';
import { t } from '../i18n';
import type { PluginSettings } from '../settings';
import type { EngineChoice } from '../views/transcribe_bar';
import { OnlineEngine } from './online_engine';
import { configured_endpoints, type OnlineEndpoint } from './providers';

/** One engine button per set-up online provider, in fixed order. */
export function engine_choices(app: App, settings: PluginSettings): EngineChoice[] {
	const has_secret = (name: string) => app.secretStorage.getSecret(name) !== null;
	const label = (endpoint: OnlineEndpoint): string => {
		if (endpoint.provider === 'mistral') return 'Mistral';
		if (endpoint.provider === 'groq') return 'Groq';
		return settings.customName || t('review.engine_custom');
	};
	return configured_endpoints(settings, has_secret).map((endpoint) => ({
		label: label(endpoint),
		engine: new OnlineEngine(app, endpoint),
	}));
}
