import { type App, type FuzzyMatch, FuzzySuggestModal, type TFile } from 'obsidian';
import { t } from '../i18n';
import { is_audio_extension } from '../voice_note_format';

/** Marker for the "choose from device" entry. */
const DEVICE = 'device';

type SuggestItem = TFile | typeof DEVICE;

/** Search list of the vault's audio files (newest first) with "choose from device" on top. */
export class AudioFileSuggest extends FuzzySuggestModal<SuggestItem> {
	constructor(
		app: App,
		private readonly on_vault_file: (file: TFile) => void,
		private readonly on_device: () => void,
	) {
		super(app);
		this.setPlaceholder(t('suggest.placeholder'));
	}

	/** Audio files in the vault, most recently modified first. */
	getItems(): SuggestItem[] {
		const files = this.app.vault
			.getFiles()
			.filter((file) => is_audio_extension(file.extension))
			.sort((a, b) => b.stat.mtime - a.stat.mtime);
		return [DEVICE, ...files];
	}

	/** Searchable text of an entry. */
	getItemText(item: SuggestItem): string {
		return item === DEVICE ? t('suggest.from_device') : item.path;
	}

	/** Keep "choose from device" on top whatever the query. */
	getSuggestions(query: string): FuzzyMatch<SuggestItem>[] {
		const matches = super.getSuggestions(query).filter((match) => match.item !== DEVICE);
		return [{ item: DEVICE, match: { score: 0, matches: [] } }, ...matches];
	}

	/** Open the chosen file, or the system file picker. */
	onChooseItem(item: SuggestItem): void {
		if (item === DEVICE) this.on_device();
		else this.on_vault_file(item);
	}
}
