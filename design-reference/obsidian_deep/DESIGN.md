---
name: Obsidian Deep
colors:
  surface: '#111318'
  surface-dim: '#111318'
  surface-bright: '#37393f'
  surface-container-lowest: '#0c0e13'
  surface-container-low: '#1a1b21'
  surface-container: '#1e1f25'
  surface-container-high: '#282a2f'
  surface-container-highest: '#33353a'
  on-surface: '#e2e2e9'
  on-surface-variant: '#c5c5d8'
  inverse-surface: '#e2e2e9'
  inverse-on-surface: '#2e3036'
  outline: '#8e8fa1'
  outline-variant: '#444655'
  surface-tint: '#bac3ff'
  primary: '#bac3ff'
  on-primary: '#001f90'
  primary-container: '#7287ff'
  on-primary-container: '#001a7f'
  inverse-primary: '#2d4ce2'
  secondary: '#c2c6d4'
  on-secondary: '#2b303b'
  secondary-container: '#444954'
  on-secondary-container: '#b4b8c6'
  tertiary: '#ffb68f'
  on-tertiary: '#542100'
  tertiary-container: '#e66f1e'
  on-tertiary-container: '#491c00'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#dee0ff'
  primary-fixed-dim: '#bac3ff'
  on-primary-fixed: '#00105b'
  on-primary-fixed-variant: '#002fc9'
  secondary-fixed: '#dee2f0'
  secondary-fixed-dim: '#c2c6d4'
  on-secondary-fixed: '#171c26'
  on-secondary-fixed-variant: '#424752'
  tertiary-fixed: '#ffdbca'
  tertiary-fixed-dim: '#ffb68f'
  on-tertiary-fixed: '#331200'
  on-tertiary-fixed-variant: '#773200'
  background: '#111318'
  on-background: '#e2e2e9'
  surface-variant: '#33353a'
typography:
  display:
    fontFamily: Hanken Grotesk
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Hanken Grotesk
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Hanken Grotesk
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  headline-md:
    fontFamily: Hanken Grotesk
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  body-lg:
    fontFamily: Hanken Grotesk
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Hanken Grotesk
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-sm:
    fontFamily: Hanken Grotesk
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: Hanken Grotesk
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Hanken Grotesk
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 14px
    letterSpacing: 0.04em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  base: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  xxl: 48px
  container-max: 1280px
  gutter: 24px
  margin-mobile: 16px
---

## Brand & Style
The design system targets high-end enterprise and SaaS environments where focus and clarity are paramount. The aesthetic is rooted in **Corporate Modernism** with a refined, dark-mode-first mentality. 

The brand personality is professional, authoritative, and sophisticated. It avoids "gamer" or "cyberpunk" tropes in favor of a luxurious, understated interface. The visual language relies on a structured hierarchy of surfaces rather than heavy shadows or decorative effects. The emotional response should be one of stability and high performance, achieved through generous whitespace, precise alignment, and a restrained color application.

## Colors
The color palette is architected to ensure deep contrast and visual comfort during extended use. 

- **Primary Brand Accent (#4F6BFF):** Used selectively for high-priority actions and state indicators. It provides a crisp "pop" against the dark backgrounds.
- **Surface Hierarchy:** Depth is created by lightening the background hex as elements move "closer" to the user. 
- **Typography Contrast:** Primary text is off-white to reduce eye strain (glare) while maintaining high legibility. Muted text is strictly reserved for non-essential metadata to maintain a clean information hierarchy.

## Typography
This design system utilizes **Hanken Grotesk** across all roles to achieve a sharp, contemporary, and technical feel. 

- **Headlines:** Use tighter letter spacing and heavier weights to anchor the page. 
- **Body Text:** Standardized at 16px for optimal readability in data-rich environments.
- **Labels:** Use uppercase sparingly with increased letter spacing for small-scale identification (e.g., table headers or overlines).
- **Scale:** Maintain a clear 1.25x or 1.5x scale between levels to ensure information density remains manageable.

## Layout & Spacing
The layout follows a strict **8px grid system** to ensure mathematical harmony across all components.

- **Grid Model:** A 12-column fluid grid for desktop (up to 1280px) and a single-column stack for mobile.
- **Sidebars:** Fixed at 280px to accommodate navigation without overwhelming the content area.
- **Margins:** Desktop views should maintain 24px of internal padding within cards and 48px of outer page margins. Mobile views reduce these to 16px to maximize screen real estate.

## Elevation & Depth
Depth is conveyed primarily through **Tonal Layers** and **Low-contrast Outlines**. 

In this dark theme, shadows are used sparingly—only for transient elements like dropdowns or modals. Instead, the hierarchy is defined by surface color:
1. **Level 0 (Background):** #0B0D12 (The canvas)
2. **Level 1 (Cards/Main Areas):** #151922 with a 1px solid border of #272D38.
3. **Level 2 (Popovers/Modals):** #1A1F29 with a subtle 8% white inner-glow on the top edge to simulate a light source.

Borders are essential in the dark mode to define boundaries where tonal differences are subtle. Use a consistent 1px weight for all structural borders.

## Shapes
The design system employs a **Soft** shape language. 

A corner radius of 4px (0.25rem) is the standard for most components (inputs, buttons, small tags). Larger containers like cards use 8px (0.5rem), and major layout blocks like the sidebar or main content containers use 12px (0.75rem). This creates a structured, architectural feel that is modern without being overly "friendly" or "bubbly."

## Components

### Buttons
- **Primary:** Background #4F6BFF, Text #F5F7FA, No border. Subtle brightness increase on hover.
- **Secondary:** Background transparent, Border 1px #272D38, Text #F5F7FA. Background #1A1F29 on hover.
- **Tertiary/Ghost:** No background or border, Text #A7AFBF. Text #F5F7FA on hover.

### Input Fields
- **Default:** Background #10131A, Border 1px #272D38, Text #F5F7FA.
- **Focus:** Border color changes to #4F6BFF with a 2px outer glow (ring) of #4F6BFF at 20% opacity.
- **Placeholder:** Text color #737C8C.

### Cards
- **Container:** Background #151922, Border 1px #272D38.
- **Header:** Bottom border 1px #272D38, using `label-md` for titles.

### Navigation
- **Active State:** Background #1A1F29, Left-accent border 3px #4F6BFF, Text #F5F7FA.
- **Inactive State:** Text #A7AFBF, transitions to #F5F7FA on hover.

### Selection Controls
- **Checkboxes/Radios:** When selected, background is #4F6BFF. When unselected, background #10131A with border #272D38.