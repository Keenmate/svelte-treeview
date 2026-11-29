<script lang="ts">
	import Tree from '$lib/components/Tree.svelte';
	import type { LTreeNode } from '$lib/ltree/types.js';
	import type { ElementSize, DeviceClass, NodeTitleOverflow, NodeRenderContext } from '$lib/index.js';
	import iscoRaw from './isco08.json' with { type: 'json' };

	// Real data — the full ISCO-08 occupation classification (619 groups):
	// 10 major → 43 sub-major → 130 minor → 436 unit. Dot-separated `path`, ISCO
	// `value` as the id. Same dataset as web-multiselect's TR09 and web-treeview's page.
	type Isco = {
		label: string;
		value: string;
		path: string;
		fullTitle: string;
		selectable: boolean;
	};
	const iscoData = iscoRaw as Isco[];

	// Siblings at every level share a fixed digit-count, so a plain path compare sorts correctly.
	function sortByPath({ nodes: items }: { nodes: LTreeNode<Isco>[] }) {
		return [...items].sort((a, b) => a.path.localeCompare(b.path));
	}

	// The width buttons set the frame's width directly (a dragged handle sets it too), = web-treeview.
	function setFrameWidth(frame: HTMLElement | undefined, px: number) {
		if (frame) frame.style.width = `${px}px`;
	}

	// ── RS01: bindable containerSize → a $derived setting ──────────────────
	let box = $state<ElementSize>();
	// The whole point: a plain reactive derivation over the tree's OWN box.
	const isNarrow = $derived(!!box && box.width < 460);
	let frame1 = $state<HTMLElement>();
	let width1 = $state(620);

	// ── RS02: onContainerResize callback → device-adaptive depth ───────────
	let cbWidth = $state<number | null>(null);
	let device = $state<DeviceClass | null>(null);
	let adaptiveExpandLevel = $state(1);
	let frame2 = $state<HTMLElement>();
	let width2 = $state(620);

	const levelName: Record<number, string> = {
		0: 'major groups only',
		1: 'major → sub-major',
		2: 'down to minor groups'
	};

	// Capability first, then width.
	function resolveDepth(width: number, deviceClass: DeviceClass) {
		if (deviceClass === 'mobile' || width < 380) return 0;
		if (width < 560) return 1;
		return 2;
	}

	function onContainerResize({ size, deviceClass }: { size: ElementSize; deviceClass: DeviceClass }) {
		cbWidth = Math.round(size.width);
		device = deviceClass;
		adaptiveExpandLevel = resolveDepth(size.width, deviceClass);
	}

	// ── RS03: nodeTitleOverflow prop ───────────────────────────────────────
	let overflowMode = $state<NodeTitleOverflow>('ellipsis');
	const overflowModes: NodeTitleOverflow[] = ['wrap', 'ellipsis', 'info'];
</script>

<svelte:head>
	<title>Responsive &amp; Device-Adaptive - Svelte Treeview</title>
</svelte:head>

<header>
	<a href="/" class="back-link">&larr; Back to Examples</a>
	<h1>Responsive &amp; Device-Adaptive</h1>
	<p class="subtitle">
		The tree renders inline and never pops out — but it exposes a live signal of its own
		container box and the device, so <em>you</em> can adapt settings to the available space.
		One shared <code>ResizeObserver</code> feeds three surfaces: the bindable
		<code>containerSize</code>, the <code>onContainerResize</code> callback, and the
		<code>ctx</code> every render snippet receives (<code>deviceClass</code>,
		<code>container</code>). Every demo runs on the <strong>full ISCO-08 occupation
		classification</strong> — 619 groups, four levels deep.
	</p>
</header>

<!-- RS01 -->
<div class="card">
	<h2>RS01 · Container-Size Signal</h2>
	<p class="description">
		<code>bind:containerSize</code> gives you the tree's live border-box as reactive
		<code>$state</code>; a plain <code>$derived</code> (<code>box.width &lt; 460</code>) puts a
		<code>compact</code> class on the wrapper. Wide rows show the <strong>ISCO code + a device
		badge + the title</strong>; compact rows drop the code and tighten the indent so the long
		occupation titles still fit. The badge comes from the snippet's <code>ctx.deviceClass</code>.
		Drag the frame's resize handle (bottom-right) or use the width buttons and watch the readout
		flip.
	</p>

	<div class="controls">
		<span class="controls-label">Width:</span>
		{#each [360, 460, 620] as px (px)}
			<button
				class={width1 === px ? '' : 'secondary'}
				aria-pressed={width1 === px}
				onclick={() => { width1 = px; setFrameWidth(frame1, px); }}
			>{px}px</button>
		{/each}
	</div>

	<div class="output">
		<p class="output-label">Live signal (the tree's own border-box):</p>
		<pre>containerSize = {box ? `{ width: ${Math.round(box.width)}, height: ${Math.round(box.height)} }` : '(measuring…)'}
width &lt; 460 → {isNarrow}   ·   {isNarrow ? 'compact rows (badge + title)' : 'comfortable rows (code + badge + title)'}</pre>
	</div>

	<div class="resize-frame rs-frame" bind:this={frame1} style="--kmwc-resize-frame-width: 620px" class:compact={isNarrow}>
		<Tree
			nodes={iscoData}
			idMember="value"
			sortCallback={sortByPath}
			displayValueMember="label"
			expandLevel={2}
			bind:containerSize={box}
		>
			{#snippet nodeTemplate(node: any, ctx: NodeRenderContext)}
				<span class="isco-row">
					<span class="isco-code">{node.data?.value}</span>
					<span class="dev-badge {ctx?.deviceClass}">{ctx?.deviceClass}</span>
					<span class="isco-label">{node.data?.label}</span>
				</span>
			{/snippet}
		</Tree>
	</div>
	<p class="form-text">↔ The frame has a native resize handle (bottom-right) — drag it to cross 460px.</p>

	<div class="code-block" data-language="svelte"><pre>{`${'<'}script lang="ts">
  import { Tree } from '@keenmate/svelte-treeview';
  import type { ElementSize } from '@keenmate/svelte-treeview';

  let box = $state<ElementSize>();
  // A plain reactive derivation over the tree's OWN container box:
  const isNarrow = $derived(!!box && box.width < 460);
${'<'}/script>

<div class:compact={isNarrow}>
  <Tree nodes={iscoData} idMember="value" displayValueMember="label"
        {sortCallback} bind:containerSize={box}>
    {#snippet nodeTemplate(node, ctx)}
      <span class="isco-row">
        <span class="isco-code">{node.data.value}</span>   <!-- hidden by .compact -->
        <span class="dev-badge {ctx.deviceClass}">{ctx.deviceClass}</span>
        <span class="isco-label">{node.data.label}</span>
      </span>
    {/snippet}
  </Tree>
</div>`}</pre></div>
</div>

<!-- RS02 -->
<div class="card">
	<h2>RS02 · Device-Adaptive Depth</h2>
	<p class="description">
		The <code>onContainerResize({'{'} size, deviceClass {'}'})</code> callback is the imperative
		twin — fired once on mount, then on every (throttled) resize. It also hands you the
		<strong>device class</strong> (<code>classifyDevice</code>: capability + physical size,
		orientation-robust), so you can pick settings by <em>both</em> device and width. With 619
		groups the natural knob is how much of the hierarchy to reveal: a roomy box opens down to
		minor groups, a tight one shows only the ten major groups.
	</p>

	<div class="controls">
		<span class="controls-label">Width:</span>
		{#each [360, 500, 620] as px (px)}
			<button
				class={width2 === px ? '' : 'secondary'}
				aria-pressed={width2 === px}
				onclick={() => { width2 = px; setFrameWidth(frame2, px); }}
			>{px}px</button>
		{/each}
	</div>

	<div class="output">
		<p class="output-label">Resolved config:</p>
		<pre>container = {cbWidth ?? '–'}px   ·   deviceClass = {device ?? '–'}
→ expandLevel = {adaptiveExpandLevel}   ({levelName[adaptiveExpandLevel]})</pre>
	</div>

	<div class="resize-frame rs-frame" bind:this={frame2} style="--kmwc-resize-frame-width: 620px">
		<Tree
			nodes={iscoData}
			idMember="value"
			sortCallback={sortByPath}
			displayValueMember="label"
			expandLevel={adaptiveExpandLevel}
			{onContainerResize}
		>
			{#snippet nodeTemplate(node: any)}
				<span class="isco-row">
					<span class="isco-code">{node.data?.value}</span>
					<span class="isco-label">{node.data?.label}</span>
				</span>
			{/snippet}
		</Tree>
	</div>
	<p class="form-text">↔ Drag the handle below ~380px to collapse to major groups only.</p>

	<div class="code-block" data-language="ts"><pre>{`import type { ElementSize, DeviceClass } from '@keenmate/svelte-treeview';

let expandLevel = $state(1);   // 0 = roots only

function onContainerResize({ size, deviceClass }: { size: ElementSize; deviceClass: DeviceClass }) {
  // capability first, then width
  if (deviceClass === 'mobile' || size.width < 380) expandLevel = 0; // major groups
  else if (size.width < 560)                        expandLevel = 1; // + sub-major
  else                                              expandLevel = 2; // + minor
}

// <Tree nodes={iscoData} idMember="value" displayValueMember="label"
//       {expandLevel} {onContainerResize} />`}</pre></div>
</div>

<!-- RS03 -->
<div class="card">
	<h2>RS03 · Label Overflow</h2>
	<p class="description">
		The companion to the responsive signal: what a node label does when it's wider than the row.
		<code>nodeTitleOverflow</code> takes <code>wrap</code> (the label wraps, the row grows
		taller), <code>ellipsis</code> (<strong>the default</strong> — one line, clipped with …), or
		<code>info</code> (ellipsis <em>plus</em> a trailing ⓘ that appears <strong>only on rows
		whose label is actually clipped</strong> — click it to reveal the full title; clipped rows also
		get a native <code>title</code>). ISCO occupation titles are long, so in this deliberately
		narrow frame the difference is obvious. It applies to the built-in label; a
		<code>nodeTemplate</code> owns its own layout.
	</p>

	<div class="note">
		<p class="note-title">Ellipsis &amp; uniform rows</p>
		<p>
			<code>ellipsis</code> keeps every row one line tall — which is exactly what the virtual
			scroller wants (uniform row height lets it place thousands of rows cheaply).
			<code>wrap</code> produces variable-height rows; fine for small trees, but it defeats the
			fixed-height fast path. For large datasets, prefer <code>ellipsis</code> or
			<code>info</code> over <code>wrap</code>.
		</p>
	</div>

	<div class="controls">
		<span class="controls-label">nodeTitleOverflow:</span>
		{#each overflowModes as m (m)}
			<button
				class={overflowMode === m ? '' : 'secondary'}
				aria-pressed={overflowMode === m}
				onclick={() => (overflowMode = m)}
			>{m}</button>
		{/each}
	</div>

	<div class="resize-frame rs-frame" style="--kmwc-resize-frame-width: 340px">
		<Tree
			nodes={iscoData}
			idMember="value"
			sortCallback={sortByPath}
			displayValueMember="label"
			expandLevel={3}
			nodeTitleOverflow={overflowMode}
		/>
	</div>
	<p class="form-text">In <code>info</code> mode, click the ⓘ on a long occupation title.</p>

	<div class="code-block" data-language="svelte"><pre>{`<Tree nodes={iscoData} idMember="value" displayValueMember="label" {sortCallback}
      nodeTitleOverflow="info" />   <!-- 'wrap' | 'ellipsis' (default) | 'info' -->`}</pre></div>
</div>

<!-- RS04 -->
<div class="card">
	<h2>RS04 · How the Signal Works</h2>
	<p class="description">
		The render snippets get the same signal on their last argument —
		<code>nodeTemplate(node, ctx)</code>, <code>icon(node, value, ctx)</code>,
		<code>tooltip(node, ctx)</code>. It is reactive: a resize or a device flip re-runs only the
		snippets that read it. No bindings, no listeners, no teardown on your side.
	</p>

	<div class="code-block" data-language="ts"><pre>{`interface NodeRenderContext {
  deviceClass: 'mobile' | 'tablet' | 'desktop'; // classifyDevice(): capability + size
  container: { width: number; height: number }; // the tree's OWN border-box, in px
  isExpanded:  boolean;
  isChecked:   boolean;
  isSelected:  boolean;
  isFocused:   boolean;
  level:       number;   // 1-based depth
  hasChildren: boolean;
  isReadonly:  boolean;
  isDisabled:  boolean;
}`}</pre></div>

	<table class="reference-table">
		<thead>
			<tr><th>Field</th><th>Type</th><th>Source</th></tr>
		</thead>
		<tbody>
			<tr><td><code>deviceClass</code></td><td><code>'mobile' | 'tablet' | 'desktop'</code></td><td><code>classifyDevice</code> + <code>observeEnvironment</code> (capability + physical size, orientation-robust)</td></tr>
			<tr><td><code>container</code></td><td><code>{'{'} width, height {'}'}</code></td><td><code>observeElementSize</code> on the tree's own container (shared <code>ResizeObserver</code>)</td></tr>
			<tr><td><code>isExpanded</code></td><td><code>boolean</code></td><td>live node state at render time</td></tr>
			<tr><td><code>isChecked</code></td><td><code>boolean</code></td><td>live node state (checkbox)</td></tr>
			<tr><td><code>isSelected</code></td><td><code>boolean</code></td><td>live node state (row selection)</td></tr>
			<tr><td><code>isFocused</code></td><td><code>boolean</code></td><td>live node state (keyboard focus)</td></tr>
			<tr><td><code>level</code></td><td><code>number</code></td><td>node depth (1-based)</td></tr>
			<tr><td><code>hasChildren</code></td><td><code>boolean</code></td><td>node has descendants</td></tr>
			<tr><td><code>isReadonly</code></td><td><code>boolean</code></td><td>the tree's <code>isReadonly</code></td></tr>
			<tr><td><code>isDisabled</code></td><td><code>boolean</code></td><td>the tree's <code>isDisabled</code></td></tr>
		</tbody>
	</table>

	<p class="description">
		The same primitives are re-exported for use <em>outside</em> the tree — the exact signal the
		tree consumes, so the app around it can react to the device and the width too.
		Zero-dependency, SSR-safe, ref-counted (one shared <code>matchMedia</code> /
		<code>ResizeObserver</code> for the whole page).
	</p>

	<div class="code-block" data-language="ts"><pre>{`import {
  observeViewport,     // continuous window size (throttled ~30ms)
  observeEnvironment,  // discrete flips only: breakpoint / orientation / pointer / hover
  observeElementSize,  // one element's border-box (shared ResizeObserver)
  classifyDevice       // 'mobile' | 'tablet' | 'desktop' (capability + size)
} from '@keenmate/svelte-treeview';

// Window + device:
const stop = observeViewport((env) => {
  const device = classifyDevice(env);          // orientation-robust
  toolbar = device === 'mobile' ? essentials : fullToolbar;
});

// A specific element's box (container queries in JS):
const stopBox = observeElementSize(el, ({ width }) => {
  el.classList.toggle('compact', width < 460);
});

// each returns an unsubscribe → call on teardown
stop(); stopBox();`}</pre></div>

	<div class="note">
		<p class="note-title">Where device &amp; container come from</p>
		<p>
			These primitives come 1:1 from <code>@keenmate/web-components-core/environment</code> (the
			engine every Keenmate web component uses), vendored under
			<code>src/lib/vendor/core/environment</code>. Detection is <strong>feature detection</strong>
			(media queries), not UA sniffing, so it reacts to an orientation flip, a resize, or plugging
			in a mouse. The tree itself changes nothing on this signal — it only surfaces it.
			<strong>Svelte-specific:</strong> <code>ctx</code> is reactive, so a snippet that reads
			<code>ctx.container</code> re-renders on every resize; in web-treeview a container resize
			updates <code>ctx.container</code> silently and only a device-class flip re-renders the rows.
		</p>
	</div>
</div>

<style>
	/* The devkit's .resize-frame (native handle, bottom-right) — a fixed height keeps the page still. */
	.rs-frame {
		--kmwc-resize-frame-min-width: 280px;
		height: 360px;
		margin-bottom: 1rem;
	}
	.isco-row {
		display: inline-flex;
		align-items: baseline;
		gap: 0.5rem;
		min-width: 0;
	}
	.isco-code {
		flex: none;
		font-family: var(--kmwc-mono-font-family);
		font-size: 0.72rem;
		color: var(--kmwc-text-color-on-accent);
		background: var(--kmwc-accent-color);
		border-radius: 4px;
		padding: 0.05rem 0.4rem;
	}
	.isco-label {
		min-width: 0;
	}
	/* A small per-row device badge (RS01) — driven by ctx.deviceClass. */
	.dev-badge {
		--tone: var(--kmwc-success-color);
		flex: none;
		font-size: 0.62rem;
		font-weight: 700;
		letter-spacing: 0.03em;
		text-transform: uppercase;
		border-radius: 4px;
		padding: 0.02rem 0.3rem;
		color: var(--tone);
		background: color-mix(in srgb, var(--tone) 16%, transparent);
	}
	.dev-badge.mobile {
		--tone: var(--kmwc-danger-color);
	}
	.dev-badge.tablet {
		--tone: var(--kmwc-warning-color);
	}
	/* RS01: the $derived flips this class, which adapts the rows to a tight box. */
	.compact :global(.stv__container) {
		--stv-indent-size: 0.45rem;
		font-size: 0.85rem;
	}
	.compact .isco-code {
		display: none;
	}
</style>
