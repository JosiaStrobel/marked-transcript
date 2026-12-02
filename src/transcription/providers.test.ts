import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../settings';
import { PROVIDER_PRESETS, resolve_endpoint } from './providers';

describe('resolve_endpoint', () => {
	it('uses the preset and secret of a built-in provider', () => {
		const settings = { ...DEFAULT_SETTINGS, onlineProvider: 'groq' as const, groqSecret: 'groq-key' };
		expect(resolve_endpoint(settings)).toEqual({
			provider: 'groq',
			...PROVIDER_PRESETS.groq,
			secret_name: 'groq-key',
			key_required: true,
		});
	});

	it('uses URL and model of the custom endpoint, key optional', () => {
		const settings = {
			...DEFAULT_SETTINGS,
			onlineProvider: 'custom' as const,
			customUrl: 'http://localhost:8080/v1/audio/transcriptions',
			customModel: 'whisper-1',
		};
		expect(resolve_endpoint(settings)).toMatchObject({
			url: settings.customUrl,
			model: 'whisper-1',
			secret_name: '',
			key_required: false,
		});
	});

	it('returns null for an incomplete custom endpoint', () => {
		expect(resolve_endpoint({ ...DEFAULT_SETTINGS, onlineProvider: 'custom' })).toBeNull();
	});
});
