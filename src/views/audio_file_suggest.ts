import { type App, type FuzzyMatch, FuzzySuggestModal, setIcon, type TFile } from 'obsidian';
import { base_name, list_folder, parent_folder, start_folder } from '../audio_browse';
import { t } from '../i18n';
import { is_audio_extension } from '../voice_note_format';

/** Entry of the list: device picker, parent folder, a folder or an audio file. */
type SuggestItem =
	| { kind: 'device' }
	| { kind: 'up' }
	| { kind: 'folder'; path: string }
	| { kind: 'file'; file: TFile };

const DEVICE: SuggestItem = { kind: 'device' };

/** Match without highlighting, for entries that are not searched. */
function plain<T>(item: T): FuzzyMatch<T> {
	return { item, match: { score: 0, matches: [] } };
}

/**
 * List of the vault's audio files with "choose from device" on top. Without a query it browses
 * folders (tap a folder to open it, ".." goes up); typing searches all audio files.
 */
export class AudioFileSuggest extends FuzzySuggestModal<SuggestItem> {
	/** Audio files, most recently modified first. */
	private readonly files: TFile[];
	private folder: string;

	constructor(
		app: App,
		preferred_folder: string,
		private readonly on_vault_file: (file: TFile) => void,
		private readonly on_device: () => void,
	) {
		super(app);
		this.setPlaceholder(t('suggest.placeholder'));
		this.files = app.vault
			.getFiles()
			.filter((file) => is_audio_extension(file.extension))
			.sort((a, b) => b.stat.mtime - a.stat.mtime);
		this.folder = start_folder(preferred_folder, this.files.map((f) => f.path));
	}

	/** Searchable entries: all audio files (folders only appear while browsing). */
	getItems(): SuggestItem[] {
		return this.files.map((file) => ({ kind: 'file', file }));
	}

	/** Searchable text of an entry. */
	getItemText(item: SuggestItem): string {
		if (item.kind === 'file') return item.file.path;
		if (item.kind === 'folder') return item.path;
		return item.kind === 'up' ? '..' : t('suggest.from_device');
	}

	/** Browse the current folder without a query, else search; "choose from device" stays on top. */
	getSuggestions(query: string): FuzzyMatch<SuggestItem>[] {
		if (query.trim() !== '') return [plain(DEVICE), ...super.getSuggestions(query)];
		const by_path = new Map(this.files.map((f) => [f.path, f]));
		const listing = list_folder(this.folder, this.files.map((f) => f.path));
		const entries: SuggestItem[] = [DEVICE];
		if (this.folder !== '') entries.push({ kind: 'up' });
		entries.push(...listing.folders.map((path): SuggestItem => ({ kind: 'folder', path })));
		for (const path of listing.files) {
			const file = by_path.get(path);
			if (file) entries.push({ kind: 'file', file });
		}
		return entries.map(plain);
	}

	/** Folders and ".." show an icon and their name; files their name while browsing, else the path. */
	renderSuggestion(match: FuzzyMatch<SuggestItem>, el: HTMLElement): void {
		const item = match.item;
		const browsing = this.inputEl.value.trim() === '';
		if (item.kind === 'folder' || item.kind === 'up') {
			el.addClass('marked-transcript-suggest-folder');
			setIcon(el.createSpan({ cls: 'marked-transcript-suggest-icon' }), item.kind === 'up' ? 'corner-left-up' : 'folder');
			el.createSpan({ text: item.kind === 'up' ? parent_label(this.folder) : base_name(item.path) });
			return;
		}
		if (item.kind === 'file' && browsing) {
			el.setText(item.file.name);
			return;
		}
		super.renderSuggestion(match, el);
	}

	/** Open folders in place; everything else closes the list and is chosen. */
	selectSuggestion(match: FuzzyMatch<SuggestItem>, evt: MouseEvent | KeyboardEvent): void {
		const item = match.item;
		if (item.kind === 'folder' || item.kind === 'up') {
			this.folder = item.kind === 'up' ? parent_folder(this.folder) : item.path;
			this.inputEl.value = '';
			// Lets the modal rebuild its list.
			this.inputEl.dispatchEvent(new Event('input'));
			return;
		}
		super.selectSuggestion(match, evt);
	}

	/** Open the chosen file, or the system file picker. */
	onChooseItem(item: SuggestItem): void {
		if (item.kind === 'device') this.on_device();
		else if (item.kind === 'file') this.on_vault_file(item.file);
	}
}

/** Label of the ".." entry: the parent folder, or the vault root. */
function parent_label(folder: string): string {
	const parent = parent_folder(folder);
	return `.. (${parent === '' ? '/' : base_name(parent)})`;
}
