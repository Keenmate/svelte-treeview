<script lang="ts">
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
	let log = $state<string[]>([]);
	let treeRef: ReturnType<typeof Tree<Item>> | undefined = $state();

	const add = (entry: string) => (log = [...log, entry]);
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
			onNodeClick={({ path }) => add(`node-click:${path}`)}
			onSelectionChange={({ paths: p }) => add(`selection-change:${paths(p)}`)}
			onCheckedChange={({ paths: p }) => add(`checked-change:${paths(p)}`)}
			onExpandedChange={() => add('expanded-change')}
			onFocusChange={({ focusedNode }) => add(`focus-change:${focusedNode?.path ?? ''}`)}
			onNodeDragStart={({ path }) => add(`node-drag-start:${path}`)}
			onNodeDrop={({ source }) => add(`node-drop:${source.path}`)}
			onNodeCopy={({ paths: p }) => add(`node-copy:${p.join(',')}`)}
			onNodeCut={({ paths: p }) => add(`node-cut:${p.join(',')}`)}
			onNodeDelete={({ paths: p }) => add(`node-delete:${p.join(',')}`)}
			onNodePaste={() => add('node-paste')}
		/>
	</div>
	<button type="button" data-testid="after">after</button>
	<pre data-testid="log">{JSON.stringify(log)}</pre>
</main>
