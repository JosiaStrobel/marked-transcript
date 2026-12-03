import { describe, expect, it } from 'vitest';
import { insert_replace_only_lines, insert_sent_lines, scan_lines } from './list_sections';
import { parse_replacement_list } from './replacements';

const flags = (md: string) => scan_lines(md.split('\n')).map((l) => l.replace_only);

describe('scan_lines', () => {
	it('marks the section up to the next heading of the same or a higher level', () => {
		const md = '# List\n- a\n## Replace-only\n- b\n### Group\n- c\n## Other\n- d';
		expect(flags(md)).toEqual([false, false, true, true, true, true, false, false]);
	});

	it('skips frontmatter and code blocks', () => {
		const md = '---\nx: 1\n---\n```\n# replace-only\n```\n- a';
		expect(scan_lines(md.split('\n'))).toEqual([
			{ index: 6, text: '- a', level: 0, replace_only: false },
		]);
	});
});

describe('parse_replacement_list with replace-only', () => {
	it('applies rules of the section but sends no terms from it', () => {
		const md = '- Anna\n- a -> Alpha\n\n## replace-only\n- b -> Beta\n- Gamma\n- c ->';
		const list = parse_replacement_list(md);
		expect(list.rules).toEqual([
			{ from: 'a', to: 'Alpha' },
			{ from: 'b', to: 'Beta' },
			{ from: 'c', to: '' },
		]);
		expect(list.terms).toEqual(['Anna', 'Alpha']);
	});
});

describe('insert_sent_lines', () => {
	it('appends at the end without a replace-only section at the end', () => {
		expect(insert_sent_lines('- a\n', ['- x'])).toBe('- a\n- x\n');
		expect(insert_sent_lines('', ['- x'])).toBe('- x\n');
		expect(insert_sent_lines('## replace-only\n- b\n# Rest\n- c', ['- x'])).toBe(
			'## replace-only\n- b\n# Rest\n- c\n- x\n',
		);
	});

	it('inserts before the heading when the note ends in the section', () => {
		expect(insert_sent_lines('- a\n\n## replace-only\n- b\n', ['- x', '- y'])).toBe(
			'- a\n- x\n- y\n\n## replace-only\n- b\n',
		);
		expect(insert_sent_lines('## replace-only\n- b\n', ['- x'])).toBe(
			'- x\n\n## replace-only\n- b\n',
		);
	});

	it('keeps CRLF line endings', () => {
		expect(insert_sent_lines('- a\r\n\r\n## replace-only\r\n- b\r\n', ['- x'])).toBe(
			'- a\r\n- x\r\n\r\n## replace-only\r\n- b\r\n',
		);
	});
});

describe('insert_replace_only_lines', () => {
	it('adds the heading at the end if there is no section', () => {
		expect(insert_replace_only_lines('- a\n', ['- x'])).toBe('- a\n\n## replace-only\n- x\n');
		expect(insert_replace_only_lines('', ['- x'])).toBe('## replace-only\n- x\n');
	});

	it('appends at the end of the last section', () => {
		const md = '## replace-only\n- b\n\n## Other\n- c\n';
		expect(insert_replace_only_lines(md, ['- x'])).toBe(
			'## replace-only\n- b\n- x\n\n## Other\n- c\n',
		);
		expect(insert_replace_only_lines('- a\n## replace-only\n- b\n\n', ['- x'])).toBe(
			'- a\n## replace-only\n- b\n- x\n\n',
		);
	});
});
