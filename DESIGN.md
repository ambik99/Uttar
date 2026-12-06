---
name: Uttar
description: Board exam practice for CBSE Class 10 and 12 students. A sibling of Prashna's design, with a deep-teal accent where Prashna has ink navy.
colors:
  deep-teal: "#0f5a5c"
  deep-teal-hover: "#17706f"
  teal-wash: "#e1efee"
  teal-wash-hover: "#d0e6e4"
  on-teal: "#ffffff"
  focus-teal: "#1b7a78"
  warm-paper: "#f6f4ef"
  sheet-white: "#ffffff"
  oat: "#f1eee7"
  hairline: "#e3dfd5"
  rule-taupe: "#8c8576"
  ink-text: "#1b2030"
  slate-muted: "#4b5262"
  slate-subtle: "#5f6676"
  danger-red: "#b42318"
  danger-wash: "#fbe9e7"
  success-green: "#1d6b38"
  success-wash: "#e5f2e8"
  warning-ochre: "#7a4f00"
  warning-wash: "#f8eed6"
typography:
  title:
    fontFamily: "Inter, 'Noto Sans Devanagari', 'Noto Sans Bengali', system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  wordmark:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Inter, 'Noto Sans Devanagari', 'Noto Sans Bengali', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
  body-indic:
    fontFamily: "Inter, 'Noto Sans Devanagari', 'Noto Sans Bengali', system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.7
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.25
rounded:
  sm: "6px"
  md: "10px"
  lg: "14px"
  pill: "999px"
spacing:
  "1": "0.25rem"
  "2": "0.5rem"
  "3": "0.75rem"
  "4": "1rem"
  "5": "1.25rem"
  "6": "1.5rem"
  "8": "2rem"
components:
  button-primary:
    backgroundColor: "{colors.deep-teal}"
    textColor: "{colors.on-teal}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 1.5rem"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.deep-teal-hover}"
  section-tab-selected:
    backgroundColor: "{colors.teal-wash}"
    textColor: "{colors.deep-teal}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    height: "40px"
  app-panel:
    backgroundColor: "{colors.sheet-white}"
    rounded: "{rounded.lg}"
---

# Design System: Uttar

## Overview

**Creative North Star: "Prashna's Sibling"**

Uttar (उत्तर, "answer") is the student companion to Prashna (प्रश्न, "question"). It keeps Prashna's structure: the same warm paper neutrals, the same type scale and spacing, the same 14px panels, pills for actions, one exponential ease-out, the same light and dark theme toggle. Its one difference is the accent: a **deep teal** where Prashna has ink navy. Seen side by side, the two icons (उ and प्र, white on a rounded square) and the two apps read as a pair.

Uttar is phone-first. Most Students use an inexpensive Android phone on a slow connection, so the shell is light, the fonts are self-hosted and load only for the scripts on screen, and the main sections sit in a bottom tab bar under the thumb.

Light and dark mode follow the device until the Student chooses one with the toggle; the choice is remembered on the device.

**Key Characteristics:**
- Inter for everything, with Noto Sans Devanagari and Noto Sans Bengali after it so Hindi, Sanskrit and Bengali set in the same line.
- One deep-teal accent; red appears only for errors and destructive actions.
- White panels on warm paper with a soft, diffuse shadow.
- Pills for actions you take.
- One exponential ease-out (cubic-bezier(0.23, 1, 0.32, 1)) for every transition.

## Colors

All values live in `apps/app/public/tokens.css`. Components use its semantic names (`--color-accent`, `--color-surface` ...), never raw colours.

### Primary
- **Deep Teal** (`deep-teal`): the one accent. The primary action in a view, the selected tab, the app icon. Hover lightens toward **Deep Teal Hover** (`deep-teal-hover`). White text on it (contrast about 8:1). In dark mode the accent becomes a pale aqua (#8fd3cc, hover #aee2dc) and text on it turns dark (#111318).
- **Teal Wash** (`teal-wash`): the accent at its quietest. The selected tab in the top bar. Dark mode: #173234.
- **Focus Teal** (`focus-teal`): the 2px keyboard focus outline everywhere. Dark mode: #8fd3cc.

### Neutral
The same as Prashna's.
- **Warm Paper** (`warm-paper`): the page ground. Dark mode: #111318.
- **Sheet White** (`sheet-white`): the top bar, the tab bar, panels and dialogs. Dark mode: #191c23.
- **Oat** (`oat`): muted surfaces inside panels (the About notice). Dark mode: #20242d.
- **Hairline** (`hairline`): 1px borders around panels and under the top bar. Dark mode: #2c313c.
- **Rule Taupe** (`rule-taupe`): stronger strokes such as input borders. Dark mode: #6b7385.
- **Ink Text** (`ink-text`): body text. Dark mode: #eceef2.
- **Slate Muted** (`slate-muted`) and **Slate Subtle** (`slate-subtle`): secondary copy, captions and placeholders.

### Status
- **Danger Red** with **Danger Wash**: errors and destructive confirmations. Nothing else.
- **Success Green** with **Success Wash**: correct answers, saved state.
- **Warning Ochre** with **Warning Wash**: partial marks and gentle warnings.

### Named Rules
**The One Teal Rule.** Deep teal is the only accent. It marks the single primary action in a view and the selected state. If a second element wants to be teal, it should be a wash or an outline instead.

**The Red Means Wrong Rule.** Red is reserved for errors, wrong answers on the Scorecard, and destructive actions. Never for emphasis, decoration or brand.

## Typography

**Font:** Inter (variable 100 to 900) for all interface text, followed by Noto Sans Devanagari (Hindi, Sanskrit) and Noto Sans Bengali, all self-hosted from `apps/app/public/fonts/` (SIL Open Font License, the same files as Prashna's). `fonts.css` limits each face to its script with `unicode-range`, so a screen with no Indian-language text never downloads the Noto files. No font or script is fetched from another site.

**Landing Page:** a copy of Prashna's Landing Page, so it also uses its display face, Newsreader (light, for headings), self-hosted in `apps/landing/public/fonts/`, and its own quiet palette, the `--landing-*` values in `tokens.css`, tinted toward Uttar's teal, with Get the App in deep teal. The app itself uses only Inter and the Noto faces.

### Hierarchy
- **Title** (600, 1.375rem, 1.25, -0.01em): panel headings.
- **Wordmark** (600, 1.125rem): "Uttar" beside the उ icon in the top bar.
- **Body** (400, 0.9375rem, 1.5): running text. The whole scale (`--text-base` to `--text-lg`) is one step larger than Prashna's on purpose: Prashna is a compact desktop tool, Uttar is read on a phone.
- **Body Indic** (line height 1.7): any element marked `lang="hi"`, `lang="sa"` or `lang="bn"`, because Devanagari and Bengali need taller lines.
- **Label** (600, 0.75rem to 0.8125rem): tabs, buttons and notices.

### Named Rules
**The Language Tag Rule.** Text in Hindi, Sanskrit or Bengali carries its `lang` attribute, so it gets the right line height and screen readers read it in the right voice.

## Layout

A 960px column, 16px from the screen edges on a phone (plus the safe-area insets). The top bar is 56px tall and sticks to the top. On screens up to 880px the tabs leave the top bar and become a 64px bottom tab bar; the content gets matching bottom padding so nothing hides behind it. Nothing ever scrolls sideways, down to 360px wide. Spacing comes from a 4px-based scale (0.25rem to 2rem).

## Elevation & Depth

As in Prashna: surfaces are flat and bordered, with soft, diffuse, ink-tinted shadows.
- **Whisper** (`--shadow-sm`): small raised items.
- **Panel** (`--shadow-md`): content panels.
- **Float** (`--shadow-lg`): dialogs and sheets.
Dark mode swaps each for a black-based equivalent.

## Shapes

Gently rounded, never bubbly. Panels and dialogs 14px; inputs and ordinary buttons 10px; small chips 6px. Actions that move the Student forward are full pills. The app icon is a rounded square (22% corner radius). On phones, dialogs rise from the bottom with only their top corners rounded.

## Components

### App Icon
The Devanagari उ in white Noto Sans Devanagari (weight 600) on a deep-teal rounded square, drawn by `scripts/make-icons.mjs` (copied from Prashna's, which draws प्र in ink navy). It makes the "any" icons (16, 32, 192, 512), the maskable icons (teal to the edges, letter in the safe zone) and the 180px Apple touch icon. Run `node scripts/make-icons.mjs` after changing the accent.

### Top Bar
White (dark #191c23) with a hairline underneath: the उ icon and "Uttar" wordmark, the tabs on a desktop, then the theme toggle and About on the right.

### App Tabs
Practice · Notes · Results (called tabs, never Sections: a Section is part of a Practice Paper), in that order, as one tab list (`role="tablist"`, arrow keys move between tabs).
- **Desktop:** 40px pills in the top bar, icon and label; the selected tab is teal wash with teal text.
- **Phone (up to 880px):** a bottom tab bar of three equal columns, icon over a small label; the selected tab's icon and label turn teal. No hover fills.

### Buttons
- **Primary:** deep teal pill, white semibold text, 44px tall (48px and full width in a phone sheet). Hover lightens toward Deep Teal Hover over 150ms; every button scales to 0.97 on press; hover styles only on hover-capable devices.
- **Quiet:** text-coloured, no fill, an oat fill on hover (About).

### About
A modal dialog, 400px wide with 14px corners and the Float shadow, centred on a desktop and rising from the bottom as a sheet on a phone. It says what Uttar is, the privacy promise, and, in an oat notice box, **"Not affiliated with CBSE or NCERT."** Escape, Close or a tap outside closes it.

### Theme Toggle
Copied from Prashna (`apps/app/public/theme.js` and `theme-toggle.css`): the "Classic" toggle from Theme Toggles by Alfie Jones (toggles.dev, MIT), a sun whose rays fold away as a crescent cuts in to make a moon. A 40px round button in the text colour. It follows the device until a theme is chosen, then remembers the choice under Uttar's own storage key (`uttar-theme`), so Uttar and Prashna never share it on one domain. The theme is set before the first paint, so there is no flash of the other theme. Its own spring-like curve (cubic-bezier(0, 0, 0.15, 1.25), 500ms) is kept from the original toggle: the one exception to the single ease-out. Under reduced motion it switches without animating.

## Do's and Don'ts

### Do:
- **Do** draw every colour, size, radius and shadow from tokens.css.
- **Do** keep one deep-teal primary action in a view.
- **Do** tag Hindi, Sanskrit and Bengali text with its `lang`.
- **Do** use the single ease-out, press feedback at scale 0.97, and a still state under reduced motion.
- **Do** check every screen at 360px wide.

### Don't:
- **Don't** introduce a second accent colour or use red for anything but errors and destruction.
- **Don't** load fonts, scripts or styles from another site at run time. The one exception is Cloudflare Turnstile's script, which loads only when a Student starts an AI Practice Paper (`docs/adr/0002`).
- **Don't** show a CBSE or NCERT logo, or present Uttar as an official product.
- **Don't** use countdown pressure, rankings or coaching hype in the interface.
