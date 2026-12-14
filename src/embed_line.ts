/** Find the line of an embedded file in note text (pure, no Obsidian). */

/** Ways the embed's `src` can appear in the source: wikilink or markdown link (plain or URL-encoded). */
function needles(src: string): string[] {
	const list = [`[[${src}`, `](${src}`, `](<${src}>`];
	const encoded = encodeURI(src);
	if (encoded !== src) list.push(`](${encoded}`);
	return list;
}

/** Number of non-overlapping occurrences of `needle` in `line`. */
function count(line: string, needle: string): number {
	let n = 0;
	for (let i = line.indexOf(needle); i >= 0; i = line.indexOf(needle, i + needle.length)) n++;
	return n;
}

/**
 * Index of the line holding the `occurrence`-th (0-based) embed of `src` between `from` and `to`
 * (inclusive); null if there are fewer.
 */
export function embed_line(
	lines: readonly string[],
	src: string,
	occurrence: number,
	from = 0,
	to = lines.length - 1,
): number | null {
	if (!src) return null;
	const list = needles(src);
	let seen = 0;
	for (let i = Math.max(from, 0); i <= Math.min(to, lines.length - 1); i++) {
		const line = lines[i] ?? '';
		seen += list.reduce((sum, needle) => sum + count(line, needle), 0);
		if (seen > occurrence) return i;
	}
	return null;
}
