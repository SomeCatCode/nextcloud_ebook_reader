/**
 * SPDX-FileCopyrightText: 2026 Felix Kurth
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { translate as t } from '@nextcloud/l10n'

/**
 * The server stores the step of a task as short English text (table ebookreader_tasks, also read by other
 * clients). This module turns the known texts into the language of the user.
 */

/** Steps without a counter. The server may append " 0 of 1" or " 3 of 3" to them; the counter is dropped. */
const PLAIN: Record<string, () => string> = {
	Queued: () => t('ebookreader', 'Waiting for the server…'),
	'Waiting for background job': () => t('ebookreader', 'Waiting for a background job of Nextcloud…'),
	Preparing: () => t('ebookreader', 'Preparing…'),
	'Reading document': () => t('ebookreader', 'Reading the document…'),
	'Writing document': () => t('ebookreader', 'Writing the document…'),
	'Copying file': () => t('ebookreader', 'Copying the file…'),
	'Verifying file': () => t('ebookreader', 'Verifying the file…'),
	'Saving file': () => t('ebookreader', 'Saving the file…'),
	'Finalizing archive': () => t('ebookreader', 'Finalizing the archive…'),
	'Packing the new file': () => t('ebookreader', 'Packing the new file…'),
	'Saving the new file': () => t('ebookreader', 'Saving the new file…'),
	'Indexing the new file': () => t('ebookreader', 'Indexing the new file…'),
	Done: () => t('ebookreader', 'Done'),
}

/** Steps that count items: "<label> <done> of <total>". */
const COUNTED: Record<string, (done: number, total: number) => string> = {
	'Writing page': (done, total) => t('ebookreader', 'Writing page {done} of {total}…', { done, total }),
	'Writing entry': (done, total) => t('ebookreader', 'Writing entry {done} of {total}…', { done, total }),
	'Optimizing page': (done, total) => t('ebookreader', 'Optimizing page {done} of {total}…', { done, total }),
	'Extracting page': (done, total) => t('ebookreader', 'Extracting page {done} of {total}…', { done, total }),
	Book: (done, total) => t('ebookreader', 'Book {done} of {total}…', { done, total }),
}

const COUNTER = /^(.+?) (\d+) of (\d+)$/

/**
 * Step text of a task in the language of the user. An unknown text comes back unchanged.
 *
 * @param step step text sent by the server (English)
 */
export function translateStep(step: string): string {
	const text = step.trim()
	const plain = PLAIN[text]
	if (plain) {
		return plain()
	}
	const m = COUNTER.exec(text)
	if (m) {
		const label = m[1] ?? ''
		const counted = COUNTED[label]
		if (counted) {
			return counted(Number(m[2]), Number(m[3]))
		}
		const plainLabel = PLAIN[label]
		if (plainLabel) {
			return plainLabel()
		}
	}
	return step
}
