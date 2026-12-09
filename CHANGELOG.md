# Changelog

🇬🇧 **English** | [🇩🇪 Deutsch](CHANGELOG.de.md)

All notable changes to this app are documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), the versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## 1.0.5 – 2026-12-09

### Fixed
- **Reader: readable text on the dark theme and the sepia theme.** Some books set a fixed text colour, for example black. On the dark theme this text was black on a dark background. On the dark theme and the sepia theme the reader now replaces the text colours and the background colours of the book with the colours of the theme. Links keep the link colour of the theme. Images are not changed. The light theme still shows the colours of the book.
- **Reader: error at the end of the book in scrolled mode.** In scrolled mode a page turn at the end of the last chapter showed an error. The same error occurred at the start of the first chapter. Now the reader stays at this position.
- **Reader: 100 % at the end of the book.** The reader calculated the progress from the top of the screen. On the last page the progress stayed below 100 %. Now the progress is 100 % when the end of the book is on the screen.
- **Reader: last page in the long strip.** The long strip showed the page at the top of the screen. At the end of a comic the reader showed the page before the last page and less than 100 %. Now the reader shows the last page and 100 % when the end of the long strip is on the screen.

### Changed
- **Reader core: new options for the Android app.** `packages/reader-core` has the theme `black` (black background), the option `textColor` (text colour as `#rrggbb`) and the option `gap` (space at the left and right of the text in percent). The web reader does not offer these options yet.
- **Reader core: text layout options for the Android app.** `packages/reader-core` has these new typography options: `justify`, `hyphenate`, `paragraphSpacing`, `textIndent`, `wordSpacing`, `letterSpacing`, `overrideColors` (the colours of the theme also replace the colours of the book on the light theme) and `darkImages` (dim or invert images on the dark themes). The web reader does not offer these options yet.

## 1.0.4 – 2026-12-09

### Added
- **Sort uploaded books into folders** ([#86](https://github.com/SomeCatCode/nextcloud_ebook_reader/issues/86)). After an upload in the app, "Rename / organise" can open for the new books. The dialog shows where each book goes. The books move only after "Apply".
  - **New switch "Sort new books into folders after the upload".** The switch is in the settings and in the upload panel. With the switch on, the dialog opens after each upload. With the switch off, the upload panel shows the button "Sort into folders…".
  - **The dialog remembers the pattern.** "Rename / organise" starts with the pattern and the target folder of the last use. The settings have the new field "Pattern for folders and file names" to set the pattern in advance.
  - **Large files work at once.** The server indexes a file over 20 MB in a background job. "Rename / organise" now indexes such a file itself, so that a new upload does not show "Book not found".
  - API: `GET` and `PUT /api/v1/settings` have the new field `organize` (`pattern`, `targetFolder`, `afterUpload`).
  - The new texts are translated into all 12 languages.

### Fixed
- **Tasks no longer wait without end on servers without PHP-FPM** ([#85](https://github.com/SomeCatCode/nextcloud_ebook_reader/issues/85)). A save in the editor, a conversion and "write metadata into the file" run as a task. On a server without PHP-FPM (for example Apache with `mod_php`, the Docker image `nextcloud:apache`) each task waited for a background job of Nextcloud. If the background jobs did not run, the task never started. The banner "1 task running on the server…" stayed in the library.
  - **Small tasks run at once.** On a server without PHP-FPM, a task for a file up to 20 MB now runs inside the request. A bulk edit with at most 50 books also runs inside the request. Only larger tasks wait for the background job. The new app config key `sync_task_max_mb` changes the limit (`0` = all tasks wait for the background job).
  - **"Cancel" in the banner.** The banner in the library shows the button "Cancel" for tasks that have not started. A task that runs already is not cancelled.
  - **Hint after 2 minutes.** If a task waits for more than 2 minutes, the banner explains that the background jobs of Nextcloud start the task, and that the administrator must check the background jobs (cron).
  - **Step texts in all 12 languages.** The progress display showed the step of a task in English only (for example "Waiting for background job", "Writing page 3 of 40"). The interface now translates these texts.
  - API: `DELETE /api/v1/tasks/{taskId}` cancels a waiting task. `GET /api/v1/tasks` returns the new field `now` (server time in milliseconds).
- **Editor: the field "Description" uses the full width.** The text in the field was only 130 px wide, and the field showed a second frame inside its frame. A style of the Nextcloud core for editable elements caused both. The app now sets the width, the margin and the frame of the field itself.
- **Editor: clearer page tiles in the tab "Pages".** The selection box and the button "Use as cover" were side by side and not on one line. The selection box looked like a switch for the cover. The selection box and the page number are now one row above the thumbnail. "Use as cover" is a small button with a frame below the thumbnail, with smaller text. The tile of the cover page shows the label "Cover" in the accent colour. The tiles are a little wider, so the button text fits.
- **Library: the task banner uses the full width.** The progress bar and the button "Cancel" used only a part of the banner.
- **Editor: no horizontal scroll bar in the dialog "Saving…".** The progress display was wider than the dialog.

### Security
- **`cross-spawn` 7.1.2.** The version fixes a vulnerability that occurs when batch files start on Windows. The package runs only during linting (`eslint`) and is not in the shipped package.
- **`minimatch` 11.0.12 and `webdav` 5.12.0.** `minimatch` had several vulnerabilities in the handling of glob patterns (denial of service, wrong result of `minimatch.escape()`). The shipped package contains `minimatch` through `webdav` (folder picker). The app passes no glob patterns to `webdav`. `package.json` now sets `minimatch` to version 11.0.12 or newer for all packages (`overrides`).
- **`ws` 8.23.1.** The package runs only during the tests (`jsdom`) and is not in the shipped package.

### Changed
- **Changelog in English and German.** `CHANGELOG.md` is now in English. `CHANGELOG.de.md` is the German version. The entries from version 1.0.0 are available in both languages, older entries in German only. The Nextcloud App Store now shows the English text by default and the German text to German users. The GitHub release uses the English text. The app package contains both files.
- **Dependabot for security updates only.** `.github/dependabot.yml` sets `open-pull-requests-limit: 0`. Dependabot no longer opens weekly version PRs. Security PRs continue to arrive. Dependabot opens them against `main`.
- Dependencies updated: `dompurify` 3.5.0, `vue` 3.5.46, `@vue/test-utils` 2.6.0, `sass` 1.108.2, `vitest` 5.1.2, `vue-tsc` 3.3.14.
- GitHub Actions updated: `actions/checkout` 7.0.1, `actions/setup-node` 7.1.0, `shivammathur/setup-php` 2.40.0, `actions/upload-artifact` 7.0.2, `actions/download-artifact` 8.0.2, `softprops/action-gh-release` 3.0.4.

## 1.0.3 – 2026-12-01

### Fixed
- **Settings: a missing library folder no longer blocks saving without an explanation** ([#73](https://github.com/SomeCatCode/nextcloud_ebook_reader/issues/73)). The default folder is `/Books`. An account without this folder (for example a Nextcloud in a different language) could not save the settings. The interface showed only "Could not save the settings". The same error occurred when a library folder was deleted or renamed in "Files".
  - **Default folder only if it exists.** An account without `/Books` starts with an empty list of library folders. As long as an account has not selected its own folders, `/Books` counts automatically as soon as the folder exists, for example after the first upload.
  - **Missing folders are marked.** For a folder that no longer exists, the settings dialog shows: "This folder does not exist. Remove it or create it in Files."
  - **Clear error message.** If the server rejects a folder during saving, the message names the folder and the solution.
  - **Other settings can still be saved.** The interface sends the folder list only if the list was changed.
  - API: `GET` and `PUT /api/v1/settings` return the new field `missingFolders` (list of the library folders that do not exist).
  - The new texts are translated into all 12 languages.
- **Reader: a message instead of an endless loading icon with a custom Content Security Policy.** If the web server or a reverse proxy sends its own `Content-Security-Policy` header that does not allow `blob:` in `frame-src` or `worker-src`, the browser blocks the reader. Until now, the loading icon turned without end. Now the reader shows the message "A security rule of the web server blocks the reader" and names the directive that must allow `blob:`. The message is translated into all 12 languages. The README describes the case under "Known limitations" ([#58](https://github.com/SomeCatCode/nextcloud_ebook_reader/issues/58)).

### Changed
- Tests: The stubs for Doctrine were duplicated in two files. Now there is only `tests/Unit/Service/DoctrineStubs.php`. The stub now knows the constant `ParameterType::BINARY` and more constants. The package `nextcloud/ocp` for Nextcloud 35 has used this constant since recently. Without the constant, 54 tests failed in the CI job for Nextcloud 35. The code of the app is not affected.

## 1.0.2 – 2026-11-25

### Added
- **Note about the Android app.** The companion app "Ebook Reader for Nextcloud" is published on [Google Play](https://play.google.com/store/apps/details?id=com.somecatcode.ebookreader). The README (English and German) has the new section "Android app" for this, with a link to Google Play and to the source code. The app description in `appinfo/info.xml` names the Android app with a link in all 12 languages.

### Changed
- **CI runs less often.** The CI starts only for a pull request to `main`, on request (Actions → CI → "Run workflow") and as part of the release workflow. Pushes and pull requests to `dev` no longer start a run. The test package `ebookreader-dev-<commit>` is now built during a run on request.
- **English and German README aligned.** Both files now have the same sections in the same order and state the same facts. The German README has the new sections "Data layout", "Security model" and "Third-party services". The new content of the English README includes the variants for Docker and All-in-One, the cron line, the paragraph about external storage and more notes about OPDS. The labels follow the interface.
- **README and documentation checked and corrected.**
  - Installation: The README (English and German) now describes the installation from the [Nextcloud App Store](https://apps.nextcloud.com/apps/ebookreader). Before, the README said that the app is not in the App Store.
  - Android app: The README names the proprietary license of the Android app. It also says that the Android app needs this app from version 0.5.0 for a Nextcloud account.
  - German README: Nextcloud 33 to 35 instead of 34, admin key `comic_cache_mb` added, labels as in the interface ("Needs attention", "Enable the OPDS catalog for my account", "Open in E-Book Reader").
  - English README: The list of the database tables names the four tables for shares.
  - `CONTRIBUTING.md`: all 12 languages, Node.js 22 or 24, note about `make openapi`.
  - `docs/RELEASING.md`: variable `APPSTORE_PUBLISH`, job `playground`, current example versions.

### Fixed
- **Outdated images in the Nextcloud App Store.** The App Store caches screenshots per address. After the replacement in 1.0.1, three images had the same address, so the App Store continued to show the old images. The three files now have new names: `screenshot-library-view.png`, `screenshot-comic.png`, `screenshot-page-editor.png`. The README and `appinfo/info.xml` use the new names.

### Security
- **Dependencies updated.** `npm audit` reported known vulnerabilities in several packages. The updated packages include `dompurify` (3.4.18), `fast-xml-parser` (5.12.1), `follow-redirects` (1.16.3), `source-map-js` (1.2.4) and `vite` (7.3.8). None of the vulnerabilities was exploitable in the app: They affect the development server, build tools or functions that the app does not use. 11 reports with low or medium severity stay open in packages of Nextcloud (`@nextcloud/files`, `@nextcloud/dialogs`, `@nextcloud/upload`). For these reports, there is no fix without a breaking version change yet.

## 1.0.1 – 2026-11-06

### Added
- **Four new languages:** Italian (`it`), Portuguese (Brazil, `pt_BR`), Korean (`ko`) and Chinese (Simplified, `zh_CN`). All 765 texts are translated. The entry in the App Store (`appinfo/info.xml`) has the name, the summary and the description in these languages too. `scripts/l10n.mjs` knows the plural rules of the new languages.
- **Nextcloud Playground:** You can try the app in the browser without a server. The blueprint `playground/blueprint.json` starts the [Nextcloud Playground](https://github.com/ateeducacion/nextcloud-playground) with the app and six free sample books: three public-domain EPUBs from Project Gutenberg and three episodes of Pepper&Carrot by David Revoy (CC BY 4.0). The README has a button for this.
  - The files are on the branch `playground`, because GitHub release downloads do not send CORS headers.
  - After each release, the new job `playground` in `release.yml` replaces the app package on the branch. The workflow `playground.yml` also does this on request.

### Changed
- README (English and German): The feature list now names the reading suggestions, sharing with the "Sharing" tab and the 12 languages. The German README names the image filters for comics and reading through public share links. The outdated note "Public share links do not open books in the reader" is corrected.
- CI and release workflow: The workflows now use Node.js 24 instead of Node.js 22. The action `softprops/action-gh-release` is updated to v3.0.3 and thus runs on Node.js 24. GitHub no longer shows a warning about Node.js 20.
- New screenshots for the README and the App Store, taken in the Nextcloud Playground with the free sample books: library, comic reader, page editor and, new, the e-book reader with the table of contents and a series with its volumes.
- The app is no longer marked as beta. The app description (8 languages) and the README no longer mention a beta status.
- The capability `apiStable` is now `true`: The API `v1` is stable. Changes to `v1` stay backward compatible.

### Fixed
- `appinfo/info.xml`: `background-jobs` is now before `repair-steps`. The App Store schema requires this order. Before, the file was invalid according to the schema.

## 1.0.0 – 2026-10-29

### Added
- **Long strip comics (webtoons):** In the reader, you do not turn the pages of a comic that is marked as long strip. You scroll down seamlessly. All pages are below each other without a gap. The reader loads images near the visible area and releases images that are farther away, so volumes with thousands of pages stay smooth too. The reader also saves the position inside a tall page. The tap zones at the sides, the space bar and the Page Up/Page Down keys scroll one screen height. The arrow keys scroll in small steps. Zoom: original width (at most the screen width) or screen width.
- Detection during indexing from ComicInfo.xml (`Format` "Webtoon", "Long Strip" or "Vertical", or such a tag or such a genre). You can change the mark in the book details, in the bulk edit and directly in the reader settings ("Display: Pages / Long strip"). A value that was set manually survives a new indexing. You can reset it to the value from the file.
- For long strip comics, the format badge on the card and in the list has the suffix "-LS" (e.g. "CBZ-LS"). The navigation has the group "Display" with the filter `layout:longstrip`.
- API: The book JSON has `longstrip` and `longstripManual`. `PATCH /books/{fileId}/app-data` and `PATCH /books/app-data` know `longstrip` (true/false) and `resetLongstrip`. The facets have `layouts` with the number of long strip comics. New columns `longstrip`, `longstrip_file`, `longstrip_manual` (migration `Version1009Date20261025100000`). Comics that are already indexed get the value from the file during the next scan with `--force`.
- **Reading suggestions:** At the end of a book, the reader shows "Finished reading" with "Continue reading: <next volume>" and 3–4 similar, unread titles. The block also appears in the details of finished books. You can close the block. Similar means: at least one common author, one genre or one tag. Language and comic/e-book only improve the order. At most one title appears per series (its first unread volume). Volumes of the same series never appear. The end is the last page or double page. For a long strip and for scrolled text, the end is the bottom end. The percentage display does not count for this. New endpoint `GET /api/v1/books/{fileId}/suggestions` (capability feature `suggestions`).
- If the volume number is missing in the metadata, the server reads it from the title or the file name during indexing (e.g. "Vol. 10", "v02", "Band 3", "#7", "Tome 4", "第3巻", "Saga 10"; years do not count). A number from the metadata or from the editor always has priority. Capability feature `series-order`; migration `Version1010Date20261027100000` (columns `title_sort` and `series_index_derived`, filled for existing books).
- **Reading through public link shares:** A guest with a share link can now read a book in the browser. A login is not necessary. The reader opens in the file preview of the share page. It works for a shared file and for books in a shared folder. For a share with a password, the guest first enters the password on the share page.
  - The guest has the table of contents, search, settings and fullscreen. Highlights, bookmarks and suggestions are not available without an account.
  - The browser saves the position and the settings. The server saves nothing.
  - With "Hide download" or without the download permission, the server does not release the file. The reader then shows a note.
  - New routes `GET /s/{token}` (reader page) and `GET /s/{token}/file` (book file, with HTTP Range, at most 60 requests per minute).
- **Image filters for comics:** For comics, the reader settings have the sliders "Brightness" and "Contrast" (50–200 %) and the switch "Grayscale". The filter applies only to the page images. The background stays unchanged. The values apply to all comics and also in the long strip. "Reset image" restores the original image. New reader settings `comicBrightness`, `comicContrast`, `comicGrayscale`.
- **View and remove the shares of a book:** The book details have the new tab "Sharing". The tab shows all persons who can read the book, and the share that gives the access:
  - Shares of the app: book, shelf, series or folder.
  - Nextcloud shares of the file or of a parent folder: users, groups, public links, email, Teams, Talk. Reshares by recipients appear with the name of the person.
  - The "Share" dialog of a book shows the same list. A book that is shared through its series no longer appears there as "Not shared with anybody yet".
  - The cross removes a share. Before that, the tab shows the consequence, e.g. "This stops sharing the whole shelf …" or "The share ends for all files in the folder".
  - New endpoints `GET /api/v1/books/{fileId}/access` and `DELETE /api/v1/books/{fileId}/access?shareId=…` (Nextcloud shares only; their own endpoints remove the shares of the app). Capability feature `book-access`.

### Changed
- **Edit view:** Below the metadata, there is the section "Library" with the same fields as in the book details: rating, reading status, completion status, age rating and long strip. The app saves the values immediately. The book file stays unchanged.
- **Supported Nextcloud versions: 33 to 35.** Nextcloud 31 and 32 are dropped. The compatibility shims for them are removed (`Compat` class, fallback for `window._nc_fileactions`). The app uses the server APIs `IAppManager::isEnabledForAnyone`, `IFilenameValidator::sanitizeFilename` and `IShare::canSeeContent` directly. CI now checks only 33–35.
- **Volumes sort naturally by volume number:** "Volume 2" is before "Volume 10" (sort order "Series", series view, `GET /series`, OPDS, "Up next"). The sort order "Title" is natural too. Volumes without a number are always at the end.
- **Rename/organise with leading zeros:** `{series_index}` writes the volume number to match the highest number of the series (01–99, 001 from 100 volumes). Decimal numbers keep the fraction (05.5). `{series_index:raw}` writes without zeros, `{series_index:N}` writes exactly N digits. **Caution:** Existing patterns with `{series_index}` now produce "02" instead of "2".

### Fixed
- "Share" dialog: The search for the user ID found the user on the server, but the selection list hid the match if the display name is different. The list now shows all matches of the server.
- `GET /series`: `coverFileIds` and `firstFileId` did not order titles without a volume number naturally.
- The help text for the file name pattern named the invalid placeholder `{index}`; `{series_index}` is correct.
- **Custom tags and genres are no longer lost** when a book disappears from the library for a short time (trash and restore, move and move back, new share, folder temporarily not reachable). The tags stay on the deleted entry and come back with the book. The daily cleanup job deletes them only together with the entry after 30 days.

### Security
- **Limits for highlights and tags:** A user has at most 100 000 highlights, notes and bookmarks across all books. Per book, the limit stays at 5000. If the limit is reached, the reader shows a clear message and sends no request. A book has at most 100 app tags and 100 app genres.
- **Reader: scripts in crafted books.** The reader now puts the Content Security Policy into a separate `<head>` that is the first element of each chapter. Until now, it was possible to bypass the rule: with a `<head>` after the `<body>`, a `<head>` in a foreign namespace or a script before the `<head>`. In addition, the reader removes from each chapter scripts, `on*` attributes, `javascript:` links, `<meta http-equiv>` (e.g. refresh), `<base>`, frames, plugins, `<?xml-stylesheet?>` and SVG animations that change links.
- **Reader: iframe attribute `csp`.** The chapter iframes carry the same rule as the attribute `csp`. Chromium and the Android WebView enforce it independently of the content of the chapter. `docs/SECURITY-READER.md` now describes correctly that the sandbox with `allow-same-origin` gives no isolation.
- **Reader: unpacking in the browser is limited.** At most 100 000 entries and 256 MB per entry. For ZIP (EPUB, CBZ), the reader counts the unpacked bytes; a ZIP bomb stops at the limit. For CBR/CB7/CBT, the reader checks the declared size and the actual size.
- **libarchive in the browser updated:** The WASM file for CBR/CB7/CBT in the browser now contains libarchive 3.8.10 instead of 3.7.2 (fixed bugs in the RAR, 7z and TAR parsers). It is a custom build, without OpenSSL; build instructions are in `packages/libarchive/README.md`. The package now contains only this worker. Before, the build also copied the old, unused worker from npm.
- **Comic page cache limited:** The cache of the scaled comic pages in the app data does not count toward any quota. It now has an upper limit (app setting `comic_cache_mb`, default 2048). Above the limit, the server removes the oldest pages. A page that does not need to be scaled down is now in the cache only once instead of once per width step. `GET /comic/{fileId}/pages` has a limit (120 requests per minute and user). The server remembers an unreadable page list for 10 minutes, instead of starting 7z or unrar again for each request.
- **Limits for metadata:** Descriptions have at most 64 KB (the app saves longer descriptions as shortened text; it reads at most 256 KB). Authors, genres, tags and subjects are limited to 100 entries each, names to 255 characters. The OPF package document of an EPUB can be at most 4 MB, `container.xml` 64 KB, `ComicInfo.xml` in CBZ 5 MB. Thus a crafted book can no longer exhaust the PHP memory.

## Older versions

The entries for the versions before 1.0.0 are available in German only: see [CHANGELOG.de.md](CHANGELOG.de.md).
