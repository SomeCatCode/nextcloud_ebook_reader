/**
 * SPDX-FileCopyrightText: 2026 Felix Kurth
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from 'vitest'
import { folderProblem } from './settingsError.ts'

describe('folderProblem', () => {
	it('names the library folder that does not exist', () => {
		expect(folderProblem('Folder does not exist: /Books')).toEqual({ kind: 'missing', path: '/Books' })
		expect(folderProblem('Folder does not exist: /Mes livres/BD: tome 1')).toEqual({ kind: 'missing', path: '/Mes livres/BD: tome 1' })
	})

	it('names the path that is a file', () => {
		expect(folderProblem('Not a folder: /Books.txt')).toEqual({ kind: 'notFolder', path: '/Books.txt' })
	})

	it('returns null for other errors', () => {
		expect(folderProblem('Invalid folder path')).toBeNull()
		expect(folderProblem('Request failed with status code 500')).toBeNull()
		expect(folderProblem('')).toBeNull()
	})
})
