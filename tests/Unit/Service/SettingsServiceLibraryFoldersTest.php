<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2026 Felix Kurth
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\EbookReader\Tests\Unit\Service;

use OCA\EbookReader\Service\SettingsService;
use OCP\Files\File;
use OCP\Files\Folder;
use OCP\Files\IRootFolder;
use OCP\Files\NotFoundException;
use OCP\IConfig;
use PHPUnit\Framework\TestCase;

/** Library folders: the default "/Books" only counts when it exists, and missing folders are reported (issue #73). */
class SettingsServiceLibraryFoldersTest extends TestCase {
	private ?string $stored = null;

	public static function setUpBeforeClass(): void {
		// OCP\Files\IRootFolder extends a server-internal interface that is not part of nextcloud/ocp.
		if (!interface_exists('OC\Hooks\Emitter')) {
			eval('namespace OC\Hooks; interface Emitter { public function listen($scope, $method, callable $callback); public function removeListener($scope = null, $method = null, ?callable $callback = null); }');
		}
	}

	protected function setUp(): void {
		$this->stored = null;
	}

	/**
	 * @param array<string, 'folder'|'file'|'error'> $nodes user-relative paths without leading slash
	 */
	private function service(array $nodes): SettingsService {
		$config = $this->createMock(IConfig::class);
		$config->method('getUserValue')->willReturnCallback(fn (): string => $this->stored ?? '');
		$config->method('setUserValue')->willReturnCallback(function (string $u, string $a, string $k, string $v): void {
			$this->stored = $v;
		});
		$userFolder = $this->createMock(Folder::class);
		$userFolder->method('get')->willReturnCallback(function (string $path) use ($nodes) {
			return match ($nodes[$path] ?? null) {
				'folder' => $this->createMock(Folder::class),
				'file' => $this->createMock(File::class),
				'error' => throw new \RuntimeException('storage offline'),
				default => throw new NotFoundException($path),
			};
		});
		$root = $this->createMock(IRootFolder::class);
		$root->method('getUserFolder')->willReturn($userFolder);
		return new SettingsService($config, null, $root);
	}

	public function testDefaultFolderIsUsedWhenItExists(): void {
		$this->assertSame(['/Books'], $this->service(['Books' => 'folder'])->get('alice')['libraryFolders']);
	}

	public function testNoDefaultFolderWhenItDoesNotExist(): void {
		// e.g. a French Nextcloud with "Livres" instead of "Books"
		$this->assertSame([], $this->service(['Livres' => 'folder'])->get('alice')['libraryFolders']);
	}

	public function testDefaultFolderStaysWhenTheStorageFails(): void {
		$this->assertSame(['/Books'], $this->service(['Books' => 'error'])->get('alice')['libraryFolders']);
	}

	public function testASavedListIsKeptEvenWhenAFolderIsMissing(): void {
		$this->stored = json_encode(['libraryFolders' => ['/Books', '/Comics']]);
		$this->assertSame(['/Books', '/Comics'], $this->service(['Comics' => 'folder'])->get('alice')['libraryFolders']);
	}

	public function testASavedEmptyListStaysEmpty(): void {
		$this->stored = json_encode(['libraryFolders' => []]);
		$this->assertSame([], $this->service(['Books' => 'folder'])->get('alice')['libraryFolders']);
	}

	public function testSavingOtherSettingsDoesNotFreezeTheFolderList(): void {
		$result = $this->service([])->set('alice', ['filenamePattern' => '{title}']);
		$this->assertSame([], $result['libraryFolders']);
		$this->assertArrayNotHasKey('libraryFolders', json_decode((string)$this->stored, true));
		// the first upload creates "/Books": the default counts from then on
		$this->assertSame(['/Books'], $this->service(['Books' => 'folder'])->get('alice')['libraryFolders']);
	}

	public function testSavingAFolderListStoresIt(): void {
		$this->service(['Comics' => 'folder'])->set('alice', ['libraryFolders' => ['/Comics']]);
		$this->assertSame(['/Comics'], json_decode((string)$this->stored, true)['libraryFolders']);
		$this->assertSame(['/Comics'], $this->service(['Books' => 'folder', 'Comics' => 'folder'])->get('alice')['libraryFolders']);
	}

	public function testMissingFoldersListsDeletedFoldersAndFiles(): void {
		$service = $this->service(['Books' => 'folder', 'notes.txt' => 'file', 'External' => 'error']);
		$this->assertSame(
			['/Gone', '/notes.txt'],
			$service->missingFolders('alice', ['/Books', '/Gone', '/notes.txt', '/External', '/']),
		);
	}

	public function testMissingFoldersIsEmptyWithoutFileAccess(): void {
		$config = $this->createMock(IConfig::class);
		$this->assertSame([], (new SettingsService($config))->missingFolders('alice', ['/Books']));
	}
}
