/**
 * SPDX-FileCopyrightText: 2026 Felix Kurth
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { Task } from '../../types.ts'

/** A task that waits this long (ms) for its start gets the hint about the background jobs. */
export const WAITS_LONG_MS = 2 * 60 * 1000

/**
 * Tasks that have not started yet. Only these can be cancelled.
 *
 * @param tasks active tasks of the user
 */
export function waitingTasks(tasks: Task[]): Task[] {
	return tasks.filter((task) => task.status === 'queued')
}

/**
 * Whether a task has waited for its start for more than 2 minutes. A server that runs the background jobs starts
 * a task within a few minutes at the latest, so a longer wait points to background jobs that do not run.
 *
 * @param tasks active tasks of the user
 * @param now server time in ms (the clock of `createdAt`); the time of the browser when the server sent none
 * @param limitMs
 */
export function waitsLong(tasks: Task[], now: number, limitMs = WAITS_LONG_MS): boolean {
	return waitingTasks(tasks).some((task) => task.createdAt > 0 && now - task.createdAt > limitMs)
}
