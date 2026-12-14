/**
 * Let `input` open the on-screen keyboard or not (`inputmode="none"`: cursor, selection and
 * context menu still work). With `refocus` the change shows at once: focusing anew opens or closes
 * the keyboard.
 */
export function apply_keyboard(input: HTMLTextAreaElement, on: boolean, refocus: boolean): void {
	if (on) input.removeAttribute('inputmode');
	else input.setAttribute('inputmode', 'none');
	if (!refocus) return;
	input.blur();
	input.focus();
}
