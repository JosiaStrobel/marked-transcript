import { afterEach, describe, expect, it, vi } from 'vitest';
import { keep_screen_on } from './keep_awake';

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('keep_screen_on', () => {
	it('uses the Capacitor plugin and releases it', () => {
		const KeepAwake = { keepAwake: vi.fn(async () => {}), allowSleep: vi.fn(async () => {}) };
		vi.stubGlobal('window', { Capacitor: { Plugins: { KeepAwake } } });
		const release = keep_screen_on();
		expect(KeepAwake.keepAwake).toHaveBeenCalledOnce();
		expect(KeepAwake.allowSleep).not.toHaveBeenCalled();
		release();
		expect(KeepAwake.allowSleep).toHaveBeenCalledOnce();
	});

	it('falls back to the wake lock API', async () => {
		const sentinel = { release: vi.fn(async () => {}) };
		vi.stubGlobal('window', {});
		vi.stubGlobal('navigator', { wakeLock: { request: vi.fn(async () => sentinel) } });
		keep_screen_on()();
		await vi.waitFor(() => expect(sentinel.release).toHaveBeenCalledOnce());
	});

	it('does nothing without either, and survives a failing plugin', async () => {
		vi.stubGlobal('window', {});
		vi.stubGlobal('navigator', {});
		expect(() => keep_screen_on()()).not.toThrow();
		const log = vi.spyOn(console, 'error').mockImplementation(() => {});
		const fail = () => {
			throw new Error('gone');
		};
		vi.stubGlobal('window', { Capacitor: { Plugins: { KeepAwake: { keepAwake: fail, allowSleep: fail } } } });
		expect(() => keep_screen_on()()).not.toThrow();
		await vi.waitFor(() => expect(log).toHaveBeenCalledTimes(2));
	});
});
