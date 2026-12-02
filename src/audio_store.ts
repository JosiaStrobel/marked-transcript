import { type App, normalizePath, type TFile } from 'obsidian';
import { available_path } from './voice_note_format';

/** Create the folder and its parents if missing. */
async function ensure_folder(app: App, folder: string): Promise<void> {
	let path = '';
	for (const part of folder.split('/')) {
		path = path ? `${path}/${part}` : part;
		if (!app.vault.getFolderByPath(path)) await app.vault.createFolder(path);
	}
}

/** Write audio data to `folder` as `base.ext`, choosing a free name on collisions. */
export async function save_audio_file(
	app: App,
	folder: string,
	base: string,
	ext: string,
	data: ArrayBuffer,
): Promise<TFile> {
	const dir = normalizePath(folder);
	await ensure_folder(app, dir);
	const path = available_path(
		normalizePath(`${dir}/${base}`),
		ext,
		(p) => app.vault.getAbstractFileByPath(p) !== null,
	);
	return app.vault.createBinary(path, data);
}
