<script lang="ts">
	import { ensureFixtureHooks } from '@keenmate/web-components-devkit/fixtures';
	// shouldHighlightOnPageDrag (= web-treeview's test/highlight-on-page-drag.html). "armed" turns drop-active on
	// any node drag; "plain" is not opted in; "locked" opts in but has dragDropMode="none" (never
	// armed); "readonly" opts in but is read-only. Targeted by e2e/highlight-on-page-drag.spec.ts.
	import { Tree } from '$lib/index.js';

	type Item = { id: number; path: string; name: string };

	const source: Item[] = [
		{ id: 1, path: '1', name: 'Folder' },
		{ id: 2, path: '1.1', name: 'File' },
		{ id: 3, path: '2', name: 'Leaf' }
	];

	let isDropActiveOptIn = $state(true);

	if (typeof window !== 'undefined') {
		ensureFixtureHooks().setHighlightOnPageDrag = (v: boolean) => (isDropActiveOptIn = v);
	}
</script>

<svelte:head>
	<title>Test — highlight on page drag</title>
</svelte:head>

<main style="max-width: 1100px; margin: 0 auto; padding: 1.5rem">
	<div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.5rem">
		<div data-testid="source" style="border: 1px solid #ccc; min-height: 160px">
			<Tree treeId="source" nodes={source} displayValueMember="name" expandLevel={2} dragDropMode="both" />
		</div>
		<div data-testid="armed" style="border: 1px solid #ccc; min-height: 160px">
			<Tree
				treeId="armed"
				nodes={[]}
				displayValueMember="name"
				dragDropMode="both"
				shouldHighlightOnPageDrag={isDropActiveOptIn}
			/>
		</div>
		<div data-testid="plain" style="border: 1px solid #ccc; min-height: 160px">
			<Tree treeId="plain" nodes={[]} displayValueMember="name" dragDropMode="both" />
		</div>
		<div data-testid="locked" style="border: 1px solid #ccc; min-height: 160px">
			<Tree treeId="locked" nodes={[]} displayValueMember="name" dragDropMode="none" shouldHighlightOnPageDrag />
		</div>
		<div data-testid="readonly" style="border: 1px solid #ccc; min-height: 160px">
			<Tree treeId="readonly" nodes={[]} displayValueMember="name" dragDropMode="both" isReadonly shouldHighlightOnPageDrag />
		</div>
	</div>
	<div data-testid="gutter" style="height: 120px; margin-top: 1rem; background: #f6f6f6">page area</div>
</main>
