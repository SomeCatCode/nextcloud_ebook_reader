<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2026 Felix Kurth
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\EbookReader;

/**
 * @psalm-type EbookReaderLocations = array{
 *     progression?: float,
 *     totalProgression?: float,
 *     position?: int,
 *     cfi?: string,
 * }
 *
 * @psalm-type EbookReaderLocator = array{
 *     href: string,
 *     type?: string,
 *     title?: string,
 *     locations?: EbookReaderLocations,
 * }
 *
 * @psalm-type EbookReaderProgress = array{
 *     fileId: int,
 *     locator: EbookReaderLocator,
 *     percentage: float,
 *     device: ?string,
 *     clientUpdatedAt: int,
 *     updatedAt: int,
 * }
 *
 * @psalm-type EbookReaderAnnotation = array{
 *     uuid: string,
 *     fileId: int,
 *     type: 'highlight'|'note'|'bookmark',
 *     locator: EbookReaderLocator,
 *     text: ?string,
 *     note: ?string,
 *     color: 'yellow'|'green'|'blue'|'pink'|'purple'|null,
 *     createdAt: int,
 *     updatedAt: int,
 *     clientUpdatedAt: int,
 *     deleted: bool,
 * }
 *
 * @psalm-type EbookReaderBook = array{
 *     fileId: int,
 *     format: string,
 *     path: string,
 *     size: int,
 *     title: ?string,
 *     authors: list<string>,
 *     series: ?string,
 *     seriesIndex: ?float,
 *     description: ?string,
 *     language: ?string,
 *     publisher: ?string,
 *     isbn: ?string,
 *     publishedAt: ?string,
 *     genres: list<string>,
 *     tags: list<string>,
 *     rating: ?int,
 *     readStatus: 'unread'|'reading'|'finished',
 *     hasCover: bool,
 *     coverEtag: ?string,
 *     mtime: int,
 *     addedAt: int,
 *     updatedAt: int,
 *     editable: bool,
 *     downloadable: bool,
 *     owner: string,
 *     shared: bool,
 *     sharedOut: bool,
 *     overrides: list<string>,
 *     hasSidecar: bool,
 *     completion: 'ongoing'|'completed'|null,
 *     ageRating: 0|6|12|16|18|null,
 *     ageRatingManual: bool,
 *     longstrip: bool,
 *     longstripManual: bool,
 *     progress: ?EbookReaderProgress,
 * }
 *
 * @psalm-type EbookReaderFacetEntry = array{name: string, count: int}
 *
 * @psalm-type EbookReaderFacets = array{
 *     genres: list<EbookReaderFacetEntry>,
 *     tags: list<EbookReaderFacetEntry>,
 *     authors: list<EbookReaderFacetEntry>,
 *     series: list<EbookReaderFacetEntry>,
 *     formats: list<EbookReaderFacetEntry>,
 *     missing: array{genre: int, tag: int, author: int, series: int, description: int, cover: int, language: int},
 *     completion: list<EbookReaderFacetEntry>,
 *     ageRatings: list<EbookReaderFacetEntry>,
 *     layouts: list<EbookReaderFacetEntry>,
 * }
 *
 * @psalm-type EbookReaderSettings = array{
 *     libraryFolders: list<string>,
 *     reader: array<string, mixed>,
 *     filenamePattern: string,
 *     genreList: ?list<string>,
 *     metadataWriteMode: string,
 *     metadataTarget: string,
 *     sidecarLocation: string,
 *     organize: array{pattern: string, targetFolder: string, afterUpload: bool},
 *     missingFolders: list<string>,
 * }
 *
 * @psalm-type EbookReaderFolder = array{
 *     path: string,
 *     name: string,
 *     parent: ?string,
 *     bookCount: int,
 *     totalCount: int,
 *     sharedWith: int,
 *     shared: bool,
 * }
 *
 * @psalm-type EbookReaderSyncResult = array{
 *     books: list<EbookReaderBook>,
 *     deleted: list<int>,
 *     progress: list<EbookReaderProgress>,
 *     annotations: list<EbookReaderAnnotation>,
 *     cursor: string,
 *     hasMore: bool,
 * }
 *
 * @psalm-type EbookReaderUpNext = array{
 *     previousFileId: int,
 *     book: EbookReaderBook,
 * }
 *
 * @psalm-type EbookReaderBookList = array{
 *     books: list<EbookReaderBook>,
 *     total: int,
 * }
 *
 * @psalm-type EbookReaderSuggestions = array{
 *     next: ?EbookReaderBook,
 *     similar: list<EbookReaderBook>,
 * }
 *
 * @psalm-type EbookReaderSmartQuery = array{
 *     include: list<string>,
 *     exclude: list<string>,
 *     match: 'all'|'any',
 *     search: string,
 *     status: ?string,
 *     sort: string,
 *     order: 'asc'|'desc',
 * }
 *
 * @psalm-type EbookReaderShelf = array{
 *     id: int,
 *     name: string,
 *     type: 'manual'|'smart',
 *     query: ?EbookReaderSmartQuery,
 *     count: int,
 *     coverFileIds: list<int>,
 *     sortOrder: int,
 *     createdAt: int,
 *     updatedAt: int,
 *     owner: string,
 *     ownerDisplayName: string,
 *     readOnly: bool,
 *     shareCount: int,
 * }
 *
 * @psalm-type EbookReaderSeries = array{
 *     name: string,
 *     count: int,
 *     readCount: int,
 *     coverFileIds: list<int>,
 *     firstFileId: int,
 *     lastAddedAt: int,
 *     shared: bool,
 *     sharedWith: int,
 * }
 *
 * @psalm-type EbookReaderOrganizeItem = array{
 *     fileId: int,
 *     from: string,
 *     to: string,
 *     status: 'move'|'unchanged'|'conflict'|'error'|'moved'|'failed',
 *     message?: string,
 * }
 *
 * @psalm-type EbookReaderOrganizePreview = array{
 *     items: list<EbookReaderOrganizeItem>,
 * }
 *
 * @psalm-type EbookReaderOrganizeResult = array{
 *     items: list<EbookReaderOrganizeItem>,
 *     moved: int,
 *     failed: int,
 * }
 *
 * @psalm-type EbookReaderProgressBatchResult = array{
 *     fileId: int,
 *     status: 'ok'|'conflict'|'error',
 *     progress: ?EbookReaderProgress,
 *     error?: string,
 * }
 *
 * @psalm-type EbookReaderOptimizeEstimate = array{
 *     pages: int,
 *     oversizedPages: int,
 *     currentBytes: int,
 *     estimatedBytes: int,
 *     exact: bool,
 * }
 *
 * @psalm-type EbookReaderOptimizeTask = array{
 *     fileId: int,
 *     taskId: int,
 * }
 *
 * @psalm-type EbookReaderOptimizeSkipped = array{
 *     fileId: int,
 *     error: string,
 *     status: int,
 * }
 *
 * @psalm-type EbookReaderOptimizeResult = array{
 *     tasks: list<EbookReaderOptimizeTask>,
 *     skipped: list<EbookReaderOptimizeSkipped>,
 * }
 *
 * @psalm-type EbookReaderShare = array{
 *     type: 'book'|'shelf'|'series'|'folder',
 *     fileId: ?int,
 *     shelfId: ?int,
 *     series: ?string,
 *     path: ?string,
 *     name: string,
 *     owner: string,
 *     ownerDisplayName: string,
 *     recipient: string,
 *     recipientDisplayName: string,
 *     createdAt: int,
 *     bookCount: int,
 * }
 *
 * @psalm-type EbookReaderBookAccess = array{
 *     via: 'book'|'shelf'|'series'|'folder'|'nextcloud',
 *     viaName: string,
 *     shelfId: ?int,
 *     series: ?string,
 *     path: ?string,
 *     shareId: ?string,
 *     shareType: 'user'|'group'|'link'|'email'|'remote'|'team'|'talk'|'deck'|'other',
 *     recipient: string,
 *     recipientDisplayName: string,
 *     sharedBy: string,
 *     sharedByDisplayName: string,
 *     folder: bool,
 *     createdAt: int,
 *     expiresAt: ?int,
 * }
 *
 * @psalm-type EbookReaderShareOverview = array{
 *     outgoing: list<EbookReaderShare>,
 *     incoming: list<EbookReaderShare>,
 * }
 *
 * @psalm-type EbookReaderShareCreated = array{
 *     share: EbookReaderShare,
 *     skipped: int,
 * }
 */
class ResponseDefinitions {
}
