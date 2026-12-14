/** Undo history of the review text: states before actions, typing grouped into bursts (pure). */

/** What led away from a state; typing is grouped, everything else is one step. */
export type EditKind = 'typing' | 'transcript' | 'split' | 'mark' | 'remove';

/** A state of the text field to go back to, and the edit that followed it. */
export interface HistoryEntry<S> {
	state: S;
	kind: EditKind;
	/** Time of the edit, in ms. */
	at_ms: number;
}

/** Most states kept. */
export const HISTORY_SIZE = 30;
/** Typing after a pause this long starts a new undo step, in ms. */
export const TYPING_PAUSE_MS = 1500;

/** Bounded stack of states; typing within `TYPING_PAUSE_MS` of the last typing is one step. */
export class EditHistory<S> {
	private readonly entries: HistoryEntry<S>[] = [];

	constructor(private readonly size = HISTORY_SIZE) {}

	/** Remember `before`, the state before an edit of `kind` at `now_ms`. */
	record(before: S, kind: EditKind, now_ms: number): void {
		const last = this.entries[this.entries.length - 1];
		if (kind === 'typing' && last?.kind === 'typing' && now_ms - last.at_ms < TYPING_PAUSE_MS) {
			last.at_ms = now_ms;
			return;
		}
		this.entries.push({ state: before, kind, at_ms: now_ms });
		if (this.entries.length > this.size) this.entries.shift();
	}

	/** Kind of the edit the next undo takes back, or null if there is none. */
	peek(): EditKind | null {
		return this.entries[this.entries.length - 1]?.kind ?? null;
	}

	/** Take the last entry: the state to go back to. */
	undo(): HistoryEntry<S> | null {
		return this.entries.pop() ?? null;
	}
}
