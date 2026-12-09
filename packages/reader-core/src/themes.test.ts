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
})
