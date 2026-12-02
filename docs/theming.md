# Theming contract

`@keenmate/svelte-treeview` ships with a clean light/dark default theme and exposes its full styling surface through CSS custom properties. There are two layers you'll touch most often:

1. **`--base-*` design tokens** — shared with every `@keenmate/*` component. Setting these on any ancestor of the tree (or on `:root`) themes the whole `@keenmate/*` suite consistently.
2. **`--stv-*` component variables** — the tree's own knobs. Override these to change something specific to the tree without affecting other components.

## Where variables live

All `--stv-*` declarations are scoped to **`.stv__container`** (the tree's root element), not `:root`. This mirrors web-multiselect's `:host`-scoped pattern: `var()` substitution happens AT the tree's own element, so an ancestor that sets a `--base-*` token actually re-tints the tree. A wrapper around the tree that sets `--base-primary-color: red` re-tints **that** tree (multiple trees on the same page can be themed independently via wrapper-scoped `--base-*` overrides).

Setting `--stv-*` directly on a wrapper does NOT cascade (because `.stv__container` has its own direct rule for every `--stv-*` token). To theme a subtree, prefer `--base-*` on the wrapper, or write `.wrapper .stv__container { --stv-* }`.

## Quick examples

```css
/* Override --base-* tokens to re-tint every @keenmate/* component on the page */
:root {
  --base-primary-color: #6366f1;
  --base-font-family: 'Inter', system-ui, sans-serif;
  --base-border-radius-sm: 0.4;  /* unitless multiplier (× --stv-rem) */
}

/* Override a single --stv-* token to change only this component */
.stv__container {
  --stv-accent-color: #0d6efd;
  --stv-indent-size: calc(1.2 * var(--stv-rem));
}

/* Scale everything 20% larger */
.my-bigger-tree .stv__container {
  --stv-rem: 12px;
}
```

**Note**: all dimensions are `calc(N × var(--stv-rem))`. Set `--stv-rem` once (default `10px`) to scale every size proportionally, or set it to `1rem` to make the component follow document font-size.

For the full variable inventory, see [`component-variables.manifest.json`](../component-variables.manifest.json) at the package root, or browse [`/examples/theming`](https://svelte-treeview.keenmate.dev/examples/theming) for a live demo.

## Common `--stv-*` tokens

```css
.stv__container {
  --stv-rem: 10px;                              /* Base sizing unit — scale all dimensions */
  --stv-indent-size: calc(var(--base-tree-indent, 1.6) * var(--stv-rem));  /* Indent per nesting level (16px) */
  --stv-accent-color: #0d6efd;                       /* Tints (multi-select, dragover) derived
                                                       automatically via color-mix() */
  --stv-success-color: #198754;
  --stv-danger-color: #dc3545;
  --stv-elevated-bg: #f8f9fa;
  --stv-border-color: #dee2e6;
  --stv-text-color-1: #212529;
}
```

## Same tokens as web-treeview

`--stv-<name>` and web-treeview's `--wtv-<name>` are ONE token list — only the prefix differs
(see `docs/parity.md` → CSS custom properties). Every token
chains to the `--base-*` contract the same way; `npm run check:contract` checks the fallbacks and
`e2e/contract-parity.spec.ts` checks that the tree looks the same with and without the contract.

## Motion

Only the contract's four speeds and its easings. `motion` (prop, `data-motion` section, page-wide
`window.components.motion`) is the one switch — there is no per-animation on/off prop; one animation is
turned off by its own duration token (`--stv-row-animation-duration: 0s` = rows appear at once):

| Variable | Default |
|---|---|
| `--stv-transition-fast` / `-normal` / `-medium` / `-slow` | `var(--base-duration-*, 0.1s / 0.15s / 0.25s / 0.3s)` |
| `--stv-ease-standard` / `-out` / `-in` | `var(--base-ease-*)` |
| `--stv-scroll-behavior` | `var(--base-scroll-behavior, smooth)` (`auto` under reduced motion) — `scrollToPath` when no `behavior` is passed; keyboard moves always scroll instantly |
| `--stv-row-animation-duration` | `var(--stv-transition-normal)` — rows an expand reveals / a collapse hides; `0s` turns off just them (keep it on a speed token, or `motion` stops reaching it) |
| `--stv-row-animation-distance` | `calc(-0.6 * var(--stv-rem))` — the slide they enter from; `0` = a plain fade |
| `--stv-loader-duration` | `var(--base-loader-duration, 0.8s)` — one turn of the loader (a loop period, not on the duration scale; the contract slows it to 1.5s under reduced motion) |

```css
/* motion off — this tree */
.stv__container { --stv-transition-fast: 0s; --stv-transition-normal: 0s; --stv-transition-medium: 0s; --stv-transition-slow: 0s; }
/* motion off — page-wide, every Keenmate component */
:root { --base-duration-fast: 0s; --base-duration-normal: 0s; --base-duration-medium: 0s; --base-duration-slow: 0s; }
```

`prefers-reduced-motion: reduce` sets the four `--stv-transition-*` to `0s` (the contract does the
same for `--base-duration-*`); the loader keeps turning, slower — it shows state. Disabled dimming:
`--stv-disabled-opacity` (→ `--base-disabled-opacity`, 0.65).

## Loader

The `isLoading` overlay and the per-node lazy-load toggle draw the Keenmate shared loader (the
base-css-variables "Loader" contract — the same look as every web component). One place changes it
page-wide: `--base-loader-*`.

| Variable | Default |
|---|---|
| `--stv-loader-icon` | `var(--base-loader-icon, <arc>)` — the shape, a single-colour mask |
| `--stv-loader-rotate` | `var(--base-loader-rotate, 1turn)` — `0` = the SVG animates itself |
| `--stv-loader-duration` | `var(--base-loader-duration, 0.8s)` |
| `--stv-loader-size` | `var(--base-loader-size, 1.25em)` |
| `--stv-loader-overlay-size` | `calc(var(--stv-loader-size) * 2)` — the `isLoading` overlay |
| `--stv-loader-inline-size` | `calc(var(--stv-loader-size) * 0.75)` — the toggle of a lazy-loading node |
| `--stv-loader-color` | `var(--stv-accent-color)` |

Overlay content, highest first: the `loadingPlaceholder` snippet → the page-wide
`window.components.renderLoadingCallback` (the hook the web components use — optional; ctx `{ component:
'svelte-treeview', context: 'overlay', containerElement, element, label }`, may return a cleanup)
→ the default `.stv__loader`. The overlay always has `role="status"` + `aria-label` = `labels.loading`.

## Cascade-layer contract

`main.css` declares:

```css
@layer variables, component, overrides;
```

and imports each partial into the matching layer (`variables.css` into `variables`; `base.css`, `controls.css`, feature files into `component`; `dark-mode.css` into `overrides`). The consumer override contract:

- Any **unlayered** consumer rule beats every rule in the library — no `!important` needed.
- Any `:root` `--base-*` or `--stv-*` declaration beats the variables layer.

### ⚠️ The unlayered-reset footgun

If your app ships an **unlayered universal CSS reset** (`* { padding: 0 }` from normalize / Bootstrap / Tailwind preflight / etc.), that reset is unlayered and therefore beats every library rule — including the tree's defaults. Wrap such resets in a low-priority `@layer reset`:

```css
@layer reset {
  /* your reset rules here */
}
```

or the tree's defaults won't apply.

## Dark mode

Same model as every Keenmate web component (core theme context, SPEC §12.10 — vendored in
`src/lib/vendor/core/environment/theme.ts`). Highest first:

1. **Per-instance `theme` prop** — `'dark' | 'light'`, forwarded to `.stv__container` as `data-theme`. Beats everything.
2. **Theme context** — detected in JS once per page and mirrored onto `.stv__container` as `data-context-theme`:
   - the page setting `window.components.theme = 'dark' | 'light'` forces every Keenmate component on the page (`'auto'` resumes detection);
   - else the tree's **`themeSource`**: `'closest'` (the nearest ancestor carrying a signal, re-resolved when one changes),
     a CSS selector (nearest matching ancestor, else first match), or an `Element`;
   - else the **page**: `data-theme` / `data-bs-theme` / `.dark` / `.light` on `<html>`, then `<body>`.
3. **No signal** — the inherited `color-scheme` applies (page `color-scheme: dark`, or the OS preference when the page
   declares `html { color-scheme: light dark }`), resolved through `light-dark()` in `variables.css`.

A theme signal on a wrapper `<div>` is **not** read by default — only the page's. Opt in per tree:

```svelte
<!-- One dark tree on an otherwise-light page -->
<Tree theme="dark" nodes={data} idMember="path" pathMember="path" />

<!-- Follow the nearest section that carries a signal -->
<section data-bs-theme="dark">
  <Tree themeSource="closest" nodes={data} idMember="path" pathMember="path" />
</section>
```

`getThemeContext`, `observeThemeContext` and the `ThemeSource` / `ColorScheme` / `ThemeMode`
types are exported (the force is the page setting `window.components.theme`, core 1.0.0 — `setThemeMode()` / `getThemeMode()` are gone). The detection state lives on `globalThis` (a `Symbol.for` key), so it's shared with the web-* components
on the same page.

The implementation uses **Strategy B**: every visible color in `variables.css` uses `light-dark(<light>, <dark>)` for its
fallback, and `dark-mode.css` only flips `color-scheme` on `.stv__container[data-context-theme]` / `[data-theme]`. Consumer
`--base-*` overrides survive (a Strategy-A literal like `#1a1a1a` would silently replace a consumer's themed value). There are
no ancestor selectors (`[data-theme="dark"] .stv__container`): at equal specificity the later rule won regardless of which
ancestor was nearer, so a light page signal beat a dark section around the tree.

## CSS classes (BEM)

The tree emits BEM-style classes (`stv__<element>` / `stv__<element>--<modifier>`):

- `.stv__container` — tree root; carries `--stv-*` declarations, `data-theme` (per-instance) and `data-context-theme` (detected)
- `.stv__tree` — main tree container
- `.stv__node` — individual node container
- `.stv__node-content` — node content area
- `.stv__toggle-icon` — expand/collapse icons
- `.km-menu` — context menu (core `openMenu()`; theme via `--stv-context-menu-*` / page-wide `--km-menu-*`)

### Pre-built selected node styles

| Class | Description | Visual effect |
|-------|-------------|---------------|
| `stv__selected--bold` | Bold text with primary color | **Bold text** in theme primary color |
| `stv__selected--border` | Border and background highlight | Solid border with light background |
| `stv__selected--brackets` | Decorative brackets around text | > **Node Text** < |

### Drag-over node classes

| Class | Description | Visual effect |
|-------|-------------|---------------|
| `stv__dragover--highlight` | Dashed border with success color background | Dashed border with subtle background |
| `stv__dragover--glow` | Glow effect | Glowing shadow effect with primary color theme |

```svelte
<Tree
  nodes={data}
  idMember="path"
  pathMember="path"
  checkedNodeClass="stv__selected--bold"
  dragOverNodeClass="stv__dragover--highlight"
/>
```

### Disclosure glyph (`iconSet`)

Pick the expand/collapse glyph with one knob — `iconSet` (`'chevron'` (default) ·
`'triangle'` · `'plus-minus'` · `'arrow'`). It re-points the single
`--stv-icon-expand` / `--stv-icon-collapse` variable set (via `data-icon-set` on
`.stv__container`); it is **not** a switch between separate CSS classes.

```svelte
<Tree nodes={data} idMember="path" pathMember="path" iconSet="plus-minus" />
```

Each set chains its glyph to a shared `--base-icon-*` token
(`chevron` → `--base-icon-chevron`, `triangle` → `--base-icon-caret-down`,
`plus-minus` → `--base-icon-expand`/`--base-icon-collapse`), so overriding one base
token reskins the disclosure glyph across every Keenmate component at once:

```css
.my-app { --base-icon-chevron: url("data:image/svg+xml;utf8,<svg …>"); }
```

`toggleIconMode` (`'rotate'` (default) | `'swap'`) controls whether the glyph
rotates or swaps to the collapse glyph on expand. `plus-minus` always swaps.

> `expandIconClass` / `collapseIconClass` were removed in 5.0.0-rc16 — `iconSet` +
> `toggleIconMode` (and the `--stv-icon-*` variables for a custom glyph) cover them.

### Hiding the chevrons

Set the toggle column to zero to hide the chevrons (navigation-style trees, or a
`nodeTemplate` that draws its own). Labels stay aligned; a row click and the keyboard
(Enter toggles, → opens and moves to the first child) still expand. With
`clickBehavior="select"` a click only selects, so expanding is left to a double-click or the
keyboard — pair it with the default `'expand-and-focus'` (or `'expand'`). Same in web-treeview
(`--wtv-toggle-icon-width: 0`).

```css
.nav-tree .stv__container { --stv-toggle-icon-width: 0; }
```

## See also

- [Live theming demo](https://svelte-treeview.keenmate.dev/examples/theming)
- [`component-variables.manifest.json`](../component-variables.manifest.json) — the full --stv-* inventory machine-readable
- [`/examples/theming`](../src/routes/(showcase)/examples/theming/) — dark-mode signals, wrapper `--base-*` brand themes, a live `--stv-*` editor, toggle glyphs, selection classes, the variable reference
