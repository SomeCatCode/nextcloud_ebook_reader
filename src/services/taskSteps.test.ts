/**
 * SPDX-FileCopyrightText: 2026 Felix Kurth
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it, vi } from 'vitest'
import { translateStep } from './taskSteps.ts'

// the mock marks every translated text and fills in the placeholders
vi.mock('@nextcloud/l10n', () => ({
	translate: (_app: string, text: string, vars: Record<string, string | number> = {}) => '[' + text.replace(/\{(\w+)\}/g, (_m, key: string) => String(vars[key])) + ']',
}))

describe('translateStep', () => {
	it('translates the steps without a counter', () => {
		expect(translateStep('Queued')).toBe('[Waiting for the server…]')
		expect(translateStep('Waiting for background job')).toBe('[Waiting for a background job of Nextcloud…]')
		expect(translateStep('Packing the new file')).toBe('[Packing the new file…]')
		expect(translateStep('Verifying file')).toBe('[Verifying the file…]')
		expect(translateStep('Done')).toBe('[Done]')
	})

	it('translates the steps that count items', () => {
		expect(translateStep('Writing page 180 of 400')).toBe('[Writing page 180 of 400…]')
		expect(translateStep('Writing entry 3 of 12')).toBe('[Writing entry 3 of 12…]')
		expect(translateStep('Optimizing page 1 of 2')).toBe('[Optimizing page 1 of 2…]')
		expect(translateStep('Extracting page 2 of 2')).toBe('[Extracting page 2 of 2…]')
		expect(translateStep('Book 51 of 120')).toBe('[Book 51 of 120…]')
	})

	it('drops the counter of a step that counts nothing', () => {
		expect(translateStep('Copying file 0 of 1')).toBe('[Copying the file…]')
		expect(translateStep('Verifying file 1 of 1')).toBe('[Verifying the file…]')
		expect(translateStep('Preparing 0 of 1')).toBe('[Preparing…]')
		expect(translateStep('Finalizing archive 12 of 12')).toBe('[Finalizing the archive…]')
	})

	it('returns an unknown text unchanged', () => {
		expect(translateStep('Reticulating splines')).toBe('Reticulating splines')
		expect(translateStep('Reticulating spline 3 of 9')).toBe('Reticulating spline 3 of 9')
		expect(translateStep('')).toBe('')
	})
})
