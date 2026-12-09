/**
 * SPDX-FileCopyrightText: 2026 Felix Kurth
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { ReaderThemeName, ReaderTypography } from './types.ts'

export interface Palette {
	bg: string
	fg: string
	link: string
}

export const PALETTES: Record<Exclude<ReaderThemeName, 'auto'>, Palette> = {
	light: { bg: '#ffffff', fg: '#1a1a1a', link: '#0b5cad' },
	sepia: { bg: '#f4ecd8', fg: '#5b4636', link: '#8a5a2b' },
	dark: { bg: '#1c1c1e', fg: '#d8d8d8', link: '#7db4ff' },
	black: { bg: '#000000', fg: '#cfcfcf', link: '#7db4ff' },
}

/**
 * @param theme
 * @param prefersDark
 */
export function resolveTheme(theme: ReaderThemeName, prefersDark: boolean): Exclude<ReaderThemeName, 'auto'> {
	if (theme === 'auto') {
		return prefersDark ? 'dark' : 'light'
	}
	return theme
}

/**
 * Background colour of the reading area.
 *
 * @param theme
 * @param prefersDark
 */
export function themeBackground(theme: ReaderThemeName, prefersDark: boolean): string {
	return PALETTES[resolveTheme(theme, prefersDark)].bg
}

/**
 * A colour goes into CSS: only `#rrggbb` is allowed.
 *
 * @param value
 */
export function safeColor(value: string | null | undefined): string | null {
	return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : null
}

/**
 * Font family names go into CSS: restrict to a safe character set.
 *
 * @param name
 */
function safeFont(name: string): string {
	return name.replace(/[^\w\s,'"-]/g, '')
}

/**
 * A number goes into CSS: null when the value is no finite number or is below the range.
 *
 * @param value
 * @param min
 * @param max
 */
function numberIn(value: number | null | undefined, min: number, max: number): number | null {
	if (typeof value !== 'number' || !Number.isFinite(value) || value < min) {
		return null
	}
	return Math.round(Math.min(value, max) * 100) / 100
}

/**
 * Text layout rules of the user: alignment, hyphenation, paragraph and character spacing.
 *
 * @param typo
 */
function layoutCss(typo: ReaderTypography): string {
	const rules: string[] = []
	// no !important: a paragraph that the book centres or aligns right by a class keeps its alignment
	if (typo.justify) {
		rules.push('p, li, blockquote, dd { text-align: justify; }')
	}
	if (typo.hyphenate) {
		rules.push('p, li, blockquote, dd { -webkit-hyphens: auto !important; hyphens: auto !important; }')
	}
	const spacing = numberIn(typo.paragraphSpacing, 0, 4)
	if (spacing !== null) {
		rules.push(`p { margin-top: ${spacing}em !important; margin-bottom: ${spacing}em !important; }`)
	}
	const indent = numberIn(typo.textIndent, 0, 4)
	if (indent !== null) {
		rules.push(`p { text-indent: ${indent}em !important; }`)
	}
	const word = numberIn(typo.wordSpacing, 0, 16)
	if (word) {
		rules.push(`body, body * { word-spacing: ${word}px !important; }`)
	}
	const letter = numberIn(typo.letterSpacing, 0, 8)
	if (letter) {
		rules.push(`body, body * { letter-spacing: ${letter}px !important; }`)
	}
	return rules.join('\n')
}

/**
 * CSS injected into every section document through renderer.setStyles().
 *
 * @param theme
 * @param prefersDark
 * @param typo
 */
export function buildCss(theme: ReaderThemeName, prefersDark: boolean, typo: ReaderTypography = {}): string {
	const resolved = resolveTheme(theme, prefersDark)
	const p = PALETTES[resolved]
	const fontSize = typo.fontSize ? `html { font-size: ${Math.round(typo.fontSize)}% !important; }` : ''
	const family = typo.fontFamily && typo.fontFamily !== 'default'
		? `html, body, p, li, blockquote, dd, div, span { font-family: ${safeFont(typo.fontFamily)} !important; }`
		: ''
	const lh = typo.lineHeight
		? `p, li, blockquote, dd, div { line-height: ${Number(typo.lineHeight)} !important; }`
		: ''
	const customFg = safeColor(typo.textColor)
	const fg = customFg ?? p.fg
	// Many books set fixed colours (black text, white boxes). On a theme that is not white, or with a
	// text colour of the user, such text is unreadable: the colours of the theme replace them.
	// On the light theme the user can ask for the same (`overrideColors`).
	// The link rule below is more specific and keeps the link colour. Images keep their background.
	const override = resolved !== 'light' || customFg || typo.overrideColors
		? `body * { color: inherit !important; }
body *:not(img) { background-color: transparent !important; }`
		: ''
	const dark = resolved === 'dark' || resolved === 'black'
	// hue-rotate keeps the colours of an inverted picture close to the original
	const images = !dark || !typo.darkImages || typo.darkImages === 'none'
		? ''
		: `img, svg image { filter: ${typo.darkImages === 'invert' ? 'invert(1) hue-rotate(180deg)' : 'brightness(0.7)'} !important; }`
	return `
html { color-scheme: ${dark ? 'dark' : 'light'}; }
html, body { background: ${p.bg} !important; color: ${fg} !important; }
${override}
a:link, a:visited { color: ${p.link} !important; }
img, svg { max-width: 100%; }
${images}
${fontSize}
${family}
${lh}
${layoutCss(typo)}
`
}
