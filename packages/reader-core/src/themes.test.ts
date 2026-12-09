/**
 * SPDX-FileCopyrightText: 2026 Felix Kurth
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { describe, expect, it } from 'vitest'
import { buildCss, PALETTES, resolveTheme, safeColor, themeBackground } from './themes.ts'

const OVERRIDE = 'body * { color: inherit !important; }'
const NO_BOX = 'body *:not(img) { background-color: transparent !important; }'

describe('resolveTheme', () => {
	it('maps auto to the system theme', () => {
		expect(resolveTheme('auto', true)).toBe('dark')
		expect(resolveTheme('auto', false)).toBe('light')
	})

	it('keeps a fixed theme', () => {
		expect(resolveTheme('black', false)).toBe('black')
		expect(resolveTheme('sepia', true)).toBe('sepia')
	})
})

describe('themeBackground', () => {
	it('returns the background of the resolved theme', () => {
		expect(themeBackground('black', false)).toBe('#000000')
		expect(themeBackground('auto', true)).toBe(PALETTES.dark.bg)
		expect(themeBackground('auto', false)).toBe('#ffffff')
		expect(themeBackground('sepia', true)).toBe(PALETTES.sepia.bg)
	})
})

describe('safeColor', () => {
	it('accepts only #rrggbb', () => {
		expect(safeColor('#FFB74D')).toBe('#ffb74d')
		expect(safeColor('#fff')).toBeNull()
		expect(safeColor('red')).toBeNull()
		expect(safeColor('#000000; } body { display: none')).toBeNull()
		expect(safeColor('')).toBeNull()
		expect(safeColor(undefined)).toBeNull()
	})
})

describe('buildCss', () => {
	it('keeps the colours of the book on the light theme', () => {
		const css = buildCss('light', false)
		expect(css).not.toContain(OVERRIDE)
		expect(css).toContain(`color: ${PALETTES.light.fg} !important`)
	})

	it('replaces the colours of the book on the dark, black and sepia themes', () => {
		for (const theme of ['dark', 'black', 'sepia'] as const) {
			const css = buildCss(theme, false)
			expect(css).toContain(OVERRIDE)
			expect(css).toContain(NO_BOX)
			expect(css).toContain(`background: ${PALETTES[theme].bg} !important`)
		}
	})

	it('replaces the colours when auto resolves to dark', () => {
		expect(buildCss('auto', true)).toContain(OVERRIDE)
		expect(buildCss('auto', false)).not.toContain(OVERRIDE)
	})

	it('puts the link rule after the override so links keep their colour', () => {
		const css = buildCss('dark', false)
		expect(css.indexOf('a:link')).toBeGreaterThan(css.indexOf(OVERRIDE))
		expect(css).toContain(`a:link, a:visited { color: ${PALETTES.dark.link} !important; }`)
	})

	it('uses the text colour of the user and replaces the colours of the book', () => {
		const css = buildCss('light', false, { textColor: '#5B4636' })
		expect(css).toContain('color: #5b4636 !important')
		expect(css).toContain(OVERRIDE)
	})

	it('ignores an invalid text colour', () => {
		const css = buildCss('dark', false, { textColor: 'red; } * { display: none' })
		expect(css).toContain(`color: ${PALETTES.dark.fg} !important`)
		expect(css).not.toContain('display: none')
	})

	it('marks the dark themes for the browser', () => {
		expect(buildCss('black', false)).toContain('color-scheme: dark')
		expect(buildCss('dark', false)).toContain('color-scheme: dark')
		expect(buildCss('sepia', false)).toContain('color-scheme: light')
	})

	it('writes font size, font family and line height', () => {
		const css = buildCss('light', false, { fontSize: 120, fontFamily: 'serif', lineHeight: 1.8 })
		expect(css).toContain('font-size: 120% !important')
		expect(css).toContain('font-family: serif !important')
		expect(css).toContain('line-height: 1.8 !important')
	})

	it('adds no layout rule without a layout option', () => {
		const css = buildCss('light', false, { paragraphSpacing: -1, textIndent: -1, wordSpacing: 0, letterSpacing: 0, justify: false, hyphenate: false, darkImages: 'none' })
		expect(css).not.toMatch(/text-align|hyphens|margin-top|text-indent|word-spacing|letter-spacing|filter/)
	})

	it('justifies and hyphenates paragraphs', () => {
		const css = buildCss('light', false, { justify: true, hyphenate: true })
		// a class of the book (centred text) must still win: no !important
		expect(css).toContain('p, li, blockquote, dd { text-align: justify; }')
		expect(css).toContain('hyphens: auto !important')
	})

	it('sets paragraph spacing, indent, word and letter spacing inside the limits', () => {
		const css = buildCss('light', false, { paragraphSpacing: 0, textIndent: 1.5, wordSpacing: 3, letterSpacing: 0.5 })
		expect(css).toContain('p { margin-top: 0em !important; margin-bottom: 0em !important; }')
		expect(css).toContain('p { text-indent: 1.5em !important; }')
		expect(css).toContain('word-spacing: 3px !important')
		expect(css).toContain('letter-spacing: 0.5px !important')
		const limited = buildCss('light', false, { paragraphSpacing: 99, textIndent: Number.NaN, wordSpacing: 99, letterSpacing: Number.POSITIVE_INFINITY })
		expect(limited).toContain('margin-top: 4em')
		expect(limited).not.toContain('text-indent')
		expect(limited).toContain('word-spacing: 16px')
		expect(limited).not.toContain('letter-spacing')
	})

	it('replaces the colours of the book on the light theme on request', () => {
		expect(buildCss('light', false, {})).not.toContain('color: inherit !important')
		expect(buildCss('light', false, { overrideColors: true })).toContain('body * { color: inherit !important; }')
	})

	it('dims or inverts images only on the dark themes', () => {
		expect(buildCss('dark', false, { darkImages: 'dim' })).toContain('img, svg image { filter: brightness(0.7) !important; }')
		expect(buildCss('black', false, { darkImages: 'invert' })).toContain('filter: invert(1) hue-rotate(180deg) !important')
		expect(buildCss('auto', true, { darkImages: 'invert' })).toContain('invert(1)')
		expect(buildCss('light', false, { darkImages: 'invert' })).not.toContain('filter')
		expect(buildCss('sepia', false, { darkImages: 'dim' })).not.toContain('filter')
		expect(buildCss('dark', false, { darkImages: 'none' })).not.toContain('filter')
	})
})
