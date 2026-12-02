/** Text field content after a transcription. */
export interface MergedText {
	text: string;
	/** Content that counts as "untouched transcript" for the next run, or null if user text is in it. */
	untouched: string | null;
}

/**
 * Put a new transcript into the text field: replace if the field is empty or still holds the
 * previous transcript unchanged, otherwise append it after a blank line so user text survives.
 */
export function merge_transcript(
	current: string,
	untouched: string | null,
	transcript: string,
): MergedText {
	if (!current.trim() || current === untouched) return { text: transcript, untouched: transcript };
	return { text: `${current.trimEnd()}\n\n${transcript}`, untouched: null };
}
