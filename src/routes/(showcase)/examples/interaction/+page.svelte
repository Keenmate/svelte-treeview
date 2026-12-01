<script lang="ts">
	import Tree from '$lib/components/Tree.svelte';
	import type { LTreeNode } from '$lib/ltree/types.js';
	import type {
		ClickBehavior,
		CheckboxMode,
		CascadeCheckPolicy,
		SelectionMode
	} from '$lib/ltree/types.js';
	import type { NavigationPreset, TreeKeyBindings, PasteResult } from '$lib/index.js';
	import RenderModeSwitch from '../RenderModeSwitch.svelte';
	import { getTreeProps } from '../render-mode.svelte.js';

	const STORAGE_KEY = 'svelte-treeview-interaction-settings';

	// The same file tree as web-treeview's examples-interaction.html, so both demos can be tested
	// step by step. About.tsx is locked = not selectable (getIsSelectableCallback, IN01 only).
	type FileItem = { id: number; path: string; name: string; isLocked?: boolean };
	const fileTree: FileItem[] = [
		{ id: 1, path: '1', name: 'src' },
		{ id: 2, path: '1.1', name: 'components' },
		{ id: 3, path: '1.1.1', name: 'Button.tsx' },
		{ id: 4, path: '1.1.2', name: 'Input.tsx' },
		{ id: 5, path: '1.1.3', name: 'Modal.tsx' },
		{ id: 6, path: '1.2', name: 'pages' },
		{ id: 7, path: '1.2.1', name: 'Home.tsx' },
		{ id: 8, path: '1.2.2', name: 'About.tsx' },
		{ id: 9, path: '1.2.3', name: 'Settings.tsx' },
		{ id: 10, path: '1.3', name: 'utils' },
		{ id: 11, path: '1.3.1', name: 'helpers.ts' },
		{ id: 12, path: '1.3.2', name: 'constants.ts' },
		{ id: 13, path: '2', name: 'public' },
		{ id: 14, path: '2.1', name: 'index.html' },
		{ id: 15, path: '2.2', name: 'favicon.ico' },
		{ id: 16, path: '3', name: 'package.json' },
		{ id: 17, path: '4', name: 'tsconfig.json' },
		{ id: 18, path: '5', name: 'README.md' }
	];
	const lockedFileTree: FileItem[] = fileTree.map((item) =>
		item.path === '1.2.2' ? { ...item, name: 'About.tsx (locked)', isLocked: true } : item
	);

	// ── Persisted settings (IN01) ────────────────────────────────────
	interface Settings {
		clickBehavior: ClickBehavior;
		selectionMode: SelectionMode;
		selectedNodeClass: string;
		focusedNodeClass: string;
		isCheckboxesShown: boolean;
		checkboxMode: CheckboxMode;
		shouldClickToggleCheckbox: boolean;
		rangeSelectionMode: 'visual' | 'logical';
	}

	const defaultSettings: Settings = {
		clickBehavior: 'expand-and-focus',
		// Default this demo to multi so Ctrl/Shift+click work out of the box —
		// the library default is 'single'.
		selectionMode: 'multiple',
		// Empty → the built-in defaults show (soft background tint for selection,
		// a thin inset ring for focus). Pick a style below to swap them out.
		selectedNodeClass: '',
		focusedNodeClass: '',
		isCheckboxesShown: false,
		checkboxMode: 'independent',
		shouldClickToggleCheckbox: false,
		rangeSelectionMode: 'visual'
	};

	// The values each select offers. A saved value that is no longer one of them (an older
	// name, e.g. selectionMode 'multi' before the 'multiple' rename) falls back to the default
	// — otherwise the select shows empty and the tree gets an invalid value.
	const allowedSettings: Partial<Record<keyof Settings, readonly unknown[]>> = {
		clickBehavior: ['expand-and-focus', 'select', 'expand'],
		selectionMode: ['single', 'multiple'],
		checkboxMode: ['independent', 'cascade'],
		rangeSelectionMode: ['visual', 'logical']
	};

	function loadSettings(): Settings {
		try {
			const raw = localStorage?.getItem(STORAGE_KEY);
			if (raw) {
				const settings: Settings = { ...defaultSettings, ...JSON.parse(raw) };
				for (const [key, allowed] of Object.entries(allowedSettings) as [keyof Settings, readonly unknown[]][])
					if (!allowed.includes(settings[key])) (settings as Record<keyof Settings, unknown>)[key] = defaultSettings[key];
				return settings;
			}
		} catch {}
		return { ...defaultSettings };
	}

	const saved = loadSettings();

	function saveSettings() {
		try {
			localStorage?.setItem(
				STORAGE_KEY,
				JSON.stringify({
					clickBehavior,
					selectionMode,
					selectedNodeClass,
					focusedNodeClass,
					isCheckboxesShown,
					checkboxMode,
					shouldClickToggleCheckbox,
					rangeSelectionMode
				})
			);
		} catch {}
	}

	const selectedNodeClassOptions = [
		{ value: '', label: 'Default (soft tint)' },
		{ value: 'stv__node-content--selected-bold', label: 'Bold' },
		{ value: 'stv__node-content--selected-border', label: 'Border' },
		{ value: 'stv__node-content--selected-brackets', label: 'Brackets' },
		{ value: 'stv__node-content--selected-fill', label: 'Fill (Explorer-style)' },
		{ value: 'stv__node-content--selected-glow', label: 'Glow (soft ring)' }
	];

	// Empty ('') = the built-in default focus look (a thin inset ring). The
	// rest are page-scoped demo classes (see the style block below) you'd define
	// yourself and pass via focusedNodeClass to override the default.
	const focusedNodeClassOptions = [
		{ value: '', label: 'Default (ring)' },
		{ value: 'demo-focused-ring', label: 'Ring (inset)' },
		{ value: 'demo-focused-underline', label: 'Underline' },
		{ value: 'demo-focus-none', label: 'None' }
	];

	// ── IN01 · Click Behavior & Multi-Select ─────────────────────────
	let clickBehavior = $state<ClickBehavior>(saved.clickBehavior);
	let selectionMode = $state<SelectionMode>(saved.selectionMode);
	// Same fallback for the style selects (class names changed in the rc11 ltree → stv rename).
	const savedOr = (value: string, options: { value: string }[]) => (options.some((o) => o.value === value) ? value : '');
	let selectedNodeClass = $state(savedOr(saved.selectedNodeClass, selectedNodeClassOptions));
	let focusedNodeClass = $state(savedOr(saved.focusedNodeClass, focusedNodeClassOptions));
	let isCheckboxesShown = $state(saved.isCheckboxesShown);
	let checkboxMode = $state<CheckboxMode>(saved.checkboxMode);
	let shouldClickToggleCheckbox = $state(saved.shouldClickToggleCheckbox);
	let rangeSelectionMode = $state<'visual' | 'logical'>(saved.rangeSelectionMode);

	let clickTreeRef: Tree<FileItem>;
	let focusedNode1 = $state<LTreeNode<FileItem> | null>(null);
	let selectedPaths1 = $state(new Set<string>());
	let checkedPaths1 = $state(new Set<string>());

	$effect(() => {
		clickBehavior;
		selectionMode;
		selectedNodeClass;
		focusedNodeClass;
		isCheckboxesShown;
		checkboxMode;
		shouldClickToggleCheckbox;
		rangeSelectionMode;
		saveSettings();
	});

	// ── IN02 · Keyboard Navigation ───────────────────────────────────
	let navTreeRef: Tree<FileItem>;
	let navFocusedNode = $state<LTreeNode<FileItem> | null>(null);
	let navigationPreset = $state<NavigationPreset>('classic');
	let isVimKeys = $state(false);
	// keyBindings: a key chord → the NAME of a navigation action (or null = the tree ignores the key),
	// merged per chord over the preset's map.
	const vimKeys: TreeKeyBindings = { j: 'focusNext', k: 'focusPrevious', h: 'collapseOrFocusParent', l: 'expandOrFocusFirstChild' };
	const navMethods = [
		'focusFirst',
		'focusLast',
		'focusNext',
		'focusPrevious',
		'focusFirstChild',
		'focusParent',
		'toggleFocusedNodeExpanded'
	] as const;

	// ── IN03 · Cascade Checkboxes & Value Policy ─────────────────────
	// Two orthogonal knobs: checkboxMode controls how checking a branch BEHAVES;
	// cascadeCheckPolicy controls WHICH paths the checked set EMITS (bind:checkedPaths).
	let policyCheckboxMode = $state<CheckboxMode>('cascade');
	let cascadeCheckPolicy = $state<CascadeCheckPolicy>('rolled-up');
	let policyChecked = $state(new Set<string>());

	// ── IN04 · Silent State Restore (master / detail) ────────────────
	// The page opens with ?nodePath=1.2.3. The detail (right) knows the path from the URL,
	// so it starts loading at once and is usually ready first. The tree (master) loads its
	// data, then selects the node from the URL so it matches. If that select announces
	// itself (onSelectionChange), the page's "user picked a node → load its detail"
	// handler loads the same record again — the detail blinks to "loading…" and back
	// (flicker). With { isSilent: true } the tree selects + focuses the node quietly.
	let silentTreeRef: Tree<FileItem>;
	let silentSelectedPaths = $state(new Set<string>());

	let pathFromUrl = $state('1.2.3');
	let silentMode = $state(true);
	let detailText = $state('(nothing loaded yet)');
	let isDetailLoading = $state(false);
	let detailLoads = $state(0);
	let isDetailReloaded = $state(false); // the same record loaded twice in a row = the flicker
	let detailPath: string | null = null;
	let detailTimer: ReturnType<typeof setTimeout> | undefined;
	let masterTimer: ReturnType<typeof setTimeout> | undefined;

	// The detail's loader (in a real app: fetch the record, fill the form fields).
	function loadDetail(path: string, reason: string) {
		detailLoads++;
		isDetailReloaded = path === detailPath;
		detailPath = path;
		isDetailLoading = true;
		clearTimeout(detailTimer);
		detailTimer = setTimeout(() => {
			const name = fileTree.find((item) => item.path === path)?.name ?? '?';
			detailText = `${name} (${path}) — loaded by ${reason}`;
			isDetailLoading = false;
		}, 400);
	}

	// Master → detail: a selection the USER makes loads its detail.
	function handleSelectionChange({ paths }: { paths: Set<string> }) {
		const last = [...paths].pop();
		if (last) loadDetail(last, 'onSelectionChange');
	}

	// Simulated page open with ?nodePath=… : the detail loads from the URL right away,
	// the tree "finishes loading" a moment later and selects the node from the URL.
	function simulateUrlLoad() {
		silentReset();
		loadDetail(pathFromUrl, 'the URL');
		masterTimer = setTimeout(() => {
			silentTreeRef.selectNode(pathFromUrl, 'replace', { isSilent: silentMode });
			silentTreeRef.scrollToPath(pathFromUrl, {
				shouldExpandAncestors: true,
				behavior: 'smooth', block: 'center'
			});
		}, 700);
	}

	function silentReset() {
		clearTimeout(detailTimer);
		clearTimeout(masterTimer);
		silentSelectedPaths = new Set();
		silentTreeRef?.clearFocus({ isSilent: true });
		detailText = '(nothing loaded yet)';
		isDetailLoading = false;
		detailLoads = 0;
		isDetailReloaded = false;
		detailPath = null;
	}

	// ── IN05 · Clipboard ─────────────────────────────────────────────
	const sourceTree: FileItem[] = [
		{ id: 101, path: '1', name: 'Documents' },
		{ id: 102, path: '1.1', name: 'Reports' },
		{ id: 103, path: '1.1.1', name: 'Q1 Report.pdf' },
		{ id: 104, path: '1.1.2', name: 'Q2 Report.pdf' },
		{ id: 105, path: '1.2', name: 'Presentations' },
		{ id: 106, path: '1.2.1', name: 'Kickoff.pptx' },
		{ id: 107, path: '1.2.2', name: 'Review.pptx' },
		{ id: 108, path: '2', name: 'Images' },
		{ id: 109, path: '2.1', name: 'logo.png' },
		{ id: 110, path: '2.2', name: 'banner.jpg' }
	];
	const targetTree: FileItem[] = [
		{ id: 201, path: '1', name: 'Inbox' },
		{ id: 202, path: '1.1', name: 'Unread' },
		{ id: 203, path: '2', name: 'Archive' },
		{ id: 204, path: '2.1', name: '2025' },
		{ id: 205, path: '3', name: 'Trash' }
	];
	let clipSourceRef: Tree<FileItem>;
	let clipTargetRef: Tree<FileItem>;
	let clipTargetFocused = $state<LTreeNode<FileItem> | null>(null);
	let clipStatus = $state('empty');
	let clipCount = $state(0);
	let pasteOutput = $state('Select nodes, copy / cut, then paste into the target tree');
	let nextId = 1000;
	// Every pasted copy gets a fresh id — the keyboard paste (Ctrl+V) and the button use it.
	const mintId = ({ data }: { data: FileItem }) => ({ ...data, id: nextId++ });

	function refreshClipboard() {
		const op = clipSourceRef?.getClipboardOperation();
		clipStatus = clipSourceRef?.hasClipboardContent() && op ? op : 'empty';
	}
	function onClip({ paths }: { paths: string[] }) {
		clipCount = paths.length;
		refreshClipboard();
	}
	function onPaste(result: PasteResult<FileItem>) {
		pasteOutput = JSON.stringify(result, null, 2);
		refreshClipboard();
	}
	function pasteHere() {
		if (!clipTargetFocused) {
			pasteOutput = 'Click a target node in the right tree first';
			return;
		}
		clipTargetRef.pasteNodes(clipTargetFocused.path);
		refreshClipboard();
	}

	// ── IN06 · Disabled / Read-only ──────────────────────────────────
	let staticChecked1 = $state(new Set(['1.1']));
	let staticChecked2 = $state(new Set(['1.1']));
	let in6Tree: Tree<FileItem>;
	let in6Disabled = $state(false);
	let in6Readonly = $state(false);
	let in6Checked = $state(new Set<string>());
</script>

<svelte:head>
	<title>Selection & Interaction - Svelte Treeview</title>
</svelte:head>

<header>
	<a href="/" class="back-link">&larr; Back to Examples</a>
	<h1>Selection &amp; Interaction</h1>
	<p class="subtitle">
		Click behavior, multi-select, keyboard nav, cascade checkboxes &amp; value policy, silent state
		restore, clipboard, disabled &amp; read-only
	</p>
	<RenderModeSwitch />
</header>

<!-- IN01 · Click Behavior & Multi-Select -->
<div class="card">
	<h2>IN01 · Click Behavior &amp; Multi-Select</h2>
	<p>
		<code>clickBehavior</code> controls what happens when you click a node;
		<code>selectionMode</code> decides whether Ctrl/Shift+click can extend the set. The library
		tracks three independent node states:
	</p>
	<ul>
		<li><strong>focusedNode</strong> &mdash; single cursor row (clicks, arrow keys). Surfaces as <code>onFocusChange</code> / <code>bind:focusedNode</code>; styled by <code>focusedNodeClass</code>.</li>
		<li><strong>selectedPaths</strong> &mdash; the multi-select set (Ctrl/Shift+click). Surfaces as <code>onSelectionChange</code> / <code>bind:selectedPaths</code>; styled by <code>selectedNodeClass</code>.</li>
		<li><strong>checkedPaths</strong> &mdash; checkbox data state. Surfaces as <code>onCheckedChange</code> / <code>bind:checkedPaths</code>.</li>
	</ul>
	<p>
		With <code>selectionMode="multiple"</code>:
		<kbd>Click</kbd> picks one node,
		<kbd>Ctrl/Cmd+Click</kbd> toggles individual nodes,
		<kbd>Shift+Click</kbd> range-selects, and
		<kbd>Ctrl/Cmd+A</kbd> selects all (click the tree first for focus).
		<code>rangeSelectionMode</code> controls whether a Shift range includes collapsed children.
		Pick a <strong>Selected style</strong> below and build up a set to see it on every row.
	</p>

	<div class="controls">
		<label>
			Click behavior:
			<select bind:value={clickBehavior}>
				<option value="expand-and-focus">expand-and-focus (select + expand)</option>
				<option value="select">select (dbl-click to expand)</option>
				<option value="expand">expand (a folder only toggles)</option>
			</select>
		</label>
		<label>
			Selection mode:
			<select bind:value={selectionMode}>
				<option value="single">single (one node; Ctrl+click deselects)</option>
				<option value="multiple">multiple (Ctrl-toggle, Shift-range, Ctrl+Shift adds)</option>
			</select>
		</label>
		<label>
			Selected style:
			<select bind:value={selectedNodeClass}>
				{#each selectedNodeClassOptions as opt}
					<option value={opt.value}>{opt.label}</option>
				{/each}
			</select>
		</label>
		<label>
			Focused style:
			<select bind:value={focusedNodeClass}>
				{#each focusedNodeClassOptions as opt}
					<option value={opt.value}>{opt.label}</option>
				{/each}
			</select>
		</label>
		<label>
			<input type="checkbox" bind:checked={isCheckboxesShown} />
			Show checkboxes
		</label>
		<label>
			Checkbox mode:
			<select bind:value={checkboxMode}>
				<option value="independent">independent (each node standalone)</option>
				<option value="cascade">cascade (parent toggles children)</option>
			</select>
		</label>
		<label>
			<input type="checkbox" bind:checked={shouldClickToggleCheckbox} />
			Click row toggles checkbox
		</label>
		<label>
			Range selection mode:
			<select bind:value={rangeSelectionMode} onchange={() => clickTreeRef?.clearSelection()}>
				<option value="visual">visual (only visible/expanded nodes)</option>
				<option value="logical">logical (full tree walk, incl. collapsed)</option>
			</select>
		</label>
		<button
			onclick={() => {
				clickTreeRef?.clearSelection();
				clickTreeRef?.selectNodes(['1.1.1', '1.1.3', '1.2.1']);
			}}
			>Select 1.1.1, 1.1.3, 1.2.1</button
		>
		<button
			class="secondary"
			onclick={() => {
				clickTreeRef?.clearSelection();
				clickTreeRef?.clearFocus();
				clickTreeRef?.uncheckAll();
			}}>Clear all</button
		>
	</div>

	<div class="grid" style="--grid-min: 280px">
		<div>
			<div class="demo-label">Tree</div>
			<div class="tree-container">
				<Tree
					bind:this={clickTreeRef}
					nodes={lockedFileTree}
					displayValueMember="name"
					getIsSelectableCallback={({ node }) => !node.data?.isLocked}
					expandLevel={2}
					{selectedNodeClass}
					{focusedNodeClass}
					{clickBehavior}
					{selectionMode}
					{rangeSelectionMode}
					{isCheckboxesShown}
					{checkboxMode}
					{shouldClickToggleCheckbox}
					bind:focusedNode={focusedNode1}
					bind:selectedPaths={selectedPaths1}
					bind:checkedPaths={checkedPaths1}
					{...getTreeProps()}
				/>
			</div>
		</div>
		<div>
			<div class="demo-label">Live state</div>
			<div class="output">
				<p class="output-label">focusedNode</p>
				<pre data-testid="in01-focused">{focusedNode1 ? `${focusedNode1.data?.name} (${focusedNode1.path})` : '(none)'}</pre>
				<p class="output-label mt-1">selectedPaths (Ctrl/Shift+click) &mdash; {selectedPaths1.size}</p>
				<pre data-testid="in01-selected">{selectedPaths1.size > 0 ? [...selectedPaths1].sort().join(', ') : '(none)'}</pre>
				<p class="output-label mt-1">checkedPaths (checkboxes) &mdash; {checkedPaths1.size}</p>
				<pre data-testid="in01-checked">{checkedPaths1.size > 0 ? [...checkedPaths1].sort().join(', ') : '(none)'}</pre>
			</div>
		</div>
	</div>

	<div class="note">
		<div class="note-title">Selection rules (the same in svelte-treeview and web-treeview)</div>
		<ul>
			<li><strong>Click</strong> selects only that node; <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+click toggles it &mdash; both move the range anchor there.</li>
			<li><kbd>Shift</kbd>+click selects anchor &hellip; node (the anchor stays); <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+click <em>adds</em> that range to the selection.</li>
			<li><strong>About.tsx (locked)</strong> is not selectable: a click focuses it but keeps the selection, and ranges skip it.</li>
			<li><strong>single</strong> mode holds one node whoever writes it &mdash; <em>Select 1.1.1, 1.1.3, 1.2.1</em> selects only 1.1.1, <kbd>Ctrl+A</kbd> does nothing.</li>
			<li><strong>expand</strong> click behavior: a plain click on a folder only opens / closes it (selection and focus stay); a click on a file selects it; Ctrl / Shift clicks select in every mode.</li>
		</ul>
	</div>

	<div class="note">
		<div class="note-title">How the styles stack — one channel per state</div>
		<p>
			Each state owns a different visual channel so they compose instead of fighting:
			<strong>Selected</strong> (the set) paints the <em>background</em> as a soft tint;
			<strong>Focused</strong> (the single cursor row) is a thin <em>inset outline ring</em>, so it
			stacks cleanly on top of any background. After a plain click the same row is both (tint + ring);
			after a Shift+click range the intermediate rows are tinted only, while the last-clicked row is
			tinted <em>and</em> ringed. Each default is a fallback &mdash; pick a <em>Selected</em> or
			<em>Focused style</em> above and the built-in look steps aside.
		</p>
		<p>
			<strong>Checkboxes</strong> are a separate channel &mdash; <code>checkedPaths</code>, independent of
			selection/focus. <code>checkboxMode="cascade"</code> makes a branch toggle its whole subtree (tristate on
			partial branches); <code>independent</code> toggles one node. With <code>shouldClickToggleCheckbox</code> on,
			a plain row click flips that node's checkbox instead of just focusing the row.
		</p>
		<p style="margin-bottom:0">
			<strong>Visual vs logical range</strong> &mdash; click <code>components</code>, then Shift+click
			<code>README.md</code>. In <strong>visual</strong> mode only currently-visible nodes between them are
			added; in <strong>logical</strong> mode the range walks the full tree in depth-first order, including
			children inside collapsed parents.
		</p>
	</div>

	<div class="code-block" data-language="svelte">
		<pre>{`<Tree
  clickBehavior="${clickBehavior}"
  selectionMode="${selectionMode}"
  rangeSelectionMode="${rangeSelectionMode}"${selectedNodeClass ? `\n  selectedNodeClass="${selectedNodeClass}"` : ''}${focusedNodeClass ? `\n  focusedNodeClass="${focusedNodeClass}"` : ''}
  isCheckboxesShown={${isCheckboxesShown}}${isCheckboxesShown ? `\n  checkboxMode="${checkboxMode}"` : ''}${isCheckboxesShown && shouldClickToggleCheckbox ? `\n  shouldClickToggleCheckbox` : ''}
  getIsSelectableCallback={({ node }) => !node.data?.isLocked}
  bind:focusedNode bind:selectedPaths bind:checkedPaths
  ...
/>`}</pre>
	</div>

	<div class="note">
		<div class="note-title">Adding your own selected &amp; focused styles</div>
		<p>
			Both props take <em>any</em> class name. <strong>Glow</strong> (selected) is a built-in class shipped
			with the library; <strong>Ring</strong> and <strong>Underline</strong> (focused) are classes this page
			defines itself. Any focused class replaces the built-in ring. Name a CSS class, make sure the rule
			reaches the rows (a global rule — in Svelte a <code>:global()</code> one), and pass it.
		</p>
	</div>

	<div class="code-block" data-language="svelte">
		<pre>{`<!-- 1. A built-in selected style (just reference it) -->
<Tree selectedNodeClass="stv__node-content--selected-glow" ... />

<!-- 2. Your own focused style (define the class, then pass it) -->
<Tree focusedNodeClass="my-focus-ring" ... />

<style>
  /* global, so it reaches the rows rendered inside <Tree> */
  :global(.my-focus-ring) {
    box-shadow: inset 0 0 0 2px var(--stv-accent-color);
    border-radius: var(--stv-border-radius-sm);
  }
</style>`}</pre>
	</div>
</div>

<!-- IN02 · Keyboard Navigation -->
<div class="card">
	<h2>IN02 · Keyboard Navigation</h2>
	<p>
		Click any node to give the tree focus, then drive it entirely from the keyboard.
		<code>navigationPreset</code> picks what <kbd>&larr;</kbd> / <kbd>&rarr;</kbd> do;
		<code>keyBindings</code> rebinds single keys on top of it (a key &rarr; the <em>name</em> of a
		navigation action, or <code>null</code> to leave the key to the page). The buttons call the same
		navigation methods from code.
	</p>

	<div class="controls">
		<label>
			navigationPreset:
			<select bind:value={navigationPreset}>
				<option value="classic">classic (→ opens + enters, ← goes up)</option>
				<option value="wai-aria">wai-aria (→ opens, again enters; ← closes, again goes up)</option>
			</select>
		</label>
		<label>
			<input type="checkbox" bind:checked={isVimKeys} />
			keyBindings: j / k / h / l
		</label>
	</div>

	<div class="grid" style="--grid-min: 280px">
		<div>
			<div class="demo-label">Tree</div>
			<div class="tree-container">
				<Tree
					bind:this={navTreeRef}
					nodes={fileTree}
					displayValueMember="name"
					expandLevel={1}
					selectionMode="multiple"
					{navigationPreset}
					keyBindings={isVimKeys ? vimKeys : undefined}
					bind:focusedNode={navFocusedNode}
					{...getTreeProps()}
				/>
			</div>
			<div class="controls">
				{#each navMethods as method}
					<button onclick={() => navTreeRef[method]()}>{method}()</button>
				{/each}
			</div>
		</div>
		<div>
			<div class="demo-label">Keyboard shortcuts</div>
			<div class="note">
				<ul>
					<li><kbd>&darr;</kbd> / <kbd>&uarr;</kbd> &mdash; Next / previous node on the same level (an open folder's children are skipped &mdash; <kbd>&rarr;</kbd> goes in)</li>
					<li><kbd>&rarr;</kbd> &mdash; classic: open the node and move to its first child &middot; wai-aria: a closed node opens (focus stays), an open one moves to its first child</li>
					<li><kbd>&larr;</kbd> &mdash; classic: move to the parent (it stays open) &middot; wai-aria: an open node closes, otherwise move to the parent</li>
					<li><kbd>*</kbd> &mdash; wai-aria: expand every sibling</li>
					<li><kbd>Backspace</kbd> &mdash; Collapse the parent and move to it</li>
					<li><kbd>Enter</kbd> &mdash; Expand / collapse</li>
					<li><kbd>Space</kbd> &mdash; Toggle the checkbox (checkboxes shown) / the node in the selection</li>
					<li><kbd>Home</kbd> / <kbd>End</kbd> &mdash; First / last visible node</li>
					<li><kbd>PageUp</kbd> / <kbd>PageDown</kbd> &mdash; 10 nodes up / down</li>
					<li><kbd>Shift</kbd> + the moves above &mdash; Extend the selection (multiple mode)</li>
					<li><kbd>Ctrl/Cmd+A</kbd> &mdash; Select all (multiple mode)</li>
					<li><kbd>Escape</kbd> &mdash; Cancel a pending cut, otherwise clear the selection</li>
				</ul>
			</div>
			<p class="mt-1">Current node: <strong data-testid="in02-current">{navFocusedNode ? `${navFocusedNode.data?.name} (${navFocusedNode.path})` : 'none'}</strong></p>
		</div>
	</div>

	<div class="code-block" data-language="svelte">
		<pre>{`<Tree
  navigationPreset="${navigationPreset}"${isVimKeys ? `\n  keyBindings={{ j: 'focusNext', k: 'focusPrevious', h: 'collapseOrFocusParent', l: 'expandOrFocusFirstChild' }}` : ''}
  ...
/>`}</pre>
	</div>

	<div class="note">
		<div class="note-title">What an action does: navigationOverrides</div>
		<p style="margin-bottom:0">
			<code>keyBindings</code> only picks <em>which</em> action a key runs &mdash; the names are a closed set
			(<code>NAVIGATION_ACTIONS</code>), so a binding never runs code of its own. To change what an action
			<em>does</em>, override it in <code>navigationOverrides</code> (a partial object; the rest keep the
			default). The key, the button and the method call all go through it.
		</p>
	</div>

	<div class="code-block" data-language="svelte">
		<pre>{`<Tree
  navigationOverrides={{
    focusFirstChild: () => { /* your own "go into the node" */ },
    focusParent: () => { /* your own "go up" */ }
  }}
  ...
/>`}</pre>
	</div>
</div>

<!-- IN03 · Cascade Checkboxes & Value Policy -->
<div class="card">
	<h2>IN03 · Cascade Checkboxes &amp; Value Policy</h2>
	<p>
		Two orthogonal knobs. <code>checkboxMode</code> controls how checking a branch
		<em>behaves</em>; <code>cascadeCheckPolicy</code> controls which paths the checked set
		<em>emits</em> (what <code>bind:checkedPaths</code> / <code>onCheckedChange</code> report).
		Flip them on one live tree and watch the emitted set change while the checkboxes stay put.
		(The <code>shouldClickToggleCheckbox</code> knob &mdash; a plain row click flips the checkbox &mdash;
		lives in the IN01 picker above.)
	</p>

	<div class="controls">
		<label>
			checkboxMode:
			<select bind:value={policyCheckboxMode}>
				<option value="independent">independent (each node standalone)</option>
				<option value="cascade">cascade (branch toggles its subtree)</option>
			</select>
		</label>
		<label>
			cascadeCheckPolicy:
			<select bind:value={cascadeCheckPolicy} disabled={policyCheckboxMode !== 'cascade'}>
				<option value="rolled-up">rolled-up (minimal cover)</option>
				<option value="leaves">leaves (only checked leaves)</option>
				<option value="all">all (every fully-checked node)</option>
			</select>
		</label>
		<button class="secondary" onclick={() => (policyChecked = new Set())}>Clear</button>
	</div>

	<div class="note">
		<div class="note-title">What each option does</div>
		<p style="margin-bottom:0">
			<code>independent</code> &mdash; each node toggles on its own; the policy is ignored and the
			emitted set is exactly the checked nodes.<br />
			<code>cascade</code> &mdash; checking a branch checks its whole subtree; a partial branch shows a
			tristate dash. Then the policy projects the emitted set:<br />
			&nbsp;&nbsp;&bull; <strong>rolled-up</strong> &mdash; a fully-checked subtree collapses to its root; a partial branch emits its individually-checked descendants.<br />
			&nbsp;&nbsp;&bull; <strong>leaves</strong> &mdash; only the checked leaf nodes.<br />
			&nbsp;&nbsp;&bull; <strong>all</strong> &mdash; every fully-checked node (branches + leaves).
		</p>
	</div>

	<div class="grid" style="--grid-min: 280px">
		<div>
			<div class="demo-label">Tree</div>
			<div class="tree-container">
				<Tree
					nodes={fileTree}
					displayValueMember="name"
					expandLevel={3}
					isCheckboxesShown={true}
					checkboxMode={policyCheckboxMode}
					{cascadeCheckPolicy}
					bind:checkedPaths={policyChecked}
					{...getTreeProps()}
				/>
			</div>
		</div>
		<div>
			<div class="demo-label">Emitted checkedPaths</div>
			<div class="output">
				<p class="output-label">checkedPaths &mdash; {policyChecked.size} entries</p>
				<pre data-testid="in03-checked">{policyChecked.size > 0 ? [...policyChecked].sort().join('\n') : '(none — check some branches)'}</pre>
			</div>
		</div>
	</div>

	<div class="code-block" data-language="svelte">
		<pre>{`<Tree
  isCheckboxesShown={true}
  checkboxMode="${policyCheckboxMode}"${policyCheckboxMode === 'cascade' ? `\n  cascadeCheckPolicy="${cascadeCheckPolicy}"` : ''}
  bind:checkedPaths={checked}
  onCheckedChange={({ paths }) => { /* the projected set */ }}
  ...
/>`}</pre>
	</div>
</div>

<!-- IN04 · Silent State Restore -->
<div class="card">
	<h2>IN04 · Silent State Restore</h2>
	<p>
		<code>{`{ isSilent: true }`}</code> changes the tree's state <em>without announcing it</em>: the
		tree ends up exactly as after the normal call, but your change callbacks don't run. Use it
		whenever your own code makes the change and the rest of the page already knows about it —
		restoring state from a URL or a saved session, syncing the tree to another control, undo.
	</p>
	<p>
		Example — a <strong>master / detail</strong> page opened with <code>?nodePath=1.2.3</code>. The
		detail knows the path from the URL, so it starts loading at once and is usually ready first.
		Then the tree finishes loading and selects node 1.2.3 so the master matches. A normal
		<code>selectNode()</code> fires <code>onSelectionChange</code>, the "user picked a node → load
		its detail" handler runs, and the detail loads the same record again: the fields blank out and
		refill (flicker), or overwrite what the user already typed. With <code>isSilent</code> the tree
		selects and focuses the node quietly and the detail is left alone.
	</p>

	<table class="reference-table">
		<thead><tr><th>With <code>isSilent: true</code></th><th>What happens</th></tr></thead>
		<tbody>
			<tr><td>Still changes</td><td><code>selectedPaths</code> (the bound prop updates), the node's selected style, the focused node (<code>bind:focusedNode</code>)</td></tr>
			<tr><td>Not fired</td><td><code>onSelectionChange</code>, <code>onFocusChange</code>, <code>onNodeClick</code></td></tr>
			<tr><td>Not done</td><td>keyboard focus does not jump into the tree (it stays where the user is)</td></tr>
		</tbody>
	</table>

	<p>
		Press <strong>Simulate page open</strong> with <strong>isSilent</strong> on, then off. The detail
		loads from the URL and the tree selects the node 0.7 s later: silent leaves the detail alone
		(1 load), loud loads it again (2 loads — the "loading…" blink). Clicking a node yourself always
		loads its detail.
	</p>

	<div class="controls">
		<label>
			<code>?nodePath=</code>
			<input type="text" bind:value={pathFromUrl} class="w-sm" />
		</label>
		<label>
			<input type="checkbox" bind:checked={silentMode} />
			<code>isSilent: true</code>
		</label>
		<button onclick={simulateUrlLoad}>Simulate page open</button>
		<button class="secondary" onclick={silentReset}>Reset</button>
	</div>

	<div class="grid" style="--grid-min: 280px">
		<div>
			<div class="demo-label">Master (tree)</div>
			<div class="tree-container">
				<Tree
					bind:this={silentTreeRef}
					nodes={fileTree}
					displayValueMember="name"
					expandLevel={2}
					selectedNodeClass="stv__node-content--selected-bold"
					bind:selectedPaths={silentSelectedPaths}
					onSelectionChange={handleSelectionChange}
					{...getTreeProps()}
				/>
			</div>
		</div>
		<div>
			<div class="demo-label">Detail</div>
			<div class="output">
				<p class="output-label">Detail</p>
				<pre data-testid="in04-detail">{isDetailLoading ? 'loading…' : detailText}</pre>
				<p class="output-label mt-1">Detail loads</p>
				<pre data-testid="in04-loads">{detailLoads}{isDetailReloaded ? ' — the same record loaded again: that is the flicker' : ''}</pre>
			</div>
		</div>
	</div>

	<div class="code-block" data-language="ts">
		<pre>{`// Page script — the detail starts right away, from the URL
const nodePath = page.url.searchParams.get('nodePath');
if (nodePath) loadDetail(nodePath);

let tree: Tree<Item>;
let nodes = $state.raw<Item[]>([]);
onMount(async () => {
  nodes = await fetchTree();
  await tick();
  if (nodePath) {
    // match the master to the URL — quietly: the detail already has this record
    tree.selectNode(nodePath, 'replace', { isSilent: true });
    tree.scrollToPath(nodePath, { block: 'center' });
  }
});`}</pre>
	</div>
	<div class="code-block" data-language="svelte">
		<pre>{`<!-- the user's picks load the detail; silent selects never reach it -->
<Tree bind:this={tree} {nodes} onSelectionChange={({ paths }) => loadDetail([...paths].pop())} ... />`}</pre>
	</div>

	<div class="note">
		<div class="note-title">Every state method takes it</div>
		<p style="margin-bottom:0">
			Selection: <code>selectNode(path, mode, opts)</code>, <code>selectNodes</code>,
			<code>selectAll</code>, <code>clearSelection</code> — skips <code>onSelectionChange</code> /
			<code>onFocusChange</code>. Checkboxes: <code>checkNode</code>, <code>checkNodes</code>,
			<code>checkAll</code>, <code>uncheckNode</code>, <code>uncheckNodes</code>,
			<code>uncheckAll</code> — skips <code>onCheckedChange</code>. Focus: <code>focusNode</code>,
			<code>clearFocus</code> — skips <code>onFocusChange</code>. Expand: <code>expandNodes</code>,
			<code>collapseNodes</code>, <code>expandAll</code>, <code>collapseAll</code>,
			<code>toggleNodeExpanded</code> — skips <code>onNodeExpand</code> / <code>onNodeCollapse</code> /
			<code>onExpandedChange</code>. Assigning a state value (<code>selectedPaths</code>,
			<code>checkedPaths</code>, <code>focusedNode</code>, <code>expandedPaths</code>) is always silent.
		</p>
	</div>

	<div class="note">
		<div class="note-title">Svelte: load the detail from the callback, not from the bound value</div>
		<p style="margin-bottom:0">
			<code>isSilent</code> skips the <em>callbacks</em> only — <code>bind:selectedPaths</code> and
			<code>bind:focusedNode</code> still update, so the tree and your page agree on what is
			selected. If the detail reloads from an <code>$effect</code> on one of those bound values, a
			silent select still triggers it. Load the detail from <code>onSelectionChange</code> (it fires
			only for changes your code didn't make quietly), or let the effect skip a path whose record
			is already loaded.
		</p>
	</div>
</div>

<!-- IN05 · Clipboard -->
<div class="card">
	<h2>IN05 · Clipboard</h2>
	<p>
		Cross-tree copy / cut / paste. Select nodes in the source tree, then <kbd>Ctrl+C</kbd> /
		<kbd>Ctrl+X</kbd> (or the buttons); click a target node in the right tree and <kbd>Ctrl+V</kbd>
		(or <strong>Paste here</strong>). Cut nodes dim until pasted or cancelled with <kbd>Escape</kbd>;
		a pasted cut leaves the source tree. Every pasted copy gets a fresh id from
		<code>nodeInputTransformationCallback</code>. (Bulk branch mutations &mdash; <code>addBranch</code>,
		<code>replaceBranch</code>, <code>removeBranch</code> &mdash; are on the
		<a href="/examples/data#ds05-branch-operations">Data Structures</a> page, DS05.)
	</p>

	<div class="controls">
		<span>Clipboard: <strong data-testid="in05-op">{clipStatus}</strong></span>
		<span data-testid="in05-info">{clipStatus !== 'empty' ? `(${clipCount} entries)` : ''}</span>
	</div>

	<div class="grid" style="--grid-min: 280px">
		<div>
			<div class="demo-label">Source tree</div>
			<div class="tree-container tree-container-sm">
				<Tree
					bind:this={clipSourceRef}
					treeId="source"
					nodes={sourceTree}
					displayValueMember="name"
					expandLevel={2}
					selectionMode="multiple"
					selectedNodeClass="stv__node-content--selected-border"
					onNodeCopy={onClip}
					onNodeCut={onClip}
					onNodePaste={onPaste}
					{...getTreeProps()}
				/>
			</div>
			<div class="controls">
				<button onclick={() => clipSourceRef.copyNodes()}>Copy</button>
				<button onclick={() => clipSourceRef.cutNodes()}>Cut</button>
				<button class="secondary" onclick={() => { clipSourceRef.cancelCut(); refreshClipboard(); }}>Cancel cut</button>
			</div>
		</div>
		<div>
			<div class="demo-label">Target tree</div>
			<div class="tree-container tree-container-sm">
				<Tree
					bind:this={clipTargetRef}
					treeId="target"
					nodes={targetTree}
					displayValueMember="name"
					expandLevel={2}
					selectedNodeClass="stv__node-content--selected-border"
					nodeInputTransformationCallback={mintId}
					bind:focusedNode={clipTargetFocused}
					onNodePaste={onPaste}
					{...getTreeProps()}
				/>
			</div>
			<div class="controls">
				<button onclick={pasteHere}>Paste here</button>
			</div>
		</div>
	</div>

	<div class="output">
		<p class="output-label">Paste result</p>
		<pre data-testid="in05-paste">{pasteOutput}</pre>
	</div>

	<div class="code-block" data-language="svelte">
		<pre>{`<Tree bind:this={source} treeId="source" selectionMode="multiple" ... />
<Tree bind:this={target} treeId="target"
  nodeInputTransformationCallback={({ data }) => ({ ...data, id: nextId++ })}
  bind:focusedNode={targetNode} ... />

<button onclick={() => source.copyNodes()}>Copy</button>   <!-- the selection -->
<button onclick={() => source.cutNodes()}>Cut</button>
<button onclick={() => target.pasteNodes(targetNode.path)}>Paste here</button>`}</pre>
	</div>
</div>

<!-- IN06 · Disabled / Read-only -->
<div class="card">
	<h2>IN06 · Disabled / Read-only</h2>
	<div class="grid" style="--grid-min: 280px">
		<div>
			<div class="demo-label">Disabled tree</div>
			<div class="tree-container">
				<Tree nodes={fileTree} displayValueMember="name" isDisabled expandLevel={1} isCheckboxesShown bind:checkedPaths={staticChecked1} />
			</div>
			<small>No interaction, not focusable</small>
		</div>
		<div>
			<div class="demo-label">Read-only tree</div>
			<div class="tree-container">
				<Tree nodes={fileTree} displayValueMember="name" isReadonly expandLevel={1} isCheckboxesShown bind:checkedPaths={staticChecked2} />
			</div>
			<small>The value can't change; still focusable and copyable</small>
		</div>
	</div>

	<p>
		The pair every data-input component has, with native form-control semantics.
		<code>isDisabled</code> blocks <em>all</em> user interaction &mdash; no check, select, expand, drag,
		clipboard, context menu or keyboard &mdash; takes the tree out of the tab order
		(<code>aria-disabled="true"</code>) and dims it (<code>--stv-disabled-tree-opacity</code>).
		<code>isReadonly</code> only blocks data changes &mdash; no check, drag, drop, cut / paste / delete &mdash;
		while keyboard navigation, expand / collapse, selection and <kbd>Ctrl+C</kbd> keep working.
		Calls from code (the buttons) work under both.
	</p>

	<div class="controls">
		<label>
			<input type="checkbox" bind:checked={in6Disabled} />
			isDisabled
		</label>
		<label>
			<input type="checkbox" bind:checked={in6Readonly} />
			isReadonly
		</label>
		<button class="secondary" onclick={() => in6Tree.expandAll()}>expandAll()</button>
		<button class="secondary" onclick={() => in6Tree.checkNode('1.1')}>checkNode('1.1')</button>
		<button class="secondary" onclick={() => in6Tree.uncheckAll()}>uncheckAll()</button>
	</div>

	<div class="grid" style="--grid-min: 280px">
		<div>
			<div class="demo-label">Tree (checkboxes, drag-drop, context menu)</div>
			<div class="tree-container">
				<Tree
					bind:this={in6Tree}
					nodes={fileTree}
					displayValueMember="name"
					expandLevel={1}
					isCheckboxesShown
					dragDropMode="self"
					selectionMode="multiple"
					isDisabled={in6Disabled}
					isReadonly={in6Readonly}
					getContextMenuItemsCallback={() => ['copy', 'cut', 'paste', 'delete', 'expand', 'collapse', 'sort-all']}
					bind:checkedPaths={in6Checked}
				/>
			</div>
		</div>
		<div>
			<div class="demo-label">State</div>
			<div class="output">
				<pre data-testid="in06-state">{`isDisabled: ${in6Disabled}
isReadonly: ${in6Readonly}
checked: ${[...in6Checked].sort().join(', ') || '(none)'}`}</pre>
			</div>
		</div>
	</div>

	<div class="code-block" data-language="svelte">
		<pre>{`<Tree isDisabled={${in6Disabled}} isReadonly={${in6Readonly}} ... />`}</pre>
	</div>
</div>

<style>
	/* Demo focus styles. The component ships a DEFAULT focus look (a thin inset
	   ring, shown when no focusedNodeClass is set); these are opt-in FLAVORS
	   an app defines itself and passes via `focusedNodeClass` to override it.
	   :global so they apply to nodes rendered inside <Tree>. */
	/* Same options as web-treeview's examples-interaction.html IN01 (there injected into the
	   shadow root via getCustomStylesCallback). .demo-focus-none needs no rule — passing ANY
	   focusedNodeClass already suppresses the built-in focus ring. */
	/* An INSET ring (stays inside the pill, no spill). */
	:global(.demo-focused-ring) {
		box-shadow: inset 0 0 0 2px var(--stv-accent-color);
		border-radius: var(--stv-border-radius-sm);
	}
	/* Underline the LABEL only, dropped well clear of the descenders so it reads as a
	   marker rather than a text link. */
	:global(.demo-focused-underline .stv__node-label) {
		text-decoration: underline;
		text-decoration-color: var(--stv-accent-color);
		text-decoration-thickness: 2px;
		text-underline-offset: 0.4em;
		text-decoration-skip-ink: none;
	}
</style>
