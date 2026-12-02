<script lang="ts">
	import Tree from '$lib/components/Tree.svelte';
	import { onMount, tick } from 'svelte';
	import { observeThemeContext, type ColorScheme } from '$lib/index.js';
	import RenderModeSwitch from '../RenderModeSwitch.svelte';
	import { getTreeProps } from '../render-mode.svelte.js';

	type FileItem = { id: number; path: string; name: string };

	// The same 15 rows as web-treeview's theming page.
	const sampleData: FileItem[] = [
		{ id: 1, path: '1', name: 'Project' },
		{ id: 2, path: '1.1', name: 'Source' },
		{ id: 3, path: '1.1.1', name: 'Components' },
		{ id: 4, path: '1.1.1.1', name: 'Header.tsx' },
		{ id: 5, path: '1.1.1.2', name: 'Footer.tsx' },
		{ id: 6, path: '1.1.2', name: 'Pages' },
		{ id: 7, path: '1.1.2.1', name: 'Home.tsx' },
		{ id: 8, path: '1.1.2.2', name: 'About.tsx' },
		{ id: 9, path: '1.2', name: 'Assets' },
		{ id: 10, path: '1.2.1', name: 'styles.css' },
		{ id: 11, path: '1.2.2', name: 'logo.svg' },
		{ id: 12, path: '2', name: 'Config' },
		{ id: 13, path: '2.1', name: 'tsconfig.json' },
		{ id: 14, path: '2.2', name: 'vite.config.ts' },
		{ id: 15, path: '3', name: 'README.md' }
	];

	// ---- Brand themes (TH01 · TH02 · TH10) ------------------------------------
	// One set of classes (`.theme-wrapper.brand-*`, in the page styles) — each sets --base-*
	// tokens on the wrapper, which re-tint the tree inside it.
	type BrandTheme = 'default' | 'material' | 'neon' | 'sharp' | 'soft' | 'forest' | 'glass' | 'corporate';
	const brands: { key: BrandTheme; label: string; note: string }[] = [
		{ key: 'default', label: 'Default', note: 'no overrides' },
		{ key: 'material', label: 'Material', note: 'calm blue, soft shadows, pre-oriented caret' },
		{ key: 'neon', label: 'Neon', note: 'dark, magenta + cyan glow, double-chevron' },
		{ key: 'sharp', label: 'Sharp', note: 'high-contrast, brutalist, square-chevron' },
		{ key: 'soft', label: 'Soft', note: 'peach + pink, very rounded, circle-chevron' },
		{ key: 'forest', label: 'Forest', note: 'earth tones, cream ↔ deep forest' },
		{ key: 'glass', label: 'Glass', note: 'translucent, blurred' },
		{ key: 'corporate', label: 'Corporate', note: 'quiet greys, red accent, near-square corners' }
	];

	// ---- TH01 · Dark Mode Playground ------------------------------------------
	type PageScheme = 'normal' | 'light dark' | 'dark' | 'light';
	type AncestorSignal = 'none' | 'data-theme-dark' | 'data-bs-theme-dark' | 'dark-class' | 'data-theme-light';
	type InstanceTheme = 'none' | 'dark' | 'light';

	let pageScheme = $state<PageScheme>('normal');
	let ancestorSignal = $state<AncestorSignal>('none');
	let instanceTheme = $state<InstanceTheme>('none');
	let brandTheme = $state<BrandTheme>('default');
	// Pre-selected so the accent tint is visible at rest.
	let playgroundSelected = $state<Set<string>>(new Set(['1.1']));

	// Radio 1 writes color-scheme on the demo SCOPE (.th-scheme-scope, a stand-in for
	// <html>) — never on <html> itself, which the header's light / dark switch owns.
	const scopeColorScheme = $derived(pageScheme === 'normal' ? undefined : pageScheme);
	const wrapperClass = $derived(ancestorSignal === 'dark-class' ? 'dark' : '');
	const wrapperDataTheme = $derived(
		ancestorSignal === 'data-theme-dark' ? 'dark' : ancestorSignal === 'data-theme-light' ? 'light' : undefined
	);
	const wrapperBsTheme = $derived(ancestorSignal === 'data-bs-theme-dark' ? 'dark' : undefined);
	const treeTheme = $derived<'dark' | 'light' | undefined>(instanceTheme === 'none' ? undefined : instanceTheme);

	// The PAGE theme signal (the header switch writes html[data-theme]), read through the same
	// core theme context the tree uses — for the "winning signal" line.
	let pageSignal = $state<ColorScheme | null>(null);

	const winningSignal = $derived.by(() => {
		if (instanceTheme !== 'none') return `Per-instance: <code>&lt;Tree theme="${instanceTheme}"&gt;</code>`;
		if (ancestorSignal === 'dark-class') return 'Ancestor class: <code>.dark</code> (Tailwind)';
		if (ancestorSignal === 'data-theme-dark') return 'Ancestor attribute: <code>[data-theme="dark"]</code>';
		if (ancestorSignal === 'data-theme-light') return 'Ancestor attribute: <code>[data-theme="light"]</code>';
		if (ancestorSignal === 'data-bs-theme-dark') return 'Ancestor attribute: <code>[data-bs-theme="dark"]</code> (Bootstrap)';
		if (pageSignal) return `Page signal: <code>&lt;html data-theme="${pageSignal}"&gt;</code> (the header switch — set it to ◐ auto to reach the color-scheme layer)`;
		if (pageScheme === 'dark') return 'Scope <code>color-scheme: dark</code> — light-dark() resolves to the dark branch';
		if (pageScheme === 'light') return 'Scope <code>color-scheme: light</code>';
		if (pageScheme === 'light dark') return 'Scope <code>color-scheme: light dark</code> — follows the OS preference';
		return "No signal — inherits the page's own color-scheme";
	});

	// ---- TH02 · Theme Gallery -------------------------------------------------
	const gallery: { brand: BrandTheme; theme?: 'dark'; title: string; note: string }[] = [
		{ brand: 'default', title: 'Default', note: 'No overrides — follows the page theme, light or dark.' },
		{ brand: 'default', theme: 'dark', title: 'Dark', note: '<code>theme="dark"</code> — no CSS at all: every color is a <code>light-dark()</code> pair.' },
		{ brand: 'material', title: 'Material', note: 'Calm blue, soft shadows · a pre-oriented down-caret with a <code>--stv-icon-rotate-*</code> re-map.' },
		{ brand: 'neon', title: 'Neon', note: 'Magenta + cyan on purple-black · double-chevron via <code>--base-icon-chevron</code>.' },
		{ brand: 'sharp', title: 'Sharp', note: 'Brutalist: square corners, thick borders · filled square-chevron.' },
		{ brand: 'soft', title: 'Soft', note: 'Peach + pink, very rounded · circle-chevron.' },
		{ brand: 'forest', title: 'Forest', note: 'Earth tones: warm cream ↔ deep forest.' },
		{ brand: 'glass', title: 'Glass', note: 'Translucent with a backdrop blur.' },
		{ brand: 'corporate', title: 'Corporate', note: 'Quiet greys, a red accent, near-square corners.' }
	];

	// ---- TH03 · Live Theme Editor ---------------------------------------------
	type EditorKey = 'accent' | 'text' | 'text3' | 'hover' | 'selected';
	const editorVars: { key: EditorKey; label: string; cssVar: string }[] = [
		{ key: 'accent', label: 'Accent color', cssVar: '--stv-accent-color' },
		{ key: 'text', label: 'Text color', cssVar: '--stv-text-color-1' },
		{ key: 'text3', label: 'Secondary text (toggle glyph)', cssVar: '--stv-text-color-3' },
		{ key: 'hover', label: 'Hover background', cssVar: '--stv-node-bg-hover' },
		{ key: 'selected', label: 'Selected background', cssVar: '--stv-selected-bg' }
	];
	const blankColors = (): Record<EditorKey, string> => ({ accent: '', text: '', text3: '', hover: '', selected: '' });

	let editorFrame = $state<HTMLElement>();
	let editorDefaults = $state(blankColors());
	let editorValues = $state(blankColors());
	let fadeMs = $state(0);
	let editorSelected = $state<Set<string>>(new Set(['1.1']));
	let editorChecked = $state<Set<string>>(new Set(['1.2']));

	const editorContainer = () => editorFrame?.querySelector<HTMLElement>('.stv__container') ?? null;

	// The pickers start from what the tree really paints: a probe inside the tree's container
	// resolves the variable, a 1×1 canvas flattens it (color-mix, oklch, a translucent overlay)
	// onto the tree's background into the #rrggbb an <input type="color"> takes.
	function resolveColor(container: HTMLElement, cssVar: string): string {
		const probe = document.createElement('span');
		probe.style.cssText = `position:absolute;visibility:hidden;color:var(${cssVar});background-color:var(--stv-main-bg)`;
		container.appendChild(probe);
		const { color, backgroundColor } = getComputedStyle(probe);
		probe.remove();
		const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
		for (const fill of ['#ffffff', backgroundColor, color]) {
			ctx.fillStyle = fill;
			ctx.fillRect(0, 0, 1, 1);
		}
		const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
		return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
	}

	const changedVars = $derived(editorVars.filter((v) => editorValues[v.key] && editorValues[v.key] !== editorDefaults[v.key]));

	function readEditorDefaults() {
		const container = editorContainer();
		if (!container) return;
		const read = blankColors();
		for (const v of editorVars) read[v.key] = resolveColor(container, v.cssVar);
		editorDefaults = read;
		editorValues = { ...read };
	}

	function resetEditor() {
		fadeMs = 0;
		editorValues = { ...editorDefaults };
		// the overrides come off in the $effect; read the defaults once they have
		tick().then(readEditorDefaults);
	}

	// Inline on the tree's own .stv__container — it declares every --stv-* itself, so a value
	// set on a wrapper would never reach it.
	$effect(() => {
		const container = editorContainer();
		if (!container) return;
		for (const v of editorVars) {
			const value = editorValues[v.key];
			if (value && value !== editorDefaults[v.key]) container.style.setProperty(v.cssVar, value);
			else container.style.removeProperty(v.cssVar);
		}
		if (fadeMs > 0) container.style.setProperty('--stv-node-transition', `background-color ${fadeMs}ms var(--stv-ease-standard)`);
		else container.style.removeProperty('--stv-node-transition');
	});

	const editorCss = $derived.by(() => {
		const lines = changedVars.map((v) => `  ${v.cssVar}: ${editorValues[v.key]};`);
		if (fadeMs > 0) lines.push(`  --stv-node-transition: background-color ${fadeMs}ms var(--stv-ease-standard);`);
		return lines.length ? `.my-tree .stv__container {\n${lines.join('\n')}\n}` : '/* no overrides — the library defaults */';
	});

	// ---- TH04 · Toggle icons ---------------------------------------------------
	type IconSetKey = 'chevron' | 'triangle' | 'plus-minus' | 'arrow';
	const iconSetOptions: { key: IconSetKey; label: string; note: string }[] = [
		{ key: 'chevron', label: 'Chevron', note: '→ --base-icon-chevron · rotates' },
		{ key: 'triangle', label: 'Filled caret', note: '→ --base-icon-caret-down · rotates' },
		{ key: 'plus-minus', label: 'Plus / Minus', note: '→ --base-icon-expand/-collapse · swaps' },
		{ key: 'arrow', label: 'Arrows', note: 'Lucide arrow · rotates' }
	];
	let iconSet = $state<IconSetKey>('chevron');
	let toggleIconMode = $state<'rotate' | 'swap'>('rotate');
	// --base-icon-chevron on an ancestor flows into --stv-icon-expand: the same override a theme
	// applies to every Keenmate component at once (only the chevron set reads it).
	let brandChevron = $state(false);
	const brandChevronUrl =
		"url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='black'><path d='M8 5l11 7-11 7z'/></svg>\")";
	const toggleDemoStyle = $derived(brandChevron ? `--base-icon-chevron: ${brandChevronUrl}` : '');

	// ---- TH06 · Selection & drag-over classes ----------------------------------
	const selectedClassOptions = [
		{ value: '', note: 'none — the built-in tint (--stv-selected-bg)' },
		{ value: 'stv__node-content--selected-bold', note: 'bold text in the accent color' },
		{ value: 'stv__node-content--selected-border', note: 'tint + a hairline ring' },
		{ value: 'stv__node-content--selected-brackets', note: '❯ brackets ❮ around the label' },
		{ value: 'stv__node-content--selected-fill', note: 'Explorer-style strong fill' },
		{ value: 'stv__node-content--selected-glow', note: 'tint + a soft accent glow' }
	];
	const dragOverClassOptions = [
		{ value: '', note: 'none — only the drop indicator' },
		{ value: 'stv__node-content--dragover-highlight', note: 'dashed border + success tint' },
		{ value: 'stv__node-content--dragover-glow', note: 'success tint + glow' }
	];
	let selectedClass = $state('stv__node-content--selected-glow');
	let dragOverClass = $state('stv__node-content--dragover-highlight');
	let classesSelected = $state<Set<string>>(new Set(['1.1', '1.2']));

	// ---- TH09 · Pure Admin token sets ------------------------------------------
	type PaTheme = '' | 'tc-theme-dracula' | 'tc-theme-corporate';
	let paPlayground = $state<PaTheme>('tc-theme-corporate');

	// ---- TH10 · Dynamic Theme Switching ----------------------------------------
	let dynamicBrand = $state<BrandTheme>('default');
	const dynamicModes = ['inherit', 'light', 'dark'] as const;
	let dynamicMode = $state<(typeof dynamicModes)[number]>('inherit');
	const dynamicTreeTheme = $derived<'dark' | 'light' | undefined>(dynamicMode === 'inherit' ? undefined : dynamicMode);
	let dynamicSelected = $state<Set<string>>(new Set(['1.1']));

	onMount(() => {
		readEditorDefaults();
		return observeThemeContext(document.documentElement, undefined, (scheme) => {
			pageSignal = scheme;
			// the page flipped light ↔ dark: untouched pickers follow the new defaults
			if (!changedVars.length) requestAnimationFrame(readEditorDefaults);
		});
	});
</script>

<svelte:head>
	<title>Theming - Svelte Treeview</title>
</svelte:head>

<header class="example-header">
	<a href="/" class="back-link">&larr; Back to Examples</a>
	<h1>Theming</h1>
	<p class="subtitle">
		Dark mode signals, theme presets, a live editor, toggle glyphs, selection classes and the full
		CSS variable reference
	</p>
	<RenderModeSwitch />
</header>

<!-- TH01 · Dark Mode Playground -->
<div class="card">
	<h2>TH01 · Dark Mode Playground</h2>
	<p class="description">
		Toggle each signal independently and watch the tree react. The "winning signal" line shows which
		input wins, highest first: the per-instance <code>theme</code> prop → the theme context (the
		nearest ancestor signal, read here via <code>themeSource="closest"</code>, else the page's own
		<code>&lt;html data-theme&gt;</code> — the header switch) → the inherited
		<code>color-scheme</code> → the OS preference. It's the same Keenmate core detection every web-*
		component uses (<code>window.components.theme</code> forces it page-wide). The OS
		<code>prefers-color-scheme</code> can't be set from JavaScript — flip it in your OS or the dev
		tools. The demo lives in its own scope, so these controls never touch the header switch.
	</p>

	<div class="playground-controls card-grid" style="--grid-min: 260px; --grid-gap: 1rem">
		<fieldset class="check-list">
			<legend>1. <code>color-scheme</code> on the demo scope (stands in for <code>&lt;html&gt;</code>; reached only with the header switch on ◐ auto)</legend>
			<label><input type="radio" name="th01-scheme" bind:group={pageScheme} value="normal" /> none</label>
			<label><input type="radio" name="th01-scheme" bind:group={pageScheme} value="light dark" /> <code>light dark</code> (OS-aware)</label>
			<label><input type="radio" name="th01-scheme" bind:group={pageScheme} value="dark" /> <code>dark</code> (force)</label>
			<label><input type="radio" name="th01-scheme" bind:group={pageScheme} value="light" /> <code>light</code> (force)</label>
		</fieldset>

		<fieldset class="check-list">
			<legend>2. Ancestor theme class / attribute (on the wrapper; read via <code>themeSource="closest"</code>)</legend>
			<label><input type="radio" name="th01-ancestor" bind:group={ancestorSignal} value="none" /> none</label>
			<label><input type="radio" name="th01-ancestor" bind:group={ancestorSignal} value="data-theme-dark" /> <code>[data-theme="dark"]</code></label>
			<label><input type="radio" name="th01-ancestor" bind:group={ancestorSignal} value="data-bs-theme-dark" /> <code>[data-bs-theme="dark"]</code></label>
			<label><input type="radio" name="th01-ancestor" bind:group={ancestorSignal} value="dark-class" /> <code>.dark</code> (Tailwind)</label>
			<label><input type="radio" name="th01-ancestor" bind:group={ancestorSignal} value="data-theme-light" /> <code>[data-theme="light"]</code> (force light)</label>
		</fieldset>

		<fieldset class="check-list">
			<legend>3. Per-instance <code>theme</code> prop (highest precedence)</legend>
			<label><input type="radio" name="th01-instance" bind:group={instanceTheme} value="none" /> inherit</label>
			<label><input type="radio" name="th01-instance" bind:group={instanceTheme} value="dark" /> <code>theme="dark"</code></label>
			<label><input type="radio" name="th01-instance" bind:group={instanceTheme} value="light" /> <code>theme="light"</code></label>
		</fieldset>

		<fieldset class="check-list">
			<legend>4. Brand theme — <code>--base-*</code> tokens on the wrapper</legend>
			{#each brands as b (b.key)}
				<label><input type="radio" name="th01-brand" bind:group={brandTheme} value={b.key} /> {b.label} <small class="muted">{b.note}</small></label>
			{/each}
		</fieldset>
	</div>

	<p class="note" data-testid="th01-winner"><strong>Winning signal:</strong> {@html winningSignal}</p>

	<div class="th-scheme-scope" style:color-scheme={scopeColorScheme}>
		<div
			class={['theme-wrapper', wrapperClass, `brand-${brandTheme}`]}
			data-theme={wrapperDataTheme}
			data-bs-theme={wrapperBsTheme}
		>
			<div class="tree-container theme-tree">
				<Tree
					nodes={sampleData}
					displayValueMember="name"
					expandLevel={2}
					themeSource="closest"
					theme={treeTheme}
					selectionMode="multiple"
					bind:selectedPaths={playgroundSelected}
					{...getTreeProps()}
				/>
			</div>
		</div>
	</div>

	<p class="muted">
		Tip: set <code>theme="light"</code> with an ancestor signal on dark — the per-instance prop wins
		and the tree stays light.
	</p>
</div>

<!-- TH02 · Theme Gallery -->
<div class="card">
	<h2>TH02 · Theme Gallery</h2>
	<p class="description">
		The same tree under each brand theme. Every theme is a <code>.theme-wrapper.brand-*</code> class
		that sets <code>--base-*</code> tokens on a wrapper (plus its own frame) — the tree itself gets no
		CSS. The light / dark pairs are <code>light-dark()</code>, so flip the header switch to see each
		theme's other half (Neon and Glass are dark by nature).
	</p>

	<div class="card-grid" style="--grid-min: 280px; --grid-gap: 1rem">
		{#each gallery as g (g.title)}
			<div class={['theme-wrapper', `brand-${g.brand}`]}>
				<h3>{g.title}</h3>
				<p class="theme-note">{@html g.note}</p>
				<div class="tree-container theme-tree">
					<Tree
						nodes={sampleData}
						displayValueMember="name"
						expandLevel={2}
						theme={g.theme}
						selectionMode="multiple"
						selectedPaths={new Set(['1.1'])}
						{...getTreeProps()}
					/>
				</div>
			</div>
		{/each}
	</div>
</div>

<!-- TH03 · Live Theme Editor -->
<div class="card">
	<h2>TH03 · Live Theme Editor</h2>
	<p class="description">
		Adjust <code>--stv-*</code> variables live. The pickers start from what the tree actually paints
		(a resolved, flattened color), so they follow the page's light / dark switch until you change one.
		The overrides go inline on the tree's <code>.stv__container</code> — the element that declares
		every <code>--stv-*</code>.
	</p>

	<div class="grid-2">
		<div>
			<div class="editor-rows">
				{#each editorVars as v (v.key)}
					<label class="editor-row">
						<input type="color" bind:value={editorValues[v.key]} data-testid="th03-{v.key}" />
						<span>{v.label} <code>{v.cssVar}</code></span>
					</label>
				{/each}
				<label class="editor-row">
					<input type="range" min="0" max="500" step="10" bind:value={fadeMs} class="w-sm" data-testid="th03-fade" />
					<span>Hover fade <strong>{fadeMs ? `${fadeMs}ms` : 'none (default)'}</strong> <code>--stv-node-transition</code></span>
				</label>
			</div>
			<button type="button" class="btn-outline mt-1" onclick={resetEditor} data-testid="th03-reset">Reset to defaults</button>
		</div>
		<div class="tree-container" bind:this={editorFrame}>
			<Tree
				nodes={sampleData}
				displayValueMember="name"
				expandLevel={2}
				isCheckboxesShown={true}
				selectionMode="multiple"
				bind:selectedPaths={editorSelected}
				bind:checkedPaths={editorChecked}
				{...getTreeProps()}
			/>
		</div>
	</div>

	<div class="code-block" data-language="css">
		<pre>{`${editorCss}`}</pre>
	</div>
</div>

<!-- TH04 · Toggle Icons -->
<div class="card">
	<h2>TH04 · Toggle Icons</h2>
	<p class="description">
		Pick the disclosure glyph with ONE knob — <code>iconSet</code> (<code>'chevron'</code> ·
		<code>'triangle'</code> · <code>'plus-minus'</code> · <code>'arrow'</code>) — plus
		<code>toggleIconMode</code> (<code>'rotate'</code> or <code>'swap'</code>). <code>iconSet</code>
		re-points the single <code>--stv-icon-*</code> variable set (via <code>data-icon-set</code> on
		<code>.stv__container</code>); it does not switch between separate CSS classes.
	</p>

	<div class="grid" style="--grid-min: 260px; --grid-gap: 1.5rem">
		<div>
			<fieldset class="check-list">
				<legend>iconSet</legend>
				{#each iconSetOptions as opt (opt.key)}
					<label>
						<input type="radio" name="th04-icon-set" bind:group={iconSet} value={opt.key} />
						<span><code>{opt.key}</code> — {opt.label} <small class="muted">{opt.note}</small></span>
					</label>
				{/each}
			</fieldset>

			<fieldset class="check-list">
				<legend>toggleIconMode</legend>
				<label>
					<input type="radio" name="th04-toggle-mode" bind:group={toggleIconMode} value="rotate" />
					<span><code>rotate</code> — rotate the glyph on expand</span>
				</label>
				<label>
					<input type="radio" name="th04-toggle-mode" bind:group={toggleIconMode} value="swap" />
					<span><code>swap</code> — swap to the collapse glyph on expand</span>
				</label>
			</fieldset>

			<fieldset class="check-list">
				<legend>Theme reskin</legend>
				<label>
					<input type="checkbox" bind:checked={brandChevron} />
					<span>Override <code>--base-icon-chevron</code> <small class="muted">re-skins the chevron set through the shared base contract</small></span>
				</label>
			</fieldset>
		</div>

		<div class="tree-container" style={toggleDemoStyle}>
			<Tree
				nodes={sampleData}
				displayValueMember="name"
				expandLevel={1}
				{iconSet}
				{toggleIconMode}
				{...getTreeProps()}
			/>
		</div>
	</div>

	<div class="code-block" data-language="svelte">
		<pre>{`<Tree
  ...
  iconSet="${iconSet}"
  toggleIconMode="${toggleIconMode}"
/>`}</pre>
	</div>

	<p class="muted">
		<code>rotate</code> suits chevron / arrow / caret sets, where one glyph points two ways.
		<code>plus-minus</code> is a swap set (a rotated +/− is meaningless), so it swaps whatever
		<code>toggleIconMode</code> says. Every built-in glyph is a Lucide SVG drawn via
		<code>mask-image</code>, so it inherits <code>currentColor</code> and chains to
		<code>--base-icon-*</code> — set that token once and every Keenmate component's disclosure glyph
		follows.
	</p>
</div>

<!-- TH05 · Icon Sets -->
<div class="card">
	<h2>TH05 · Icon Sets</h2>
	<p class="description">
		The <code>iconSet</code> values and the <code>--base-icon-*</code> token each re-points the one
		<code>--stv-icon-expand</code> / <code>--stv-icon-collapse</code> set to. Rotation offsets differ
		because a glyph's native orientation does.
	</p>

	<table class="reference-table">
		<thead>
			<tr>
				<th><code>iconSet</code></th>
				<th>Base token(s)</th>
				<th>Behaviour</th>
				<th>Rotation (collapsed → expanded)</th>
			</tr>
		</thead>
		<tbody>
			<tr><td><code>chevron</code> (default)</td><td><code>--base-icon-chevron</code></td><td>rotate</td><td><code>0° → 90°</code></td></tr>
			<tr><td><code>triangle</code></td><td><code>--base-icon-caret-down</code></td><td>rotate</td><td><code>-90° → 0°</code></td></tr>
			<tr><td><code>plus-minus</code></td><td><code>--base-icon-expand</code> / <code>--base-icon-collapse</code></td><td>swap (forced)</td><td>—</td></tr>
			<tr><td><code>arrow</code></td><td>Lucide arrow (no base token)</td><td>rotate</td><td><code>0° → 90°</code></td></tr>
		</tbody>
	</table>
</div>

<!-- TH06 · Selection & Drag-Over Classes -->
<div class="card">
	<h2>TH06 · Selection &amp; Drag-Over Classes</h2>
	<p class="description">
		Built-in presets for the two class props. <code>selectedNodeClass</code> REPLACES the built-in
		selected tint (no stacking); <code>dragOverNodeClass</code> marks the row a drag hovers. Ctrl+click
		to select more rows; drag a row onto another to see the drag-over class.
	</p>

	<div class="grid" style="--grid-min: 260px; --grid-gap: 1.5rem">
		<div>
			<fieldset class="check-list">
				<legend><code>selectedNodeClass</code></legend>
				{#each selectedClassOptions as opt (opt.value)}
					<label>
						<input type="radio" name="th06-selected" bind:group={selectedClass} value={opt.value} />
						<span>{#if opt.value}<code>{opt.value.replace('stv__node-content', '')}</code> — {/if}{opt.note}</span>
					</label>
				{/each}
			</fieldset>
			<fieldset class="check-list">
				<legend><code>dragOverNodeClass</code></legend>
				{#each dragOverClassOptions as opt (opt.value)}
					<label>
						<input type="radio" name="th06-dragover" bind:group={dragOverClass} value={opt.value} />
						<span>{#if opt.value}<code>{opt.value.replace('stv__node-content', '')}</code> — {/if}{opt.note}</span>
					</label>
				{/each}
			</fieldset>
		</div>

		<div class="tree-container" data-testid="th06-tree">
			<Tree
				nodes={sampleData}
				displayValueMember="name"
				expandLevel={2}
				selectionMode="multiple"
				bind:selectedPaths={classesSelected}
				dragDropMode="self"
				selectedNodeClass={selectedClass || undefined}
				dragOverNodeClass={dragOverClass || undefined}
				{...getTreeProps()}
			/>
		</div>
	</div>

	<div class="code-block" data-language="svelte">
		<pre>{`<Tree
  ...
  selectedNodeClass=${selectedClass ? `"${selectedClass}"` : '{undefined}'}
  dragOverNodeClass=${dragOverClass ? `"${dragOverClass}"` : '{undefined}'}
/>`}</pre>
	</div>

	<table class="reference-table">
		<thead>
			<tr>
				<th>Class</th>
				<th>For</th>
				<th>Effect · tune it with</th>
			</tr>
		</thead>
		<tbody>
			<tr><td><code>stv__node-content--selected-bold</code></td><td><code>selectedNodeClass</code></td><td>Bold text in the accent color</td></tr>
			<tr><td><code>stv__node-content--selected-border</code></td><td><code>selectedNodeClass</code></td><td>Tint + hairline ring · <code>--stv-selected-preset-ring-color</code></td></tr>
			<tr><td><code>stv__node-content--selected-brackets</code></td><td><code>selectedNodeClass</code></td><td>❯ brackets ❮ around the label (mirrored in RTL)</td></tr>
			<tr><td><code>stv__node-content--selected-fill</code></td><td><code>selectedNodeClass</code></td><td>Explorer-style strong fill · <code>--stv-selected-fill-bg</code> / <code>-text-color</code></td></tr>
			<tr><td><code>stv__node-content--selected-glow</code></td><td><code>selectedNodeClass</code></td><td>Tint + soft accent glow · <code>--stv-selected-preset-ring-color</code></td></tr>
			<tr><td><code>stv__node-content--dragover-highlight</code></td><td><code>dragOverNodeClass</code></td><td>Dashed border + success tint · <code>--stv-drag-over-highlight-bg</code> / <code>-border</code></td></tr>
			<tr><td><code>stv__node-content--dragover-glow</code></td><td><code>dragOverNodeClass</code></td><td>Success tint + glow · <code>--stv-drag-over-bg</code> / <code>--stv-drag-over-box-shadow</code></td></tr>
		</tbody>
	</table>
</div>

<!-- TH07 · Custom Theme Recipe -->
<div class="card">
	<h2>TH07 · Custom Theme Recipe</h2>
	<p class="description">
		Two layers. The shared <code>--base-*</code> tokens theme every <code>@keenmate/*</code> component
		at once (<code>web-multiselect</code>, <code>web-daterangepicker</code>, …) and reach the tree from
		any ancestor. The <code>--stv-*</code> variables tune this tree only — and must target its own
		<code>.stv__container</code>, which declares every <code>--stv-*</code> itself (a value set on a
		wrapper never reaches it).
	</p>

	<div class="code-block" data-language="css">
		<pre>{`/* 1 · One theme, every Keenmate component — set once.
   --base-font-size-* and --base-border-radius-* are UNITLESS multipliers
   of each component's own rem (--stv-rem = var(--base-rem, 10px)). */
:root {
  --base-primary-color: #10b981;   /* tints derive via color-mix() */
  --base-text-color-1: #111827;
  --base-text-color-3: #6b7280;
  --base-border-color: #e5e7eb;
  --base-hover-bg: #f3f4f6;
  --base-font-family: 'Inter', system-ui, sans-serif;
  --base-font-size-sm: 1.4;        /* 14px */
  --base-border-radius-sm: 0.4;    /* 4px */
}

/* 2 · A section — --base-* on any wrapper re-tints the trees inside it */
.purple-section {
  --base-primary-color: #667eea;
}

/* 3 · One tree — --stv-* on the tree's own element */
.my-tree .stv__container {
  --stv-indent-size: calc(2.4 * var(--stv-rem));
  --stv-node-label-font-weight: 500;
  --stv-focused-outline: 2px solid #667eea;
}

/* 4 · Scale everything with one knob */
.my-bigger-tree .stv__container {
  --stv-rem: 12px;   /* 20% larger — every size follows */
}
:root {
  --base-rem: 1rem;  /* or follow the document font-size, every component at once */
}`}</pre>
	</div>
</div>

<!-- TH08 · CSS Variables Reference -->
<div class="card">
	<h2>TH08 · CSS Variables Reference</h2>
	<p class="description">
		Each <code>--stv-*</code> variable chains to a <code>--base-*</code> token shared across the
		<code>@keenmate/*</code> components where one exists, then to its default. "→" reads "else". Sizes
		are <code>N × var(--stv-rem)</code> (10px by default). web-treeview has the same list with the
		<code>--wtv-</code> prefix; rows only one library has say so.
	</p>

	<table class="reference-table">
		<thead>
			<tr>
				<th>Variable</th>
				<th>Default</th>
				<th>Description</th>
			</tr>
		</thead>
		<tbody>
			<tr><th colspan="3" scope="colgroup">Base sizing unit</th></tr>
			<tr><td><code>--stv-rem</code></td><td><code>var(--base-rem, 10px)</code></td><td>Multiplied into every size. <code>12px</code> = 20% larger; <code>1rem</code> follows the document font-size.</td></tr>

			<tr><th colspan="3" scope="colgroup">Colors</th></tr>
			<tr><td><code>--stv-accent-color</code></td><td><code>var(--base-primary-color, #3b82f6)</code></td><td>Focus ring, checkbox, selection — every tint derives from it via <code>color-mix()</code></td></tr>
			<tr><td><code>--stv-text-color-1</code></td><td><code>var(--base-text-color-1, light-dark(#334155, #f1f5f9))</code></td><td>Row text</td></tr>
			<tr><td><code>--stv-text-color-3</code></td><td><code>var(--base-text-color-3)</code> → text-color-1 55% into main-bg</td><td>Secondary text: toggle glyph, ⓘ button, path, "Loading more…"</td></tr>
			<tr><td><code>--stv-main-bg</code></td><td><code>var(--base-main-bg, light-dark(#ffffff, #1e293b))</code></td><td>The surface the derived colors mix against (the tree paints no background)</td></tr>
			<tr><td><code>--stv-border-color</code></td><td><code>var(--base-border-color)</code> → main-bg shifted in lightness</td><td>Hairlines (context menu, full-label popover)</td></tr>
			<tr><td><code>--stv-elevated-bg</code></td><td><code>var(--base-elevated-bg)</code> → main-bg shifted in lightness</td><td>Raised surface (full-label popover)</td></tr>
			<tr><td><code>--stv-hover-bg</code> / <code>--stv-active-bg</code></td><td><code>var(--base-hover-bg / -active-bg)</code> → a translucent overlay of main-bg</td><td>Hover / pressed overlay</td></tr>
			<tr><td><code>--stv-success-color</code></td><td><code>var(--base-success-color, #10b981)</code></td><td>Valid drop targets</td></tr>
			<tr><td><code>--stv-danger-color</code></td><td><code>var(--base-danger-color, #dc2626)</code></td><td>Invalid drops, denied drags</td></tr>

			<tr><th colspan="3" scope="colgroup">Typography</th></tr>
			<tr><td><code>--stv-font-family</code></td><td><code>var(--base-font-family, system stack)</code></td><td>All tree text</td></tr>
			<tr><td><code>--stv-font-size</code></td><td><code>(--base-font-size-sm, 1.4) × rem</code> (= 14px)</td><td>Node text</td></tr>
			<tr><td><code>--stv-node-label-font-weight</code></td><td><code>= --stv-font-weight-normal</code> (400)</td><td>The built-in label (<code>500</code> = medium)</td></tr>
			<tr><td><code>--stv-node-path-font-size</code> / <code>-color</code></td><td><code>= --stv-font-size-xs</code> (12px) / <code>= --stv-text-color-3</code></td><td>Path text beside the label (svelte-treeview only)</td></tr>

			<tr><th colspan="3" scope="colgroup">Node layout</th></tr>
			<tr><td><code>--stv-indent-size</code></td><td><code>(--base-tree-indent, 1.6) × rem</code> (= 16px)</td><td>Indent per level</td></tr>
			<tr><td><code>--stv-node-padding</code></td><td><code>--stv-spacing-sm --stv-spacing-md</code> (= 4px 8px)</td><td>Row padding (V / H)</td></tr>
			<tr><td><code>--stv-node-border-radius</code></td><td><code>= --stv-border-radius-sm</code> (4px)</td><td>Row corners</td></tr>
			<tr><td><code>--stv-node-bg-hover</code> / <code>-bg-active</code></td><td><code>= --stv-hover-bg / --stv-active-bg</code></td><td>Row hover / pressed background</td></tr>
			<tr><td><code>--stv-node-transition</code></td><td><code>none</code></td><td>Row hover transition (instant by default)</td></tr>
			<tr><td><code>--stv-node-icon-color</code></td><td><code>currentColor</code></td><td>Per-node icon (a per-node icon color wins)</td></tr>
			<tr><td><code>--stv-node-icon-margin-right</code> / <code>-width</code></td><td><code>= --stv-spacing-sm</code> (4px) / <code>1.8 × rem</code> (18px)</td><td>Icon gap / the reserved column of <code>shouldAlignNodeIcons</code></td></tr>
			<tr><td><code>--stv-row-animation-duration</code> / <code>-distance</code></td><td><code>= --stv-transition-normal</code> / <code>-0.6 × rem</code></td><td>Rows an expand reveals fade + slide in (<code>0s</code> = off)</td></tr>

			<tr><th colspan="3" scope="colgroup">Toggle icon</th></tr>
			<tr><td><code>--stv-toggle-icon-size</code></td><td><code>= --stv-font-size-xs</code> (12px)</td><td>Glyph size</td></tr>
			<tr><td><code>--stv-toggle-icon-width</code></td><td><code>2.4 × rem</code> (= 24px)</td><td>The toggle column on every row</td></tr>
			<tr><td><code>--stv-toggle-icon-color</code></td><td><code>= --stv-text-color-3</code></td><td>Glyph color (a <code>currentColor</code> mask)</td></tr>
			<tr><td><code>--stv-toggle-icon-margin-right</code></td><td><code>0</code></td><td>Extra gap after the toggle column (svelte-treeview only)</td></tr>
			<tr><td><code>--stv-toggle-icon-transition</code></td><td><code>transform var(--stv-transition-normal) var(--stv-ease-standard)</code></td><td>The expand / collapse turn</td></tr>
			<tr><td><code>--stv-icon-expand</code></td><td><code>var(--base-icon-chevron)</code> → Lucide chevron-right</td><td>Glyph shown collapsed (the only one in rotate mode). Re-pointed by <code>iconSet</code>.</td></tr>
			<tr><td><code>--stv-icon-collapse</code></td><td>Lucide chevron-down</td><td>Glyph shown expanded — swap mode / plus-minus only</td></tr>
			<tr><td><code>--stv-icon-leaf</code></td><td>dot</td><td>Optional leaf marker (off by default)</td></tr>
			<tr><td><code>--stv-icon-rotate-collapsed</code> / <code>-expanded</code></td><td><code>0deg</code> / <code>90deg</code></td><td>Glyph rotation (per icon set)</td></tr>
			<tr><td><code>--stv-icon-size-glyph</code></td><td><code>1em</code></td><td>Mask box of the glyph</td></tr>

			<tr><th colspan="3" scope="colgroup">Checkbox</th></tr>
			<tr><td><code>--stv-checkbox-size</code></td><td><code>1.6 × rem</code> (= 16px)</td><td>Box size</td></tr>
			<tr><td><code>--stv-checkbox-scale</code></td><td><code>var(--base-checkbox-scale, 1)</code></td><td>Scales box, border and radius together</td></tr>
			<tr><td><code>--stv-checkbox-gap</code></td><td><code>0.6 × rem</code> (= 6px)</td><td>Space between the box and the row</td></tr>
			<tr><td><code>--stv-checkbox-border-width</code></td><td><code>var(--base-border-width, 1px)</code></td><td>Border (hairline, does not scale with rem)</td></tr>
			<tr><td><code>--stv-checkbox-border-color</code></td><td><code>var(--base-checkbox-border-color)</code> → text-color-1 45% into main-bg</td><td>Unchecked border</td></tr>
			<tr><td><code>--stv-checkbox-border-radius</code></td><td><code>0.3 × rem</code> (= 3px)</td><td>Corners</td></tr>
			<tr><td><code>--stv-checkbox-bg</code></td><td><code>var(--base-input-bg)</code> → <code>--stv-main-bg</code></td><td>Unchecked background</td></tr>
			<tr><td><code>--stv-checkbox-checked-bg</code> / <code>-checked-border-color</code></td><td><code>= --stv-accent-color</code></td><td>Checked / indeterminate fill and border</td></tr>
			<tr><td><code>--stv-checkbox-checkmark-color</code></td><td><code>var(--base-on-primary-text-color)</code> → black or white by contrast</td><td>Tick / dash</td></tr>
			<tr><td><code>--stv-icon-check</code> / <code>--stv-icon-indeterminate</code></td><td><code>var(--base-icon-check / -indeterminate)</code> → Lucide check / minus</td><td>Tick / dash glyph masks</td></tr>
			<tr><td><code>--stv-checkbox-focus-ring-width</code> / <code>-color</code></td><td><code>2px</code> / accent 25%</td><td>Focus-visible ring</td></tr>
			<tr><td><code>--stv-checkbox-focus-box-shadow</code></td><td><code>0 0 0 [ring-width] [ring-color]</code></td><td>The composed ring — override for full control</td></tr>

			<tr><th colspan="3" scope="colgroup">Selection &amp; focus</th></tr>
			<tr><td><code>--stv-selected-bg</code></td><td><code>var(--base-selected-bg)</code> → accent 10% (dark: 20%)</td><td>Selected row tint</td></tr>
			<tr><td><code>--stv-selected-bg-hover</code> / <code>-text-color</code> / <code>-outline</code></td><td><code>var(--base-selected-bg-hover / -text-color / -outline)</code> → selected-bg / <code>currentColor</code> / <code>none</code></td><td>Selected row on hover, its text, an optional ring</td></tr>
			<tr><td><code>--stv-focused-outline</code></td><td><code>var(--base-focused-outline)</code> → <code>1px solid</code> accent</td><td>Focus ring, drawn inset (<code>none</code> hides it)</td></tr>
			<tr><td><code>--stv-focused-bg</code> / <code>-text-color</code></td><td><code>var(--base-focused-bg / -text-color)</code> → <code>transparent</code> / <code>currentColor</code></td><td>Focused row background and text</td></tr>
			<tr><td><code>--stv-selected-fill-bg</code> / <code>-fill-text-color</code></td><td>accent 30% / <code>inherit</code></td><td>The <code>--selected-fill</code> preset (TH06)</td></tr>
			<tr><td><code>--stv-selected-preset-ring-color</code></td><td>accent 45%</td><td>Ring of the <code>--selected-border</code> / <code>--selected-glow</code> presets</td></tr>

			<tr><th colspan="3" scope="colgroup">Drag &amp; drop</th></tr>
			<tr><td><code>--stv-drag-over-bg</code></td><td><code>var(--base-drop-target-bg)</code> → success 10%</td><td>A valid drop target's tint</td></tr>
			<tr><td><code>--stv-drag-over-highlight-bg</code> / <code>-border</code></td><td>success 15% / <code>2px dashed</code> success</td><td>The <code>--dragover-highlight</code> preset (TH06)</td></tr>
			<tr><td><code>--stv-drag-over-box-shadow</code></td><td><code>0 0 8px</code> success 40%</td><td>The <code>--dragover-glow</code> preset (TH06)</td></tr>
			<tr><td><code>--stv-dragged-opacity</code> / <code>-scale</code></td><td><code>0.5</code> / <code>0.95</code></td><td>Dragged source rows, dimmed in place</td></tr>
			<tr><td><code>--stv-cut-opacity</code></td><td><code>0.4</code></td><td>A cut row until it is pasted or the cut is cancelled</td></tr>
			<tr><td><code>--stv-touch-ghost-bg</code> / <code>-text-color</code></td><td>accent 90% / black or white by contrast</td><td>The touch-drag ghost</td></tr>
			<tr><td><code>--stv-drop-placeholder-bg</code></td><td><code>= --stv-drag-over-bg</code></td><td>Empty-tree drop zone</td></tr>
			<tr><td><code>--stv-drop-placeholder-color</code></td><td><code>var(--base-drop-target-border-color)</code> → success</td><td>Its text and border</td></tr>
			<tr><td><code>--stv-drop-placeholder-border-radius</code></td><td><code>= --stv-border-radius-lg</code> (8px)</td><td>Its corners</td></tr>
			<tr><td><code>--stv-drop-placeholder-min-height</code></td><td><code>6 × rem</code> (= 60px)</td><td>Its height</td></tr>

			<tr><th colspan="3" scope="colgroup">Drop zones (floating mode)</th></tr>
			<tr><td><code>--stv-drop-zone-border-radius</code></td><td><code>0</code></td><td>Zone corners</td></tr>
			<tr><td><code>--stv-drop-zone-[before|after|child]-bg</code></td><td>sage / coral / lavender at 25%</td><td>Resting background</td></tr>
			<tr><td><code>--stv-drop-zone-[before|after|child]-text-color</code></td><td>matching dark variants</td><td>Resting text</td></tr>
			<tr><td><code>--stv-drop-zone-[before|after|child]-bg-active</code></td><td>the same at 85%</td><td>Active zone background</td></tr>
			<tr><td><code>--stv-drop-zone-[before|after|child]-text-color-active</code></td><td>darker variants</td><td>Active zone text</td></tr>
			<tr><td><code>--stv-drop-zone-[before|after|child]-box-shadow-active</code></td><td><code>0 2px 12px</code> (color, 0.4)</td><td>Active zone shadow</td></tr>

			<tr><th colspan="3" scope="colgroup">Drop zones (glow mode)</th></tr>
			<tr><td><code>--stv-drop-glow-[before|after|child]-color</code></td><td>the pastels at 80%</td><td>Glow line per position</td></tr>
			<tr><td><code>--stv-drop-glow-child-bg</code></td><td>drop-glow-child-color 19%</td><td>Child-zone tint</td></tr>
			<tr><td><code>--stv-drop-glow-size</code></td><td><code>3px</code></td><td>Glow thickness (does not scale)</td></tr>
			<tr><td><code>--stv-drop-arrow-size</code> / <code>-position</code></td><td><code>2.4 × rem</code> (24px) / <code>66%</code></td><td>Direction arrow size and horizontal position</td></tr>
			<tr><td><code>--stv-drop-arrow-[before|after|child]-rotation</code></td><td><code>0deg</code> / <code>0deg</code> / <code>45deg</code></td><td>Arrow rotation per position</td></tr>

			<tr><th colspan="3" scope="colgroup">Context menu — unset by default: <code>--stv-context-menu-*</code> (this tree) → <code>--km-menu-*</code> (every menu on the page) → <code>--base-*</code> → core's menu default</th></tr>
			<tr><td><code>--stv-context-menu-bg</code> / <code>-bg-hover</code> / <code>-text-color</code> / <code>-text-color-hover</code></td><td>unset</td><td>Panel and item colors</td></tr>
			<tr><td><code>--stv-context-menu-border</code> / <code>-border-radius</code> / <code>-box-shadow</code> / <code>-min-width</code> / <code>-padding</code></td><td>unset</td><td>The panel</td></tr>
			<tr><td><code>--stv-context-menu-font-size</code> / <code>-item-padding</code> / <code>-item-gap</code></td><td>unset</td><td>Items</td></tr>
			<tr><td><code>--stv-context-menu-icon-width</code> / <code>-icon-font-size</code> / <code>-arrow-font-size</code></td><td>unset</td><td>Icon column, submenu arrow</td></tr>
			<tr><td><code>--stv-context-menu-shortcut-color</code> / <code>-shortcut-font-size</code></td><td>unset</td><td>Shortcut hint</td></tr>
			<tr><td><code>--stv-context-menu-divider-color</code> / <code>-divider-margin</code> / <code>-divider-label-color</code></td><td>unset</td><td>Dividers and named dividers</td></tr>
			<tr><td><code>--stv-context-menu-danger-color</code> / <code>-danger-bg-hover</code> / <code>-toggled-color</code> / <code>-disabled-opacity</code></td><td>unset</td><td>Item states</td></tr>
			<tr><td><code>--stv-context-menu-z-index</code></td><td>unset</td><td>Stacking order</td></tr>

			<tr><th colspan="3" scope="colgroup">Tooltip (see the Tooltips page)</th></tr>
			<tr><td><code>--stv-tooltip-bg</code> / <code>-text-color</code> / <code>-padding</code> / <code>-border-radius</code> / <code>-font-size</code> / <code>-box-shadow</code> / <code>-z-index</code></td><td><code>var(--base-tooltip-*)</code> → contract defaults</td><td>The node tooltip surface</td></tr>
			<tr><td><code>--stv-tooltip-width</code> / <code>-min-width</code> / <code>-max-width</code></td><td><code>auto</code> / <code>0</code> / <code>32 × rem</code> (320px)</td><td>Shrink-to-content, capped; a length = a fixed box</td></tr>

			<tr><th colspan="3" scope="colgroup">Motion — the contract's four speeds; <code>motion="none"</code> or <code>prefers-reduced-motion</code> → <code>0s</code></th></tr>
			<tr><td><code>--stv-transition-fast</code> / <code>-normal</code> / <code>-medium</code> / <code>-slow</code></td><td><code>var(--base-duration-*)</code> → <code>0.1s / 0.15s / 0.25s / 0.3s</code></td><td>Every transition / animation duration</td></tr>
			<tr><td><code>--stv-ease-standard</code> / <code>-out</code> / <code>-in</code></td><td><code>var(--base-ease-*)</code></td><td>Easings</td></tr>
			<tr><td><code>--stv-disabled-opacity</code> / <code>--stv-disabled-tree-opacity</code></td><td><code>var(--base-disabled-opacity, 0.65)</code> / <code>= --stv-disabled-opacity</code></td><td>A disabled control / the whole tree under <code>isDisabled</code></td></tr>

			<tr><th colspan="3" scope="colgroup">Loading</th></tr>
			<tr><td><code>--stv-loading-bg</code></td><td>main-bg 80%</td><td>Loading overlay</td></tr>
			<tr><td><code>--stv-loading-color</code></td><td><code>= --stv-text-color-3</code></td><td>"Loading more…" line</td></tr>
			<tr><td><code>--stv-loader-icon</code> / <code>-size</code> / <code>-duration</code></td><td><code>var(--base-loader-*)</code> → Lucide loader / <code>1.25em</code> / <code>0.8s</code></td><td>The shared loader: glyph, size (overlay ×2, per node ×0.75), one turn</td></tr>
			<tr><td><code>--stv-loader-color</code></td><td><code>= --stv-accent-color</code></td><td>Loader color</td></tr>

			<tr><th colspan="3" scope="colgroup">Scroll highlight (<code>scrollToPath</code> with <code>shouldHighlight</code>)</th></tr>
			<tr><td><code>--stv-scroll-highlight-bg</code></td><td>accent 30%</td><td>Highlight background</td></tr>
			<tr><td><code>--stv-scroll-highlight-box-shadow</code></td><td><code>0 0 8px</code> accent 40%</td><td>Highlight glow</td></tr>
			<tr><td><code>--stv-scroll-highlight-arrow-color</code></td><td><code>= --stv-danger-color</code></td><td>Arrow icon (svelte-treeview only)</td></tr>
		</tbody>
	</table>
</div>

<!-- TH09 · Pure Admin Token Sets -->
<div class="card">
	<h2>TH09 · Pure Admin Token Sets</h2>
	<p class="description">
		Three trees, <strong>identical markup and data</strong>, reskinned purely by swapping the shared
		<code>--base-*</code> tokens on a wrapper — the contract every Keenmate component reads. Accent,
		surfaces, text, borders, hover and the checkbox / chevron glyphs all track together. Each set is
		taken verbatim from a <code>@keenmate/pure-admin-theme-*</code> package; the dark panels also carry
		<code>data-theme="dark"</code>, which the trees read via <code>themeSource="closest"</code>.
	</p>

	<div class="card-grid" style="--grid-min: 240px; --grid-gap: 1rem">
		<div class="tc-panel">
			<header class="tc-panel-head">Component defaults <span class="tc-panel-badge">follows the page</span></header>
			<div class="tc-panel-body">
				<Tree nodes={sampleData} displayValueMember="name" expandLevel={2} themeSource="closest" {...getTreeProps()} />
			</div>
		</div>
		<div class="tc-panel tc-theme-dracula" data-theme="dark">
			<header class="tc-panel-head">Dracula <span class="tc-panel-badge">dark · purple</span></header>
			<div class="tc-panel-body">
				<Tree nodes={sampleData} displayValueMember="name" expandLevel={2} themeSource="closest" {...getTreeProps()} />
			</div>
		</div>
		<div class="tc-panel tc-theme-corporate" data-theme="dark">
			<header class="tc-panel-head">Corporate <span class="tc-panel-badge">dark · blue</span></header>
			<div class="tc-panel-body">
				<Tree nodes={sampleData} displayValueMember="name" expandLevel={2} themeSource="closest" {...getTreeProps()} />
			</div>
		</div>
	</div>

	<div class="controls mt-1">
		<label>
			Playground theme:
			<select bind:value={paPlayground} data-testid="th09-select">
				<option value="">Component defaults</option>
				<option value="tc-theme-dracula">Dracula (dark · purple)</option>
				<option value="tc-theme-corporate">Corporate (dark · blue)</option>
			</select>
		</label>
		<span class="muted">Swaps the <code>--base-*</code> set on one playground tree — same markup, instant reskin.</span>
	</div>

	<div class={['tc-panel', paPlayground]} data-theme={paPlayground ? 'dark' : undefined} data-testid="th09-playground">
		<header class="tc-panel-head">Playground <span class="tc-panel-badge">live</span></header>
		<div class="tc-panel-body">
			<Tree nodes={sampleData} displayValueMember="name" expandLevel={2} themeSource="closest" {...getTreeProps()} />
		</div>
	</div>
</div>

<!-- TH10 · Dynamic Theme Switching -->
<div class="card">
	<h2>TH10 · Dynamic Theme Switching</h2>
	<p class="description">
		Change themes at runtime. The brand buttons swap a class on the wrapper (which re-tints the tree
		via <code>--base-*</code>); Inherit / Light / Dark drive the per-instance <code>theme</code> prop.
	</p>

	<div class={['theme-wrapper', `brand-${dynamicBrand}`]}>
		<div class="tree-container theme-tree">
			<Tree
				nodes={sampleData}
				displayValueMember="name"
				expandLevel={2}
				theme={dynamicTreeTheme}
				selectionMode="multiple"
				bind:selectedPaths={dynamicSelected}
				{...getTreeProps()}
			/>
		</div>
	</div>

	<div class="controls mt-1" aria-label="Brand theme">
		{#each brands as b (b.key)}
			<button
				type="button"
				class={['theme-btn', `theme-btn--${b.key}`, dynamicBrand === b.key && 'is-active']}
				onclick={() => (dynamicBrand = b.key)}
			>{b.label}</button>
		{/each}
	</div>

	<div class="controls" aria-label="Color scheme">
		{#each dynamicModes as mode (mode)}
			<button type="button" class={dynamicMode === mode ? '' : 'btn-outline'} onclick={() => (dynamicMode = mode)}>
				{mode[0].toUpperCase() + mode.slice(1)}
			</button>
		{/each}
	</div>

	<div class="code-block" data-language="svelte">
		<pre>{`<!-- the brand theme: a class on the wrapper that sets --base-* tokens -->
<div class="theme-wrapper brand-${dynamicBrand}">
  <Tree theme={${dynamicMode === 'inherit' ? 'undefined' : `'${dynamicMode}'`}} ... />
</div>`}</pre>
	</div>
</div>

<style>
	/* Page chrome comes from the devkit kit (cards, fieldsets/.check-list, .note, .grid,
	   .reference-table, buttons) and --kmwc-* tokens. What remains here is the DEMO itself:
	   the theme scopes the trees sit in. */

	.playground-controls fieldset {
		align-content: start;
		margin: 0;
	}

	.editor-rows {
		display: grid;
		gap: 0.6rem;
	}
	.editor-row {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}
	.editor-row input[type='color'] {
		inline-size: 2.5rem;
		block-size: 2rem;
		padding: 0;
		flex: none;
	}

	/* =========================================================================
	   THEME WRAPPER (TH01 · TH02 · TH10)
	   =========================================================================
	   The tree's scheme comes from the core theme context (data-context-theme, written by
	   Tree from the page / themeSource="closest" signal) or its own `theme`. Every surface is
	   a light-dark() pair, so the WRAPPER only has to follow the same scheme:
	     per-instance theme > the tree's detected context > wrapper signal > the scope's
	     color-scheme (TH01 radio 1; else inherited from the page). */
	:global(.theme-wrapper) {
		padding: 1rem;
		border-radius: var(--kmwc-radius-md);
		background: var(--kmwc-page-bg);
		/* the wrapper's own text follows its brand (resolved in the wrapper's scheme) */
		color: var(--base-text-color-1, var(--kmwc-text-color-1));
		transition: background 0.15s ease;
	}
	:global(.theme-wrapper h3) {
		margin-top: 0;
		color: inherit;
	}
	.theme-note {
		font-size: 0.85rem;
		opacity: 0.85;
	}

	:global(.theme-wrapper:is([data-theme='dark'], [data-bs-theme='dark'], .dark)) {
		color-scheme: dark;
	}
	:global(.theme-wrapper[data-theme='light']) {
		color-scheme: light;
	}
	:global(.theme-wrapper:has(.stv__container[data-context-theme='dark']:not([data-theme]))) {
		color-scheme: dark;
	}
	:global(.theme-wrapper:has(.stv__container[data-context-theme='light']:not([data-theme]))) {
		color-scheme: light;
	}
	/* per-instance theme last: it wins */
	:global(.theme-wrapper:has(.stv__container[data-theme='dark'])) {
		color-scheme: dark;
	}
	:global(.theme-wrapper:has(.stv__container[data-theme='light'])) {
		color-scheme: light;
	}

	/* The library paints no background on .stv__container — the frame does. Its border is the
	   brand accent, so the active theme shows at rest; the selected tint is bumped so the
	   pre-selected "Source" row reads on any surface. Both read --base-* (inherited from the
	   wrapper): --stv-* only exist on .stv__container. */
	:global(.theme-tree) {
		margin-bottom: 0;
		padding: 0.5rem;
		border-radius: var(--kmwc-radius-sm);
		border: 2px solid var(--base-primary-color, #3b82f6);
		--base-selected-bg: color-mix(in srgb, var(--base-primary-color, #3b82f6) 18%, transparent);
	}

	/* === BRAND THEMES ===
	   Each sets --base-* tokens on the wrapper; the tree's --stv-* (declared on .stv__container,
	   a descendant) read them by inheritance. Light / dark pairs are light-dark() — gradient
	   stops and shadow colours included — resolved in whatever scheme the rules above gave
	   the wrapper. web-treeview's page uses the same classes. */

	/* kmwc-fixed-colors: brand themes — each palette IS the demo, deliberately independent of
	   the page tokens. */

	/* === Material — soft shadows, calm blue accent; dark = deep indigo. */
	:global(.theme-wrapper.brand-material) {
		--base-primary-color: light-dark(#1976d2, #64b5f6);
		--base-border-radius-sm: 0.4;
		--base-text-color-1: light-dark(#212121, #e3f2fd);
		--base-text-color-3: light-dark(#757575, #90caf9);
		--base-border-color: light-dark(#e0e0e0, #3949ab);
		--base-hover-bg: light-dark(#f5f5f5, #283593);
		--base-main-bg: light-dark(#ffffff, #1a237e);
		--base-elevated-bg: light-dark(oklch(from #ffffff calc(l - 0.03) c h), #283593);
		--base-input-bg: light-dark(#ffffff, #1a237e);
		/* A PRE-ORIENTED down-caret (arrow_drop_down) — re-mapped rotation below. */
		--base-icon-chevron: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='black'><path d='M18 9c.852 0 1.297 .986 .783 1.623l-.076 .084l-6 6a1 1 0 0 1 -1.32 .083l-.094 -.083l-6 -6l-.083 -.094l-.054 -.077l-.054 -.096l-.017 -.036l-.027 -.067l-.032 -.108l-.01 -.053l-.01 -.06l-.004 -.057v-.118l.005 -.058l.009 -.06l.01 -.052l.032 -.108l.027 -.067l.07 -.132l.065 -.09l.073 -.081l.094 -.083l.077 -.054l.096 -.054l.036 -.017l.067 -.027l.108 -.032l.053 -.01l.06 -.01l.057 -.004l12.059 -.002z'/></svg>");
		background: linear-gradient(135deg, light-dark(#e3f2fd, #0d1654) 0%, light-dark(#f3e5f5, #1a237e) 100%);
	}
	/* The rotation re-map targets .stv__container DIRECTLY: it declares its own
	   --stv-icon-rotate-* defaults, which beat a value inherited from the wrapper. */
	:global(.theme-wrapper.brand-material .stv__container) {
		--stv-icon-rotate-collapsed: -90deg;
		--stv-icon-rotate-expanded: 0deg;
	}
	:global(.theme-wrapper.brand-material .theme-tree) {
		background: light-dark(#ffffff, #1a1a1a);
		border: 1px solid transparent;
		box-shadow: 0 4px 16px light-dark(rgba(25, 118, 210, 0.12), rgba(100, 181, 246, 0.18));
	}

	/* === Neon — cyberpunk: deep purple-black, magenta + cyan glow. Intrinsically dark. */
	:global(.theme-wrapper.brand-neon) {
		color-scheme: dark;
		--base-primary-color: #ff00ff;
		--base-main-bg: #1a0a1a;
		--base-elevated-bg: #2a1a2a;
		--base-input-bg: #1a0a1a;
		--base-text-color-1: #00ffff;
		--base-text-color-3: #ff8aff;
		--base-text-color-4: #cc99cc;
		--base-border-color: #ff00ff;
		--base-on-primary-text-color: #1a0a1a;
		--base-icon-chevron: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='m6 17 5-5-5-5'/><path d='m13 17 5-5-5-5'/></svg>");
		background: #0a0a0a;
		background-image: linear-gradient(45deg, rgba(255, 0, 255, 0.1), rgba(0, 255, 255, 0.08));
	}
	:global(.theme-wrapper.brand-neon .theme-tree) {
		background: transparent;
		border: 1px solid #ff00ff;
		box-shadow: 0 0 24px rgba(255, 0, 255, 0.3), 0 0 8px rgba(0, 255, 255, 0.2);
	}

	/* === Sharp — brutalist: square corners, thick borders, hard offset shadow.
	   Light: black-on-white. Dark: white-on-black. */
	:global(.theme-wrapper.brand-sharp) {
		--base-primary-color: light-dark(#000000, #ffffff);
		--base-text-color-1: light-dark(#000000, #ffffff);
		--base-text-color-3: light-dark(#333333, #cccccc);
		--base-border-color: light-dark(#000000, #ffffff);
		--base-main-bg: light-dark(#ffffff, #000000);
		--base-elevated-bg: light-dark(oklch(from #ffffff calc(l - 0.03) c h), #000000);
		--base-input-bg: light-dark(#ffffff, #000000);
		--base-border-radius-sm: 0;
		--base-font-weight-medium: 700;
		--base-icon-chevron: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='black'><path d='M19 2a3 3 0 0 1 3 3v14a3 3 0 0 1 -3 3h-14a3 3 0 0 1 -3 -3v-14a3 3 0 0 1 3 -3zm-10.387 6.21a1 1 0 0 0 -1.32 .083l-.083 .094a1 1 0 0 0 .083 1.32l2.292 2.293l-2.292 2.293l-.083 .094a1 1 0 0 0 1.497 1.32l3 -3l.083 -.094a1 1 0 0 0 -.083 -1.32l-3 -3zm5 0a1 1 0 0 0 -1.32 .083l-.083 .094a1 1 0 0 0 .083 1.32l2.292 2.293l-2.292 2.293l-.083 .094a1 1 0 0 0 1.497 1.32l3 -3l.083 -.094a1 1 0 0 0 -.083 -1.32l-3 -3z'/></svg>");
		background: light-dark(#ffffff, #000000);
		border: 2px solid light-dark(#000000, #ffffff);
		border-radius: 0;
		box-shadow: 6px 6px 0 0 light-dark(#000000, #ffffff);
	}
	:global(.theme-wrapper.brand-sharp .theme-tree) {
		background: light-dark(#ffffff, #1a1a1a);
		border: 2px solid light-dark(#000000, #ffffff);
		border-radius: 0;
	}

	/* === Soft — extra-rounded, warm. Light: peach + apricot, pink accent.
	   Dark: deep wine, dusty rose accent. */
	:global(.theme-wrapper.brand-soft) {
		--base-primary-color: light-dark(#ff6b9d, #e88aa8);
		--base-text-color-1: light-dark(#5a3e36, #f5d4dc);
		--base-text-color-3: light-dark(#8a6f6a, #c8a0ad);
		--base-border-color: light-dark(#f0d0c0, #5a3a45);
		--base-hover-bg: light-dark(#fff5f0, #3d2530);
		--base-main-bg: light-dark(#ffffff, #2c1820);
		--base-elevated-bg: light-dark(oklch(from #ffffff calc(l - 0.03) c h), #3d2530);
		--base-input-bg: light-dark(#ffffff, #2c1820);
		--base-border-radius-sm: 1.2;
		--base-icon-chevron: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><circle cx='12' cy='12' r='10'/><path d='m10 8 4 4-4 4'/></svg>");
		background: linear-gradient(135deg, light-dark(#ffecd2, #1a0f15) 0%, light-dark(#fcb69f, #3a2530) 100%);
		border-radius: 20px;
	}
	:global(.theme-wrapper.brand-soft .theme-tree) {
		background: light-dark(#ffffff, #1a1a1a);
		border: 1px solid light-dark(#ffc0dd, #5a3a45);
		border-radius: 16px;
		box-shadow: 0 8px 24px light-dark(rgba(252, 182, 159, 0.3), rgba(232, 138, 168, 0.25));
	}

	/* === Forest — earth tones. Light: warm cream, deep forest text. Dark: deep forest, pale mint. */
	:global(.theme-wrapper.brand-forest) {
		--base-primary-color: light-dark(#2d6a4f, #74c69d);
		--base-main-bg: light-dark(#f0ebe0, #1b2e23);
		--base-elevated-bg: light-dark(#e8e1d0, #2d4a3a);
		--base-text-color-1: light-dark(#1b4332, #d8f3dc);
		--base-text-color-3: light-dark(#4a7c5e, #95d5b2);
		--base-text-color-4: light-dark(#6a9b80, #6f9a82);
		--base-border-color: light-dark(#c9b896, #2d4a3a);
		--base-input-bg: light-dark(#f0ebe0, #1b2e23);
		--base-hover-bg: light-dark(#e0d8c4, #243d2e);
		--base-border-radius-sm: 0.6;
		background: linear-gradient(135deg, light-dark(#f5f0e8, #0d1f15) 0%, light-dark(#d9d0b8, #1b2e23) 100%);
		border-radius: 10px;
	}
	:global(.theme-wrapper.brand-forest .theme-tree) {
		background: transparent;
		border: 1px solid light-dark(#c9b896, #2d4a3a);
		box-shadow:
			0 4px 16px light-dark(rgba(45, 106, 79, 0.15), transparent),
			0 4px 24px light-dark(transparent, rgba(116, 198, 157, 0.2));
	}

	/* === Glass — translucent, frosted. Light: purple → violet; dark: deep midnight. */
	:global(.theme-wrapper.brand-glass) {
		--base-primary-color: #ffffff;
		--base-main-bg: rgba(255, 255, 255, 0.15);
		--base-elevated-bg: rgba(255, 255, 255, 0.2);
		--base-input-bg: rgba(255, 255, 255, 0.15);
		--base-text-color-1: #ffffff;
		--base-text-color-3: rgba(255, 255, 255, 0.75);
		--base-text-color-4: rgba(255, 255, 255, 0.55);
		--base-border-color: rgba(255, 255, 255, 0.4);
		--base-hover-bg: rgba(255, 255, 255, 0.25);
		--base-on-primary-text-color: #1e1b4b;
		--base-border-radius-sm: 1.2;
		background: linear-gradient(135deg, light-dark(#667eea, #1a1f4d) 0%, light-dark(#764ba2, #2d1b4d) 100%);
		border-radius: 16px;
	}
	:global(.theme-wrapper.brand-glass .theme-tree) {
		background: rgba(255, 255, 255, 0.12);
		backdrop-filter: blur(12px);
		-webkit-backdrop-filter: blur(12px);
		border: 1px solid rgba(255, 255, 255, 0.3);
		border-radius: 14px;
		box-shadow: 0 8px 32px rgba(0, 0, 0, 0.18);
	}

	/* === Corporate — quiet greys, a red accent, near-square corners.
	   Light: off-white; dark: charcoal. */
	:global(.theme-wrapper.brand-corporate) {
		--base-primary-color: light-dark(#bb0a30, #e8395c);
		--base-text-color-1: light-dark(#333333, #eaeaea);
		--base-text-color-3: light-dark(#666666, #a3a3a3);
		--base-border-color: light-dark(#d0d0d0, #3d3d3d);
		--base-main-bg: light-dark(#ffffff, #1c1c1c);
		--base-hover-bg: light-dark(#f5f5f5, #2a2a2a);
		--base-elevated-bg: light-dark(#f5f5f5, #2a2a2a);
		--base-input-bg: light-dark(#ffffff, #1c1c1c);
		--base-border-radius-sm: 0.2;
		background: light-dark(#f7f7f7, #121212);
		border-radius: 4px;
	}
	:global(.theme-wrapper.brand-corporate .theme-tree) {
		background: light-dark(#ffffff, #1c1c1c);
		border: 1px solid light-dark(#d0d0d0, #3d3d3d);
		border-top: 3px solid light-dark(#bb0a30, #e8395c);
		border-radius: 2px;
	}

	/* === TH09 · Pure Admin token sets — each .tc-theme-* is a --base-* set taken verbatim
	   from a @keenmate/pure-admin-theme-* package, set on the WRAPPER. */
	.tc-panel {
		/* the panel chrome reads the same tokens, with the contract's defaults as the fallback */
		--tc-bg: var(--base-main-bg, light-dark(#ffffff, #1e293b));
		--tc-border: var(--base-border-color, light-dark(oklch(from var(--tc-bg) calc(l - 0.096) c h), oklch(from var(--tc-bg) calc(l + 0.192) c h)));
		--tc-head-bg: var(--base-elevated-bg, light-dark(oklch(from var(--tc-bg) calc(l - 0.03) c h), oklch(from var(--tc-bg) calc(l + 0.06) c h)));
		--tc-text: var(--base-text-color-1, light-dark(#334155, #f1f5f9));
		--tc-primary: var(--base-primary-color, #3b82f6);
		--tc-on-primary: var(--base-on-primary-text-color, color(from color(from var(--tc-primary) srgb calc(0.21 * r * r * (0.4 + r * (0.82 - 0.22 * r)) + 0.72 * g * g * (0.4 + g * (0.82 - 0.22 * g)) + 0.07 * b * b * (0.4 + b * (0.82 - 0.22 * b))) 0 0) srgb clamp(0, (0.34 - r) * 1e9, 1) clamp(0, (0.34 - r) * 1e9, 1) clamp(0, (0.34 - r) * 1e9, 1)));
		display: flex;
		flex-direction: column;
		border: 1px solid var(--tc-border);
		border-radius: 8px;
		overflow: hidden;
		background: var(--tc-bg);
	}
	.tc-panel[data-theme='dark'] {
		color-scheme: dark;
	}
	.tc-panel-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		padding: 0.6rem 0.9rem;
		font-weight: 600;
		font-size: 0.85rem;
		color: var(--tc-text);
		border-bottom: 1px solid var(--tc-border);
		background: var(--tc-head-bg);
	}
	.tc-panel-badge {
		font-weight: 500;
		font-size: 0.7rem;
		padding: 0.1rem 0.5rem;
		border-radius: 999px;
		color: var(--tc-on-primary);
		background: var(--tc-primary);
	}
	.tc-panel-body {
		padding: 0.75rem;
		flex: 1;
	}

	/* kmwc-fixed-colors: the Pure Admin token sets are the demo. */
	/* ── Dracula (dark · purple) — from @keenmate/pure-admin-theme-dracula ── */
	.tc-theme-dracula {
		--base-primary-color: #bd93f9;
		--base-primary-color-hover: #d4b9fb;
		--base-selected-bg: rgba(189, 147, 249, 0.15);
		--base-text-color-1: #f8f8f2;
		--base-text-color-3: #6272a4;
		--base-on-primary-text-color: #1a1a2e;
		--base-main-bg: #2d2f3d;
		--base-elevated-bg: #343746;
		--base-hover-bg: #343746;
		--base-active-bg: #44475a;
		--base-border-color: #44475a;
		--base-checkbox-border-color: #44475a;
		--base-input-bg: #282a36;
		--base-dropdown-bg: #2d2f3d;
		--base-dropdown-box-shadow: 0 8px 16px rgba(0, 0, 0, 0.4);
		--base-tooltip-bg: #343746;
		--base-tooltip-text-color: #f8f8f2;
		--base-danger-color: #ff5555;
		--base-success-color: #50fa7b;
	}
	/* ── Corporate (dark slate · blue) — from @keenmate/pure-admin-theme-corporate ── */
	.tc-theme-corporate {
		--base-primary-color: #0ea5e9;
		--base-primary-color-hover: #0284c7;
		--base-selected-bg: rgba(14, 165, 233, 0.12);
		--base-text-color-1: #f1f5f9;
		--base-text-color-3: #94a3b8;
		--base-on-primary-text-color: #ffffff;
		--base-main-bg: #1e293b;
		--base-elevated-bg: #334155;
		--base-hover-bg: #334155;
		--base-active-bg: #475569;
		--base-border-color: #475569;
		--base-checkbox-border-color: #64748b;
		--base-input-bg: #334155;
		--base-dropdown-bg: #1e293b;
		--base-dropdown-box-shadow: 0 8px 16px rgba(0, 0, 0, 0.4);
		--base-tooltip-bg: #475569;
		--base-tooltip-text-color: #f1f5f9;
		--base-danger-color: #ef4444;
		--base-success-color: #10b981;
	}

	/* === TH10 brand buttons — each in the accent of the theme it switches to; the kit button
	   supplies size/shape, .is-active a ring. */
	.theme-btn.is-active {
		outline: 2px solid var(--kmwc-text-color-1);
		outline-offset: 2px;
	}
	/* kmwc-fixed-colors: the palette swatches mirror each brand theme's literal accent. */
	.theme-btn {
		color: #ffffff;
	}
	.theme-btn--default { background: #3b82f6; }
	.theme-btn--material { background: #1976d2; }
	.theme-btn--neon { background: linear-gradient(135deg, #ff00ff 0%, #00ffff 100%); }
	.theme-btn--sharp { background: #000000; }
	.theme-btn--soft { background: #ff6b9d; }
	.theme-btn--forest { background: #2d6a4f; }
	.theme-btn--corporate { background: #bb0a30; }
	.theme-btn--glass {
		background: rgba(255, 255, 255, 0.55);
		color: #1f2937;
		backdrop-filter: blur(6px);
		border: 1px solid rgba(31, 41, 55, 0.2);
	}
	.theme-btn:hover {
		filter: brightness(1.1);
	}
</style>
