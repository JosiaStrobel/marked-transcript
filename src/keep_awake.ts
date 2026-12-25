/*
 * Keeps the screen on while recording: a phone that locks takes the microphone away from the app.
 * Locking with the power button cannot be prevented.
 */

/** Obsidian's internal Capacitor plugin on mobile; its own audio recorder uses it, too. */
interface KeepAwakePlugin {
	keepAwake(): Promise<unknown>;
	allowSleep(): Promise<unknown>;
}

/** The internal plugin, or null (desktop, or removed by an Obsidian update). */
function internal_plugin(): KeepAwakePlugin | null {
	const { Capacitor } = window as { Capacitor?: { Plugins?: { KeepAwake?: KeepAwakePlugin } } };
	return Capacitor?.Plugins?.KeepAwake ?? null;
}

/** Keep the screen on; returns the function that allows it to turn off again. Never throws. */
export function keep_screen_on(): () => void {
	const failed = (e: unknown): void => console.error('marked-transcript: keeping the screen on failed', e);
	const plugin = internal_plugin();
	if (plugin) {
		const run = async (action: 'keepAwake' | 'allowSleep'): Promise<void> => {
			try {
				await plugin[action]();
			} catch (e) {
				failed(e);
			}
		};
		void run('keepAwake');
		return () => void run('allowSleep');
	}
	// Public web API; may be missing at runtime.
	const wake_lock = (navigator as { wakeLock?: WakeLock }).wakeLock;
	const lock = wake_lock?.request('screen');
	lock?.catch(failed);
	return () => void lock?.then((sentinel) => sentinel.release()).catch(failed);
}
