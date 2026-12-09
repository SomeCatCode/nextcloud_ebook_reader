/**
 * SPDX-FileCopyrightText: 2026 Felix Kurth
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { OrganizeSettings, Settings, SettingsPatch } from '../types.ts'

import { loadState } from '@nextcloud/initial-state'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import * as api from '../services/api.ts'

/**
 *
 */
function fallback(): Settings {
	return {
		libraryFolders: [],
		reader: {
			theme: 'auto',
			fontSize: 100,
			fontFamily: '',
			lineHeight: 1.5,
			margin: 3,
			layout: 'paginated',
			flow: 'paginated',
			maxColumns: 2,
		},
		filenamePattern: '{author} - {title}',
		genreList: null,
		metadataWriteMode: 'background',
		metadataTarget: 'sidecar',
		sidecarLocation: 'beside',
		organize: { pattern: '', targetFolder: '', afterUpload: false },
	}
}

export const useSettingsStore = defineStore('settings', () => {
	const settings = ref<Settings>(loadState<Settings>('ebookreader', 'settings', fallback()))
	const saving = ref(false)
	/** What "Rename / organise" remembers; the defaults for a server that does not send it */
	const organize = computed<OrganizeSettings>(() => ({
		pattern: settings.value.organize?.pattern ?? '',
		targetFolder: settings.value.organize?.targetFolder ?? '',
		afterUpload: settings.value.organize?.afterUpload === true,
	}))

	/**
	 * Persists (partial) settings and adopts the server's normalised answer.
	 *
	 * @param patch
	 */
	async function save(patch: SettingsPatch): Promise<Settings> {
		saving.value = true
		try {
			settings.value = await api.putSettings(patch)
			return settings.value
		} finally {
			saving.value = false
		}
	}

	/**
	 * Reloads settings from the server (e.g. to get the resolved default genre list).
	 */
	async function refresh(): Promise<void> {
		settings.value = await api.getSettings()
	}

	return { settings, saving, organize, save, refresh }
})
