/** CSS variable with the visible height in px (screen minus on-screen keyboard). */
const HEIGHT_VAR = '--voice-notes-viewport-height';

/**
 * Keep `el`'s `--voice-notes-viewport-height` at the height of the visible viewport, so CSS can
 * size the window above the on-screen keyboard; `on_resize` runs after each change (once laid
 * out). Returns the function that stops listening.
 */
export function fit_to_viewport(el: HTMLElement, on_resize: () => void): () => void {
	const viewport = window.visualViewport;
	if (!viewport) return () => {};
	let frame = 0;
	const update = () => {
		el.setCssProps({ [HEIGHT_VAR]: `${viewport.height}px` });
		window.cancelAnimationFrame(frame);
		frame = window.requestAnimationFrame(on_resize);
	};
	update();
	viewport.addEventListener('resize', update);
	return () => {
		window.cancelAnimationFrame(frame);
		viewport.removeEventListener('resize', update);
	};
}
