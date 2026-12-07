<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2026 Felix Kurth
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\EbookReader\Tests\Unit\Service;

use OCA\EbookReader\Db\Book;
use OCA\EbookReader\Db\BookMapper;
use OCA\EbookReader\Db\TagMapper;
use OCA\EbookReader\Metadata\SidecarService;
use OCA\EbookReader\Service\LibraryService;
use OCA\EbookReader\Service\OrganizeService;
use OCA\EbookReader\Service\RenameService;
use OCA\EbookReader\Service\SettingsService;
use OCP\AppFramework\Db\DoesNotExistException;
use OCP\Files\File;
use OCP\Files\Folder;
use OCP\Files\IFilenameValidator;
use OCP\Files\IRootFolder;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;

/**
 * A book that was uploaded a moment ago may not be in the library index yet (files over 20 MB wait for a
 * background job). "Rename / organise" indexes such a file itself, so that an upload can be organised at once.
 */
class OrganizeUploadedFileTest extends TestCase {
	private LibraryService&MockObject $library;
	private OrganizeService $service;

	protected function setUp(): void {
		$mapper = $this->createMock(BookMapper::class);
		$mapper->method('findByUserAndFile')->willThrowException(new DoesNotExistException('not indexed'));

		$file = $this->createMock(File::class);
		$file->method('getName')->willReturn('upload.cbz');
		$file->method('getPath')->willReturn('/u/files/Books/upload.cbz');

		$this->library = $this->createMock(LibraryService::class);
		$this->library->method('getFileForUser')->willReturn($file);
		$settings = $this->createMock(SettingsService::class);
		$settings->method('get')->willReturn(['libraryFolders' => ['/Books'], 'reader' => [], 'filenamePattern' => '', 'genreList' => null]);
		$userFolder = $this->createMock(Folder::class);
		$userFolder->method('getRelativePath')->willReturn('/Books/upload.cbz');
		$userFolder->method('getPath')->willReturn('/u/files');
		$userFolder->method('nodeExists')->willReturn(false);
		$root = $this->createMock(IRootFolder::class);
		$root->method('getUserFolder')->willReturn($userFolder);
		$validator = $this->createMock(IFilenameValidator::class);
		$validator->method('sanitizeFilename')->willReturnArgument(0);

		$this->service = new OrganizeService($mapper, $this->createMock(TagMapper::class), $this->library, new RenameService(), $settings, $root, $validator, $this->createMock(LoggerInterface::class), $this->createMock(SidecarService::class));
	}

	private function book(): Book {
		$book = new Book();
		$book->setId(1);
		$book->setPath('/Books/upload.cbz');
		$book->setTitle('Volume One');
		return $book;
	}

	public function testAFileOfTheLibraryThatIsNotIndexedYetIsIndexedForThePreview(): void {
		$this->library->method('isInLibrary')->willReturn(true);
		$this->library->expects($this->once())->method('indexFile')->with('u', $this->isInstanceOf(File::class))->willReturn($this->book());
		$items = $this->service->preview('u', [5], '{title}', null)['items'];
		$this->assertSame('move', $items[0]['status'], (string)json_encode($items));
		$this->assertSame('/Books/Volume One.cbz', $items[0]['to']);
	}

	public function testAFileOutsideTheLibraryIsNotIndexed(): void {
		$this->library->method('isInLibrary')->willReturn(false);
		$this->library->expects($this->never())->method('indexFile');
		$items = $this->service->preview('u', [5], '{title}', null)['items'];
		$this->assertSame('error', $items[0]['status']);
		$this->assertSame('Book not found.', $items[0]['message']);
	}

	public function testAFileThatIsNoBookStaysAnError(): void {
		$this->library->method('isInLibrary')->willReturn(true);
		$this->library->method('indexFile')->willReturn(null);
		$items = $this->service->preview('u', [5], '{title}', null)['items'];
		$this->assertSame('error', $items[0]['status']);
	}

	public function testAnIndexErrorStaysAnErrorOfThisBookOnly(): void {
		$this->library->method('isInLibrary')->willReturn(true);
		$this->library->method('indexFile')->willThrowException(new \RuntimeException('storage offline'));
		$items = $this->service->preview('u', [5], '{title}', null)['items'];
		$this->assertSame('error', $items[0]['status']);
		$this->assertSame('Book not found.', $items[0]['message']);
	}
}
