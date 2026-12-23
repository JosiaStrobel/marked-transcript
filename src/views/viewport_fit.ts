/** CSS variable with the visible height in px (screen minus on-screen keyboard, where it shrinks). */
const HEIGHT_VAR = '--marked-transcript-viewport-height';

/**
 * Keep `el`'s `--marked-transcript-viewport-height` at the height of the visible viewport, for platforms
 * where the on-screen keyboard shrinks it (Obsidian on Android does not: it puts the keyboard
 * height into `--safe-area-inset-bottom`). Returns the function that stops listening.
 */
export function fit_to_viewport(el: HTMLElement): () => void {
	const viewport = window.visualViewport;
	if (!viewport) return () => {};
	const update = () => el.setCssProps({ [HEIGHT_VAR]: `${viewport.height}px` });
	update();
	viewport.addEventListener('resize', update);
	return () => viewport.removeEventListener('resize', update);
}
