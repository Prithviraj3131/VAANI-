---
name: "Vaani — Agrarian Voice Design System"
description: "An earth-toned, high-contrast olive green, warm beige, and deep charcoal-black design system crafted for Vaani, a voice-first AI farming companion."
---

## Overview

Vaani's design system is built around clarity, warmth, and immediate legibility for farmers and agricultural partners working across varying light conditions and digital literacy levels. Rooted in an **olive green, warm beige, and deep black** palette, the interface pairs tactile, organic surfaces with crisp, high-contrast typographic hierarchy. The aesthetic blends **modern editorial minimalism** with **grounded agrarian warmth**: generous breathing room, calm tonal layering, and a singular focus on voice-led actions rather than dense menus.

## Colors

The palette pairs deep **Olive Green** (`#33450D` and `#4A5D23`) for primary actions, active voice states, and agricultural growth indicators with warm **Natural Beige** surfaces (`#FBFAF1`, `#F5F4EB`, `#EFEEE6`) that reduce glare and feel approachable. **Deep Charcoal Black** (`#1B1C17`) anchors primary typography, high-contrast voice command docks, and key data callouts.

- **Primary (Olive Green):** Anchors primary buttons, active voice rings, and key navigation states.
- **Surfaces (Warm Beige):** Tonal cream and stone-beige layers separate cards and panels without heavy borders.
- **Ink & Contrast (Deep Black):** Provides crisp 4.5:1+ legibility on beige surfaces and anchors dark-surface voice modules.
- **Semantic Status:** Reserved strictly for crop alerts, rainfall warnings, and mandi price trends.

```yaml
colors:
  success: "#2B6638"
  on-success: "#FFFFFF"
  warning: "#9A5B13"
  on-warning: "#FFFFFF"
  ink-black: "#1B1C17"
  olive-accent: "#4A5D23"
  light:
    primary: "#33450D"
    on-primary: "#FFFFFF"
    primary-container: "#4A5D23"
    on-primary-container: "#FFFFFF"
    secondary: "#596246"
    on-secondary: "#FFFFFF"
    secondary-container: "#DDE7C3"
    on-secondary-container: "#171E08"
    tertiary: "#5A3059"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#744772"
    on-tertiary-container: "#FFFFFF"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#410002"
    background: "#FBFAF1"
    on-background: "#1B1C17"
    surface: "#FBFAF1"
    surface-dim: "#DBDAD2"
    surface-bright: "#FBFAF1"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F5F4EB"
    surface-container: "#EFEEE6"
    surface-container-high: "#E9E8E0"
    surface-container-highest: "#E4E3DA"
    on-surface: "#1B1C17"
    surface-variant: "#E2E4D4"
    on-surface-variant: "#45483C"
    outline: "#76786B"
    outline-variant: "#C6C8B8"
    inverse-surface: "#1B1C17"
    inverse-on-surface: "#F2F1E8"
    inverse-primary: "#B8CF88"
  dark:
    primary: "#B8CF88"
    on-primary: "#253600"
    primary-container: "#4A5D23"
    on-primary-container: "#FFFFFF"
    secondary: "#C1CAA9"
    on-secondary: "#2B331B"
    secondary-container: "#444C32"
    on-secondary-container: "#ECF5D1"
    tertiary: "#EDB5E7"
    on-tertiary: "#492149"
    tertiary-container: "#744772"
    on-tertiary-container: "#FFFFFF"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#13140F"
    on-background: "#E4E3DA"
    surface: "#13140F"
    surface-dim: "#13140F"
    surface-bright: "#393A34"
    surface-container-lowest: "#0D0F0A"
    surface-container-low: "#1B1C17"
    surface-container: "#1F201B"
    surface-container-high: "#292A25"
    surface-container-highest: "#343530"
    on-surface: "#E4E3DA"
    surface-variant: "#45483C"
    on-surface-variant: "#C6C8B8"
    outline: "#8F9284"
    outline-variant: "#45483C"
    inverse-surface: "#E4E3DA"
    inverse-on-surface: "#1B1C17"
    inverse-primary: "#52652A"
```

## Typography

Typography pairs **Instrument Sans** for crisp, confident headings and UI labels with **Alata** for warm, highly legible body copy and multilingual voice transcripts. **Source Code Pro** is used for tabular mandi prices, weather metrics, and timestamps.

```yaml
typography:
  display-lg:
    fontFamily: "Instrument Sans"
    fontSize: 44px
    fontWeight: 700
    lineHeight: 52px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Instrument Sans"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Instrument Sans"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 40px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Instrument Sans"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Instrument Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Alata"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Alata"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop layouts use a **12-column responsive grid** inside a comfortable `1280px` workspace shell with a persistent slim navigation rail and a spacious main canvas. An **8px base spacing scale** (with a `4px` micro-step) governs all padding, card gaps, and section rhythm. On smaller viewports (`< 768px`), multi-column bento grids collapse cleanly to a single column and the sidebar collapses into a compact header bar.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

Vaani uses **tonal layering** and **crisp low-contrast outlines** rather than heavy drop shadows. Primary page surfaces sit on warm beige (`surface`), cards step cleanly to `surface-container-lowest` (`#FFFFFF`) or `surface-container-low` (`#F5F4EB`) with a subtle `1px` `outline-variant` border, and the active voice command hub uses `inverse-surface` (`#1B1C17` deep black) to create unmistakable visual focus without clutter.

## Shapes

Corners are **approachable and organic** without feeling toy-like. Cards and panels use `16px` (`lg`) or `24px` (`xl`) radii, interactive buttons and prompt chips use `9999px` (`full`) pill shapes for effortless tap targets, and data inputs use `12px` (`md`) corners.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Motion is calm, responsive, and purposeful. Button and chip hover states respond within `120ms`, while voice waveform bars and contextual cards enter smoothly over `240ms` with gentle deceleration. All animations respect `prefers-reduced-motion` and animate only `transform`, `opacity`, and `color`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Warm, respectful, and plain-spoken—like a knowledgeable local advisor. Supports natural Hinglish / regional phrasing alongside clear English labels (e.g., *"Pyaaz Mandi Rate"*, *"Ask Vaani"*).
- **Capitalisation:** Sentence case for headings, prompts, and conversational responses; concise Title Case only for short navigation labels.
- **Button and action labels:** Action-oriented verb phrases (*"Start speaking"*, *"Compare nearby mandis"*, *"Open route"*).
- **Numbers and units:** Indian agricultural conventions with tabular numerals (`₹2,450 / quintal`, `14 km`, `42 mm rainfall`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
