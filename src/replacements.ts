/*
 * Replacement list for names and technical terms: transcription models misspell what they did not
 * learn, and they do so consistently, so one list "heard -> written" fixes it for good.
 * Matching rules adapted from clean.ts of voice-scribe (MIT, see LICENSE). No Obsidian dependency.
 */
import type { TextMark } from './text_marks';

/** One rule "heard -> written"; an empty `to` deletes the match (filler words). */
export interface ReplacementRule {
	from: string;
	to: string;
}

/** Parsed list: replacement rules and vocabulary terms (stand-alone entries and rule targets). */
export interface ReplacementList {
	rules: ReplacementRule[];
	terms: string[];
}

/** All rules compiled into one regular expression (one pass: no rule rewrites another's output). */
export interface CompiledReplacements {
	re: RegExp;
	/** Replacement per capture group, in the order of the alternatives in `re`. */
	to: string[];
}

/** Result of applying the list to a transcript. */
export interface ReplacementResult {
	text: string;
	count: number;
	/** Words written by a rule that differ from what was heard; deletions have none. */
	marks: TextMark[];
}

/** List item: "-", "*" or "+" followed by whitespace. */
const LIST_ITEM_RE = /^\s*[-*+]\s+(.*)$/;
/** Up to the first separator ("->", "→" or "=") is heard, after it is written. */
const RULE_RE = /^(.*?)\s*(?:->|→|=)\s*(.*)$/;
const FENCE_RE = /^\s*(```|~~~)/;
const RX_SPECIAL = /[.*+?^${}()|[\]\\]/g;
/** Private-use characters around replaced words, so their positions survive the tidying. */
const MARK_OPEN = '\uE000';
const MARK_CLOSE = '\uE001';
const MARK_CHARS_RE = /[\uE000\uE001]/g;

/** Lines of the note body, without frontmatter and fenced code blocks. */
function body_lines(markdown: string): string[] {
	const lines = markdown.split(/\r?\n/);
	let start = 0;
	if (lines[0]?.trim() === '---') {
		const end = lines.findIndex((line, i) => i > 0 && line.trim() === '---');
		if (end > 0) start = end + 1;
	}
	const out: string[] = [];
	let in_fence = false;
	for (const line of lines.slice(start)) {
		if (FENCE_RE.test(line)) in_fence = !in_fence;
		else if (!in_fence) out.push(line);
	}
	return out;
}

/** Read rules and terms from the list items of a note; all other lines are ignored. */
export function parse_replacement_list(markdown: string): ReplacementList {
	const rules: ReplacementRule[] = [];
	const terms: string[] = [];
	const add_term = (term: string) => {
		if (term && !terms.includes(term)) terms.push(term);
	};
	for (const line of body_lines(markdown)) {
		const item = LIST_ITEM_RE.exec(line)?.[1]?.trim();
		if (!item) continue;
		const rule = RULE_RE.exec(item);
		if (!rule) {
			add_term(item);
			continue;
		}
		const from = rule[1]?.trim() ?? '';
		const to = rule[2]?.trim() ?? '';
		if (!from) continue;
		rules.push({ from, to });
		add_term(to);
	}
	return { rules, terms };
}

/** Compile the rules into one case-insensitive whole-word expression; null without rules. */
export function compile_replacements(rules: ReplacementRule[]): CompiledReplacements | null {
	if (rules.length === 0) return null;
	// Longer rules first: the alternation takes the first match, the more specific one should win.
	const sorted = [...rules].sort((a, b) => b.from.length - a.from.length);
	// Whitespace inside a rule matches any whitespace; the model places spaces its own way.
	const alternatives = sorted.map(
		(r) => `(${r.from.replace(RX_SPECIAL, '\\$&').replace(/\s+/g, '\\s+')})`,
	);
	// Word boundaries via the preceding character and a lookahead (\b does not know umlauts).
	return {
		re: new RegExp(`(^|[^\\p{L}\\p{N}])(?:${alternatives.join('|')})(?![\\p{L}\\p{N}])`, 'giu'),
		to: sorted.map((r) => r.to),
	};
}

/** Capitalize `to` if the match starts uppercase; an uppercase `to` stays as written. */
function match_case(hit: string, to: string): string {
	const h = hit.charAt(0);
	const first = to.charAt(0);
	const hit_upper = h !== h.toLowerCase();
	const to_lower = first !== first.toUpperCase();
	return hit_upper && to_lower ? first.toUpperCase() + to.slice(1) : to;
}

/** Apply the compiled list; tidy spaces left by deleted words only if something was replaced. */
export function apply_replacements(
	text: string,
	compiled: CompiledReplacements | null,
): ReplacementResult {
	if (!compiled) return { text, count: 0, marks: [] };
	let count = 0;
	const heard: string[] = [];
	const replaced = text
		.replace(MARK_CHARS_RE, '')
		.replace(compiled.re, (_match: string, ...args: unknown[]) => {
			const pre = args[0] as string;
			// Groups per rule follow the prefix group; exactly one of them matched.
			const hits = args.slice(1, 1 + compiled.to.length) as (string | undefined)[];
			const i = hits.findIndex((hit) => hit !== undefined);
			const hit = hits[i] ?? '';
			const to = compiled.to[i] ?? '';
			count++;
			if (!to) return pre;
			const written = match_case(hit, to);
			if (written === hit) return pre + written;
			heard.push(hit);
			return pre + MARK_OPEN + written + MARK_CLOSE;
		});
	if (count === 0) return { text, count, marks: [] };
	// Line breaks stay; only double spaces and spaces before punctuation are removed.
	const tidy = replaced
		.replace(/ {2,}/g, ' ')
		.replace(/ +([,.!?…;:])/g, '$1')
		.replace(/^ +| +$/gm, '');
	return { ...extract_marks(tidy, heard), count };
}

/** Remove the mark characters and turn each pair into a mark with its heard text. */
function extract_marks(marked: string, heard: readonly string[]): { text: string; marks: TextMark[] } {
	const marks: TextMark[] = [];
	let text = '';
	let start = -1;
	for (const ch of marked) {
		if (ch === MARK_OPEN) start = text.length;
		else if (ch === MARK_CLOSE) {
			if (start >= 0) marks.push({ start, end: text.length, from: heard[marks.length] ?? '' });
			start = -1;
		} else text += ch;
	}
	return { text, marks };
}
