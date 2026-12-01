<script lang="ts">
	import { recordCall } from '../recorders.js';
	import { ensureFixtureHooks } from '@keenmate/web-components-devkit/fixtures';
	// isDisabled / isReadonly (= web-treeview's test/disabled-readonly.html; core SPEC §6.4 — every
	// data-input component has the pair). ?state=disabled|readonly starts the tree that way.
	// Targeted by e2e/disabled-readonly.spec.ts.
	import { page } from '$app/state';
	import { Tree } from '$lib/index.js';

	type Item = { id: number; path: string; name: string };

	const data: Item[] = [
		{ id: 1, path: '1', name: 'A' },
		{ id: 11, path: '1.1', name: 'A1' },
		{ id: 12, path: '1.2', name: 'A2' },
		{ id: 2, path: '2', name: 'B' },
		{ id: 21, path: '2.1', name: 'B1' },
		{ id: 3, path: '3', name: 'C' }
	];

	const initialState = page.url.searchParams.get('state');
	let isDisabled = $state(initialState === 'disabled');
	let isReadonly = $state(initialState === 'readonly');
	let treeRef: ReturnType<typeof Tree<Item>> | undefined = $state();

	const paths = (p: Iterable<string>) => [...p].sort().join(',');

	if (typeof window !== 'undefined') {
		ensureFixtureHooks().tree = () => treeRef;
		ensureFixtureHooks().setDisabled = (v: boolean) => (isDisabled = v);
		ensureFixtureHooks().setReadonly = (v: boolean) => (isReadonly = v);
	}
</script>

<svelte:head>
	<title>Test — disabled / readonly</title>
</svelte:head>

<main>
	<button type="button" data-testid="before">before</button>
	<div data-testid="tree" style="max-width: 480px; border: 1px solid #ccc">
		<Tree
			bind:this={treeRef}
			nodes={data}
			displayValueMember="name"
			expandLevel={1}
			isCheckboxesShown
			dragDropMode="both"
			selectionMode="multiple"
			{isDisabled}
			{isReadonly}
			getContextMenuItemsCallback={() => ['copy', 'cut', 'paste', 'delete', 'expand', 'sort-all']}
			onNodeClick={recordCall('onNodeClick', ({ path }: { path: string }) => [`node-click:${path}`])}
			onSelectionChange={recordCall('onSelectionChange', ({ paths: p }: { paths: Iterable<string> }) => [`selection-change:${paths(p)}`])}
			onCheckedChange={recordCall('onCheckedChange', ({ paths: p }: { paths: Iterable<string> }) => [`checked-change:${paths(p)}`])}
			onExpandedChange={recordCall('onExpandedChange', () => ['expanded-change'])}
			onFocusChange={recordCall('onFocusChange', ({ focusedNode }: { focusedNode: { path: string } | null }) => [`focus-change:${focusedNode?.path ?? ''}`])}
			onNodeDragStart={recordCall('onNodeDragStart', ({ path }: { path: string }) => [`node-drag-start:${path}`])}
			onNodeDrop={recordCall('onNodeDrop', ({ source }: { source: { path: string } }) => [`node-drop:${source.path}`])}
			onNodeCopy={recordCall('onNodeCopy', ({ paths: p }: { paths: string[] }) => [`node-copy:${p.join(',')}`])}
			onNodeCut={recordCall('onNodeCut', ({ paths: p }: { paths: string[] }) => [`node-cut:${p.join(',')}`])}
			onNodeDelete={recordCall('onNodeDelete', ({ paths: p }: { paths: string[] }) => [`node-delete:${p.join(',')}`])}
			onNodePaste={recordCall('onNodePaste', () => ['node-paste'])}
		/>
	</div>
	<button type="button" data-testid="after">after</button>
	<pre data-testid="disabled-readonly-log"></pre>
</main>
