import { describe, expect, it } from 'vitest';
import { DEFAULT_FAB_PLACE, drag_xy, drop_place, fab_position, fab_xy, parse_fab_place } from './fab_position';

// Note area 0..400 × 100..900, button 52 px, margin 16 px:
// x from 16 to 332, y from 116 to 832.
const AREA = { left: 0, right: 400, top: 100, bottom: 900 };

describe('parse_fab_place', () => {
	it('reads stored places', () => {
		expect(parse_fab_place(fab_position({ edge: 'bottom', ratio: 0.25 }))).toEqual({ edge: 'bottom', ratio: 0.25 });
		expect(parse_fab_place({ schemaVersion: 3, edge: 'top', ratio: 3 })).toEqual({ edge: 'top', ratio: 1 });
	});

	it('migrates version 2 (side and height)', () => {
		expect(parse_fab_place({ schemaVersion: 2, side: 'left', y_ratio: 0.8 })).toEqual({ edge: 'left', ratio: 0.8 });
	});

	it('falls back to the default for missing, invalid or old data', () => {
		expect(parse_fab_place(null)).toEqual(DEFAULT_FAB_PLACE);
		expect(parse_fab_place({ schemaVersion: 1, offset_px: 120 })).toEqual(DEFAULT_FAB_PLACE);
		expect(parse_fab_place({ schemaVersion: 3, edge: 'middle', ratio: 0.2 })).toEqual(DEFAULT_FAB_PLACE);
		expect(parse_fab_place({ schemaVersion: 3, edge: 'left', ratio: Number.NaN })).toEqual({ edge: 'left', ratio: 0.5 });
	});
});

describe('fab_xy', () => {
	it('starts at the right, vertically centred', () => {
		expect(fab_xy(AREA, 52, 16, DEFAULT_FAB_PLACE)).toEqual({ x: 332, y: 474 });
	});

	it('puts the button at the chosen edge and place', () => {
		expect(fab_xy(AREA, 52, 16, { edge: 'left', ratio: 0 })).toEqual({ x: 16, y: 116 });
		expect(fab_xy(AREA, 52, 16, { edge: 'right', ratio: 1 })).toEqual({ x: 332, y: 832 });
		expect(fab_xy(AREA, 52, 16, { edge: 'top', ratio: 0.5 })).toEqual({ x: 174, y: 116 });
		expect(fab_xy(AREA, 52, 16, { edge: 'bottom', ratio: 1 })).toEqual({ x: 332, y: 832 });
	});

	it('moves up with a smaller area (keyboard)', () => {
		expect(fab_xy({ ...AREA, bottom: 500 }, 52, 16, { edge: 'right', ratio: 1 }).y).toBe(432);
		expect(fab_xy({ ...AREA, bottom: 500 }, 52, 16, { edge: 'bottom', ratio: 0 }).y).toBe(432);
		expect(fab_xy({ ...AREA, bottom: 150 }, 52, 16, { edge: 'right', ratio: 1 }).y).toBe(116);
	});
});

describe('drag_xy', () => {
	it('keeps the button inside the area', () => {
		expect(drag_xy(AREA, 52, 16, 200, 300)).toEqual({ x: 200, y: 300 });
		expect(drag_xy(AREA, 52, 16, -50, 2000)).toEqual({ x: 16, y: 832 });
	});
});

describe('drop_place', () => {
	it('snaps to the nearest edge and keeps the place along it', () => {
		expect(drop_place(AREA, 52, 16, 40, 474)).toEqual({ edge: 'left', ratio: 0.5 });
		expect(drop_place(AREA, 52, 16, 300, 300).edge).toBe('right');
		expect(drop_place(AREA, 52, 16, 174, 130)).toEqual({ edge: 'top', ratio: 0.5 });
		expect(drop_place(AREA, 52, 16, 332 - 79, 820)).toEqual({ edge: 'bottom', ratio: 0.75 });
	});

	it('prefers the sides in a corner', () => {
		expect(drop_place(AREA, 52, 16, 16, 116)).toEqual({ edge: 'left', ratio: 0 });
	});

	it('uses the default place when there is no room', () => {
		expect(drop_place({ ...AREA, bottom: 150 }, 52, 16, 300, 116)).toEqual({ edge: 'top', ratio: 284 / 316 });
		expect(drop_place({ left: 0, right: 84, top: 0, bottom: 84 }, 52, 16, 16, 16)).toEqual({ edge: 'left', ratio: 0.5 });
	});
});
