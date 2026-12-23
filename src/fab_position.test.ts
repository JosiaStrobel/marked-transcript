import { describe, expect, it } from 'vitest';
import { clamp_offset, fab_position, parse_fab_offset } from './fab_position';

describe('parse_fab_offset', () => {
	it('reads stored offsets', () => {
		expect(parse_fab_offset(fab_position(120))).toBe(120);
		expect(parse_fab_offset({ schemaVersion: 1, offset_px: 33.6 })).toBe(34);
	});

	it('falls back to 0 for missing or invalid data', () => {
		expect(parse_fab_offset(null)).toBe(0);
		expect(parse_fab_offset('120')).toBe(0);
		expect(parse_fab_offset({ offset_px: 120 })).toBe(0);
		expect(parse_fab_offset({ schemaVersion: 2, offset_px: 120 })).toBe(0);
		expect(parse_fab_offset({ schemaVersion: 1, offset_px: -5 })).toBe(0);
		expect(parse_fab_offset({ schemaVersion: 1, offset_px: Number.NaN })).toBe(0);
	});
});

describe('clamp_offset', () => {
	// Place at 100 px, button 52 px, bottom limit at 800 px, gap 16 px: at most 632 px down.
	it('keeps offsets inside the limits', () => {
		expect(clamp_offset(200, 100, 52, 800, 16)).toBe(200);
		expect(clamp_offset(-30, 100, 52, 800, 16)).toBe(0);
		expect(clamp_offset(1000, 100, 52, 800, 16)).toBe(632);
	});

	it('stays at its place when there is no room', () => {
		expect(clamp_offset(200, 100, 52, 120, 16)).toBe(0);
	});
});
