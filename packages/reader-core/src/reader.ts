import type { FoliateBook, OpenedBook } from './open-book.ts'
import type {
	BookInfo,
	ReaderAnnotation,
	ReaderSelection,
	ReaderEvents,
	ReaderFormat,
	ReaderHandle,
	ReaderLayout,
	ReaderLocator,
	ReaderOptions,
	ReaderSource,
	ReaderThemeName,
	ReaderTypography,
	SearchGroup,
	SearchOptions,
	TocItem,
} from './types.ts'

/**
 * SPDX-FileCopyrightText: 2026 Felix Kurth
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { collapseCfi, colorValue, locatorOnPage } from './annotations.ts'
import { comicFilter } from './comic-filter.ts'
import { atScrolledBookEdge, planNavigation, toLocator } from './locator.ts'
import { LongstripView, stripProgress } from './longstrip.ts'
import { openBook } from './open-book.ts'
import { hardenBook, SECTION_CSP } from './secure-sections.ts'
import { buildCss, themeBackground } from './themes.ts'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any

const SIDE_ZONE = 0.3
/** Image filter of comic pages: the iframes of foliate are exported as part "filter" by foliate-view */
const FILTER_STYLE = 'foliate-view::part(filter){filter:var(--ebookreader-comic-filter,none)}'

/**
 * Creates a reader inside `container`. Framework free.
 *
 * @param container
 * @param options
 */
export function createReader(container: HTMLElement, options: ReaderOptions = {}): ReaderHandle {
	// foliate registers its click/key/touch listeners inside the section documents; without
	// allow-scripts Chromium and WebKit refuse to run them ("Blocked script execution"), which
	// breaks navigation and comic rendering. Book scripts stay blocked by the section CSP,
	// the inherited Nextcloud CSP and SVG sanitizing (see secure-sections.ts).
	const vendorConfig = globalThis as Any
	vendorConfig.__EBOOKREADER_SANDBOX = options.sandboxScripts === false
		? 'allow-same-origin'
		: 'allow-same-origin allow-scripts'
	// The same policy as the CSP meta of every section, enforced by the browser on the iframe (Chromium, WebView): it
	// applies even when a section document managed to get past the meta.
	vendorConfig.__EBOOKREADER_CSP = SECTION_CSP
	let theme: ReaderThemeName = options.theme ?? 'auto'
	let typography: ReaderTypography = { ...options.typography }
	let layout: ReaderLayout = { flow: 'paginated', maxColumns: 2, margin: 48, comicSpread: 'single', comicZoom: 'fit-page', ...options.layout }

	const listeners = new Map<string, Set<(p: never) => void>>()
	const emit = <K extends keyof ReaderEvents>(name: K, payload: ReaderEvents[K]): void => {
		listeners.get(name)?.forEach((cb) => (cb as (p: ReaderEvents[K]) => void)(payload))
	}

	const media = globalThis.matchMedia?.('(prefers-color-scheme: dark)')
	const onMedia = (): void => applyStyles()
	media?.addEventListener?.('change', onMedia)

	let view: Any = null
	/** long strip comics are rendered by LongstripView instead of foliate */
	let strip: LongstripView | null = null
	let opened: OpenedBook | null = null
	let info: BookInfo | null = null
	let lastFile: { file: ReaderSource, format: ReaderFormat } | null = null
	let lastLocator: ReaderLocator | null = null
	let sectionFraction: number | undefined
	let destroyed = false
	let annotations: ReaderAnnotation[] = []
	let Overlay: Any = null
	let lastAnnotationClick = 0

	/** Reader host element sits inside container; recreated on every open(). */
	let host: HTMLElement | null = null

	/**
	 *
	 */
	function prefersDark(): boolean {
		return media?.matches ?? false
	}

	/**
	 *
	 */
	function applyStyles(): void {
		if (strip) {
			container.style.background = getComputedBackground()
			return
		}
		if (!view?.renderer) {
			return
		}
		const css = buildCss(theme, prefersDark(), typography)
		view.renderer.setStyles?.(css)
		container.style.background = getComputedBackground()
	}

	/**
	 *
	 */
	function getComputedBackground(): string {
		return themeBackground(theme, prefersDark())
	}

	/**
	 *
	 */
	function applyLayout(): void {
		const filter = opened?.isComic ? comicFilter(layout) : 'none'
		if (strip) {
			strip.setZoom(layout.comicZoom)
			strip.setFilter(filter)
			return
		}
		// foliate exports its page iframes as part "filter" (see FILTER_STYLE)
		host?.style.setProperty('--ebookreader-comic-filter', filter)
		const r = view?.renderer
		if (!r || !opened) {
			return
		}
		if (opened.isComic || view.isFixedLayout) {
			const z = layout.comicZoom ?? 'fit-page'
			r.setAttribute('zoom', String(z))
			return
		}
		r.setAttribute('flow', layout.flow === 'scrolled' ? 'scrolled' : 'paginated')
		r.setAttribute('max-column-count', String(layout.maxColumns ?? 2))
		r.setAttribute('margin', `${layout.margin ?? 48}px`)
		if (typeof layout.gap === 'number' && Number.isFinite(layout.gap)) {
			r.setAttribute('gap', `${Math.max(0, Math.min(30, layout.gap))}%`)
		} else {
			r.removeAttribute('gap')
		}
		r.setAttribute('animated', '')
	}

	/**
	 * @param e
	 * @param doc
	 */
	function zoneOf(e: MouseEvent, doc: Document): 'left' | 'center' | 'right' {
		const frame = doc.defaultView?.frameElement as HTMLElement | null
		const rect = frame?.getBoundingClientRect()
		const host = container.getBoundingClientRect()
		const x = (rect ? rect.left : 0) + e.clientX - host.left
		const f = host.width ? x / host.width : 0.5
		if (f < SIDE_ZONE) {
			return 'left'
		}
		if (f > 1 - SIDE_ZONE) {
			return 'right'
		}
		return 'center'
	}

	/**
	 * @param doc
	 */
	function bindDocument(doc: Document, index: number): void {
		doc.addEventListener('click', (e: MouseEvent) => {
			if (e.defaultPrevented) {
				return
			}
			if (doc.getSelection?.()?.type === 'Range') {
				return
			}
			const zone = zoneOf(e, doc)
			// a click on a drawn highlight is handled by foliate's show-annotation event (same event dispatch):
			// it must neither toggle the toolbar nor turn the page
			setTimeout(() => {
				if (Date.now() - lastAnnotationClick > 300) {
					emit('tap', { zone })
				}
			}, 0)
		})
		bindSelection(doc, index)
		doc.addEventListener('keydown', (e: KeyboardEvent) => {
			emit('key', { key: e.key, modified: e.ctrlKey || e.altKey || e.metaKey })
		})
	}

	/**
	 * Reports text selections of a section document.
	 *
	 * @param doc
	 * @param index
	 */
	function bindSelection(doc: Document, index: number): void {
		if (!supportsAnnotations()) {
			return
		}
		let timer: ReturnType<typeof setTimeout> | null = null
		let pointerDown = false
		const run = (): void => {
			timer = null
			const sel = doc.getSelection?.()
			const text = sel?.toString().replace(/\s+/g, ' ').trim() ?? ''
			if (!sel || sel.isCollapsed || sel.rangeCount === 0 || !text) {
				emit('selection-clear', {})
				return
			}
			const range = sel.getRangeAt(0)
			try {
				const cfi: string = view.getCFI(index, range)
				emit('selection', { text, cfi, locator: locatorFor(index, cfi), rect: rectInContainer(range, doc) })
			} catch (e) {
				console.warn('ebookreader: could not read the selection', e)
			}
		}
		const schedule = (delay: number): void => {
			if (timer) {
				clearTimeout(timer)
			}
			timer = setTimeout(run, delay)
		}
		doc.addEventListener('pointerdown', () => {
			pointerDown = true
			emit('selection-clear', {})
		})
		doc.addEventListener('pointerup', () => {
			pointerDown = false
			schedule(10)
		})
		doc.addEventListener('keyup', () => schedule(250))
		// touch selection handles and keyboard selection change the range without pointer events
		doc.addEventListener('selectionchange', () => {
			if (!pointerDown) {
				schedule(400)
			}
		})
	}

	/**
	 * @param index section index
	 * @param cfi
	 */
	function locatorFor(index: number, cfi: string): ReaderLocator {
		const loc = view.lastLocation
		const section = opened?.book.sections[index]
		return toLocator({
			cfi,
			fraction: loc?.fraction ?? 0,
			sectionIndex: index,
			sectionFraction,
			locationCurrent: loc?.location?.current,
			tocLabel: loc?.tocItem?.label,
			sectionHref: String(section?.id ?? ''),
		}, false)
	}

	/**
	 * @param range
	 * @param doc
	 */
	function rectInContainer(range: Range, doc: Document): ReaderSelection['rect'] {
		const frame = doc.defaultView?.frameElement as HTMLElement | null
		const fr = frame?.getBoundingClientRect()
		const host = container.getBoundingClientRect()
		const r = range.getBoundingClientRect()
		const ox = (fr ? fr.left : 0) - host.left
		const oy = (fr ? fr.top : 0) - host.top
		return { left: r.left + ox, top: r.top + oy, right: r.right + ox, bottom: r.bottom + oy }
	}

	/**
	 *
	 */
	function supportsAnnotations(): boolean {
		return !!view && !!opened && !opened.isComic && !view.isFixedLayout
	}

	/**
	 * Draws or removes one highlight; failures (stale CFI) are ignored.
	 *
	 * @param annotation
	 * @param remove
	 */
	async function drawAnnotation(annotation: ReaderAnnotation, remove = false): Promise<void> {
		try {
			await (remove ? view?.deleteAnnotation({ value: annotation.cfi }) : view?.addAnnotation({ value: annotation.cfi }))
		} catch (e) {
			console.warn('ebookreader: could not draw an annotation', e)
		}
	}

	/**
	 * @param a
	 * @param b
	 */
	function sameLook(a: ReaderAnnotation, b: ReaderAnnotation): boolean {
		return a.cfi === b.cfi && a.color === b.color && a.hasNote === b.hasNote
	}

	/**
	 * Scrolled text at the first or the last position of the book: a page turn in this direction does nothing.
	 *
	 * @param dir 1 = forward, -1 = back
	 */
	function atBookEdge(dir: 1 | -1): boolean {
		const index: number = view?.lastLocation?.section?.current ?? 0
		return atScrolledBookEdge(view?.renderer, opened?.book.sections ?? [], index, dir)
	}

	/**
	 * Whether the end of the book is on screen: the spread with the last page (fixed layout), or the last page of
	 * the last section (paged text), or its bottom (scrolled text).
	 *
	 * @param index section shown
	 */
	function rendererAtEnd(index: number): boolean {
		const r: Any = view?.renderer
		const sections: Any[] = opened?.book.sections ?? []
		if (!r || sections.length === 0) {
			return false
		}
		if (typeof r.getSpreadOf === 'function') {
			const last = r.getSpreadOf(sections[sections.length - 1])
			return !!last && r.getSpreadOf(sections[index])?.index === last.index
		}
		if (!r.atEnd) {
			return false
		}
		return !r.scrolled || r.viewSize - r.end <= 2
	}

	/**
	 * @param detail
	 * @param detail.fraction
	 */
	function onRendererRelocate(detail: { fraction?: number }): void {
		sectionFraction = typeof detail?.fraction === 'number' ? detail.fraction : undefined
		const loc = view.lastLocation
		if (!loc || !opened) {
			return
		}
		const index: number = loc.section?.current ?? 0
		const section = opened.book.sections[index]
		const isComic = opened.isComic
		const locator = toLocator({
			cfi: loc.cfi,
			fraction: loc.fraction ?? 0,
			sectionIndex: index,
			sectionFraction,
			locationCurrent: loc.location?.current,
			tocLabel: loc.tocItem?.label,
			sectionHref: String(section?.id ?? ''),
		}, isComic)
		lastLocator = locator
		const atEnd = rendererAtEnd(index)
		// foliate reports the position of the top of the screen: the last page of a book would stay below 100 % and below the last page number
		const percentage = isComic
			? (info && info.pageCount > 0 ? (index + 1) / info.pageCount : 0)
			: (atEnd ? 1 : (loc.fraction ?? 0))
		emit('relocate', {
			locator,
			percentage,
			atEnd,
			label: loc.tocItem?.label,
			page: isComic ? { current: index + 1, total: info?.pageCount ?? 0 } : (loc.location ? { current: atEnd ? loc.location.total : loc.location.current + 1, total: loc.location.total } : undefined),
		})
	}

	/**
	 *
	 */
	function teardown(): void {
		strip?.destroy()
		strip = null
		if (view) {
			try {
				view.close?.()
			} catch {
				// ignore
			}
		}
		try {
			opened?.close()
		} catch {
			// ignore
		}
		host?.remove()
		host = null
		view = null
		opened = null
		info = null
		Overlay = null
	}

	/**
	 * @param target
	 */
	async function goTo(target: ReaderLocator | string): Promise<boolean> {
		if ((!view && !strip) || !opened) {
			return false
		}
		const book: FoliateBook = opened.book
		const steps = planNavigation(target, { sectionIds: book.sections.map((s: Any) => s.id), isComic: opened.isComic })
		for (const step of steps) {
			try {
				if (strip) {
					if (step.kind === 'section') {
						await strip.goTo(step.index, step.progression)
						return true
					}
					if (step.kind === 'fraction') {
						const pos = step.fraction * book.sections.length
						const index = Math.min(book.sections.length - 1, Math.floor(pos))
						await strip.goTo(index, Math.min(1, Math.max(0, pos - index)))
						return true
					}
					continue
				}
				if (step.kind === 'cfi') {
					const r = view.resolveNavigation(step.cfi)
					if (r && r.index >= 0) {
						await view.renderer.goTo(r)
						return true
					}
				} else if (step.kind === 'section') {
					if (step.fragment) {
						const r = view.resolveNavigation(`${book.sections[step.index].id}#${step.fragment}`)
						if (r && r.index >= 0) {
							await view.renderer.goTo(r)
							return true
						}
					}
					await view.renderer.goTo({ index: step.index, anchor: step.progression })
					return true
				} else {
					await view.goToFraction(step.fraction)
					return true
				}
			} catch (e) {
				console.warn('ebookreader: navigation step failed', step, e)
			}
		}
		return false
	}

	/**
	 * @param index page index
	 * @param progression fraction inside the page
	 * @param atEnd scrolled to the bottom of the strip
	 */
	function onStripRelocate(index: number, progression: number, atEnd: boolean): void {
		if (!opened) {
			return
		}
		const total = opened.book.sections.length
		const section = opened.book.sections[index]
		const fraction = total > 0 ? (index + progression) / total : 0
		const locator = toLocator({ fraction, sectionIndex: index, sectionHref: String(section?.id ?? '') }, true)
		// the position inside a (tall) strip page matters: keep it, unlike paged comics
		locator.locations = { ...locator.locations, progression: Math.round(progression * 1e5) / 1e5 }
		lastLocator = locator
		// the locator keeps the real scroll position: the reader opens the comic again at this position
		const shown = stripProgress(index, total, atEnd)
		emit('relocate', {
			locator,
			percentage: shown.percentage,
			atEnd,
			page: { current: shown.current, total },
		})
	}

	/**
	 * Opens a comic in the long strip view (seamless vertical scroll).
	 *
	 * @param book
	 * @param initial
	 */
	async function openStrip(book: OpenedBook, initial: ReaderLocator | null): Promise<void> {
		const sections: Any[] = book.book.sections
		strip = new LongstripView(host!, {
			pages: sections.map((s) => ({ id: String(s.id) })),
			loadBlob: (i) => book.loadPage!(i),
			onRelocate: onStripRelocate,
			onTap: (zone) => emit('tap', { zone }),
		})
		const md = book.book.metadata ?? {}
		info = {
			title: typeof md.title === 'string' ? md.title : '',
			authors: [],
			isComic: true,
			fixedLayout: false,
			rtl: false,
			pageCount: sections.length,
			longstrip: true,
		}
		applyLayout()
		applyStyles()
		if (!initial || !await goTo(initial)) {
			await strip.goTo(0, 0)
		}
		strip.focus()
		emit('ready', info)
	}

	const handle: ReaderHandle = {
		async open(file, format, initial = null) {
			teardown()
			lastFile = { file, format }
			sectionFraction = undefined
			try {
				await import('../vendor/foliate-js/view.js')
				const book = await openBook(file, format, options, layout)
				hardenBook(book.book)
				opened = book
				host = document.createElement('div')
				host.style.cssText = 'position:absolute;inset:0;'
				const filterStyle = document.createElement('style')
				filterStyle.textContent = FILTER_STYLE
				host.append(filterStyle)
				container.style.position ||= 'relative'
				container.append(host)
				if (book.isComic && layout.comicLongstrip && book.loadPage) {
					await openStrip(book, initial)
					return
				}
				view = document.createElement('foliate-view')
				view.style.cssText = 'display:block;width:100%;height:100%;'
				host.append(view)
				// Never let foliate open book links itself: always cancel and hand the URL to the UI,
				// which asks for confirmation (see docs/SECURITY-READER.md).
				view.addEventListener('external-link', (e: CustomEvent<{ href_?: string, a?: Element }>) => {
					e.preventDefault()
					const url = String(e.detail?.href_ ?? e.detail?.a?.getAttribute?.('href') ?? '')
					if (url) {
						emit('external-link', { url })
					}
				})
				view.addEventListener('load', (e: CustomEvent<{ doc: Document, index: number }>) => {
					bindDocument(e.detail.doc, e.detail.index)
				})
				Overlay = (await import('../vendor/foliate-js/overlayer.js')).Overlayer
				// Highlights are SVG shapes in foliate's overlayer next to the book document: nothing from the
				// annotation (text, note) is ever written into the book's DOM (docs/SECURITY-READER.md).
				view.addEventListener('draw-annotation', (e: CustomEvent<{ draw: (fn: Any, opts: Any) => void, annotation: { value: string } }>) => {
					const a = annotations.find((x) => x.cfi === e.detail.annotation.value)
					if (!a) {
						return
					}
					const color = colorValue(a.color)
					e.detail.draw((rects: Any, opts: Any) => {
						const g = Overlay.highlight(rects, opts)
						if (a.hasNote) {
							g.append(Overlay.underline(rects, { color, width: 2 }))
						}
						return g
					}, { color })
				})
				view.addEventListener('create-overlay', () => {
					// a section was (re)loaded: draw its highlights
					annotations.forEach((a) => void drawAnnotation(a))
				})
				view.addEventListener('show-annotation', (e: CustomEvent<{ value: string, range: Range }>) => {
					const a = annotations.find((x) => x.cfi === e.detail.value)
					if (!a) {
						return
					}
					lastAnnotationClick = Date.now()
					emit('annotation-click', { id: a.id, rect: rectInContainer(e.detail.range, e.detail.range.startContainer.ownerDocument as Document) })
				})
				await view.open(book.book)
				view.renderer.addEventListener('relocate', (e: CustomEvent) => onRendererRelocate(e.detail))
				const md = book.book.metadata ?? {}
				const pickName = (x: Any): string => typeof x === 'string' ? x : (x?.name ? (typeof x.name === 'string' ? x.name : Object.values(x.name)[0] as string) : '')
				const title = typeof md.title === 'string' ? md.title : (md.title ? String(Object.values(md.title)[0]) : '')
				const authorsRaw = Array.isArray(md.author) ? md.author : (md.author ? [md.author] : [])
				info = {
					title,
					authors: authorsRaw.map(pickName).filter(Boolean),
					language: Array.isArray(md.language) ? md.language[0] : md.language,
					isComic: book.isComic,
					fixedLayout: !!view.isFixedLayout,
					rtl: book.book.dir === 'rtl',
					pageCount: book.book.sections.length,
					longstrip: false,
				}
				applyLayout()
				applyStyles()
				let went = false
				if (initial) {
					went = await goTo(initial)
				}
				if (!went) {
					await view.init({ showTextStart: false })
				}
				emit('ready', info)
			} catch (e) {
				teardown()
				const err = e instanceof Error ? e : new Error(String(e))
				emit('error', err)
				throw err
			}
		},
		goTo,
		async next() {
			if (strip) {
				strip.next()
				return
			}
			if (atBookEdge(1)) {
				return
			}
			await view?.next()
		},
		async prev() {
			if (strip) {
				strip.prev()
				return
			}
			if (atBookEdge(-1)) {
				return
			}
			await view?.prev()
		},
		step(direction) {
			strip?.step(direction)
		},
		setTheme(t) {
			theme = t
			applyStyles()
		},
		setTypography(t) {
			typography = { ...typography, ...t }
			applyStyles()
		},
		async setLayout(l) {
			const before = layout
			layout = { ...layout, ...l }
			const comicChange = opened?.isComic && (before.comicSpread !== layout.comicSpread || before.comicRtl !== layout.comicRtl
				|| !!before.comicLongstrip !== !!layout.comicLongstrip)
			if (comicChange && lastFile) {
				// spread/direction/long strip are fixed when the renderer opens: re-open at the current position
				await handle.open(lastFile.file, lastFile.format, lastLocator)
				return
			}
			applyLayout()
		},
		getToc() {
			const map = (items: Any[] | undefined): TocItem[] => (items ?? []).map((i) => ({
				label: String(i.label ?? ''),
				href: String(i.href ?? ''),
				subitems: i.subitems?.length ? map(i.subitems) : undefined,
			}))
			return map(opened?.book.toc)
		},
		getInfo: () => info,
		async* search(opts: SearchOptions): AsyncGenerator<SearchGroup | { progress: number }, void, void> {
			if (!view) {
				return
			}
			for await (const r of view.search({ query: opts.query, matchCase: opts.matchCase, matchWholeWords: opts.wholeWords })) {
				if (r === 'done') {
					return
				}
				if (r.subitems) {
					yield { label: r.label, subitems: r.subitems }
				} else if (typeof r.progress === 'number') {
					yield { progress: r.progress }
				}
			}
		},
		async goToCfi(cfi) {
			await view?.goTo(cfi)
		},
		clearSearch() {
			view?.clearSearch?.()
		},
		setAnnotations(next) {
			const prev = annotations
			annotations = next
			if (!supportsAnnotations()) {
				return
			}
			for (const p of prev) {
				// removed highlights disappear; a changed look is redrawn by the add below (same cfi key)
				if (!next.some((n) => n.cfi === p.cfi)) {
					void drawAnnotation(p, true)
				}
			}
			for (const n of next) {
				if (!prev.some((p) => sameLook(n, p))) {
					void drawAnnotation(n)
				}
			}
		},
		supportsAnnotations,
		clearSelection() {
			view?.deselect?.()
			emit('selection-clear', {})
		},
		getPageLocator() {
			if (!lastLocator) {
				return null
			}
			const cfi = lastLocator.locations?.cfi
			return cfi
				? { ...lastLocator, locations: { ...lastLocator.locations, cfi: collapseCfi(cfi) } }
				: lastLocator
		},
		isLocatorOnPage(locator) {
			return locatorOnPage(locator, lastLocator, view?.lastLocation?.cfi)
		},
		async getCover() {
			try {
				return (await opened?.book.getCover?.()) ?? null
			} catch {
				return null
			}
		},
		on(event, cb) {
			let set = listeners.get(event)
			if (!set) {
				set = new Set()
				listeners.set(event, set)
			}
			set.add(cb as (p: never) => void)
			return () => set.delete(cb as (p: never) => void)
		},
		destroy() {
			if (destroyed) {
				return
			}
			destroyed = true
			media?.removeEventListener?.('change', onMedia)
			teardown()
			listeners.clear()
		},
	}
	return handle
}
