<script lang="ts">
	import Tree from '$lib/components/Tree.svelte';
	import TreeProvider from '$lib/components/TreeProvider.svelte';
	import RenderModeSwitch from '../RenderModeSwitch.svelte';
	import { getTreeProps } from '../render-mode.svelte.js';
	import Node from '$lib/components/Node.svelte';
	import type { TreeEngine } from '$lib/core/TreeEngine.svelte.js';
	import type { LTreeNode } from '$lib/ltree/types.js';
	import WindowsExplorer from './WindowsExplorer.svelte';
	import IosFiles from './IosFiles.svelte';
	import LogPanel from '../../LogPanel.svelte';

	// ── CL01–CL05 sample data (= web-treeview's examples-custom-layout.html) ──
	type FileRow = { id: number; path: string; name: string; size: string };
	type GitRow = { id: number; path: string; name: string; status: 'new' | 'modified' | 'deleted' | null };
	type MenuRow = { id: number; path: string; name: string };

	const fileTree: FileRow[] = [
		{ id: 1, path: '1', name: 'src', size: '' },
		{ id: 2, path: '1.1', name: 'index.ts', size: '2.4 KB' },
		{ id: 3, path: '1.2', name: 'app.tsx', size: '5.1 KB' },
		{ id: 4, path: '1.3', name: 'styles.css', size: '1.8 KB' },
		{ id: 5, path: '1.4', name: 'utils.ts', size: '3.2 KB' },
		{ id: 6, path: '2', name: 'tests', size: '' },
		{ id: 7, path: '2.1', name: 'app.test.ts', size: '4.5 KB' },
		{ id: 8, path: '2.2', name: 'utils.test.ts', size: '2.1 KB' },
		{ id: 9, path: '3', name: 'package.json', size: '0.8 KB' },
		{ id: 10, path: '4', name: 'README.md', size: '1.2 KB' }
	];

	const gitTree: GitRow[] = [
		{ id: 1, path: '1', name: 'src', status: null },
		{ id: 2, path: '1.1', name: 'index.ts', status: 'modified' },
		{ id: 3, path: '1.2', name: 'app.tsx', status: null },
		{ id: 4, path: '1.3', name: 'new-feature.ts', status: 'new' },
		{ id: 5, path: '1.4', name: 'deprecated.ts', status: 'deleted' },
		{ id: 6, path: '2', name: 'config', status: null },
		{ id: 7, path: '2.1', name: 'settings.json', status: 'modified' },
		{ id: 8, path: '2.2', name: 'env.local', status: 'new' },
		{ id: 9, path: '3', name: 'package.json', status: 'modified' }
	];

	const menuTree: MenuRow[] = [
		{ id: 1, path: '1', name: 'Documents' },
		{ id: 2, path: '1.1', name: 'Report.pdf' },
		{ id: 3, path: '1.2', name: 'Presentation.pptx' },
		{ id: 4, path: '1.3', name: 'Notes.txt' },
		{ id: 5, path: '2', name: 'Images' },
		{ id: 6, path: '2.1', name: 'photo.jpg' },
		{ id: 7, path: '2.2', name: 'logo.png' },
		{ id: 8, path: '3', name: 'Downloads' },
		{ id: 9, path: '3.1', name: 'installer.exe' },
		{ id: 10, path: '3.2', name: 'archive.zip' }
	];
	const menuFolderCount = menuTree.filter((r) => !r.path.includes('.')).length;

	const fileIcons: Record<string, string> = {
		ts: '📜', tsx: '⚛️', js: '🟨', css: '🎨',
		json: '⚙️', md: '📖', html: '🌐',
		pdf: '📄', pptx: '📊', txt: '📝',
		jpg: '🖼️', png: '🖼️', exe: '📦', zip: '🗜️'
	};
	function getIcon(name: string): string {
		const parts = name.split('.');
		const ext = parts.length > 1 ? parts.pop()! : null;
		return ext ? (fileIcons[ext] || '📄') : '📁';
	}

	// ── CL04: empty & loading ──
	let cl04Nodes = $state.raw<MenuRow[]>([]);
	let isCl04Loading = $state(false);

	// ── CL08–CL10 sample data (the headless layouts) ──
	const sampleData = [
		{ id: 1, path: '1', name: 'Documents', icon: '📁', size: '2.4 GB', order: 10 },
		{ id: 2, path: '1.1', name: 'Work', icon: '💼', size: '1.1 GB', order: 10 },
		{ id: 3, path: '1.1.1', name: 'Reports', icon: '📊', size: '340 MB', order: 10 },
		{ id: 4, path: '1.1.2', name: 'Presentations', icon: '📽️', size: '780 MB', order: 20 },
		{ id: 5, path: '1.2', name: 'Personal', icon: '🏠', size: '1.3 GB', order: 20 },
		{ id: 6, path: '1.2.1', name: 'Photos', icon: '📷', size: '950 MB', order: 10 },
		{ id: 7, path: '1.2.2', name: 'Music', icon: '🎵', size: '380 MB', order: 20 },
		{ id: 8, path: '2', name: 'Downloads', icon: '⬇️', size: '5.1 GB', order: 20 },
		{ id: 9, path: '2.1', name: 'Software', icon: '💿', size: '3.2 GB', order: 10 },
		{ id: 10, path: '2.2', name: 'Media', icon: '🎬', size: '1.9 GB', order: 20 },
		{ id: 11, path: '3', name: 'Projects', icon: '🚀', size: '890 MB', order: 30 },
		{ id: 12, path: '3.1', name: 'Web App', icon: '🌐', size: '540 MB', order: 10 },
		{ id: 13, path: '3.1.1', name: 'Frontend', icon: '🎨', size: '210 MB', order: 10 },
		{ id: 14, path: '3.1.2', name: 'Backend', icon: '⚙️', size: '330 MB', order: 20 },
		{ id: 15, path: '3.2', name: 'Mobile App', icon: '📱', size: '350 MB', order: 20 }
	];

	type Item = (typeof sampleData)[0];

	// ── CL08: badge cloud ──
	let badgeSelected = $state<string | null>(null);

	// ── CL10: horizontal tokens (svelte-treeview only) ──
	let tokenDropLog = $state<string[]>([]);
	let tokenExpanded = $state(new Set<string>(['1', '2', '3']));

	function toggleToken(path: string) {
		const next = new Set(tokenExpanded);
		if (next.has(path)) {
			next.delete(path);
		} else {
			// Per-parent accordion: collapse siblings before expanding
			const lastDot = path.lastIndexOf('.');
			const parentPath = lastDot === -1 ? null : path.substring(0, lastDot);
			const depth = path.split('.').length;
			for (const ep of [...next]) {
				const epLastDot = ep.lastIndexOf('.');
				const epParent = epLastDot === -1 ? null : ep.substring(0, epLastDot);
				if (epParent === parentPath && ep.split('.').length === depth) {
					next.delete(ep);
				}
			}
			next.add(path);
		}
		tokenExpanded = next;
	}

	function expandAllTokens() {
		tokenExpanded = new Set(sampleData.map(d => d.path));
	}

	function collapseAllTokens() {
		tokenExpanded = new Set<string>();
	}

	// ── CL10: dendrograms (svelte-treeview only) ──
	let dendroExpanded = $state(new Set<string>(['1', '2', '3']));

	function toggleDendro(path: string) {
		const next = new Set(dendroExpanded);
		if (next.has(path)) next.delete(path);
		else next.add(path);
		dendroExpanded = next;
	}

	// Drag-drop log for dendrogram
	let dendroDropLog = $state<string[]>([]);

	function expandAllDendro() {
		dendroExpanded = new Set(sampleData.map(d => d.path));
	}

	function collapseAllDendro() {
		dendroExpanded = new Set<string>();
	}
</script>

<svelte:head>
	<title>Custom Layout - Svelte Treeview</title>
</svelte:head>

<!-- Recursive horizontal token node renderer (nested groups with drop zone pills) -->
{#snippet tokenNode(node: LTreeNode<Item>, getChildrenFn: (path: string) => LTreeNode<Item>[], ctrl: TreeEngine<Item>)}
	{@const depth = Math.min(node.path.split('.').length - 1, 3)}
	{@const isOpen = tokenExpanded.has(node.path)}
	{@const isDragging = ctrl.draggedNode?.path === node.path}
	{@const isDropTarget = ctrl.hoveredNodeForDrop?.path === node.path}
	{@const dropPos = isDropTarget ? ctrl.activeDropPosition : null}
	{@const showZones = isDropTarget && !isDragging}
	<div class="hz-token-group">
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div class="hz-token-wrapper" role="group" data-tree-path={node.path}>
			{#if showZones}<div class="hz-hitbox"></div>{/if}
			<button class="hz-token hz-depth-{depth}"
				class:hz-dragging={isDragging}
				onclick={() => { if (node.hasChildren) toggleToken(node.path); }}
			>
				<span class="hz-token-icon">{node.data?.icon}</span>
				<span class="hz-token-name">{node.data?.name}</span>
				{#if node.hasChildren}
					<span class="hz-token-badge">{getChildrenFn(node.path).length}</span>
					<span class="hz-token-chevron" class:hz-open={isOpen}>&#x25B8;</span>
				{/if}
			</button>

			{#if showZones}
				<div role="button" tabindex="-1" class="hz-zone hz-zone-before" data-drop-position="before"
					class:hz-zone-active={dropPos === 'before'}
				>Before</div>
				<div role="button" tabindex="-1" class="hz-zone hz-zone-after" data-drop-position="after"
					class:hz-zone-active={dropPos === 'after'}
				>After</div>
				<div role="button" tabindex="-1" class="hz-zone hz-zone-child" data-drop-position="child"
					class:hz-zone-active={dropPos === 'child'}
				>Child</div>
			{/if}
		</div>

		{#if node.hasChildren && isOpen}
			<div class="hz-children-group hz-children-depth-{depth}">
				{#each getChildrenFn(node.path) as child (child.id)}
					{@render tokenNode(child, getChildrenFn, ctrl)}
				{/each}
			</div>
		{/if}
	</div>
{/snippet}

<!-- Recursive dendrogram node renderer (with explicit drop zone pills) -->
{#snippet dendroNode(node: LTreeNode<Item>, getChildrenFn: (path: string) => LTreeNode<Item>[], ctrl: TreeEngine<Item>)}
	{@const depth = Math.min(node.path.split('.').length - 1, 3)}
	{@const isOpen = dendroExpanded.has(node.path)}
	{@const isDragging = ctrl.draggedNode?.path === node.path}
	{@const isDropTarget = ctrl.hoveredNodeForDrop?.path === node.path}
	{@const dropPos = isDropTarget ? ctrl.activeDropPosition : null}
	{@const showZones = isDropTarget && !isDragging}
	<div class="dg-row">
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div class="dg-node-wrapper" role="group" data-tree-path={node.path}>
			{#if showZones}<div class="dg-hitbox"></div>{/if}
			<button
				class="dg-label dg-depth-{depth}"
				class:dg-expandable={node.hasChildren}
				class:dg-dragging={isDragging}
				onclick={() => { if (node.hasChildren) toggleDendro(node.path); }}
			>
				<span class="dg-node-icon">{node.data?.icon}</span>
				<span class="dg-node-name">{node.data?.name}</span>
				{#if node.hasChildren}
					<span class="dg-chevron" class:dg-open={isOpen}>&#x25B8;</span>
				{/if}
			</button>
			{#if showZones}
				<div role="button" tabindex="-1" class="dg-zone dg-zone-before" data-drop-position="before"
					class:dg-zone-active={dropPos === 'before'}
				>Before</div>
				<div role="button" tabindex="-1" class="dg-zone dg-zone-after" data-drop-position="after"
					class:dg-zone-active={dropPos === 'after'}
				>After</div>
				<div role="button" tabindex="-1" class="dg-zone dg-zone-child" data-drop-position="child"
					class:dg-zone-active={dropPos === 'child'}
				>Child</div>
			{/if}
		</div>
		{#if node.hasChildren && isOpen}
			<div class="dg-bridge"></div>
			<div class="dg-children">
				{#each getChildrenFn(node.path) as child (child.id)}
					<div class="dg-branch">
						{@render dendroNode(child, getChildrenFn, ctrl)}
					</div>
				{/each}
			</div>
		{/if}
	</div>
{/snippet}

<!-- Recursive vertical dendrogram node renderer (top-to-bottom, with explicit drop zone pills) -->
{#snippet vertDendroNode(node: LTreeNode<Item>, getChildrenFn: (path: string) => LTreeNode<Item>[], ctrl: TreeEngine<Item>)}
	{@const depth = Math.min(node.path.split('.').length - 1, 3)}
	{@const isOpen = dendroExpanded.has(node.path)}
	{@const isDragging = ctrl.draggedNode?.path === node.path}
	{@const isDropTarget = ctrl.hoveredNodeForDrop?.path === node.path}
	{@const dropPos = isDropTarget ? ctrl.activeDropPosition : null}
	{@const showZones = isDropTarget && !isDragging}
	<div class="vdg-subtree">
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div class="vdg-node-wrapper" role="group" data-tree-path={node.path}>
			{#if showZones}<div class="vdg-hitbox"></div>{/if}
			<button
				class="vdg-label vdg-depth-{depth}"
				class:vdg-expandable={node.hasChildren}
				class:vdg-dragging={isDragging}
				onclick={() => { if (node.hasChildren) toggleDendro(node.path); }}
			>
				<span class="vdg-node-icon">{node.data?.icon}</span>
				<span class="vdg-node-name">{node.data?.name}</span>
				{#if node.hasChildren}
					<span class="vdg-chevron" class:vdg-open={isOpen}>&#x25B8;</span>
				{/if}
			</button>
			{#if showZones}
				<div role="button" tabindex="-1" class="vdg-zone vdg-zone-before" data-drop-position="before"
					class:vdg-zone-active={dropPos === 'before'}
				>Before</div>
				<div role="button" tabindex="-1" class="vdg-zone vdg-zone-after" data-drop-position="after"
					class:vdg-zone-active={dropPos === 'after'}
				>After</div>
				<div role="button" tabindex="-1" class="vdg-zone vdg-zone-child" data-drop-position="child"
					class:vdg-zone-active={dropPos === 'child'}
				>Child</div>
			{/if}
		</div>
		{#if node.hasChildren && isOpen}
			<div class="vdg-stem"></div>
			<div class="vdg-children">
				{#each getChildrenFn(node.path) as child (child.id)}
					<div class="vdg-branch">
						{@render vertDendroNode(child, getChildrenFn, ctrl)}
					</div>
				{/each}
			</div>
		{/if}
	</div>
{/snippet}


<header class="example-header">
	<a href="/" class="back-link">&larr; Back to Examples</a>
	<h1>Custom Layouts</h1>
	<p class="subtitle">
		Custom node templates, badges, header / footer and empty / loading slots, icon sets, two
		file-explorer clones and headless layouts on the same tree engine.
	</p>
	<RenderModeSwitch />
</header>

<!-- ================================================================== -->
<!-- CL01 · Custom Node Template                                        -->
<!-- ================================================================== -->
<div class="card">
	<h2>CL01 · Custom Node Template</h2>
	<p>
		Use the <code>nodeTemplate</code> snippet to render custom markup for each tree node. It
		receives <code>(node, ctx)</code>: the <code>LTreeNode</code> and the render state
		(<code>isExpanded</code>, <code>level</code>, &hellip;), and renders the content of
		<code>.stv__node-content</code>. This example shows file-type icons and sizes.
	</p>

	<div class="tree-container" data-testid="cl01-tree">
		<Tree nodes={fileTree} displayValueMember="name" expandLevel={2} iconSet="plus-minus" {...getTreeProps()}>
			{#snippet nodeTemplate(node: LTreeNode<FileRow>)}
				<div class="custom-node">
					<span class="file-icon">{getIcon(node.data?.name ?? '')}</span>
					<span class="name">{node.data?.name}</span>
					{#if node.data?.size}<span class="file-size">{node.data.size}</span>{/if}
				</div>
			{/snippet}
		</Tree>
	</div>

	<div class="code-block" data-language="svelte">
<pre>{`<Tree nodes={fileTree} displayValueMember="name" expandLevel={2}>
  {#snippet nodeTemplate(node)}
    <div class="custom-node">
      <span class="file-icon">{getIcon(node.data?.name)}</span>
      <span class="name">{node.data?.name}</span>
      {#if node.data?.size}<span class="file-size">{node.data.size}</span>{/if}
    </div>
  {/snippet}
</Tree>`}</pre>
	</div>
</div>

<!-- ================================================================== -->
<!-- CL02 · Status Badges                                               -->
<!-- ================================================================== -->
<div class="card">
	<h2>CL02 · Status Badges</h2>
	<p>
		The same <code>nodeTemplate</code> snippet can add dynamic badges that reflect per-node state
		(new, modified, deleted) &mdash; here a git-style status column.
	</p>

	<div class="tree-container" data-testid="cl02-tree">
		<Tree nodes={gitTree} displayValueMember="name" expandLevel={2} iconSet="arrow" {...getTreeProps()}>
			{#snippet nodeTemplate(node: LTreeNode<GitRow>)}
				<div class="custom-node">
					<span class="file-icon">{getIcon(node.data?.name ?? '')}</span>
					<span class="name">{node.data?.name}</span>
					{#if node.data?.status}
						<span class="node-badge badge-{node.data.status}">{node.data.status.toUpperCase()}</span>
					{/if}
				</div>
			{/snippet}
		</Tree>
	</div>
</div>

<!-- ================================================================== -->
<!-- CL03 · Header & Footer Slots                                       -->
<!-- ================================================================== -->
<div class="card">
	<h2>CL03 · Header &amp; Footer Slots</h2>
	<p>
		Add custom chrome above and below the rows with the <code>treeHeader</code> and
		<code>treeFooter</code> snippets.
	</p>

	<div class="tree-container" data-testid="cl03-tree">
		<Tree nodes={menuTree} displayValueMember="name" expandLevel={1} iconSet="triangle" {...getTreeProps()}>
			{#snippet treeHeader()}
				<div class="cl-header">
					<span>📁</span>
					<strong>File Browser</strong>
					<span class="cl-header__count">{menuTree.length} items</span>
				</div>
			{/snippet}
			{#snippet treeFooter()}
				<div class="cl-footer">{menuFolderCount} folders · {menuTree.length - menuFolderCount} files</div>
			{/snippet}
		</Tree>
	</div>

	<div class="code-block" data-language="svelte">
<pre>{`<Tree nodes={menuTree} displayValueMember="name">
  {#snippet treeHeader()}<div class="my-header">📁 File Browser</div>{/snippet}
  {#snippet treeFooter()}<div class="my-footer">3 folders · 7 files</div>{/snippet}
</Tree>`}</pre>
	</div>
</div>

<!-- ================================================================== -->
<!-- CL04 · Empty & Loading States                                      -->
<!-- ================================================================== -->
<div class="card">
	<h2>CL04 · Empty &amp; Loading States</h2>
	<p>
		Customize what appears when the tree has no data (the <code>noData</code> snippet) or is
		loading (the <code>loadingPlaceholder</code> snippet + the <code>isLoading</code> prop).
	</p>

	<div class="controls">
		<button onclick={() => { isCl04Loading = false; cl04Nodes = []; }}>Show Empty State</button>
		<button onclick={() => { isCl04Loading = true; }}>Show Loading State</button>
		<button class="btn-outline" onclick={() => { isCl04Loading = false; cl04Nodes = menuTree; }}>Load Data</button>
	</div>

	<div class="tree-container" data-testid="cl04-tree">
		<Tree nodes={cl04Nodes} displayValueMember="name" expandLevel={2} isLoading={isCl04Loading} {...getTreeProps()}>
			{#snippet noData()}
				<div class="empty-state">
					<div class="icon">🍃</div>
					<p>No items to display</p>
					<p class="empty-state__hint">Add some data to get started</p>
				</div>
			{/snippet}
			{#snippet loadingPlaceholder()}
				<div class="loading-state">
					<div class="spinner"></div>
					<span>Loading tree data...</span>
				</div>
			{/snippet}
		</Tree>
	</div>

	<div class="code-block" data-language="svelte">
<pre>{`<Tree nodes={rows} isLoading={isLoading}>
  {#snippet noData()}<div class="empty-state">🍃 No items</div>{/snippet}
  {#snippet loadingPlaceholder()}
    <div class="loading-state"><span class="spinner"></span> Loading…</div>
  {/snippet}
</Tree>

isLoading = true;   // show the loading template
isLoading = false;
rows = [];          // empty → the noData snippet
rows = someRows;    // populated → the tree`}</pre>
	</div>
</div>

<!-- ================================================================== -->
<!-- CL05 · Toggle-Icon Modes & Icon Sets                               -->
<!-- ================================================================== -->
<div class="card">
	<h2>CL05 · Toggle-Icon Modes &amp; Icon Sets</h2>
	<p>
		The disclosure glyph is driven by <code>iconSet</code> (<code>chevron</code> |
		<code>triangle</code> | <code>plus-minus</code> | <code>arrow</code>) plus
		<code>toggleIconMode</code> (<code>rotate</code> = one glyph that rotates 90&deg;, or
		<code>swap</code> = two glyphs). Leaf rows can carry a class glyph via
		<code>leafIconClass</code> (e.g. FontAwesome, loaded by the page); per-node icons go through
		<code>iconMember</code> / <code>renderIconCallback</code>.
	</p>

	<h3 class="mt-1">Built-in icon sets (no FontAwesome)</h3>
	<div class="grid" style="--grid-min: 260px; --grid-gap: 1.5rem;">
		{#each [
			{ set: 'chevron', label: 'chevron (default, rotate)' },
			{ set: 'triangle', label: 'triangle' },
			{ set: 'plus-minus', label: 'plus-minus' },
			{ set: 'arrow', label: 'arrow' }
		] as const as entry (entry.set)}
			<div>
				<p class="demo-label">{entry.label}</p>
				<div class="tree-container" data-testid="cl05-{entry.set}">
					<Tree nodes={menuTree} displayValueMember="name" expandLevel={2} iconSet={entry.set} {...getTreeProps()} />
				</div>
			</div>
		{/each}
	</div>

	<div class="code-block mt-1" data-language="svelte">
<pre>{`<!-- Built-in — no FontAwesome needed -->
<Tree iconSet="triangle" ... />

<!-- Swap mode — the set's expand / collapse glyph pair -->
<Tree iconSet="plus-minus" toggleIconMode="swap" ... />`}</pre>
	</div>
</div>

<!-- ================================================================== -->
<!-- CL06 · Windows File Explorer                                       -->
<!-- ================================================================== -->
<div class="card">
	<h2>CL06 · Windows File Explorer</h2>
	<p>
		A near-complete Windows File Explorer where <strong>both panes are
		<code>&lt;Tree&gt;</code></strong> with custom <code>nodeTemplate</code> renderers: the
		left is the folder nav tree, the right is a flat <code>&lt;Tree&gt;</code> rendering the
		details list as a 4-column grid (the columns line up because each row's content is a CSS
		grid sharing the header's track template). Selection, keyboard navigation, the
		right-click context menu (<code>getContextMenuItemsCallback</code>) and
		double-click-to-open (<code>onNodeDoubleClick</code>) all come from the library; rows are
		tagged folder/file via the <code>getNodeClassCallback</code> hook. Click a folder (either pane) to
		browse, double-click to open, use the breadcrumb / Back / Forward / Up to navigate, sort
		by any column, search the current folder and its subfolders (results show where each hit
		lives, with <code>*.dll</code>-style wildcards), and create / rename / delete folders.
		Panes stay in sync via <code>expandNodes()</code> / <code>focusNode()</code>. It opens on
		a real <code>C:\Windows</code> tree — 32 folders with multi-level subfolders and files.
	</p>
	<WindowsExplorer />
</div>

<!-- ================================================================== -->
<!-- CL07 · iOS Files Explorer (headless)                               -->
<!-- ================================================================== -->
<div class="card">
	<h2>CL07 · iOS Files Explorer (headless <code>&lt;TreeProvider&gt;</code>)</h2>
	<p>
		This whole UI renders <strong>without</strong> <code>&lt;Tree&gt;</code>. One headless
		<code>&lt;TreeProvider&gt;</code> owns the hierarchy (138 real Notepad++ files, paths
		separated by <code>/</code>); its <code>children</code> snippet draws the iOS phone frame,
		nav, search, sort, breadcrumbs, file list and detail sheet. Drill into folders, search the
		current folder and everything below it, sort, and tap a file for its details.
	</p>

	<div class="grid-2" style="align-items: start">
		<IosFiles />

		<div class="card">
			<h3>One controller, your markup</h3>
			<p>
				<code>&lt;TreeProvider&gt;</code> builds the same <code>TreeEngine</code> as
				<code>&lt;Tree&gt;</code> and hands it to its <code>children</code> snippet &mdash; Svelte
				re-renders whatever reads it.
			</p>
			<div class="note">
				<div class="note-title">No tree rows used</div>
				Everything visible is the snippet's own markup; the engine only answers questions.
			</div>
			<h3>Controller APIs used</h3>
			<ul>
				<li><code>ctrl.getChildren(path)</code> &mdash; folder contents</li>
				<li><code>ctrl.flatNodesToRender</code> &mdash; all nodes (deep search)</li>
				<li><code>node.data</code> &mdash; original user data</li>
				<li><code>node.path</code> &mdash; LTree path</li>
			</ul>
			<p>
				web-treeview's page renders the same phone from a headless <code>TreeViewState</code>,
				with a Vanilla / lit-html toggle (web-treeview only).
			</p>
		</div>
	</div>
</div>

<!-- ================================================================== -->
<!-- CL08 · Badge Cloud (headless)                                      -->
<!-- ================================================================== -->
<div class="card">
	<h2>CL08 · Badge Cloud (headless)</h2>
	<p>
		All leaf nodes rendered as badges in a tag cloud; hover shows the path. The controller's
		<code>flatNodesToRender</code> provides the node list (everything expanded), sorted by name.
	</p>

	<TreeProvider nodes={sampleData} displayValueMember="name" expandLevel={99}>
		{#snippet children(ctrl: TreeEngine<Item>)}
			{@const leaves = ctrl.flatNodesToRender.filter((n) => !n.hasChildren)}
			<div class="badge-cloud" data-testid="badge-cloud">
				{#each leaves as node (node.path)}
					<button
						class="cloud-badge"
						class:cloud-badge--active={badgeSelected === node.path}
						title="Path: {node.path}"
						onclick={() => { badgeSelected = node.path; }}
					>
						{node.data?.icon} {node.data?.name}
						<span class="cloud-badge__size">{node.data?.size}</span>
					</button>
				{/each}
			</div>

			{#if badgeSelected}
				{@const node = ctrl.getNodeByPath(badgeSelected)}
				{#if node}
					<div class="output" data-testid="badge-output">
						<p class="output-label">Selected badge:</p>
						<p>{node.data?.icon} {node.data?.name} &mdash; path: {node.path}, size: {node.data?.size}</p>
					</div>
				{/if}
			{/if}
		{/snippet}
	</TreeProvider>
</div>

<!-- ================================================================== -->
<!-- CL09 · Controller API (headless)                                   -->
<!-- ================================================================== -->
<div class="card">
	<h2>CL09 · Controller API (headless)</h2>
	<p>
		The controller's methods and state, used directly: <code>expandAll</code>,
		<code>collapseAll</code>, <code>expandNodes</code>, <code>getChildren</code> and
		<code>statistics</code>; the rows below are drawn from <code>flatNodesToRender</code>
		(here with the library's own <code>&lt;Node&gt;</code> component &mdash; Svelte only; the
		web-treeview page draws plain rows).
	</p>

	<TreeProvider nodes={sampleData} displayValueMember="name" expandLevel={1}>
		{#snippet children(ctrl: TreeEngine<Item>)}
			{@const stats = ctrl.statistics}
			<div class="grid api-grid">
				<div class="demo-card" data-testid="api-stats">
					<h3>Statistics</h3>
					<ul class="stat-list">
						<li><strong>Total nodes:</strong> {stats?.nodeCount ?? 0}</li>
						<li><strong>Max depth:</strong> {stats?.maxLevel ?? 0}</li>
						<li><strong>Root nodes:</strong> {ctrl.tree.tree.length}</li>
						<li><strong>Visible rows:</strong> {ctrl.flatNodesToRender.length}</li>
					</ul>
				</div>

				<div class="demo-card">
					<h3>Actions</h3>
					<div class="controls">
						<button onclick={() => ctrl.expandAll()}>Expand All</button>
						<button onclick={() => ctrl.collapseAll()}>Collapse All</button>
						<button onclick={() => ctrl.expandNodes('3.1')}>Expand 3.1</button>
					</div>
				</div>

				<div class="demo-card" data-testid="api-children">
					<h3>getChildren("1")</h3>
					<ul class="stat-list">
						{#each ctrl.getChildren('1') as child (child.path)}
							<li>{child.data?.icon} {child.data?.name} ({child.path})</li>
						{/each}
					</ul>
				</div>
			</div>

			<div class="tree-container" data-testid="api-rows">
				<div class="stv__container">
					<div class="stv__tree stv__tree--flat">
						{#each ctrl.flatNodesToRender as node (node.id + '|' + node.path + '|' + node.hasChildren)}
							<Node
								{node}
								isDragInProgress={false}
								hoveredNodeForDropPath={null}
								activeDropPosition={null}
								dropOperation={'move'}
							>
								{#snippet children(nodeData: any)}
									<span>{nodeData.data?.icon} {nodeData.data?.name}</span>
								{/snippet}
							</Node>
						{/each}
					</div>
				</div>
			</div>
		{/snippet}
	</TreeProvider>
</div>

<!-- ================================================================== -->
<!-- CL10 · Drag-and-drop custom layouts (svelte-treeview only)         -->
<!-- ================================================================== -->
<div class="card">
	<h2>CL10 · Drag-and-Drop Custom Layouts</h2>
	<p>
		<strong>svelte-treeview only.</strong> <code>ctrl.attachPointerDrag(container)</code> gives any
		markup the library's pointer drag: a press inside a <code>[data-tree-path]</code> element drags
		that node, the nearest <code>[data-tree-path]</code> under the pointer is the drop target, and
		<code>[data-drop-position="before|after|child"]</code> pads inside it fix the position. The move
		itself is the library's (sorted by <code>orderMember</code>). web-treeview's pointer drag is
		wired to its own renderer, so its page has no counterpart for this section.
	</p>

	<h3>Horizontal tokens</h3>
	<p>
		Nodes as <strong>pill tokens</strong> in nested flex-wrap groups. Click a folder token to
		expand / collapse its children into a bordered sub-group. Drag a token, hover another to see
		<strong>Before / After / Child</strong> drop-zone pills.
	</p>
	<TreeProvider
		nodes={sampleData}
		displayValueMember="name"
		orderMember="order"
		expandLevel={1}
		dragDropMode="self"
		onNodeDrop={({ source, target, position }) => {
			const draggedNode = source.node;
			const dropNode = target?.node ?? null;
			tokenDropLog = [`Moved "${draggedNode?.data?.name}" ${position} "${dropNode?.data?.name}"`, ...tokenDropLog.slice(0, 4)];
			if (position === 'child' && dropNode) {
				tokenExpanded = new Set([...tokenExpanded, dropNode.path]);
			}
		}}
	>
		{#snippet children(ctrl: TreeEngine<Item>)}
			<div class="controls">
				<button onclick={() => expandAllTokens()}>Expand All</button>
				<button class="btn-outline" onclick={() => collapseAllTokens()}>Collapse All</button>
			</div>
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<div class="hz-container" role="group" {@attach (el) => ctrl.attachPointerDrag(el)}>
				{#key ctrl.tree.changeTracker}
					{#each ctrl.tree.tree as rootNode (rootNode.id)}
						{@render tokenNode(rootNode, (path: string) => ctrl.getChildren(path), ctrl)}
					{/each}
				{/key}
			</div>
			{#if tokenDropLog.length > 0}
				<div class="output">
					<p class="output-label">Drop log:</p>
					<LogPanel entries={tokenDropLog} shouldFollow={false} />
				</div>
			{/if}
		{/snippet}
	</TreeProvider>

	<h3 class="mt-1">Dendrogram (left to right)</h3>
	<p>
		A horizontal org-chart layout with CSS-drawn connecting lines. Drag a node, then hover over
		another node to see the drop-zone pills; move onto <em>Before</em>, <em>After</em> or
		<em>Child</em> and drop. Click a node with children to expand or collapse it.
	</p>
	<TreeProvider
		nodes={sampleData}
		displayValueMember="name"
		orderMember="order"
		expandLevel={1}
		dragDropMode="self"
		onNodeDrop={({ source, target, position }) => {
			const draggedNode = source.node;
			const dropNode = target?.node ?? null;
			const msg = `Moved "${draggedNode?.data?.name}" ${position} "${dropNode?.data?.name ?? 'root'}"`;
			dendroDropLog = [msg, ...dendroDropLog.slice(0, 4)];
			// Expand target if dropping as child
			if (position === 'child' && dropNode) {
				dendroExpanded = new Set([...dendroExpanded, dropNode.path]);
			}
		}}
	>
		{#snippet children(ctrl: TreeEngine<Item>)}
			<div class="controls">
				<button onclick={() => expandAllDendro()}>Expand All</button>
				<button class="btn-outline" onclick={() => collapseAllDendro()}>Collapse All</button>
			</div>
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<div class="dg-viewport" role="group" {@attach (el) => ctrl.attachPointerDrag(el)}>
				<div class="dg-canvas">
					{#key ctrl.tree.changeTracker}
						{#each ctrl.tree.tree as rootNode (rootNode.id)}
							<div class="dg-root-branch">
								{@render dendroNode(rootNode, (path: string) => ctrl.getChildren(path), ctrl)}
							</div>
						{/each}
					{/key}
				</div>
			</div>
			{#if dendroDropLog.length > 0}
				<div class="output">
					<p class="output-label">Drop log:</p>
					<LogPanel entries={dendroDropLog} shouldFollow={false} />
				</div>
			{/if}
		{/snippet}
	</TreeProvider>

	<h3 class="mt-1">Vertical dendrogram (top to bottom)</h3>
	<p>The same, top to bottom, under a virtual "File System" root. It shares the dendrogram's expansion and drop log.</p>
	<TreeProvider
		nodes={sampleData}
		displayValueMember="name"
		orderMember="order"
		expandLevel={1}
		dragDropMode="self"
		onNodeDrop={({ source, target, position }) => {
			const draggedNode = source.node;
			const dropNode = target?.node ?? null;
			const msg = `Moved "${draggedNode?.data?.name}" ${position} "${dropNode?.data?.name ?? 'root'}"`;
			dendroDropLog = [msg, ...dendroDropLog.slice(0, 4)];
			if (position === 'child' && dropNode) {
				dendroExpanded = new Set([...dendroExpanded, dropNode.path]);
			}
		}}
	>
		{#snippet children(ctrl: TreeEngine<Item>)}
			<div class="controls">
				<button onclick={() => expandAllDendro()}>Expand All</button>
				<button class="btn-outline" onclick={() => collapseAllDendro()}>Collapse All</button>
			</div>
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<div class="vdg-viewport" role="group" {@attach (el) => ctrl.attachPointerDrag(el)}>
				<!-- Virtual root connecting all top-level nodes -->
				<div class="vdg-subtree">
					<div class="vdg-label vdg-root-label">
						<span class="vdg-node-icon">🗂️</span>
						<span class="vdg-node-name">File System</span>
					</div>
					<div class="vdg-stem"></div>
					<div class="vdg-children">
						{#key ctrl.tree.changeTracker}
							{#each ctrl.tree.tree as rootNode (rootNode.id)}
								<div class="vdg-branch">
									{@render vertDendroNode(rootNode, (path: string) => ctrl.getChildren(path), ctrl)}
								</div>
							{/each}
						{/key}
					</div>
				</div>
			</div>
		{/snippet}
	</TreeProvider>
</div>

<!-- ================================================================== -->
<!-- CL11 · How it works                                                -->
<!-- ================================================================== -->
<div class="card">
	<h2>CL11 · How it works</h2>
	<p>
		Two complementary patterns power this page: <strong>render snippets</strong> on
		<code>&lt;Tree&gt;</code> (CL01&ndash;CL06), and the <strong>headless
		<code>&lt;TreeProvider&gt;</code></strong> for a 100%-custom UI (CL07&ndash;CL10).
	</p>

	<h3>Render snippets (on <code>&lt;Tree&gt;</code>)</h3>
	<table class="reference-table">
		<thead><tr><th>Snippet / prop</th><th>Signature</th><th>Renders</th></tr></thead>
		<tbody>
			<tr><td><code>nodeTemplate</code></td><td><code>(node, ctx)</code></td><td>a node row's content (absent = the built-in label)</td></tr>
			<tr><td><code>icon</code></td><td><code>(node, value, ctx)</code></td><td>a node's icon (wins over <code>renderIconCallback</code>)</td></tr>
			<tr><td><code>renderIconCallback</code> (prop)</td><td><code>(name, &#123; node, &hellip; &#125;) =&gt; string | null</code></td><td>maps an icon name to markup (<code>null</code> = not mine)</td></tr>
			<tr><td><code>treeHeader</code></td><td><code>()</code></td><td>chrome above the tree</td></tr>
			<tr><td><code>treeFooter</code></td><td><code>()</code></td><td>chrome below the tree</td></tr>
			<tr><td><code>noData</code></td><td><code>()</code></td><td>the no-data state (absent = the built-in text)</td></tr>
			<tr><td><code>loadingPlaceholder</code></td><td><code>()</code></td><td>the loading state (<code>isLoading</code>) &mdash; beats the page-wide <code>window.components.renderLoadingCallback</code></td></tr>
			<tr><td><code>tooltip</code> / <code>contextMenu</code> / <code>dropPlaceholder</code></td><td><code>(node, ctx)</code> / <code>(node, close)</code> / <code>()</code></td><td>a row's tooltip, a custom context menu, the empty-tree drop zone</td></tr>
		</tbody>
	</table>

	<h3>Headless controller (no tree rows)</h3>
	<div class="code-block" data-language="svelte">
<pre>{`<TreeProvider nodes={myData} treePathSeparator="/" expandLevel={99}>
  {#snippet children(ctrl)}
    <!-- ctrl.getChildren('Notepad++') → direct children of a path -->
    <!-- ctrl.flatNodesToRender       → every visible node -->
    <!-- ctrl.getNodeByPath(path)     → single node lookup -->
    <!-- ctrl.attachPointerDrag(el)   → drag-and-drop for your markup -->
    {#each ctrl.flatNodesToRender as node (node.path)}
      <div style="padding-left: {node.level}rem">{node.data?.name}</div>
    {/each}
  {/snippet}
</TreeProvider>`}</pre>
	</div>

	<div class="note">
		<p class="note-title">Why headless?</p>
		<p>
			When the target UI has nothing to do with a tree row &mdash; an iOS Files browser, an org
			chart, a badge cloud &mdash; skip the renderer entirely. Keep the controller for hierarchy,
			path math, search and drag-drop; own every pixel yourself.
		</p>
	</div>
</div>

<style>
	/* Page chrome (cards, controls, buttons, outputs, logs) is the devkit kit's. What stays
	   here are the custom UIs themselves — the point of the page. Generic colours read the
	   kit's --kmwc-* tokens (the iOS Files skin lives in IosFiles.svelte, Windows Explorer's in
	   WindowsExplorer.svelte). The snippet markup renders inside the trees but keeps this
	   component's scope, so plain selectors reach it. */

	/* ── CL01 custom node template ───────────────────────────────────── */
	.file-icon { display: inline-block; width: 20px; text-align: center; margin-right: 6px; }
	.file-size { margin-left: auto; color: var(--kmwc-text-color-3); font-size: 0.8rem; }
	.custom-node { display: flex; align-items: center; gap: 6px; width: 100%; padding: 2px 0; }
	.custom-node .name { font-weight: 500; }

	/* ── CL02 status badges ──────────────────────────────────────────── */
	.node-badge {
		--tone: var(--kmwc-neutral-color);
		display: inline-block;
		padding: 0.1rem 0.4rem;
		border-radius: 4px;
		font-size: 0.7rem;
		font-weight: 600;
		margin-left: 0.5rem;
		color: var(--tone);
		background: color-mix(in srgb, var(--tone) 16%, transparent);
	}
	.badge-new { --tone: var(--kmwc-success-color); }
	.badge-modified { --tone: var(--kmwc-warning-color); }
	.badge-deleted { --tone: var(--kmwc-danger-color); }

	/* ── CL03 header & footer ────────────────────────────────────────── */
	.cl-header {
		display: flex; align-items: center; gap: 6px;
		padding: 8px 12px;
		background: var(--kmwc-accent-light-bg);
		border-bottom: 1px solid var(--kmwc-accent-border-color);
		font-size: 0.85rem;
		color: var(--kmwc-accent-color);
	}
	.cl-header__count { margin-left: auto; opacity: 0.75; }
	.cl-footer {
		padding: 6px 12px;
		background: var(--kmwc-elevated-bg);
		border-top: 1px solid var(--kmwc-border-color);
		font-size: 0.75rem;
		color: var(--kmwc-text-color-3);
		text-align: center;
	}

	/* ── CL04 empty / loading states ─────────────────────────────────── */
	.empty-state {
		display: flex; flex-direction: column; align-items: center;
		justify-content: center; padding: 3rem; color: var(--kmwc-text-color-3);
	}
	.empty-state .icon { font-size: 3rem; margin-bottom: 1rem; }
	.empty-state__hint { font-size: 0.85rem; }
	.loading-state {
		display: flex; align-items: center; justify-content: center;
		padding: 3rem; gap: 0.75rem; color: var(--kmwc-text-color-3);
	}
	.spinner {
		width: 24px; height: 24px;
		border: 3px solid var(--kmwc-border-color); border-top-color: var(--kmwc-accent-color);
		border-radius: 50%; animation: spin 0.8s linear infinite;
	}
	@keyframes spin { to { transform: rotate(360deg); } }

	/* ── Badge cloud ─────────────────────────────────────────────────── */
	.badge-cloud {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		padding: 1rem 0;
	}
	.cloud-badge {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.5rem 0.85rem;
		background: var(--kmwc-main-bg);
		color: var(--kmwc-text-color-1);
		border: 1px solid var(--kmwc-border-color);
		border-radius: 999px;
		font-size: 0.9rem;
		transition: all 0.15s;
	}
	.cloud-badge:hover {
		background: var(--kmwc-main-bg);
		border-color: var(--kmwc-accent-color);
		box-shadow: 0 2px 4px var(--kmwc-accent-shadow-color);
	}
	.cloud-badge--active,
	.cloud-badge--active:hover {
		background: var(--kmwc-accent-color);
		color: var(--kmwc-text-color-on-accent);
		border-color: var(--kmwc-accent-color);
	}
	.cloud-badge__size {
		font-size: 0.75rem;
		color: var(--kmwc-text-color-3);
	}
	.cloud-badge--active .cloud-badge__size {
		color: inherit;
		opacity: 0.8;
	}

	/* ── Controller API ──────────────────────────────────────────────── */
	.api-grid {
		--grid-min: 200px;
		--grid-gap: 1rem;
		margin-bottom: 1rem;
	}
	.stat-list {
		list-style: none;
		font-size: 0.9rem;
	}
	.stat-list li {
		padding: 0.25rem 0;
	}

	/* ── Shared by the three drag-and-drop layouts (tokens, dendrograms) ── */
	.hz-container,
	.dg-viewport,
	.vdg-viewport {
		border: 1px solid var(--kmwc-border-color);
		border-radius: var(--kmwc-radius-md);
		background:
			radial-gradient(circle, color-mix(in srgb, var(--kmwc-text-color-1) 28%, transparent) 0.75px, transparent 0.75px),
			var(--kmwc-page-bg);
		background-size: 20px 20px;
	}

	/* The node chips (they are <button>s — the skin, not the kit's button look). */
	.hz-token,
	.dg-label,
	.vdg-label {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		background: var(--kmwc-main-bg);
		border: 1.5px solid var(--kmwc-border-color);
		font-family: var(--kmwc-mono-font-family);
		color: var(--kmwc-text-color-1);
		white-space: nowrap;
		transition: all 0.15s ease;
		box-shadow: 0 1px 2px var(--kmwc-shadow-color);
	}
	.hz-token:hover,
	.dg-label:hover,
	.vdg-label:hover {
		background: var(--kmwc-main-bg);
	}
	.hz-token:hover,
	.dg-label.dg-expandable:hover,
	.vdg-label.vdg-expandable:hover {
		border-color: var(--kmwc-border-color-strong);
		box-shadow: 0 2px 8px var(--kmwc-shadow-color);
	}
	.hz-token,
	.dg-label,
	.vdg-label {
		cursor: grab;
		touch-action: none;
		user-select: none;
	}
	.hz-token:active,
	.dg-label:active,
	.vdg-label:active {
		cursor: grabbing;
	}
	.hz-dragging,
	.dg-dragging,
	.vdg-dragging {
		opacity: 0.4;
		box-shadow: none !important;
	}

	/* kmwc-fixed-colors: the depth legend (amber / teal / violet / pink) is data, not
	   chrome — the same hues in both themes; mid-tone so they read on light and dark. */
	:is(.hz-depth-0, .hz-children-depth-0, .dg-depth-0, .vdg-depth-0) { --cl-depth: #f59e0b; }
	:is(.hz-depth-1, .hz-children-depth-1, .dg-depth-1, .vdg-depth-1) { --cl-depth: #0d9488; }
	:is(.hz-depth-2, .hz-children-depth-2, .dg-depth-2, .vdg-depth-2) { --cl-depth: #7c3aed; }
	:is(.hz-depth-3, .hz-children-depth-3, .dg-depth-3, .vdg-depth-3) { --cl-depth: #ec4899; }

	.hz-token-icon,
	.dg-node-icon,
	.vdg-node-icon {
		font-size: 1rem;
		line-height: 1;
	}
	.hz-token-name,
	.dg-node-name,
	.vdg-node-name {
		font-weight: 500;
	}
	.hz-token-chevron,
	.dg-chevron,
	.vdg-chevron {
		font-size: 0.7rem;
		color: var(--kmwc-text-color-3);
		transition: transform 0.2s ease;
		margin-left: 0.15rem;
	}
	.hz-open,
	.dg-open,
	.vdg-open {
		transform: rotate(90deg);
	}

	.hz-token-wrapper,
	.dg-node-wrapper,
	.vdg-node-wrapper {
		position: relative;
		display: inline-flex;
		align-items: center;
	}
	/* Invisible expanded hitbox — catches drag events in the gap between chip and zones. */
	.hz-hitbox,
	.dg-hitbox,
	.vdg-hitbox {
		position: absolute;
		inset: -28px;
	}

	/* Drop-zone pills: one look, positioned per layout below. */
	.hz-zone,
	.dg-zone,
	.vdg-zone {
		position: absolute;
		font-size: 0.75rem;
		font-weight: 700;
		padding: 5px 14px;
		border-radius: 999px;
		white-space: nowrap;
		pointer-events: all;
		cursor: default;
		opacity: 0.85;
		transition: opacity 0.1s, box-shadow 0.1s, scale 0.1s;
		z-index: 21;
		user-select: none;
		animation: zone-in 0.15s ease-out;
	}
	@keyframes zone-in {
		from { opacity: 0; }
		to { opacity: 0.85; }
	}
	/* kmwc-fixed-colors: the drop-position legend (before = green, after = orange,
	   child = violet) — pastel pill + dark text, identical and legible in both themes. */
	.hz-zone-before,
	.dg-zone-before,
	.vdg-zone-before {
		--cl-zone-glow: rgba(34, 197, 94, 0.6);
		background: #bbf7d0;
		color: #14532d;
		border: 2px solid #4ade80;
	}
	.hz-zone-after,
	.dg-zone-after,
	.vdg-zone-after {
		--cl-zone-glow: rgba(249, 115, 22, 0.6);
		background: #fed7aa;
		color: #7c2d12;
		border: 2px solid #fb923c;
	}
	.hz-zone-child,
	.dg-zone-child,
	.vdg-zone-child {
		--cl-zone-glow: rgba(139, 92, 246, 0.6);
		background: #ddd6fe;
		color: #4c1d95;
		border: 2px solid #a78bfa;
	}
	.hz-zone-active,
	.dg-zone-active,
	.vdg-zone-active {
		opacity: 1 !important;
		scale: 1.08;
		box-shadow: 0 0 12px var(--cl-zone-glow);
	}
	/* Zones beside the chip … */
	.hz-zone-before,
	.vdg-zone-before {
		right: calc(100% + 4px);
		top: 50%;
		transform: translateY(-50%);
	}
	.hz-zone-after,
	.vdg-zone-after,
	.dg-zone-child {
		left: calc(100% + 4px);
		top: 50%;
		transform: translateY(-50%);
	}
	/* … above / below it. */
	.dg-zone-before {
		bottom: calc(100% + 4px);
		left: 50%;
		transform: translateX(-50%);
	}
	.hz-zone-child,
	.vdg-zone-child,
	.dg-zone-after {
		top: calc(100% + 4px);
		left: 50%;
		transform: translateX(-50%);
	}

	/* ── Horizontal Tokens ──────────────────────────────────────────── */
	.hz-container {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		padding: 1.5rem;
		min-height: 80px;
	}
	.hz-token-group {
		display: contents;
	}
	.hz-token {
		padding: 8px 16px;
		border-left: 3px solid var(--cl-depth, var(--kmwc-text-color-4));
		border-radius: 999px;
		font-size: 0.85rem;
	}
	.hz-token:hover {
		border-left-color: var(--cl-depth, var(--kmwc-text-color-4));
		transform: translateY(-1px);
	}
	.hz-token-badge {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 18px;
		height: 18px;
		padding: 0 5px;
		border-radius: 999px;
		background: var(--kmwc-elevated-bg);
		color: var(--kmwc-text-color-3);
		font-size: 0.7rem;
		font-weight: 700;
		line-height: 1;
	}
	/* Nested children group — bordered sub-container tinted by its depth. */
	.hz-children-group {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		padding: 10px 12px;
		border-radius: 10px;
		border: 1.5px dashed color-mix(in srgb, var(--cl-depth, var(--kmwc-border-color-strong)) 35%, transparent);
		background: color-mix(in srgb, var(--cl-depth, var(--kmwc-main-bg)) 4%, transparent);
		width: 100%;
		animation: hz-group-in 0.2s ease-out;
	}
	@keyframes hz-group-in {
		from { opacity: 0; transform: translateY(-4px); }
		to { opacity: 1; transform: translateY(0); }
	}

	/* ── Dendrogram (left to right) ─────────────────────────────────── */
	.dg-viewport {
		padding: 1.5rem 2rem;
		overflow-x: auto;
	}
	.dg-canvas {
		display: flex;
		flex-direction: column;
		min-width: fit-content;
	}
	.dg-root-branch + .dg-root-branch {
		margin-top: 0.75rem;
	}
	.dg-row {
		display: flex;
		align-items: flex-start;
	}
	.dg-label {
		height: 36px;
		padding: 0 0.75rem;
		border-left: 3px solid var(--cl-depth, var(--kmwc-text-color-4));
		border-radius: 6px;
		font-size: 0.82rem;
		cursor: default;
		flex-shrink: 0;
	}
	.dg-label.dg-expandable {
		cursor: pointer;
	}
	.dg-label.dg-expandable:hover {
		border-left-color: var(--cl-depth, var(--kmwc-text-color-4));
		transform: translateX(1px);
	}
	.dg-bridge {
		width: 28px;
		height: 0;
		border-top: 1.5px solid var(--kmwc-text-color-4);
		margin-top: 18px;
		flex-shrink: 0;
	}
	.dg-children {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		animation: dg-expand 0.2s ease-out;
	}
	@keyframes dg-expand {
		from { opacity: 0; transform: translateX(-8px); }
		to { opacity: 1; transform: translateX(0); }
	}
	.dg-branch {
		position: relative;
		padding-left: 28px;
	}
	/* Horizontal connector from rail to child node */
	.dg-branch::before {
		content: '';
		position: absolute;
		left: 0;
		top: 18px;
		width: 28px;
		height: 0;
		border-top: 1.5px solid var(--kmwc-text-color-4);
		pointer-events: none;
	}
	/* Vertical rail segment — extends into gap above to connect siblings */
	.dg-branch::after {
		content: '';
		position: absolute;
		left: 0;
		top: -0.75rem;
		bottom: 0;
		width: 0;
		border-left: 1.5px solid var(--kmwc-text-color-4);
		pointer-events: none;
	}
	/* First child: rail starts at node center */
	.dg-branch:first-child::after {
		top: 18px;
	}
	/* Last child: rail from gap above down to node center */
	.dg-branch:last-child::after {
		top: -0.75rem;
		bottom: auto;
		height: calc(19px + 0.75rem);
	}
	/* Only child: no vertical rail */
	.dg-branch:only-child::after {
		display: none;
	}

	/* ── Vertical Dendrogram (top to bottom) ────────────────────────── */
	.vdg-viewport {
		padding: 2rem;
		overflow: auto;
		display: flex;
		/* safe: a tree wider than the frame starts at the left edge and scrolls,
		   instead of overflowing past the (unreachable) left side. */
		justify-content: safe center;
	}
	.vdg-subtree {
		display: flex;
		flex-direction: column;
		align-items: center;
	}
	.vdg-label {
		height: 36px;
		padding: 0 0.75rem;
		border-top: 3px solid var(--cl-depth, var(--kmwc-text-color-4));
		border-radius: 6px;
		font-size: 0.82rem;
		cursor: default;
	}
	.vdg-label.vdg-expandable {
		cursor: pointer;
	}
	.vdg-label.vdg-expandable:hover {
		border-top-color: var(--cl-depth, var(--kmwc-text-color-4));
		transform: translateY(-1px);
	}
	.vdg-root-label {
		border-top-color: var(--kmwc-text-color-1);
		font-weight: 600;
	}
	.vdg-stem {
		width: 0;
		height: 16px;
		border-left: 1.5px solid var(--kmwc-text-color-4);
	}
	.vdg-children {
		display: flex;
		justify-content: center;
		animation: vdg-expand 0.2s ease-out;
	}
	@keyframes vdg-expand {
		from { opacity: 0; transform: translateY(-6px); }
		to { opacity: 1; transform: translateY(0); }
	}
	.vdg-branch {
		position: relative;
		padding: 16px 6px 0;
		display: flex;
		flex-direction: column;
		align-items: center;
	}
	/* Horizontal rail segment */
	.vdg-branch::before {
		content: '';
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 0;
		border-top: 1.5px solid var(--kmwc-text-color-4);
		pointer-events: none;
	}
	/* Vertical connector from rail down to child node */
	.vdg-branch::after {
		content: '';
		position: absolute;
		top: 0;
		left: 50%;
		height: 16px;
		width: 0;
		border-left: 1.5px solid var(--kmwc-text-color-4);
		pointer-events: none;
	}
	/* First child: rail from center to right only */
	.vdg-branch:first-child::before {
		left: 50%;
	}
	/* Last child: rail from left to center only */
	.vdg-branch:last-child::before {
		right: 50%;
	}
	/* Only child: no horizontal rail */
	.vdg-branch:only-child::before {
		display: none;
	}
</style>
