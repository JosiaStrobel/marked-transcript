/** Position of the floating record button: stored offset and limits (pure, no Obsidian). */

/** Current version of the stored position format. */
export const FAB_SCHEMA_VERSION = 1;

/** Stored per device: how far the user moved the button down from its place, in px. */
export interface FabPosition {
	schemaVersion: number;
	offset_px: number;
}

/** Offset from stored data; 0 for missing or invalid data. */
export function parse_fab_offset(raw: unknown): number {
	if (typeof raw !== 'object' || raw === null) return 0;
	const { schemaVersion, offset_px } = raw as Partial<FabPosition>;
	// Migrate older schema versions here.
	if (schemaVersion !== FAB_SCHEMA_VERSION) return 0;
	return typeof offset_px === 'number' && Number.isFinite(offset_px) && offset_px > 0
		? Math.round(offset_px)
		: 0;
}

/** Data to store for an offset. */
export function fab_position(offset_px: number): FabPosition {
	return { schemaVersion: FAB_SCHEMA_VERSION, offset_px: Math.max(0, Math.round(offset_px)) };
}

/**
 * Offset actually shown: the wanted one, but never above the button's place (`slot_top`) and never
 * so low that the button (height `size`) comes closer than `gap` to `bottom` (keyboard, navbar).
 * All values in px from the top of the screen.
 */
export function clamp_offset(wanted: number, slot_top: number, size: number, bottom: number, gap: number): number {
	const max = Math.max(0, bottom - gap - size - slot_top);
	return Math.max(0, Math.min(wanted, max));
}
