import { type App, ButtonComponent, Modal, Notice, TextComponent, ToggleComponent } from 'obsidian';
import { t } from '../i18n';
import { SEPARATOR_RE } from '../list_suggestions';
import type { ReplacementRule } from '../replacements';

/** One editable suggestion. */
interface Row {
	checked: ToggleComponent;
	from: TextComponent;
	to: TextComponent;
}

/** Inputs of the dialog. */
export interface AddToListOptions {
	suggestions: readonly ReplacementRule[];
	/** Path of the list note, shown in the description. */
	path: string;
	/** Store the chosen rules; throws on failure (the dialog stays open). */
	on_add: (rules: ReplacementRule[]) => Promise<void>;
}

/** Dialog with checkable, editable suggestions "heard -> written" for the replacement list. */
export class AddToListModal extends Modal {
	private readonly rows: Row[] = [];
	private busy = false;

	constructor(
		app: App,
		private readonly opts: AddToListOptions,
	) {
		super(app);
	}

	/** Build one row per suggestion and the buttons. */
	onOpen(): void {
		this.containerEl.addClass('voice-notes-top-modal');
		this.setTitle(t('list.title'));
		const { contentEl } = this;
		contentEl.createDiv({ cls: 'voice-notes-hint', text: t('list.desc', { path: this.opts.path }) });
		const list = contentEl.createDiv({ cls: 'voice-notes-list-rows' });
		for (const rule of this.opts.suggestions) this.add_row(list, rule);

		const buttons = contentEl.createDiv({ cls: 'modal-button-container' });
		new ButtonComponent(buttons).setButtonText(t('list.cancel')).onClick(() => this.close());
		new ButtonComponent(buttons)
			.setButtonText(t('list.add'))
			.setCta()
			.onClick(() => void this.submit());
	}

	/** Clear the content. */
	onClose(): void {
		this.contentEl.empty();
	}

	/** Row with checkbox, heard text, arrow and written text. */
	private add_row(parent: HTMLElement, rule: ReplacementRule): void {
		const el = parent.createDiv({ cls: 'voice-notes-list-row' });
		const checked = new ToggleComponent(el).setValue(true);
		const from = new TextComponent(el).setPlaceholder(t('list.term_only')).setValue(rule.from);
		el.createSpan({ cls: 'voice-notes-list-arrow', text: '→' });
		const to = new TextComponent(el).setPlaceholder(t('list.delete')).setValue(rule.to);
		this.rows.push({ checked, from, to });
	}

	/** Collect the checked rows and hand them over. */
	private async submit(): Promise<void> {
		if (this.busy) return;
		const rules: ReplacementRule[] = [];
		for (const row of this.rows) {
			const from = row.from.getValue().trim();
			const to = row.to.getValue().trim();
			if (!row.checked.getValue() || (!from && !to)) continue;
			if (SEPARATOR_RE.test(from)) {
				new Notice(t('list.invalid', { text: from }));
				return;
			}
			rules.push({ from, to });
		}
		if (rules.length === 0) {
			this.close();
			return;
		}
		this.busy = true;
		try {
			await this.opts.on_add(rules);
			this.close();
		} catch (e) {
			console.error('voice-notes: writing the replacement list failed', e);
			new Notice(t('notice.list_failed'));
		} finally {
			this.busy = false;
		}
	}
}
