/*
 * Suggestions for the replacement list from the user's corrections: compare the transcript with
 * the corrected text word by word and turn each changed word group into "heard -> written".
 * No Obsidian dependency.
 */

import type { ReplacementList, ReplacementRule } from './replacements';

/** Changed word groups longer than this are rewrites, not misheard words. */
export const MAX_GROUP_WORDS = 4;

/** Characters that would be read as a rule separator inside the left side. */
export const SEPARATOR_RE = /->|→|=/;

/** Words without surrounding punctuation; empty tokens (pure punctuation) are dropped. */
export function words(text: string): string[] {
	return text
		.split(/\s+/)
		.map((token) => token.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
		.filter(Boolean);
}

/** Longest common subsequence table of two word lists (suffix lengths). */
function lcs_table(a: string[], b: string[]): Int32Array {
	const width = b.length + 1;
	const table = new Int32Array((a.length + 1) * width);
	for (let i = a.length - 1; i >= 0; i--) {
		for (let j = b.length - 1; j >= 0; j--) {
			table[i * width + j] =
				a[i] === b[j]
					? (table[(i + 1) * width + j + 1] ?? 0) + 1
					: Math.max(table[(i + 1) * width + j] ?? 0, table[i * width + j + 1] ?? 0);
		}
	}
	return table;
}

/**
 * Rules for the word groups changed between `before` (transcript) and `after` (corrected text).
 * Pure insertions are skipped (nothing was heard), deletions become deletion rules, groups longer
 * than MAX_GROUP_WORDS are skipped; each rule appears once.
 */
export function suggest_rules(before: string, after: string): ReplacementRule[] {
	const a = words(before);
	const b = words(after);
	const table = lcs_table(a, b);
	const width = b.length + 1;
	const rules: ReplacementRule[] = [];
	let removed: string[] = [];
	let added: string[] = [];
	const flush = () => {
		const from = removed.join(' ');
		const to = added.join(' ');
		const too_long = removed.length > MAX_GROUP_WORDS || added.length > MAX_GROUP_WORDS;
		const known = rules.some((r) => r.from === from && r.to === to);
		if (from && !too_long && !known && !SEPARATOR_RE.test(from)) rules.push({ from, to });
		removed = [];
		added = [];
	};
	let i = 0;
	let j = 0;
	while (i < a.length || j < b.length) {
		const ai = a[i];
		const bj = b[j];
		if (ai !== undefined && ai === bj) {
			flush();
			i++;
			j++;
		} else if (
			bj === undefined ||
			(ai !== undefined && (table[(i + 1) * width + j] ?? 0) >= (table[i * width + j + 1] ?? 0))
		) {
			removed.push(ai ?? '');
			i++;
		} else {
			added.push(bj);
			j++;
		}
	}
	flush();
	return rules;
}

/** List line of a rule; an empty `from` means a stand-alone term. */
export function format_list_line(rule: ReplacementRule): string {
	if (!rule.from) return `- ${rule.to}`;
	return rule.to ? `- ${rule.from} -> ${rule.to}` : `- ${rule.from} ->`;
}

/** True if the list already holds this rule (left side case-insensitive) or term. */
export function is_in_list(list: ReplacementList, rule: ReplacementRule): boolean {
	if (!rule.from) return list.terms.includes(rule.to);
	const from = rule.from.toLowerCase();
	return list.rules.some((r) => r.from.toLowerCase() === from && r.to === rule.to);
}

/** Append list lines to note content, keeping its line ending style. */
export function append_lines(content: string, lines: readonly string[]): string {
	if (lines.length === 0) return content;
	const eol = content.includes('\r\n') ? '\r\n' : '\n';
	const sep = content === '' || content.endsWith('\n') ? '' : eol;
	return content + sep + lines.join(eol) + eol;
}
