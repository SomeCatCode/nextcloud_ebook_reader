<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2026 Felix Kurth
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\EbookReader\Controller;

use OCA\EbookReader\Http\AbstractOCSController;
use OCA\EbookReader\Service\SettingsService;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\Attribute\ApiRoute;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\Attribute\UserRateLimit;
use OCP\AppFramework\Http\DataResponse;
use OCP\AppFramework\OCS\OCSBadRequestException;
use OCP\AppFramework\OCS\OCSForbiddenException;
use OCP\Files\Folder;
use OCP\Files\IRootFolder;
use OCP\Files\NotFoundException;
use OCP\IRequest;

/**
 * @psalm-import-type EbookReaderSettings from \OCA\EbookReader\ResponseDefinitions
 * @psalm-suppress MissingDependency IRootFolder references a server-only class
 */
class SettingsController extends AbstractOCSController {
	public const MAX_FOLDERS = 50;
	public const MAX_GENRES = 500;

	public function __construct(
		IRequest $request,
		?string $userId,
		private SettingsService $settings,
		private IRootFolder $rootFolder,
	) {
		parent::__construct($request, $userId);
	}

	/**
	 * Get the settings of the current user
	 *
	 * @return DataResponse<Http::STATUS_OK, EbookReaderSettings, array{}>
	 * @throws OCSForbiddenException Not logged in
	 *
	 * 200: Settings returned
	 */
	#[NoAdminRequired]
	#[ApiRoute(verb: 'GET', url: '/api/v1/settings')]
	public function get(): DataResponse {
		$userId = $this->uid();
		$s = $this->settings->get($userId);
		$s['missingFolders'] = $this->settings->missingFolders($userId, $s['libraryFolders']);
		return new DataResponse($s);
	}

	/**
	 * Update settings (partial update, absent keys stay unchanged)
	 *
	 * @param list<string>|null $libraryFolders Library folders, must be existing folders of the user
	 * @param array<string, mixed>|null $reader Reader preferences
	 * @param string|null $filenamePattern Pattern for renaming, e.g. "{author} - {title}"
	 * @param list<string>|null $genreList Custom genre list, null resets to the default list
	 * @param string|null $metadataWriteMode When metadata edits are written into the book file (targets "file" and "both"): "background" (default) or "immediate"; the legacy value "never" is stored as metadataTarget "library"
	 * @param string|null $metadataTarget Where metadata changes are stored: "sidecar" (default, hidden .<book>.opf file), "file", "both" or "library"
	 * @param string|null $sidecarLocation Where sidecar files are stored: "beside" (default, hidden .<book>.opf next to the book) or "meta" (hidden .meta folder per directory); changing it moves the existing sidecars in the background
	 * @param array{pattern?: string, targetFolder?: string, afterUpload?: bool}|null $organize What "Rename / organise" remembers: the last pattern, the last target folder, and whether the dialog opens after an upload (partial update)
	 * @return DataResponse<Http::STATUS_OK, EbookReaderSettings, array{}>
	 * @throws OCSBadRequestException Invalid settings
	 * @throws OCSForbiddenException Not logged in
	 *
	 * 200: Settings stored
	 */
	#[NoAdminRequired]
	#[UserRateLimit(limit: 30, period: 60)]
	#[ApiRoute(verb: 'PUT', url: '/api/v1/settings')]
	public function put(?array $libraryFolders = null, ?array $reader = null, ?string $filenamePattern = null, ?array $genreList = null, ?string $metadataWriteMode = null, ?string $metadataTarget = null, ?string $sidecarLocation = null, ?array $organize = null): DataResponse {
		$userId = $this->uid();
		$params = $this->request->getParams();
		$update = [];

		if (array_key_exists('libraryFolders', $params)) {
			if ($libraryFolders === null) {
				throw new OCSBadRequestException('libraryFolders must be a list of paths');
			}
			$update['libraryFolders'] = $this->validateFolders($userId, $libraryFolders);
		}
		if (array_key_exists('reader', $params)) {
			if ($reader === null || is_int(array_key_first($reader))) {
				throw new OCSBadRequestException('reader must be an object');
			}
			if (strlen(json_encode($reader) ?: '') > 8192) {
				throw new OCSBadRequestException('reader settings too large');
			}
			$update['reader'] = $reader;
		}
		if (array_key_exists('filenamePattern', $params)) {
			if ($filenamePattern === null || trim($filenamePattern) === '' || mb_strlen($filenamePattern) > 255) {
				throw new OCSBadRequestException('filenamePattern must be a non-empty string (max 255 characters)');
			}
			$update['filenamePattern'] = $filenamePattern;
		}
		if (array_key_exists('genreList', $params)) {
			$update['genreList'] = $genreList === null ? null : $this->validateGenres($genreList);
		}

		if (array_key_exists('metadataWriteMode', $params)) {
			if ($metadataWriteMode === null || !in_array($metadataWriteMode, [...SettingsService::METADATA_WRITE_MODES, 'never'], true)) {
				throw new OCSBadRequestException('metadataWriteMode must be one of: ' . implode(', ', SettingsService::METADATA_WRITE_MODES));
			}
			$update['metadataWriteMode'] = $metadataWriteMode;
		}
		if (array_key_exists('metadataTarget', $params)) {
			if ($metadataTarget === null || !in_array($metadataTarget, SettingsService::METADATA_TARGETS, true)) {
				throw new OCSBadRequestException('metadataTarget must be one of: ' . implode(', ', SettingsService::METADATA_TARGETS));
			}
			$update['metadataTarget'] = $metadataTarget;
		}
		if (array_key_exists('sidecarLocation', $params)) {
			if ($sidecarLocation === null || !in_array($sidecarLocation, SettingsService::SIDECAR_LOCATIONS, true)) {
				throw new OCSBadRequestException('sidecarLocation must be one of: ' . implode(', ', SettingsService::SIDECAR_LOCATIONS));
			}
			$update['sidecarLocation'] = $sidecarLocation;
		}
		if (array_key_exists('organize', $params)) {
			$update['organize'] = $this->validateOrganize($organize);
		}

		$result = $this->settings->set($userId, $update);
		$folders = is_array($result['libraryFolders'] ?? null) ? array_values(array_filter($result['libraryFolders'], 'is_string')) : [];
		$result['missingFolders'] = $this->settings->missingFolders($userId, $folders);
		/** @var EbookReaderSettings $result */
		return new DataResponse($result);
	}

	/**
	 * Only the keys that were sent are returned (partial update). The target folder is not checked for existence:
	 * "Rename / organise" creates a missing target folder.
	 *
	 * @param array<array-key, mixed>|null $organize
	 * @return array{pattern?: string, targetFolder?: string, afterUpload?: bool}
	 * @throws OCSBadRequestException
	 */
	private function validateOrganize(?array $organize): array {
		if ($organize === null || is_int(array_key_first($organize))) {
			throw new OCSBadRequestException('organize must be an object');
		}
		$out = [];
		if (array_key_exists('pattern', $organize)) {
			/** @var mixed $pattern */
			$pattern = $organize['pattern'];
			if (!is_string($pattern) || strlen(trim($pattern)) > SettingsService::MAX_ORGANIZE_PATTERN || str_contains($pattern, "\0")) {
				throw new OCSBadRequestException('organize.pattern must be a string (max ' . SettingsService::MAX_ORGANIZE_PATTERN . ' characters)');
			}
			$out['pattern'] = trim($pattern);
		}
		if (array_key_exists('targetFolder', $organize)) {
			/** @var mixed $folder */
			$folder = $organize['targetFolder'];
			if (!is_string($folder) || strlen($folder) > 4000 || str_contains($folder, "\0")) {
				throw new OCSBadRequestException('organize.targetFolder must be a path');
			}
			$path = trim(str_replace('\\', '/', $folder), '/');
			if (in_array('..', explode('/', $path), true)) {
				throw new OCSBadRequestException('organize.targetFolder must be a path');
			}
			$out['targetFolder'] = $path === '' ? '' : '/' . $path;
		}
		if (array_key_exists('afterUpload', $organize)) {
			/** @var mixed $afterUpload */
			$afterUpload = $organize['afterUpload'];
			if (!is_bool($afterUpload)) {
				throw new OCSBadRequestException('organize.afterUpload must be true or false');
			}
			$out['afterUpload'] = $afterUpload;
		}
		return $out;
	}

	/**
	 * @param array<array-key, mixed> $folders
	 * @return list<string>
	 * @throws OCSBadRequestException
	 */
	private function validateFolders(string $userId, array $folders): array {
		if (!array_is_list($folders) || count($folders) > self::MAX_FOLDERS) {
			throw new OCSBadRequestException('libraryFolders must be a list of at most ' . self::MAX_FOLDERS . ' paths');
		}
		/** @psalm-suppress MissingDependency */
		$userFolder = $this->rootFolder->getUserFolder($userId);
		$out = [];
		foreach ($folders as $folder) {
			if (!is_string($folder) || $folder === '' || str_contains($folder, "\0")) {
				throw new OCSBadRequestException('Invalid folder path');
			}
			$path = '/' . trim(str_replace('\\', '/', $folder), '/');
			if (in_array('..', explode('/', $path), true)) {
				throw new OCSBadRequestException('Invalid folder path');
			}
			// The web UI reads the two messages below to name the folder (src/components/library/settingsError.ts).
			// Keep the texts in sync with it.
			try {
				$node = $path === '/' ? $userFolder : $userFolder->get($path);
			} catch (NotFoundException) {
				throw new OCSBadRequestException('Folder does not exist: ' . $path);
			}
			if (!$node instanceof Folder) {
				throw new OCSBadRequestException('Not a folder: ' . $path);
			}
			if (!in_array($path, $out, true)) {
				$out[] = $path;
			}
		}
		return $out;
	}

	/**
	 * @param array<array-key, mixed> $genres
	 * @return list<string>
	 * @throws OCSBadRequestException
	 */
	private function validateGenres(array $genres): array {
		if (!array_is_list($genres) || count($genres) > self::MAX_GENRES) {
			throw new OCSBadRequestException('genreList must be a list of at most ' . self::MAX_GENRES . ' names');
		}
		foreach ($genres as $g) {
			if (!is_string($g) || mb_strlen($g) > 128) {
				throw new OCSBadRequestException('Invalid genre name');
			}
		}
		return $genres;
	}
}
