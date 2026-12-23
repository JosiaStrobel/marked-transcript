import { type App, ButtonComponent, Modal, TextComponent } from 'obsidian';
import { t } from '../i18n';

/** Step of the −/+ buttons, in seconds. */
const STEP_S = 10;
const MIN_S = 10;
const MAX_S = 3600;

/** Small dialog for a paragraph length of its own (seconds, typed or with −/+). */
export class SplitLengthModal extends Modal {
	private seconds: number;
	private input: TextComponent | null = null;

	constructor(
		app: App,
		initial_s: number,
		private readonly on_choose: (seconds: number) => void,
	) {
		super(app);
		this.seconds = initial_s;
	}

	/** Number field with −/+ and the buttons. */
	onOpen(): void {
		this.containerEl.addClass('marked-transcript-top-modal');
		this.setTitle(t('split.title'));
		const { contentEl } = this;
		const row = contentEl.createDiv({ cls: 'marked-transcript-split-length' });
		new ButtonComponent(row).setIcon('minus').setTooltip(t('split.less')).onClick(() => this.step(-STEP_S));
		this.input = new TextComponent(row).setValue(String(this.seconds)).onChange((value) => {
			const n = Number(value);
			if (Number.isFinite(n)) this.seconds = n;
		});
		this.input.inputEl.type = 'number';
		this.input.inputEl.min = String(MIN_S);
		this.input.inputEl.max = String(MAX_S);
		row.createSpan({ cls: 'marked-transcript-hint', text: t('split.unit') });
		new ButtonComponent(row).setIcon('plus').setTooltip(t('split.more')).onClick(() => this.step(STEP_S));

		const buttons = contentEl.createDiv({ cls: 'modal-button-container' });
		new ButtonComponent(buttons).setButtonText(t('list.cancel')).onClick(() => this.close());
		new ButtonComponent(buttons)
			.setButtonText(t('split.apply'))
			.setCta()
			.onClick(() => this.submit());
		this.scope.register([], 'Enter', () => {
			this.submit();
			return false;
		});
		this.input.inputEl.select();
	}

	/** Clear the content. */
	onClose(): void {
		this.contentEl.empty();
	}

	/** Change by `delta` seconds within the limits. */
	private step(delta: number): void {
		this.seconds = clamp(Math.round(this.seconds / STEP_S) * STEP_S + delta);
		this.input?.setValue(String(this.seconds));
	}

	/** Hand over the length (within the limits) and close. */
	private submit(): void {
		this.on_choose(clamp(this.seconds));
		this.close();
	}
}

/** Whole seconds between the limits. */
function clamp(seconds: number): number {
	return Math.min(MAX_S, Math.max(MIN_S, Math.round(seconds)));
}
