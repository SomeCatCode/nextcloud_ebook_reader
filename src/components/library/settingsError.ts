/**
 * SPDX-FileCopyrightText: 2026 Felix Kurth
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/** A library folder that the server rejected when the settings were saved. */
export interface FolderProblem {
	kind: 'missing' | 'notFolder'
	path: string
}

/**
 * The server rejects the whole request when one library folder does not exist (SettingsController::validateFolders).
 * This happens with the default folder "/Books" on accounts that never had it (e.g. a Nextcloud set up in another
 * language) and when a library folder was deleted or renamed in Files.
 *
 * @param message message of the failed request
 * @return the rejected folder, or null for every other error
 */
export function folderProblem(message: string): FolderProblem | null {
	const missing = /^Folder does not exist: (.+)$/.exec(message)
	if (missing) {
		return { kind: 'missing', path: missing[1] }
	}
	const notFolder = /^Not a folder: (.+)$/.exec(message)
	if (notFolder) {
		return { kind: 'notFolder', path: notFolder[1] }
	}
	return null
}
