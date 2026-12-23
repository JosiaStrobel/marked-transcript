import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, parse_settings } from './settings';

describe('parse_settings', () => {
	it('returns defaults for missing data', () => {
		expect(parse_settings(null)).toEqual(DEFAULT_SETTINGS);
	});

	it('keeps valid values and drops invalid ones', () => {
		expect(parse_settings({ saveAudio: false }).saveAudio).toBe(false);
		expect(parse_settings({ saveAudio: 'no' }).saveAudio).toBe(true);
		expect(parse_settings({ linkAudio: false }).linkAudio).toBe(false);
		expect(parse_settings({ sendTerms: false }).sendTerms).toBe(false);
		expect(parse_settings({ sendTerms: 1 }).sendTerms).toBe(true);
		expect(parse_settings({ floatingButtonPhone: false }).floatingButtonPhone).toBe(false);
		expect(parse_settings({ floatingButtonTablet: 'off' }).floatingButtonTablet).toBe(true);
		expect(parse_settings({ floatingButtonDesktop: true }).floatingButtonDesktop).toBe(true);
	});

	it('cleans the audio folder', () => {
		expect(parse_settings({ audioFolder: ' /Audio/Notes/ ' }).audioFolder).toBe('Audio/Notes');
		expect(parse_settings({ audioFolder: '/' }).audioFolder).toBe('Voice Notes');
		expect(parse_settings({ audioFolder: 3 }).audioFolder).toBe('Voice Notes');
	});

	it('cleans the replacement note path', () => {
		const path = (value: unknown) => parse_settings({ replacementsFile: value }).replacementsFile;
		expect(path(' /Lists/Names ')).toBe('Lists/Names.md');
		expect(path('Lists/Names.MD')).toBe('Lists/Names.MD');
		expect(path('')).toBe('Voice Notes/Replacements.md');
	});

	it('validates the callout type', () => {
		const callout = (value: unknown) => parse_settings({ dumpCallout: value }).dumpCallout;
		expect(callout(' Note ')).toBe('note');
		expect(callout('meine-idee')).toBe('meine-idee');
		expect(callout('tip]')).toBe('tip');
		expect(callout('')).toBe('tip');
		expect(callout(7)).toBe('tip');
	});

	it('validates the language code', () => {
		expect(parse_settings({ language: ' EN ' }).language).toBe('en');
		expect(parse_settings({ language: '' }).language).toBe('');
		expect(parse_settings({ language: 'german' }).language).toBe('');
	});

	it('keeps only http(s) URLs for the custom endpoint', () => {
		const url = 'http://localhost:8080/v1/audio/transcriptions';
		expect(parse_settings({ customUrl: ` ${url} ` }).customUrl).toBe(url);
		expect(parse_settings({ customUrl: 'ftp://x' }).customUrl).toBe('');
		expect(parse_settings({ customUrl: 'no url' }).customUrl).toBe('');
	});
});
