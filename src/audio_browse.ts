/** Folder browsing over a list of audio file paths (pure, no Obsidian). */

/** Parent folder of a vault path; "" for the vault root. */
export function parent_folder(path: string): string {
	const i = path.lastIndexOf('/');
	return i < 0 ? '' : path.slice(0, i);
}

/** Last part of a path. */
export function base_name(path: string): string {
	return path.slice(path.lastIndexOf('/') + 1);
}

/** All folders that contain an audio file, directly or below ("" for the root is not included). */
export function folders_with_audio(paths: readonly string[]): Set<string> {
	const folders = new Set<string>();
	for (const path of paths) {
		for (let folder = parent_folder(path); folder !== '' && !folders.has(folder); folder = parent_folder(folder)) {
			folders.add(folder);
		}
	}
	return folders;
}

/** What one folder shows: subfolders with audio (A–Z) and its own files (in the given order). */
export interface FolderListing {
	folders: string[];
	files: string[];
}

/** Direct subfolders of `folder` that hold audio, and the audio files directly in it. */
export function list_folder(folder: string, paths: readonly string[]): FolderListing {
	const folders = [...folders_with_audio(paths)]
		.filter((f) => parent_folder(f) === folder)
		.sort((a, b) => a.localeCompare(b));
	const files = paths.filter((p) => parent_folder(p) === folder);
	return { folders, files };
}

/** Folder to start browsing in: `preferred` if it holds audio, else the root. */
export function start_folder(preferred: string, paths: readonly string[]): string {
	return folders_with_audio(paths).has(preferred) ? preferred : '';
}
