import { describe, expect, it } from 'vitest';
import {
	find_marker_links,
	format_time,
	is_marker_line,
	marker_anchor_line,
	marker_key,
	marker_subpath,
	parse_marker,
	parse_time,
} from './audio_marker';

describe('parse_time', () => {
	it('reads seconds, m:ss and h:mm:ss', () => {
		expect(parse_time('83')).toBe(83);
		expect(parse_time('83.5')).toBe(83.5);
		expect(parse_time('1:23')).toBe(83);
		expect(parse_time('1:02:03')).toBe(3723);
		expect(parse_time(' 0:05 ')).toBe(5);
	});

	it('rejects invalid times', () => {
		for (const text of ['', 'abc', '1:60', '1:2:3:4', '-5', '1.5:00', '1::2']) {
			expect(parse_time(text)).toBeNull();
		}
	});
});

describe('format_time', () => {
	it('formats m:ss and h:mm:ss, cutting fractions', () => {
		expect(format_time(0)).toBe('0:00');
		expect(format_time(83.9)).toBe('1:23');
		expect(format_time(3723)).toBe('1:02:03');
		expect(format_time(-3)).toBe('0:00');
	});

	it('round-trips with parse_time', () => {
		for (const s of [0, 59, 60, 3599, 3600, 36000]) expect(parse_time(format_time(s))).toBe(s);
	});

	it('builds the subpath', () => {
		expect(marker_subpath(83)).toBe('#t=1:23');
	});
});

describe('parse_marker', () => {
	it('reads path and start of audio links', () => {
		expect(parse_marker('JG Prophetien AG.m4a#t=1:23')).toEqual({ path: 'JG Prophetien AG.m4a', seconds: 83 });
		expect(parse_marker('media/a.MP3#t=10,20')).toEqual({ path: 'media/a.MP3', seconds: 10 });
		expect(parse_marker('media/Voice%201.webm#t=0:05')).toEqual({ path: 'media/Voice 1.webm', seconds: 5 });
	});

	it('ignores other links', () => {
		expect(parse_marker('Note#t=1:23')).toBeNull();
		expect(parse_marker('note.md#t=1:23')).toBeNull();
		expect(parse_marker('a.m4a')).toBeNull();
		expect(parse_marker('a.m4a#Heading')).toBeNull();
		expect(parse_marker('a.m4a#t=x')).toBeNull();
		expect(parse_marker('#t=1:23')).toBeNull();
	});
});

describe('marker lines', () => {
	it('detects lines starting with a marker', () => {
		expect(is_marker_line('[[a.m4a#t=1:23|1:23]] text')).toBe(true);
		expect(is_marker_line('- [[a.m4a#t=1:23|1:23]]')).toBe(true);
		expect(is_marker_line('[1:23](a.m4a#t=1:23)')).toBe(true);
		expect(is_marker_line('text [[a.m4a#t=1:23|1:23]]')).toBe(false);
		expect(is_marker_line('![[a.m4a]]')).toBe(false);
	});

	it('anchors new markers after the embed and its markers', () => {
		const lines = ['![[a.m4a]]', '[[a.m4a#t=0:10|0:10]] one', '[[a.m4a#t=0:20|0:20]]', 'Text'];
		expect(marker_anchor_line(lines, 0)).toBe(2);
		expect(marker_anchor_line(['![[a.m4a]]', 'Text'], 0)).toBe(0);
		expect(marker_anchor_line(['![[a.m4a]]'], 0)).toBe(0);
	});
});

describe('find_marker_links', () => {
	it('finds wiki and markdown marker links, not embeds or other links', () => {
		const text = '![[a.m4a]] [[a.m4a#t=0:10|0:10]] x [[Note]] [0:20](<media/b c.mp3#t=0:20>) ![](a.m4a#t=5)';
		expect(find_marker_links(text)).toEqual([
			{ from: 11, to: 32, linktext: 'a.m4a#t=0:10' },
			{ from: 44, to: 74, linktext: 'media/b c.mp3#t=0:20' },
		]);
	});

	it('gives the same key for every spelling', () => {
		expect(marker_key('media/b%20c.mp3#t=20')).toBe(marker_key('media/b c.mp3#t=0:20'));
		expect(marker_key('Note')).toBeNull();
	});
});
