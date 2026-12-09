<!--
  - SPDX-FileCopyrightText: 2026 Felix Kurth
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->
<template>
	<NcNoteCard v-if="tasks.length" type="info" class="tasks-banner">
		<p class="tasks-banner__title">
			{{ n('ebookreader', '{count} task running on the server…', '{count} tasks running on the server…', tasks.length, { count: tasks.length }) }}
		</p>
		<TaskProgress
			:progress="averageProgress"
			:step="tasks[0]?.step"
			:status="tasks[0]?.status"
			:hint="longWait ? t('ebookreader', 'The task has waited for more than 2 minutes. The background jobs of Nextcloud start the task. If the task does not start, ask your administrator to check the background jobs (cron), or cancel the task.') : undefined" />
		<div v-if="waiting.length" class="tasks-banner__actions">
			<NcButton
				variant="secondary"
				:disabled="cancelling"
				data-test="tasks-cancel"
				@click="cancelWaiting">
				{{ t('ebookreader', 'Cancel') }}
			</NcButton>
		</div>
	</NcNoteCard>
</template>

<script setup lang="ts">
import type { Task } from '../../types.ts'

import { showError } from '@nextcloud/dialogs'
import { n, t } from '@nextcloud/l10n'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import NcButton from '@nextcloud/vue/components/NcButton'
import NcNoteCard from '@nextcloud/vue/components/NcNoteCard'
import TaskProgress from './TaskProgress.vue'
import { ApiError, cancelTask, ConflictError, listActiveTasksWithTime } from '../../services/api.ts'
import { waitingTasks, waitsLong } from './activeTasks.ts'

const emit = defineEmits<{ finished: [] }>()

const POLL_MS = 3000
const tasks = ref<Task[]>([])
/** server time of the last answer in ms; the time of the browser for a server that sends none */
const now = ref(Date.now())
const cancelling = ref(false)
const averageProgress = computed(() => tasks.value.length
	? tasks.value.reduce((sum, tk) => sum + tk.progress, 0) / tasks.value.length
	: 0)
/** tasks that have not started; only these can be cancelled */
const waiting = computed(() => waitingTasks(tasks.value))
const longWait = computed(() => waitsLong(tasks.value, now.value))
let timer: number | undefined
let stopped = false

/** Polls every 3 s while tasks are active; checked once on mount (page reload hint). */
async function refresh(): Promise<void> {
	window.clearTimeout(timer)
	const before = tasks.value.length
	try {
		const answer = await listActiveTasksWithTime()
		tasks.value = answer.tasks
		now.value = answer.now ?? Date.now()
	} catch {
		// older server without tasks, or a hiccup: no banner
		tasks.value = []
	}
	if (stopped) {
		return
	}
	if (before > 0 && tasks.value.length === 0) {
		emit('finished')
	}
	if (tasks.value.length > 0) {
		timer = window.setTimeout(() => void refresh(), POLL_MS)
	}
}

/** Cancels every task that has not started. A task that started in the meantime keeps running. */
async function cancelWaiting(): Promise<void> {
	if (cancelling.value) {
		return
	}
	cancelling.value = true
	let failed = false
	try {
		for (const task of waiting.value) {
			try {
				await cancelTask(task.id)
			} catch (e) {
				// 409: the task started in the meantime, 404: the task is gone; both need no message
				if (!(e instanceof ConflictError) && !(e instanceof ApiError && e.status === 404)) {
					failed = true
				}
			}
		}
		if (failed) {
			showError(t('ebookreader', 'The task could not be cancelled.'))
		}
		await refresh()
	} finally {
		cancelling.value = false
	}
}

onMounted(() => {
	void refresh()
})

onBeforeUnmount(() => {
	stopped = true
	window.clearTimeout(timer)
})
</script>

<style scoped lang="scss">
// NcNoteCard puts the content into a div that is only as wide as its content.
.tasks-banner > :deep(div:last-child) {
	flex: 1 1 auto;
	min-width: 0;
}

.tasks-banner__title {
	margin: 0 0 8px;
	font-weight: 600;
}

.tasks-banner__actions {
	display: flex;
	justify-content: flex-end;
	margin-top: 12px;
}
</style>
