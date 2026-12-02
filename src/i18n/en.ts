/** English UI texts; reference for all other languages. Placeholders: {name}. */
const en = {
	'command.toggle_recording': 'Start/stop recording',
	'command.cancel_recording': 'Cancel recording',
	'status.recording': '● Recording {time}',
	'review.title': 'Voice note',
	'review.text_placeholder': 'Text of the voice note',
	'review.save_audio': 'Save audio',
	'review.link_audio': 'Link audio',
	'review.insert': 'Insert',
	'review.insert_tooltip': 'Insert at the cursor (Ctrl+Enter)',
	'review.new_note': 'New note',
	'review.new_note_tooltip': 'Insert into a new note',
	'review.copy': 'Copy',
	'review.discard': 'Discard text and recording',
	'note.new_name': 'Voice note',
	'notice.mic_error': 'Microphone not available.',
	'notice.nothing_recorded': 'Nothing was recorded.',
	'notice.cancelled': 'Recording cancelled.',
	'notice.save_failed': 'Could not save the audio file.',
	'notice.nothing_to_insert': 'Nothing to insert.',
	'notice.insert_failed': 'Could not insert the text.',
	'notice.copied': 'Copied to clipboard.',
	'notice.copy_failed': 'Could not copy the text.',
	'settings.audio_folder.name': 'Audio folder',
	'settings.audio_folder.desc': 'Folder for recordings.',
	'settings.save_audio.name': 'Save audio',
	'settings.save_audio.desc': 'Default for "save audio" in the window after recording.',
	'settings.link_audio.name': 'Link audio',
	'settings.link_audio.desc': 'Default for "link audio": embed the recording below the text.',
} as const;

export type MessageKey = keyof typeof en;
export type Messages = Record<MessageKey, string>;
export default en;
