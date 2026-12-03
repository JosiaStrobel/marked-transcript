import { type App, ButtonComponent, Modal, Notice, TextComponent, ToggleComponent } from 'obsidian';
import { t } from '../i18n';
import { SEPARATOR_RE } from '../list_suggestions';
import type { ReplacementRule } from '../replacements';
import { LongPressLabels } from './long_press_labels';

/** One editable suggestion. */
interface Row {
	checked: ToggleComponent;
	from: TextComponent;
	to: TextComponent;
	/** Send the term to the provider; off: into the replace-only section. */
	send: () => boolean;
}

/** Inputs of the dialog. */
export interface AddToListOptions {
	suggestions: readonly ReplacementRule[];
	/** Path of the list note, shown in the description. */
	path: string;
	/** Store the chosen rules (sent, replace-only); throws on failure (the dialog stays open). */
	on_add: (sent: ReplacementRule[], replace_only: ReplacementRule[]) => Promise<void>;
}

/** Dialog with checkable, editable suggestions "heard -> written" for the replacement list. */
export class AddToListModal extends Modal {
	private readonly rows: Row[] = [];
	private busy = false;
	private labels: LongPressLabels | null = null;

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
		this.labels = new LongPressLabels(list, '.voice-notes-icon-button');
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

	/**
	 * Row with checkbox, heard text, arrow, written text and a "send" switch; the switch is
	 * disabled for terms and deletions (terms are always sent, deletions have nothing to send).
	 */
	private add_row(parent: HTMLElement, rule: ReplacementRule): void {
		const el = parent.createDiv({ cls: 'voice-notes-list-row' });
		const checked = new ToggleComponent(el).setValue(true);
		const from = new TextComponent(el).setPlaceholder(t('list.term_only')).setValue(rule.from);
		el.createSpan({ cls: 'voice-notes-list-arrow', text: '→' });
		const to = new TextComponent(el).setPlaceholder(t('list.delete')).setValue(rule.to);
		let send = true;
		const button = new ButtonComponent(el)
			.setIcon('send')
			.setTooltip(t('list.send'))
			.setClass('voice-notes-icon-button')
			.setClass('voice-notes-toggle-button');
		const show = () => {
			const has_from = from.getValue().trim() !== '';
			const has_to = to.getValue().trim() !== '';
			const is_rule = has_from && has_to;
			button.setDisabled(!is_rule);
			// Terms are always sent, deletions never.
			button.buttonEl.toggleClass('is-active', is_rule ? send : has_to);
			button.buttonEl.setAttr('aria-pressed', String(send));
		};
		button.onClick(() => {
			if (this.labels?.consume_click()) return;
			send = !send;
			show();
		});
		from.onChange(show);
		to.onChange(show);
		show();
		this.rows.push({ checked, from, to, send: () => send });
	}

	/** Collect the checked rows and hand them over. */
	private async submit(): Promise<void> {
		if (this.busy) return;
		const sent: ReplacementRule[] = [];
		const replace_only: ReplacementRule[] = [];
		for (const row of this.rows) {
			const from = row.from.getValue().trim();
			const to = row.to.getValue().trim();
			if (!row.checked.getValue() || (!from && !to)) continue;
			if (SEPARATOR_RE.test(from)) {
				new Notice(t('list.invalid', { text: from }));
				return;
			}
			// Terms and deletions carry nothing to send: they stay in the sent part.
			const local = !row.send() && from !== '' && to !== '';
			(local ? replace_only : sent).push({ from, to });
		}
		if (sent.length + replace_only.length === 0) {
			this.close();
			return;
		}
		this.busy = true;
		try {
			await this.opts.on_add(sent, replace_only);
			this.close();
		} catch (e) {
			console.error('voice-notes: writing the replacement list failed', e);
			new Notice(t('notice.list_failed'));
		} finally {
			this.busy = false;
		}
	}
}
