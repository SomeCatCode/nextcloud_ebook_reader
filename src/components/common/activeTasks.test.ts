/**
 * SPDX-FileCopyrightText: 2026 Felix Kurth
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { Task } from '../../types.ts'

import { describe, expect, it } from 'vitest'
import { waitingTasks, waitsLong } from './activeTasks.ts'

/**
 * @param id
 * @param status
 * @param createdAt
 */
function task(id: number, status: Task['status'], createdAt: number): Task {
	return { id, fileId: 2, type: 'edit', status, progress: 0, step: '', result: null, error: null, createdAt, updatedAt: createdAt }
}

describe('waitingTasks', () => {
	it('keeps only the tasks that have not started', () => {
		const tasks = [task(1, 'running', 0), task(2, 'queued', 0), task(3, 'queued', 0)]
		expect(waitingTasks(tasks).map((tk) => tk.id)).toEqual([2, 3])
	})
})

describe('waitsLong', () => {
	const now = 1_000_000

	it('is false while the task waits for 2 minutes or less', () => {
		expect(waitsLong([task(1, 'queued', now - 120_000)], now)).toBe(false)
	})

	it('is true after more than 2 minutes', () => {
		expect(waitsLong([task(1, 'queued', now - 120_001)], now)).toBe(true)
	})

	it('ignores a task that runs, however long', () => {
		expect(waitsLong([task(1, 'running', now - 3_600_000)], now)).toBe(false)
	})

	it('ignores a task without a creation time', () => {
		expect(waitsLong([task(1, 'queued', 0)], now)).toBe(false)
	})
})
