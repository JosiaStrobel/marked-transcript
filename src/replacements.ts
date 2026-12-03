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
/**
 * Private-use characters around replaced words and at deleted ones, so their positions survive
 * the tidying.
 */
const MARK_OPEN = '\uE000';
const MARK_CLOSE = '\uE001';
const MARK_DELETED = '\uE002';
const MARK_CHARS_RE = /[\uE000-\uE002]/g;
/** Deletion marks with the spaces around them: marks first, so the tidying sees the spaces. */
const DELETED_RUN_RE = / *(?:\uE002 *)+/g;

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
	const alternatives = sorted.map((r) => `(${phrase_source(r.from)})`);
	return { re: whole_words_re(alternatives), to: sorted.map((r) => r.to) };
}

/** Regex source of a phrase: whitespace inside matches any whitespace (the model places spaces its own way). */
function phrase_source(phrase: string): string {
	return phrase.replace(RX_SPECIAL, '\\$&').replace(/\s+/g, '\\s+');
}

/**
 * Case-insensitive expression for whole words: group 1 is the preceding character, then the
 * alternatives. Word boundaries via that character and a lookahead (\b does not know umlauts).
 */
function whole_words_re(alternatives: string[]): RegExp {
	return new RegExp(`(^|[^\\p{L}\\p{N}])(?:${alternatives.join('|')})(?![\\p{L}\\p{N}])`, 'giu');
}

/**
 * Add a mark without heard text for each list term in the text that no replacement wrote: the
 * model wrote it itself (likely because the terms were sent), which can also be a wrong guess.
 */
export function mark_terms(text: string, terms: readonly string[], marks: readonly TextMark[]): TextMark[] {
	const phrases = terms.filter((term) => term.trim());
	if (phrases.length === 0) return [...marks];
	const sorted = [...phrases].sort((a, b) => b.length - a.length);
	const re = whole_words_re([`(${sorted.map(phrase_source).join('|')})`]);
	const out = [...marks];
	for (const m of text.matchAll(re)) {
		const start = m.index + (m[1]?.length ?? 0);
		const end = start + (m[2]?.length ?? 0);
		if (!marks.some((mark) => mark.start < end && start < mark.end)) {
			out.push({ start, end, kind: 'term', from: '' });
		}
	}
	return out.sort((a, b) => a.start - b.start);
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
	const replaced_heard: string[] = [];
	const deleted_heard: string[] = [];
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
			if (!to) {
				deleted_heard.push(hit);
				return pre + MARK_DELETED;
			}
			const written = match_case(hit, to);
			if (written === hit) return pre + written;
			replaced_heard.push(hit);
			return pre + MARK_OPEN + written + MARK_CLOSE;
		});
	if (count === 0) return { text, count, marks: [] };
	// Line breaks stay; only double spaces and spaces before punctuation are removed.
	const tidy = replaced
		.replace(DELETED_RUN_RE, (run) => run.replace(/ /g, '') + run.replace(/\S/g, ''))
		.replace(/ {2,}/g, ' ')
		.replace(/ +([,.!?…;:])/g, '$1')
		.replace(/^(\uE002*) +| +$/gm, '$1');
	return { ...extract_marks(tidy, replaced_heard, deleted_heard), count };
}

/**
 * Remove the mark characters and turn them into marks with their heard text. Adjacent deletions
 * become one mark on the following space, or an empty one if there is none.
 */
function extract_marks(
	marked: string,
	replaced_heard: readonly string[],
	deleted_heard: readonly string[],
): { text: string; marks: TextMark[] } {
	const marks: TextMark[] = [];
	let text = '';
	let start = -1;
	let n_replaced = 0;
	let n_deleted = 0;
	const chars = Array.from(marked);
	for (let i = 0; i < chars.length; i++) {
		const ch = chars[i];
		if (ch === MARK_OPEN) start = text.length;
		else if (ch === MARK_CLOSE) {
			if (start >= 0) {
				const from = replaced_heard[n_replaced++] ?? '';
				marks.push({ start, end: text.length, kind: 'replaced', from });
			}
			start = -1;
		} else if (ch === MARK_DELETED) {
			const words = [deleted_heard[n_deleted++] ?? ''];
			while (chars[i + 1] === MARK_DELETED) {
				words.push(deleted_heard[n_deleted++] ?? '');
				i++;
			}
			const at = text.length;
			const end = chars[i + 1] === ' ' ? at + 1 : at;
			marks.push({ start: at, end, kind: 'deleted', from: words.join(' ') });
		} else text += ch;
	}
	return { text, marks };
}
