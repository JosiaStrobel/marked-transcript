/** Position of the floating record button: stored edge and place along it, placing and dropping (pure). */

/** Current version of the stored position format. */
export const FAB_SCHEMA_VERSION = 3;

export const FAB_EDGES = ['left', 'right', 'top', 'bottom'] as const;
export type FabEdge = (typeof FAB_EDGES)[number];

/**
 * Where the button sits: edge of the note, and place along it as share of the free range
 * (left/right: 0 = top, 1 = bottom; top/bottom: 0 = left, 1 = right).
 */
export interface FabPlace {
	edge: FabEdge;
	ratio: number;
}

/** Stored per device (not synced with data.json). */
export interface FabPosition extends FabPlace {
	schemaVersion: number;
}

/** Start position: right side, vertically centred, easy to find. */
export const DEFAULT_FAB_PLACE: Readonly<FabPlace> = { edge: 'right', ratio: 0.5 };

/** Screen area the button may use, in px from the top left of the screen. */
export interface FabArea {
	left: number;
	right: number;
	top: number;
	bottom: number;
}

/** Number limited to [min, max] (min wins if the range is empty). */
function clamp(value: number, min: number, max: number): number {
	return Math.max(min, Math.min(value, max));
}

/** Share in [0, 1], or null if not a finite number. */
function parse_ratio(value: unknown): number | null {
	return typeof value === 'number' && Number.isFinite(value) ? clamp(value, 0, 1) : null;
}

/** Place from stored data, migrating older versions; the default for missing or invalid data. */
export function parse_fab_place(raw: unknown): FabPlace {
	if (typeof raw !== 'object' || raw === null) return { ...DEFAULT_FAB_PLACE };
	const data = raw as Record<string, unknown>;
	// Version 1 stored a px offset below the old top position: dropped, start at the default.
	// Version 2 stored `side` (left/right) and `y_ratio`: the same as edge and ratio.
	const edge = data.schemaVersion === 2 ? data.side : data.schemaVersion === FAB_SCHEMA_VERSION ? data.edge : null;
	const ratio = data.schemaVersion === 2 ? data.y_ratio : data.ratio;
	if (!FAB_EDGES.includes(edge as FabEdge)) return { ...DEFAULT_FAB_PLACE };
	return { edge: edge as FabEdge, ratio: parse_ratio(ratio) ?? DEFAULT_FAB_PLACE.ratio };
}

/** Data to store for a place. */
export function fab_position(place: FabPlace): FabPosition {
	return { schemaVersion: FAB_SCHEMA_VERSION, edge: place.edge, ratio: clamp(place.ratio, 0, 1) };
}

/** Top left corner range of a button of `size` px inside `area`, `margin` px from its edges. */
function ranges(area: FabArea, size: number, margin: number) {
	const x_min = area.left + margin;
	const y_min = area.top + margin;
	return {
		x_min,
		x_max: Math.max(x_min, area.right - margin - size),
		y_min,
		y_max: Math.max(y_min, area.bottom - margin - size),
	};
}

/** Top left corner of the button for a place. */
export function fab_xy(area: FabArea, size: number, margin: number, place: FabPlace): { x: number; y: number } {
	const r = ranges(area, size, margin);
	const along = clamp(place.ratio, 0, 1);
	const x = r.x_min + along * (r.x_max - r.x_min);
	const y = r.y_min + along * (r.y_max - r.y_min);
	switch (place.edge) {
		case 'left':
			return { x: r.x_min, y };
		case 'right':
			return { x: r.x_max, y };
		case 'top':
			return { x, y: r.y_min };
		case 'bottom':
			return { x, y: r.y_max };
	}
}

/** Top left corner while dragging: follows the pointer, but stays inside the area. */
export function drag_xy(area: FabArea, size: number, margin: number, x: number, y: number): { x: number; y: number } {
	const r = ranges(area, size, margin);
	return { x: clamp(x, r.x_min, r.x_max), y: clamp(y, r.y_min, r.y_max) };
}

/** Share of `value` in [min, max]; the default ratio if the range is empty. */
function share(value: number, min: number, max: number): number {
	return max > min ? clamp((value - min) / (max - min), 0, 1) : DEFAULT_FAB_PLACE.ratio;
}

/** Place where a button dropped at top left (x, y) snaps to: the nearest edge (sides win ties). */
export function drop_place(area: FabArea, size: number, margin: number, x: number, y: number): FabPlace {
	const r = ranges(area, size, margin);
	const distances: Record<FabEdge, number> = {
		left: x - r.x_min,
		right: r.x_max - x,
		top: y - r.y_min,
		bottom: r.y_max - y,
	};
	const edge = FAB_EDGES.reduce((best, e) => (distances[e] < distances[best] ? e : best));
	const vertical = edge === 'left' || edge === 'right';
	return { edge, ratio: vertical ? share(y, r.y_min, r.y_max) : share(x, r.x_min, r.x_max) };
}
