import type { Messages } from './en';

/** German UI texts. */
const de: Messages = {
	'command.toggle_recording': 'Aufnahme starten/stoppen',
	'command.cancel_recording': 'Aufnahme abbrechen',
	'status.recording': '● Aufnahme {time}',
	'review.title': 'Sprachnotiz',
	'review.text_placeholder': 'Text der Sprachnotiz',
	'review.save_audio': 'Audio speichern',
	'review.link_audio': 'Audio verlinken',
	'review.insert': 'Einfügen',
	'review.insert_tooltip': 'Am Cursor einfügen (Strg+Enter)',
	'review.new_note': 'Neue Notiz',
	'review.new_note_tooltip': 'In eine neue Notiz einfügen',
	'review.copy': 'Kopieren',
	'review.discard': 'Text und Aufnahme verwerfen',
	'note.new_name': 'Sprachnotiz',
	'notice.mic_error': 'Mikrofon nicht verfügbar.',
	'notice.nothing_recorded': 'Es wurde nichts aufgenommen.',
	'notice.cancelled': 'Aufnahme abgebrochen.',
	'notice.save_failed': 'Audiodatei konnte nicht gespeichert werden.',
	'notice.nothing_to_insert': 'Nichts zum Einfügen.',
	'notice.insert_failed': 'Text konnte nicht eingefügt werden.',
	'notice.copied': 'In die Zwischenablage kopiert.',
	'notice.copy_failed': 'Text konnte nicht kopiert werden.',
	'settings.audio_folder.name': 'Audio-Ordner',
	'settings.audio_folder.desc': 'Ordner für Aufnahmen.',
	'settings.save_audio.name': 'Audio speichern',
	'settings.save_audio.desc': 'Vorgabe für „Audio speichern“ im Fenster nach der Aufnahme.',
	'settings.link_audio.name': 'Audio verlinken',
	'settings.link_audio.desc': 'Vorgabe für „Audio verlinken“: Aufnahme unter dem Text einbetten.',
};

export default de;
