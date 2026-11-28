<script lang="ts">
	import Tree from '$lib/components/Tree.svelte';
	import ContextMenuItem from '$lib/components/ContextMenuItem.svelte';
	import ContextMenuDivider from '$lib/components/ContextMenuDivider.svelte';
	import type { LTreeNode } from '$lib/ltree/types.js';
	import { createMenuDivider, type TreeMenuContext, type TreeMenuEntry } from '$lib/core/menu.js';
	import RenderModeSwitch from '../RenderModeSwitch.svelte';
	import LogPanel, { logLine, type LogEntry } from '../../LogPanel.svelte';
	import { getTreeProps } from '../render-mode.svelte.js';

	type FileItem = {
		id: number;
		path: string;
		name: string;
		type: 'folder' | 'file';
		readonly?: boolean;
	};

	// The same tree as web-treeview's examples-context-menu.html. Q2 Report.pdf is read-only.
	const fileTree: FileItem[] = [
		{ id: 1, path: '1', name: 'Documents', type: 'folder' },
		{ id: 2, path: '1.1', name: 'Reports', type: 'folder' },
		{ id: 3, path: '1.1.1', name: 'Q1 Report.pdf', type: 'file' },
		{ id: 4, path: '1.1.2', name: 'Q2 Report.pdf', type: 'file', readonly: true },
		{ id: 5, path: '1.2', name: 'Notes.txt', type: 'file' },
		{ id: 6, path: '2', name: 'Images', type: 'folder' },
		{ id: 7, path: '2.1', name: 'Photo.jpg', type: 'file' },
		{ id: 8, path: '2.2', name: 'Logo.png', type: 'file' }
	];

	type LogVariant = 'info' | 'success' | 'warning' | 'danger';

	// ── CM01 · Callback approach ─────────────────────────────────────
	let cm1Log = $state<LogEntry[]>([]);
	const log1 = (name: string, detail: string, variant?: LogVariant): void => {
		cm1Log = [...cm1Log.slice(-9), logLine(name, detail, variant)];
	};

	// Core action items: `text`, `onClick(detail)`, `isDanger`, `children`; dividers via
	// createMenuDivider(text?). An enabled leaf closes the menu after its onClick.
	function getContextMenu({ node }: TreeMenuContext<FileItem>): TreeMenuEntry<FileItem>[] {
		const d = node.data!;
		const isFolder = d.type === 'folder';
		const isReadonly = !!d.readonly;
		const entries: TreeMenuEntry<FileItem>[] = [];

		if (isFolder) {
			entries.push({ id: 'new-file', icon: '📄', text: 'New File', shortcut: 'N', onClick: () => log1('New File', `in "${d.name}"`) });
			entries.push({ id: 'new-folder', icon: '📁', text: 'New Folder', shortcut: 'Shift+N', onClick: () => log1('New Folder', `in "${d.name}"`) });
			entries.push(createMenuDivider());
		}

		entries.push({ id: 'copy', icon: '📋', text: 'Copy', shortcut: 'C', onClick: () => log1('Copy', `"${d.name}"`) });
		entries.push({ id: 'cut', icon: '✂️', text: 'Cut', shortcut: 'X', isDisabled: isReadonly, onClick: () => log1('Cut', `"${d.name}"`) });
		entries.push({ id: 'paste', icon: '📥', text: 'Paste', shortcut: 'V', isDisabled: !isFolder, onClick: () => log1('Paste', `into "${d.name}"`) });

		entries.push({
			id: 'export',
			icon: '📤',
			text: 'Export As...',
			children: [
				{ id: 'json', text: 'JSON', shortcut: 'J', onClick: () => log1('Export', `"${d.name}" as JSON`) },
				{ id: 'xml', text: 'XML', shortcut: 'X', onClick: () => log1('Export', `"${d.name}" as XML`) },
				{ id: 'csv', text: 'CSV', shortcut: 'C', onClick: () => log1('Export', `"${d.name}" as CSV`) }
			]
		});

		entries.push(createMenuDivider('Danger zone'));
		entries.push({ id: 'rename', icon: '✏️', text: 'Rename', shortcut: 'F2', isDisabled: isReadonly, onClick: () => log1('Rename', `"${d.name}"`) });
		entries.push({ id: 'delete', icon: '🗑️', text: 'Delete', isDanger: true, isDisabled: isReadonly, onClick: () => log1('Delete', `"${d.name}"`, 'danger') });
		entries.push({ id: 'readonly', icon: '🔒', text: 'Read-only file', isDisabled: true, isVisible: isReadonly });
		return entries;
	}

	// ── CM02 · Snippet + components ──────────────────────────────────
	let cm2Log = $state<LogEntry[]>([]);
	const log2 = (name: string, detail: string, variant?: LogVariant): void => {
		cm2Log = [...cm2Log.slice(-9), logLine(name, detail, variant)];
	};

	// ── CM06 · Offsets ───────────────────────────────────────────────
	let xOffset = $state(8);
	let yOffset = $state(0);
	const simpleMenu = (): TreeMenuEntry<FileItem>[] => [
		{ id: 'open', icon: '📂', text: 'Open', shortcut: 'O' },
		{ id: 'rename', icon: '✏️', text: 'Rename', shortcut: 'F2' },
		createMenuDivider(),
		{ id: 'delete', icon: '🗑️', text: 'Delete', isDanger: true }
	];

	// ── CM07 · CSS customization ─────────────────────────────────────
	// A variable is set only once its control changes (until then the default shows) — like the
	// devkit's data-kmwc-css-variable controls on web-treeview's page.
	let cssVars = $state<Record<string, string>>({});
	const setVar = (name: string, value: string) => (cssVars = { ...cssVars, [name]: value });
	const cssStyle = $derived(Object.entries(cssVars).map(([k, v]) => `${k}: ${v}`).join('; '));
	const ranges = [
		{ name: 'min-width', min: 8, max: 30, step: 0.5, value: 15, unit: 'rem' },
		{ name: 'font-size', min: 10, max: 24, step: 1, value: 14, unit: 'px' },
		{ name: 'icon-width', min: 12, max: 32, step: 1, value: 16, unit: 'px' },
		{ name: 'border-radius', min: 0, max: 16, step: 1, value: 4, unit: 'px' },
		{ name: 'item-gap', min: 0, max: 16, step: 1, value: 8, unit: 'px' },
		{ name: 'disabled-opacity', min: 0, max: 1, step: 0.05, value: 0.5, unit: '' }
	];
	const selects = [
		{ name: 'box-shadow', options: [['0 2px 10px rgba(0,0,0,0.1)', 'Light'], ['0 4px 20px rgba(0,0,0,0.2)', 'Medium'], ['0 8px 30px rgba(0,0,0,0.3)', 'Heavy'], ['none', 'None']], value: '0 2px 10px rgba(0,0,0,0.1)' },
		{ name: 'item-padding', options: [['2px 8px', 'Tight'], ['4px 12px', 'Compact'], ['8px 16px', 'Default'], ['12px 20px', 'Spacious'], ['16px 24px', 'Large']], value: '8px 16px' },
		{ name: 'padding', options: [['0', 'None'], ['4px 0', 'Default'], ['8px 0', 'Large']], value: '4px 0' },
		{ name: 'border', options: [['1px solid #e2e8f0', 'Default'], ['2px solid #94a3b8', 'Thick'], ['1px solid #3b82f6', 'Accent'], ['none', 'None']], value: '1px solid #e2e8f0' }
	];
	const colors = [
		{ name: 'bg', value: '#ffffff' },
		{ name: 'bg-hover', value: '#f1f5f9' },
		{ name: 'text-color', value: '#1e293b' },
		{ name: 'danger-color', value: '#dc3545' },
		{ name: 'divider-color', value: '#e2e8f0' }
	];
	let rangeValues = $state<Record<string, number>>(Object.fromEntries(ranges.map((r) => [r.name, r.value])));
	function cssMenu({ node }: TreeMenuContext<FileItem>): TreeMenuEntry<FileItem>[] {
		const isReadonly = !!node.data?.readonly;
		return [
			{ id: 'open', icon: '📂', text: 'Open', shortcut: 'O' },
			{ id: 'copy', icon: '📋', text: 'Copy', shortcut: 'C' },
			{ id: 'rename', icon: '✏️', text: 'Rename', shortcut: 'F2', isDisabled: isReadonly },
			{ id: 'export', icon: '📤', text: 'Export As...', children: [{ id: 'json', text: 'JSON' }, { id: 'xml', text: 'XML' }] },
			createMenuDivider('Danger zone'),
			{ id: 'delete', icon: '🗑️', text: 'Delete', isDanger: true, isDisabled: isReadonly }
		];
	}
</script>

<svelte:head>
	<title>Context Menu - Svelte Treeview</title>
</svelte:head>

<header class="example-header">
	<a href="/" class="back-link">&larr; Back to Examples</a>
	<h1>Context Menu</h1>
	<p class="subtitle">Right-click menus: callback + snippet approaches, submenus, offsets, theming</p>
	<RenderModeSwitch />
</header>

<div class="note">
	<p class="note-title">The same menu as web-treeview</p>
	<p>The menu is web-components-core's <code>openMenu()</code>: it keeps itself and its submenus inside the viewport (a submenu flips left when there's no room on the right), closes on an outside click, a scroll that moves the tree, Escape or Tab, and runs the menu keyboard — arrows, Home / End, → / ← for submenus, Enter, an item's shortcut while open. <kbd>Shift+F10</kbd> or the ContextMenu key opens the focused node's menu. On a phone it opens as a bottom sheet (<code>menuPresentation</code>: <code>'auto'</code> · <code>'floating'</code> · <code>'sheet'</code> · <code>'drawer'</code>). <code>contextMenuXOffset</code> / <code>contextMenuYOffset</code> set the root menu's offset from the cursor (CM06).</p>
</div>

<!-- CM01 · Callback Approach -->
<div class="card">
	<h2>CM01 · Callback Approach</h2>
	<p>
		Right-click any node. <code>getContextMenuItemsCallback(ctx) =&gt; TreeMenuEntry[]</code> builds the
		menu — <code>ctx</code> is <code>{`{ node, path, parent, siblings, controller }`}</code> and the entries
		are core action items. This demo shows shortcuts, a nested submenu, a named divider
		(<code>createMenuDivider(text)</code>), an <code>isDanger</code> item, <code>isDisabled</code> items
		(<em>Q2 Report.pdf</em> is read-only; <em>Paste</em> needs a folder) and an <code>isVisible</code>-gated
		item. An enabled leaf closes the menu after its <code>onClick</code> — no <code>close()</code> needed.
	</p>

	<div class="controls">
		<button class="secondary" onclick={() => (cm1Log = [])}>Clear Log</button>
	</div>

	<div class="tree-container">
		<Tree
			nodes={fileTree}
			displayValueMember="name"
			expandLevel={3}
			getContextMenuItemsCallback={getContextMenu}
			{...getTreeProps()}
		/>
	</div>

	<div class="output">
		<p class="output-label">Activity log</p>
		<LogPanel entries={cm1Log} empty="Right-click a node to see the context menu" />
	</div>

	<div class="code-block mt-1" data-language="ts">
		<pre>{`import { createMenuDivider, type TreeMenuContext, type TreeMenuEntry } from '@keenmate/svelte-treeview';

function getContextMenu({ node }: TreeMenuContext<FileItem>): TreeMenuEntry<FileItem>[] {
  const isFolder = node.data.type === 'folder';
  const isReadonly = !!node.data.readonly;
  const entries: TreeMenuEntry<FileItem>[] = [];

  if (isFolder) {
    entries.push({ id: 'new-file',   icon: '📄', text: 'New File',   shortcut: 'N',       onClick: () => log('New file') });
    entries.push({ id: 'new-folder', icon: '📁', text: 'New Folder', shortcut: 'Shift+N', onClick: () => log('New folder') });
    entries.push(createMenuDivider());
  }

  entries.push({ id: 'copy',  icon: '📋', text: 'Copy',  shortcut: 'C', onClick: () => log('copy') });
  entries.push({ id: 'cut',   icon: '✂️', text: 'Cut',   shortcut: 'X', isDisabled: isReadonly, onClick: () => log('cut') });
  entries.push({ id: 'paste', icon: '📥', text: 'Paste', shortcut: 'V', isDisabled: !isFolder,  onClick: () => log('paste') });

  entries.push({ id: 'export', icon: '📤', text: 'Export As...', children: [
    { id: 'json', text: 'JSON', shortcut: 'J', onClick: () => log('…as JSON') },
    { id: 'xml',  text: 'XML',  shortcut: 'X', onClick: () => log('…as XML') },
    { id: 'csv',  text: 'CSV',  shortcut: 'C', onClick: () => log('…as CSV') },
  ]});

  entries.push(createMenuDivider('Danger zone'));
  entries.push({ id: 'rename', icon: '✏️', text: 'Rename', shortcut: 'F2', isDisabled: isReadonly, onClick: () => log('rename') });
  entries.push({ id: 'delete', icon: '🗑️', text: 'Delete', isDanger: true, isDisabled: isReadonly, onClick: () => log('delete') });
  entries.push({ id: 'readonly', icon: '🔒', text: 'Read-only file', isDisabled: true, isVisible: isReadonly });
  return entries;
}

<Tree nodes={files} displayValueMember="name" getContextMenuItemsCallback={getContextMenu} />`}</pre>
	</div>
</div>

<!-- CM02 · Snippet + Component Approach -->
<div class="card">
	<h2>CM02 · Snippet + Component Approach</h2>
	<p>
		Svelte only. A <code>contextMenu</code> snippet with the <code>ContextMenuItem</code> /
		<code>ContextMenuDivider</code> components takes over the whole menu, declaratively, with
		<code>{`{#if}`}</code> for conditional items. The snippet gets the node and a <code>close</code>
		function — call it after an item runs. (web-treeview's equivalent is
		<code>renderContextMenuItemCallback</code>, which re-renders single items of a callback menu, or
		<code>renderContextMenuCallback</code> for the whole menu.)
	</p>

	<div class="controls">
		<button class="secondary" onclick={() => (cm2Log = [])}>Clear Log</button>
	</div>

	<div class="tree-container">
		<Tree nodes={fileTree} displayValueMember="name" expandLevel={3} {...getTreeProps()}>
			{#snippet contextMenu(node: LTreeNode<FileItem>, close: () => void)}
				<ContextMenuItem text="Copy" icon="📋" shortcut="C" onClick={() => { log2('Copy', `"${node.data?.name}"`); close(); }} />
				<ContextMenuItem text="Cut" icon="✂️" shortcut="X" isDisabled={!!node.data?.readonly} onClick={() => { log2('Cut', `"${node.data?.name}"`); close(); }} />
				{#if node.data?.type === 'folder'}
					<ContextMenuItem text="Export As..." icon="📤">
						<ContextMenuItem text="JSON" shortcut="J" onClick={() => { log2('Export', `"${node.data?.name}" as JSON`); close(); }} />
						<ContextMenuItem text="XML" shortcut="X" onClick={() => { log2('Export', `"${node.data?.name}" as XML`); close(); }} />
					</ContextMenuItem>
				{/if}
				<ContextMenuDivider text="Danger zone" />
				<ContextMenuItem text="Delete" icon="🗑️" isDanger isDisabled={!!node.data?.readonly} onClick={() => { log2('Delete', `"${node.data?.name}"`, 'danger'); close(); }} />
			{/snippet}
		</Tree>
	</div>

	<div class="output">
		<p class="output-label">Activity log</p>
		<LogPanel entries={cm2Log} empty="Right-click a node to see the snippet menu" />
	</div>
</div>

<!-- CM03 · Context Menu Callback API -->
<div class="card">
	<h2>CM03 · Context Menu Callback API</h2>
	<p>
		<code>getContextMenuItemsCallback</code> builds the entries per node. It receives one <code>ctx</code>
		— <code>{`{ node, path, parent, siblings, controller }`}</code> — and returns a
		<code>TreeMenuEntry[]</code>: core action items, dividers, or built-in action names. Every activation
		runs <code>onAction(detail)</code>; <code>beforeActionCallback(detail)</code> returning <code>false</code>
		cancels it.
	</p>

	<table class="reference-table">
		<thead>
			<tr><th>Prop</th><th>Type</th><th>Default</th><th>Description</th></tr>
		</thead>
		<tbody>
			<tr><td><code>getContextMenuItemsCallback</code></td><td><code>(ctx: TreeMenuContext) =&gt; TreeMenuEntry[]</code></td><td><code>undefined</code></td><td>Builds the menu entries for a node. Return <code>[]</code> to show nothing.</td></tr>
			<tr><td><code>beforeActionCallback</code></td><td><code>(detail) =&gt; void | false | Promise&lt;void | false&gt;</code></td><td><code>undefined</code></td><td>Runs before an item activates; <code>false</code> cancels its <code>onClick</code>, <code>onAction</code> and the built-in.</td></tr>
			<tr><td><code>onAction</code></td><td><code>(detail: TreeActionEventDetail) =&gt; void</code></td><td><code>undefined</code></td><td>An item was activated. <code>detail</code>: <code>action</code> (built-in name or <code>'custom'</code>), <code>id</code>, <code>item</code>, <code>source: 'context-menu'</code>, <code>node</code> / <code>path</code> / <code>parent</code> / <code>siblings</code>. Runs after the item's <code>onClick</code>, before the built-in.</td></tr>
			<tr><td><code>contextMenuXOffset</code></td><td><code>number</code></td><td><code>8</code></td><td>Horizontal offset (px) of the menu from the pointer (see CM06).</td></tr>
			<tr><td><code>contextMenuYOffset</code></td><td><code>number</code></td><td><code>0</code></td><td>Vertical offset (px) of the menu from the pointer.</td></tr>
			<tr><td><code>menuPresentation</code></td><td><code>'auto' | 'floating' | 'sheet' | 'drawer'</code></td><td><code>'auto'</code></td><td>How the menu opens (core <code>openMenu()</code>): <code>auto</code> = a bottom sheet on a phone, else floating at the pointer. The sheet / drawer use the <code>menuItems.back</code> / <code>ariaLabels.closeSheet</code> labels.</td></tr>
			<tr><td><code>menuSide</code></td><td><code>'start' | 'end'</code></td><td><code>'start'</code></td><td>The edge a <code>drawer</code> menu slides in from.</td></tr>
		</tbody>
	</table>

	<div class="code-block mt-1" data-language="ts">
		<pre>{`import { createMenuDivider, type TreeMenuContext, type TreeMenuEntry } from '@keenmate/svelte-treeview';

const getContextMenu = ({ node }: TreeMenuContext<Item>): TreeMenuEntry<Item>[] => [
  'copy', 'cut', 'paste',               // built-ins: act on the node (or the selection it's in)
  { id: 'edit', text: 'Edit', icon: '✏️',
    onClick: ({ node }) => edit(node) },
  { id: 'export', text: 'Export As...', icon: '📤', children: [
      { id: 'json', text: 'JSON', shortcut: 'J', onClick: () => exportAs(node, 'json') },
      { id: 'xml',  text: 'XML',  shortcut: 'X', onClick: () => exportAs(node, 'xml') },
  ]},
  { id: 'recent', text: 'Recent', getChildrenCallback: async () => loadRecent(node) },  // lazy submenu
  createMenuDivider('Danger zone'),
  { id: 'delete', text: 'Delete', isDanger: true, isDisabled: node.data.readonly,
    onClick: () => del(node) },
];

<Tree
  getContextMenuItemsCallback={getContextMenu}
  onAction={({ action, id, node }) => console.log(action, id, node.path)}   // one handler for every item
  beforeActionCallback={({ id, node }) => { if (id === 'delete' && node.data.locked) return false; }}
  ...
/>`}</pre>
	</div>
</div>

<!-- CM04 · Snippet + Component API -->
<div class="card">
	<h2>CM04 · Snippet + Component API</h2>
	<p>
		Svelte only. Inside the <code>contextMenu</code> snippet, <code>ContextMenuItem</code> takes the same
		fields as a callback item (<code>id</code>, <code>text</code>, <code>icon</code>, <code>shortcut</code>,
		<code>tooltip</code>, <code>isDisabled</code>, <code>isDanger</code>, <code>isToggled</code>,
		<code>cssClass</code>, <code>onClick</code>) and nests children for a submenu;
		<code>ContextMenuDivider</code> takes an optional <code>text</code>. Both render core's
		<code>km-menu__*</code> markup, so they look like callback items. (web-treeview's equivalent:
		<code>renderContextMenuItemCallback</code> / <code>renderContextMenuCallback</code>.)
	</p>

	<div class="code-block" data-language="svelte">
		<pre>{`${'<'}script>
  import { ContextMenuItem, ContextMenuDivider } from '@keenmate/svelte-treeview';
${'<'}/script>

<Tree nodes={data} ...>
  {#snippet contextMenu(node, close)}
    <ContextMenuItem text="Copy" icon="📋" shortcut="C"
      onClick={() => { copy(node); close(); }} />
    {#if node.data.canExport}
      <ContextMenuItem text="Export As..." icon="📤">
        <ContextMenuItem text="JSON"
          onClick={() => { exportAs(node, 'json'); close(); }} />
        <ContextMenuItem text="XML"
          onClick={() => { exportAs(node, 'xml'); close(); }} />
      </ContextMenuItem>
    {/if}
    <ContextMenuDivider text="Danger zone" />
    <ContextMenuItem text="Delete" isDanger
      isDisabled={node.data.readonly}
      onClick={() => { del(node); close(); }} />
  {/snippet}
</Tree>`}</pre>
	</div>
</div>

<!-- CM05 · TreeMenuEntry Types -->
<div class="card">
	<h2>CM05 · TreeMenuEntry Types</h2>
	<p>
		An entry is a <code>TreeMenuItem</code> (a core action item), a <code>MenuDivider</code>, or a built-in
		action name: <code>'copy' | 'cut' | 'paste' | 'delete' | 'expand' | 'collapse' | 'expand-subtree' |
		'collapse-subtree' | 'expand-all' | 'collapse-all' | 'sort' | 'sort-subtree' | 'sort-all'</code>.
		Built-ins act on the node — or on the whole selection when the node is in it — and come with
		default text / disabled / danger state.
	</p>

	<table class="reference-table">
		<thead>
			<tr><th>Property</th><th>Type</th><th>Description</th></tr>
		</thead>
		<tbody>
			<tr><td><code>id</code></td><td><code>string</code></td><td>Identifies a custom item; reported in <code>onAction</code> and rendered as <code>data-id</code> (the item also carries <code>data-action</code>: the built-in name or <code>custom</code>).</td></tr>
			<tr><td><code>action</code></td><td><code>TreeAction | 'custom'</code></td><td>Built-in action to run (same as passing the plain string). Omit for a custom item.</td></tr>
			<tr><td><code>text</code></td><td><code>string</code></td><td>Display text (plain text).</td></tr>
			<tr><td><code>icon</code></td><td><code>string</code></td><td>Emoji / text / CSS-class icon shown before the text.</td></tr>
			<tr><td><code>shortcut</code></td><td><code>string</code></td><td>Keyboard shortcut hint (right-aligned, muted; pressed while the menu is open, it activates the item).</td></tr>
			<tr><td><code>tooltip</code></td><td><code>string</code></td><td>Native tooltip (<code>title</code>) on the item.</td></tr>
			<tr><td><code>isDisabled</code></td><td><code>boolean</code></td><td>Greys the item out and blocks clicks.</td></tr>
			<tr><td><code>isVisible</code></td><td><code>boolean</code></td><td><code>false</code> skips rendering the item entirely.</td></tr>
			<tr><td><code>isDanger</code></td><td><code>boolean</code></td><td>Destructive (red) styling — <code>.km-menu__item--danger</code>.</td></tr>
			<tr><td><code>isToggled</code></td><td><code>boolean</code></td><td>Toggle state is on. Defining it (or <code>getIsToggledCallback</code>) makes the item a <code>menuitemcheckbox</code> with <code>aria-checked</code>; <code>.km-menu__item--toggled</code> when on. Still clickable.</td></tr>
			<tr><td><code>cssClass</code></td><td><code>string</code></td><td>Extra CSS class(es) on the item.</td></tr>
			<tr><td><code>get*Callback(ctx)</code></td><td><code>(ctx: TreeMenuContext) =&gt; …</code></td><td>Dynamic variants that win over the static value: <code>getTextCallback</code>, <code>getIconCallback</code>, <code>getTooltipCallback</code>, <code>getClassCallback</code>, <code>getIsVisibleCallback</code>, <code>getIsDisabledCallback</code>, <code>getIsToggledCallback</code>.</td></tr>
			<tr><td><code>shouldCloseOnClick</code></td><td><code>boolean</code></td><td>Defaults to <code>true</code> (activating a leaf dismisses the menu). Set <code>false</code> for incremental actions; close later via <code>detail.controller.closeContextMenu()</code>.</td></tr>
			<tr><td><code>onClick</code></td><td><code>(detail) =&gt; void | Promise&lt;void&gt;</code></td><td>Click handler; receives the action detail (the menu ctx + <code>action</code>, <code>id</code>, <code>item</code>, <code>source</code>). Optional — every enabled leaf activates and runs <code>onAction</code>.</td></tr>
			<tr><td><code>children</code></td><td><code>TreeMenuEntry[]</code></td><td>Nested submenu entries (open on hover).</td></tr>
			<tr><td><code>getChildrenCallback</code></td><td><code>(ctx) =&gt; TreeMenuEntry[] | Promise&lt;…&gt;</code></td><td>Lazy / dynamic submenu (wins over <code>children</code>); a loading row shows while it resolves.</td></tr>
		</tbody>
	</table>

	<h3>MenuDivider</h3>
	<table class="reference-table">
		<thead>
			<tr><th>Property</th><th>Type</th><th>Description</th></tr>
		</thead>
		<tbody>
			<tr><td><code>divider</code></td><td><code>true</code></td><td>Type discriminator for divider entries.</td></tr>
			<tr><td><code>text</code></td><td><code>string</code></td><td>Optional named divider: <code>──── [text] ────</code>. Or build one with <code>createMenuDivider(text?)</code> (exported).</td></tr>
		</tbody>
	</table>

	<div class="code-block mt-1" data-language="ts">
		<pre>{`interface MenuDivider {
  divider: true;
  text?: string;             // named: ──── [text] ────   (createMenuDivider(text))
}

interface TreeMenuItem<T> {
  action?: TreeAction | 'custom';
  id?: string;
  text?: string;
  icon?: string;
  shortcut?: string;
  tooltip?: string;
  cssClass?: string;
  isVisible?: boolean;       // false = skip rendering
  isDisabled?: boolean;
  isDanger?: boolean;
  isToggled?: boolean;       // menuitemcheckbox + aria-checked
  getTextCallback?(ctx: TreeMenuContext<T>): string;   // + getIcon/Tooltip/Class/IsVisible/IsDisabled/IsToggledCallback
  shouldCloseOnClick?: boolean; // default true
  onClick?(detail: TreeActionEventDetail<T>): void | Promise<void>;
  children?: TreeMenuEntry<T>[];
  getChildrenCallback?(ctx: TreeMenuContext<T>): TreeMenuEntry<T>[] | Promise<TreeMenuEntry<T>[]>;
}

type TreeAction = 'copy' | 'cut' | 'paste' | 'delete' | 'expand' | 'collapse'
                | 'expand-subtree' | 'collapse-subtree' | 'expand-all' | 'collapse-all'
                | 'sort' | 'sort-subtree' | 'sort-all';
type TreeMenuEntry<T> = TreeMenuItem<T> | MenuDivider | TreeAction;`}</pre>
	</div>
</div>

<!-- CM06 · Menu Position Offset -->
<div class="card">
	<h2>CM06 · Menu Position Offset</h2>
	<p>Nudge the menu relative to the cursor with <code>contextMenuXOffset</code> (default <code>8</code>) and <code>contextMenuYOffset</code> (default <code>0</code>). Drag the sliders, then right-click a node to see where the menu lands.</p>

	<div class="controls">
		<label>
			<code>contextMenuXOffset</code>
			<input type="range" min="-60" max="60" step="1" bind:value={xOffset} />
			<span class="muted">{xOffset}px</span>
		</label>
		<label>
			<code>contextMenuYOffset</code>
			<input type="range" min="-60" max="60" step="1" bind:value={yOffset} />
			<span class="muted">{yOffset}px</span>
		</label>
	</div>

	<div class="tree-container">
		<Tree
			nodes={fileTree}
			displayValueMember="name"
			expandLevel={3}
			getContextMenuItemsCallback={simpleMenu}
			contextMenuXOffset={xOffset}
			contextMenuYOffset={yOffset}
			{...getTreeProps()}
		/>
	</div>

	<div class="code-block mt-1" data-language="svelte">
		<pre>{`<Tree
  getContextMenuItemsCallback={getContextMenu}
  contextMenuXOffset={${xOffset}}   <!-- px right of the cursor (default 8) -->
  contextMenuYOffset={${yOffset}}   <!-- px below the cursor (default 0) -->
/>`}</pre>
	</div>
</div>

<!-- CM07 · CSS Customization -->
<div class="card">
	<h2>CM07 · CSS Customization</h2>
	<p>
		The menu is styled through <code>--stv-context-menu-*</code> custom properties (set on the tree or any
		ancestor; <code>--km-menu-*</code> on <code>:root</code> styles every Keenmate menu on the page, then the
		shared <code>--base-*</code> tokens). Drag the controls — they re-style the <strong>menu</strong>, not
		the tree rows. Right-click a node to preview the changes.
	</p>

	<div class="controls">
		{#each ranges as r}
			<label>
				<code>--stv-context-menu-{r.name}</code>
				<input
					type="range"
					min={r.min}
					max={r.max}
					step={r.step}
					bind:value={rangeValues[r.name]}
					oninput={() => setVar(`--stv-context-menu-${r.name}`, `${rangeValues[r.name]}${r.unit}`)}
				/>
				<output class="muted">{rangeValues[r.name]}{r.unit}</output>
			</label>
		{/each}
		{#each selects as s}
			<label>
				<code>--stv-context-menu-{s.name}</code>
				<select value={s.value} onchange={(e) => setVar(`--stv-context-menu-${s.name}`, e.currentTarget.value)}>
					{#each s.options as [value, label]}
						<option {value}>{label}</option>
					{/each}
				</select>
			</label>
		{/each}
		{#each colors as c}
			<label>
				<code>--stv-context-menu-{c.name}</code>
				<input type="color" value={c.value} oninput={(e) => setVar(`--stv-context-menu-${c.name}`, e.currentTarget.value)} />
			</label>
		{/each}
	</div>

	<div class="tree-container" style={cssStyle}>
		<Tree nodes={fileTree} displayValueMember="name" expandLevel={3} getContextMenuItemsCallback={cssMenu} {...getTreeProps()} />
	</div>

	<h3>CSS Classes</h3>
	<table class="reference-table">
		<thead>
			<tr><th>Class</th><th>Description</th></tr>
		</thead>
		<tbody>
			<tr><td><code>.km-menu</code></td><td>The menu container (core <code>openMenu()</code>, <code>role="menu"</code>)</td></tr>
			<tr><td><code>.km-menu--submenu</code></td><td>A nested submenu container (also carries <code>.km-menu</code>)</td></tr>
			<tr><td><code>.km-menu--custom</code></td><td>The container a whole-menu renderer fills (svelte: the <code>contextMenu</code> snippet; web: <code>renderContextMenuCallback</code>)</td></tr>
			<tr><td><code>.km-menu--sheet</code> / <code>.km-menu-sheet</code></td><td>The phone bottom sheet / drawer (<code>menuPresentation</code>): <code>__header</code>, <code>__title</code>, <code>__close</code></td></tr>
			<tr><td><code>.km-menu__item</code></td><td>Each menu item (<code>role="menuitem"</code>, roving <code>tabindex="-1"</code>)</td></tr>
			<tr><td><code>.km-menu__item--disabled</code></td><td>Disabled menu items (also <code>aria-disabled="true"</code>)</td></tr>
			<tr><td><code>.km-menu__item--has-submenu</code></td><td>Items that open a submenu (<code>aria-haspopup</code> / <code>aria-expanded</code>; the ▸ arrow is its <code>::after</code>)</td></tr>
			<tr><td><code>.km-menu__icon</code></td><td>Icon span (core <code>renderIcon</code>)</td></tr>
			<tr><td><code>.km-menu__label</code></td><td>Label text span</td></tr>
			<tr><td><code>.km-menu__shortcut</code></td><td>Right-aligned shortcut hint, formatted for the platform (<code>Ctrl+K</code> / <code>⌘K</code>)</td></tr>
			<tr><td><code>.km-menu__divider</code></td><td>Divider line (<code>role="separator"</code>)</td></tr>
			<tr><td><code>.km-menu__divider--named</code></td><td>Named divider with a centered label</td></tr>
			<tr><td><code>.km-menu__item--danger</code></td><td>Danger-styled item (red text, via <code>isDanger: true</code>)</td></tr>
			<tr><td><code>.km-menu__item--toggled</code></td><td>Toggled-on item (<code>isToggled: true</code>, also <code>aria-checked="true"</code>)</td></tr>
			<tr><td><code>.km-menu__loading</code></td><td>Loading row shown while an async <code>getChildrenCallback</code> resolves</td></tr>
		</tbody>
	</table>
</div>
