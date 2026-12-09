<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2026 Felix Kurth
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\EbookReader\Service;

use OCA\EbookReader\AppInfo\Application;
use OCA\EbookReader\BackgroundJob\MoveSidecarsJob;
use OCP\BackgroundJob\IJobList;
use OCP\Files\Folder;
use OCP\Files\IRootFolder;
use OCP\Files\NotFoundException;
use OCP\IConfig;

/**
 * Per-user settings stored as a JSON string in the user config.
 */
class SettingsService {
	public const KEY = 'settings';

	public const DEFAULT_READER = [
		'theme' => 'auto',
		'fontSize' => 100,
		'fontFamily' => '',
		'lineHeight' => 1.5,
		'margin' => 5,
		'layout' => 'paginated',
		'flow' => 'paginated',
		'maxColumns' => 2,
	];

	/** Reader preference keys the UI (ReaderSettings.vue / ViewSettings) uses; everything else is dropped. */
	private const READER_ENUMS = [
		'theme' => ['auto', 'light', 'dark', 'sepia'],
		'layout' => ['paginated', 'scrolled'],
		'flow' => ['paginated', 'scrolled'],
		'comicSpread' => ['single', 'double'],
		'comicZoom' => ['fit-page', 'fit-width'],
	];
	/** @var array<string, array{0: float, 1: float}> */
	private const READER_NUMBERS = [
		'fontSize' => [8, 500],
		'lineHeight' => [0.5, 5],
		'margin' => [0, 300],
		'maxColumns' => [1, 8],
		'comicBrightness' => [50, 200],
		'comicContrast' => [50, 200],
	];
	private const MAX_FONT_FAMILY = 200;

	/** Longest pattern of "Rename / organise" that is remembered (the same limit as OrganizeService::MAX_PATTERN_LENGTH). */
	public const MAX_ORGANIZE_PATTERN = 500;
	private const MAX_ORGANIZE_FOLDER = 4000;

	/** When writes into the book file happen (only relevant for the targets "file" and "both"). "never" is the legacy value of metadataTarget "library". */
	public const METADATA_WRITE_MODES = ['background', 'immediate'];
	public const DEFAULT_METADATA_WRITE_MODE = 'background';
	/** Where metadata changes are stored: sidecar file (".<book>.opf"), inside the book, both, or only in the library database. */
	public const METADATA_TARGETS = ['sidecar', 'file', 'both', 'library'];
	public const DEFAULT_METADATA_TARGET = 'sidecar';
	/** Where sidecar files live: hidden file next to the book (".<book>.opf") or in a hidden ".meta" folder per directory ("<folder>/.meta/<book>.opf"). */
	public const SIDECAR_LOCATIONS = ['beside', 'meta'];
	public const DEFAULT_SIDECAR_LOCATION = 'beside';

	/** The library folder of an account that has not saved its own list yet. */
	public const DEFAULT_LIBRARY_FOLDER = '/Books';

	/** @var array<string, bool> per request: user id => the default library folder exists */
	private array $defaultFolderExists = [];

	public function __construct(
		private IConfig $config,
		private ?IJobList $jobList = null,
		private ?IRootFolder $rootFolder = null,
	) {
	}

	/** Just the sidecar location of a user (cheap, no genre list): used for every sidecar lookup. */
	public function sidecarLocation(string $userId): string {
		$raw = $this->config->getUserValue($userId, Application::APP_ID, self::KEY, '');
		$stored = $raw === '' ? null : json_decode($raw, true);
		$location = is_array($stored) ? ($stored['sidecarLocation'] ?? null) : null;
		return is_string($location) && in_array($location, self::SIDECAR_LOCATIONS, true) ? $location : self::DEFAULT_SIDECAR_LOCATION;
	}

	/** @return array{libraryFolders: list<string>, reader: array<string, mixed>, filenamePattern: string, genreList: list<string>|null, metadataWriteMode: string, metadataTarget: string, sidecarLocation: string, organize: array{pattern: string, targetFolder: string, afterUpload: bool}} */
	public function get(string $userId): array {
		$stored = $this->stored($userId);
		$settings = $this->normalise($stored, true);
		// The default folder only counts when it exists. An account without "/Books" (e.g. a Nextcloud set up in
		// another language) starts with an empty list instead of a folder that can not be saved (issue #73).
		if (!$this->hasOwnFolderList($stored) && !$this->defaultFolderExists($userId)) {
			$settings['libraryFolders'] = [];
		}
		return $settings;
	}

	/**
	 * The library folders that do not exist (any more), e.g. deleted or renamed in Files. The web UI marks them,
	 * because the server rejects a list with a missing folder when the settings are saved.
	 *
	 * @param list<string> $folders user-relative paths as returned by get()
	 * @return list<string>
	 */
	public function missingFolders(string $userId, array $folders): array {
		if ($this->rootFolder === null) {
			return [];
		}
		try {
			$userFolder = $this->rootFolder->getUserFolder($userId);
		} catch (\Throwable) {
			return []; // storage not available: do not call folders missing that may only be unreachable
		}
		$missing = [];
		foreach ($folders as $path) {
			if ($path === '/') {
				continue;
			}
			try {
				if (!$userFolder->get(ltrim($path, '/')) instanceof Folder) {
					$missing[] = $path;
				}
			} catch (NotFoundException) {
				$missing[] = $path;
			} catch (\Throwable) {
				// unreachable (e.g. external storage offline) is not the same as missing
			}
		}
		return $missing;
	}

	/** @return array<array-key, mixed> the stored settings as they are, without defaults */
	private function stored(string $userId): array {
		$raw = $this->config->getUserValue($userId, Application::APP_ID, self::KEY, '');
		$stored = $raw === '' ? [] : json_decode($raw, true);
		return is_array($stored) ? $stored : [];
	}

	/** @param array<array-key, mixed> $stored */
	private function hasOwnFolderList(array $stored): bool {
		return isset($stored['libraryFolders']) && is_array($stored['libraryFolders']);
	}

	private function defaultFolderExists(string $userId): bool {
		if ($this->rootFolder === null) {
			return true;
		}
		return $this->defaultFolderExists[$userId]
			??= $this->missingFolders($userId, [self::DEFAULT_LIBRARY_FOLDER]) === [];
	}

	/**
	 * Merges the given (partial) settings into the stored ones and returns the result.
	 * @param array<string, mixed> $settings
	 * @return array<string, mixed>
	 */
	public function set(string $userId, array $settings): array {
		$current = $this->get($userId);
		$merged = $current;
		if (array_key_exists('libraryFolders', $settings)) {
			$merged['libraryFolders'] = $settings['libraryFolders'];
		}
		if (array_key_exists('reader', $settings) && is_array($settings['reader'])) {
			$merged['reader'] = array_merge($current['reader'], $this->sanitizeReader($settings['reader']));
		}
		if (array_key_exists('filenamePattern', $settings)) {
			$merged['filenamePattern'] = $settings['filenamePattern'];
		}
		if (array_key_exists('genreList', $settings)) {
			$merged['genreList'] = $settings['genreList'];
		}
		if (array_key_exists('metadataWriteMode', $settings)) {
			$merged['metadataWriteMode'] = $settings['metadataWriteMode'];
			if ($settings['metadataWriteMode'] === 'never' && !array_key_exists('metadataTarget', $settings)) {
				// legacy clients: "never" means "library only"
				$merged['metadataTarget'] = 'library';
			}
		}
		if (array_key_exists('metadataTarget', $settings)) {
			$merged['metadataTarget'] = $settings['metadataTarget'];
		}
		if (array_key_exists('sidecarLocation', $settings)) {
			$merged['sidecarLocation'] = $settings['sidecarLocation'];
		}
		if (array_key_exists('organize', $settings) && is_array($settings['organize'])) {
			// partial update: a key that is absent keeps its stored value
			$merged['organize'] = array_merge($current['organize'], $settings['organize']);
		}
		$clean = $this->normalise($merged, false);
		if (!array_key_exists('libraryFolders', $settings) && !$this->hasOwnFolderList($this->stored($userId))) {
			// The account never chose its folders: keep it that way, so that the default folder counts as soon as it
			// exists (e.g. after the first upload created "/Books"). Saving reader settings must not freeze the list.
			unset($clean['libraryFolders']);
		}
		$this->config->setUserValue($userId, Application::APP_ID, self::KEY, json_encode($clean, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
		if ($clean['sidecarLocation'] !== $current['sidecarLocation']) {
			// the existing sidecars follow in the background (idempotent; the job reads the setting when it runs)
			$this->jobList?->add(MoveSidecarsJob::class, MoveSidecarsJob::argument($userId));
		}
		return $this->get($userId);
	}

	/**
	 * @param array<string, mixed> $in
	 * @param bool $resolveGenres if true a missing genreList is replaced by the default list
	 * @return array{libraryFolders: list<string>, reader: array<string, mixed>, filenamePattern: string, genreList: list<string>|null, metadataWriteMode: string, metadataTarget: string, sidecarLocation: string, organize: array{pattern: string, targetFolder: string, afterUpload: bool}}
	 */
	private function normalise(array $in, bool $resolveGenres): array {
		$folders = [];
		if (isset($in['libraryFolders']) && is_array($in['libraryFolders'])) {
			foreach ($in['libraryFolders'] as $f) {
				if (!is_string($f)) {
					continue;
				}
				$f = '/' . trim(str_replace('\\', '/', $f), '/');
				if (!in_array($f, $folders, true)) {
					$folders[] = $f;
				}
			}
		} else {
			$folders = [self::DEFAULT_LIBRARY_FOLDER];
		}

		$reader = self::DEFAULT_READER;
		if (isset($in['reader']) && is_array($in['reader'])) {
			$reader = array_merge($reader, $this->sanitizeReader($in['reader']));
		}

		$pattern = isset($in['filenamePattern']) && is_string($in['filenamePattern']) && trim($in['filenamePattern']) !== ''
			? $in['filenamePattern']
			: '{author} - {title}';

		$genres = null;
		if (isset($in['genreList']) && is_array($in['genreList'])) {
			$genres = array_values(array_unique(array_filter(array_map(
				static fn ($g) => is_string($g) ? trim($g) : '',
				$in['genreList']
			), static fn (string $g) => $g !== '')));
		}
		if ($genres === null && $resolveGenres) {
			$genres = $this->defaultGenres();
		}

		$mode = isset($in['metadataWriteMode']) && is_string($in['metadataWriteMode']) && in_array($in['metadataWriteMode'], self::METADATA_WRITE_MODES, true)
			? $in['metadataWriteMode']
			: self::DEFAULT_METADATA_WRITE_MODE;

		$target = isset($in['metadataTarget']) && is_string($in['metadataTarget']) && in_array($in['metadataTarget'], self::METADATA_TARGETS, true)
			? $in['metadataTarget']
			: self::DEFAULT_METADATA_TARGET;
		if (($in['metadataWriteMode'] ?? null) === 'never' && !isset($in['metadataTarget'])) {
			// migration of the legacy write mode "never"
			$target = 'library';
		}

		$location = isset($in['sidecarLocation']) && is_string($in['sidecarLocation']) && in_array($in['sidecarLocation'], self::SIDECAR_LOCATIONS, true)
			? $in['sidecarLocation']
			: self::DEFAULT_SIDECAR_LOCATION;

		return [
			'libraryFolders' => $folders,
			'reader' => $reader,
			'filenamePattern' => $pattern,
			'genreList' => $genres,
			'metadataWriteMode' => $mode,
			'metadataTarget' => $target,
			'sidecarLocation' => $location,
			'organize' => $this->normaliseOrganize($in['organize'] ?? null),
		];
	}

	/**
	 * What "Rename / organise" remembers: the last pattern and target folder the user applied (empty = none yet,
	 * the dialog shows its defaults) and whether the dialog opens after an upload.
	 *
	 * @return array{pattern: string, targetFolder: string, afterUpload: bool}
	 */
	private function normaliseOrganize(mixed $in): array {
		$in = is_array($in) ? $in : [];
		$pattern = is_string($in['pattern'] ?? null) ? trim($in['pattern']) : '';
		if (strlen($pattern) > self::MAX_ORGANIZE_PATTERN) {
			$pattern = '';
		}
		$folder = is_string($in['targetFolder'] ?? null) ? trim(str_replace('\\', '/', $in['targetFolder'])) : '';
		if ($folder !== '') {
			$folder = '/' . trim($folder, '/');
		}
		if (strlen($folder) > self::MAX_ORGANIZE_FOLDER) {
			$folder = '';
		}
		return [
			'pattern' => $pattern,
			'targetFolder' => $folder,
			'afterUpload' => ($in['afterUpload'] ?? false) === true,
		];
	}

	/**
	 * Keeps only known reader keys with a value of the right type and range.
	 * @param array<array-key, mixed> $in
	 * @return array<string, mixed>
	 */
	public function sanitizeReader(array $in): array {
		$out = [];
		foreach ($in as $key => $value) {
			if (!is_string($key)) {
				continue;
			}
			if (isset(self::READER_ENUMS[$key])) {
				if (is_string($value) && in_array($value, self::READER_ENUMS[$key], true)) {
					$out[$key] = $value;
				}
			} elseif (isset(self::READER_NUMBERS[$key])) {
				[$min, $max] = self::READER_NUMBERS[$key];
				if ((is_int($value) || is_float($value)) && is_finite((float)$value) && $value >= $min && $value <= $max) {
					$out[$key] = $key === 'maxColumns' ? (int)$value : $value;
				}
			} elseif ($key === 'fontFamily') {
				if (is_string($value) && strlen($value) <= self::MAX_FONT_FAMILY && preg_match('/^[^<>{};\\\\]*$/', $value) === 1) {
					$out[$key] = $value;
				}
			} elseif ($key === 'comicRtl' || $key === 'comicGrayscale') {
				if (is_bool($value)) {
					$out[$key] = $value;
				}
			}
		}
		return $out;
	}

	/** @return list<string> */
	public function defaultGenres(): array {
		$file = dirname(__DIR__, 2) . '/resources/genres.json';
		if (!is_file($file)) {
			return [];
		}
		$data = json_decode((string)file_get_contents($file), true);
		if (!is_array($data)) {
			return [];
		}
		$list = [];
		foreach ($data as $entry) {
			if (is_string($entry)) {
				$list[] = $entry;
			} elseif (is_array($entry) && isset($entry['name']) && is_string($entry['name'])) {
				$list[] = $entry['name'];
			} elseif (is_array($entry) && isset($entry['en']) && is_string($entry['en'])) {
				$list[] = $entry['en'];
			}
		}
		return $list;
	}
}
