import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type PluginSettings } from '../settings';
import { configured_endpoints, PROVIDER_PRESETS, resolve_endpoint } from './providers';

const SECRETS = new Set(['mistral-api-key', 'groq-api-key']);
const has_secret = (name: string) => SECRETS.has(name);

const CUSTOM: Partial<PluginSettings> = {
	customUrl: 'http://localhost:8080/v1/audio/transcriptions',
	customModel: 'whisper-1',
};

describe('resolve_endpoint', () => {
	it('uses the preset and secret of a built-in provider', () => {
		const settings = { ...DEFAULT_SETTINGS, groqSecret: 'groq-api-key' };
		const { url, model, max_bytes } = PROVIDER_PRESETS.groq;
		expect(resolve_endpoint(settings, 'groq', has_secret)).toEqual({
			provider: 'groq',
			url,
			model,
			max_bytes,
			vocabulary: 'prompt',
			timestamps: 'openai',
			secret_name: 'groq-api-key',
			key_required: true,
		});
	});

	it('skips a built-in provider without key', () => {
		expect(resolve_endpoint(DEFAULT_SETTINGS, 'mistral', has_secret)).toBeNull();
		const unknown = { ...DEFAULT_SETTINGS, mistralSecret: 'deleted-key' };
		expect(resolve_endpoint(unknown, 'mistral', has_secret)).toBeNull();
	});

	it('uses URL and model of the custom endpoint, key optional', () => {
		const settings = { ...DEFAULT_SETTINGS, ...CUSTOM };
		expect(resolve_endpoint(settings, 'custom', has_secret)).toMatchObject({
			url: CUSTOM.customUrl,
			model: 'whisper-1',
			secret_name: '',
			key_required: false,
			max_bytes: null,
			vocabulary: 'prompt',
			timestamps: 'openai',
		});
	});

	it('skips an incomplete custom endpoint', () => {
		const settings = { ...DEFAULT_SETTINGS, customUrl: CUSTOM.customUrl ?? '' };
		expect(resolve_endpoint(settings, 'custom', has_secret)).toBeNull();
	});
});

describe('configured_endpoints', () => {
	it('lists set-up providers in fixed order', () => {
		const settings = { ...DEFAULT_SETTINGS, ...CUSTOM, mistralSecret: 'mistral-api-key' };
		expect(configured_endpoints(settings, has_secret).map((e) => e.provider)).toEqual([
			'mistral',
			'custom',
		]);
	});

	it('is empty without any setup', () => {
		expect(configured_endpoints(DEFAULT_SETTINGS, has_secret)).toEqual([]);
	});
});
