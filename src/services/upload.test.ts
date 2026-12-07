/**
 * SPDX-FileCopyrightText: 2026 Felix Kurth
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { getClient } from '@nextcloud/files/dav'
import { getUploader } from '@nextcloud/upload'
import { describe, expect, it, vi } from 'vitest'
import { assignNames, extensionOf, fileIdOf, fileIdOfUpload, isAllowedName, partitionFiles, uniqueName, uploadFile } from './upload.ts'

vi.mock('@nextcloud/upload', () => ({ getUploader: vi.fn() }))
vi.mock('@nextcloud/files/dav', () => ({ defaultRootPath: '/files/user', getClient: vi.fn() }))

describe('upload extension filter', () => {
	it('reads the extension case-insensitively', () => {
		expect(extensionOf('Book.EPUB')).toBe('epub')
		expect(extensionOf('a.b.cbz')).toBe('cbz')
		expect(extensionOf('noext')).toBe('')
		expect(extensionOf('.hidden')).toBe('')
		expect(extensionOf('trailing.')).toBe('')
	})

	it('allows only e-book formats', () => {
		for (const ext of ['epub', 'mobi', 'azw3', 'fb2', 'fbz', 'cbz', 'cbr', 'cb7', 'cbt']) {
			expect(isAllowedName(`x.${ext}`)).toBe(true)
		}
		expect(isAllowedName('x.pdf')).toBe(false)
		expect(isAllowedName('x.exe')).toBe(false)
		expect(isAllowedName('epub')).toBe(false)
	})

	it('splits accepted and rejected files', () => {
		const { accepted, rejected } = partitionFiles([{ name: 'a.epub' }, { name: 'b.pdf' }, { name: 'c.CBZ' }])
		expect(accepted.map((f) => f.name)).toEqual(['a.epub', 'c.CBZ'])
		expect(rejected.map((f) => f.name)).toEqual(['b.pdf'])
	})
})

describe('upload conflict rules', () => {
	it('keeps free names', () => {
		expect(uniqueName('Book.epub', new Set())).toBe('Book.epub')
	})

	it('numbers conflicting names without overwriting', () => {
		const taken = new Set(['book.epub', 'book (2).epub'])
		expect(uniqueName('Book.epub', taken)).toBe('Book (3).epub')
		expect(taken.has('book (3).epub')).toBe(true)
	})

	it('handles names without extension', () => {
		expect(uniqueName('Book', new Set(['book']))).toBe('Book (2)')
	})

	it('avoids clashes inside one batch and with existing files', () => {
		expect(assignNames(['A.epub', 'A.epub', 'B.epub'], ['a.epub'])).toEqual(['A (2).epub', 'A (3).epub', 'B.epub'])
	})
})

describe('file id of an uploaded book', () => {
	it('reads the OC-FileId header of the upload answer', () => {
		expect(fileIdOfUpload({ 'oc-fileid': '00001234ocab12cd34' })).toBe(1234)
		expect(fileIdOfUpload({ 'OC-FileId': '00000007ocab12cd34' })).toBe(7)
		expect(fileIdOfUpload({ get: (name: string) => (name === 'oc-fileid' ? '00000042ocab' : undefined) })).toBe(42)
	})

	it('is 0 without the header', () => {
		expect(fileIdOfUpload({})).toBe(0)
		expect(fileIdOfUpload(null)).toBe(0)
		expect(fileIdOfUpload(undefined)).toBe(0)
		expect(fileIdOfUpload({ 'oc-fileid': 'ocab12cd34' })).toBe(0)
	})

	it('resolves an upload with the file id of the new file', async () => {
		const upload = Promise.resolve({ response: { headers: { 'oc-fileid': '00000815ocab' } } })
		vi.mocked(getUploader).mockReturnValue({ upload: () => upload, queue: [] } as never)
		await expect(uploadFile('/Books', 'a.epub', new File(['x'], 'a.epub')).done).resolves.toBe(815)
	})

	it('resolves an upload with 0 when the answer has no file id', async () => {
		vi.mocked(getUploader).mockReturnValue({ upload: () => Promise.resolve({ response: null }), queue: [] } as never)
		await expect(uploadFile('/Books', 'a.epub', new File(['x'], 'a.epub')).done).resolves.toBe(0)
	})

	it('asks the server for the file id of a file in a folder', async () => {
		const stat = vi.fn(async () => ({ data: { props: { fileid: 4711 } } }))
		vi.mocked(getClient).mockReturnValue({ stat } as never)
		await expect(fileIdOf('/Books/', 'a b.epub')).resolves.toBe(4711)
		expect(stat).toHaveBeenCalledWith('/files/user/Books/a b.epub', expect.objectContaining({ details: true }))
	})

	it('is 0 when the file is not there', async () => {
		vi.mocked(getClient).mockReturnValue({ stat: vi.fn(() => Promise.reject(new Error('404'))) } as never)
		await expect(fileIdOf('/Books', 'gone.epub')).resolves.toBe(0)
	})
})
