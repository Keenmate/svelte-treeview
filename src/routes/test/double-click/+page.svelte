<script lang="ts">
	import Tree from '$lib/components/Tree.svelte';
	import { recordCall } from '../recorders.js';
	import type { LTreeNode } from '$lib/ltree/types.js';
	import type { NodeRef } from '$lib/index.js';

	// Test fixture for the onNodeDoubleClick event (added v5.0.0-rc13). Targeted by
	// e2e/double-click.spec.ts. Two trees side by side so we can assert the event
	// fires across clickBehaviors:
	//   #select  → clickBehavior="select" (single=select, double=expand + event)
	//   #expand  → clickBehavior="expand-and-focus" (default; double still fires event)
	// We can't use the browser's native dblclick in flat mode (focus bumps _rev →
	// row is recreated), so detection is manual on the controller — this page proves
	// it works end-to-end.

	type Item = { id: number; path: string; name: string };

	function sortByName({ nodes: items }: { nodes: LTreeNode<Item>[] }) {
		return [...items].sort((a, b) => (a.data?.name ?? '').localeCompare(b.data?.name ?? ''));
	}

	const data: Item[] = [
		{ id: 1, path: '1', name: 'Root' },
		{ id: 2, path: '1.1', name: 'Alpha' },
		{ id: 3, path: '1.2', name: 'Beta' },
		{ id: 4, path: '1.2.1', name: 'Beta-Child' }
	];

	// Both events are recorded (window.fixture.calls) with the clicked node's name.
	const nodeName = ({ node, path }: NodeRef<Item>) => [node?.data?.name ?? path];
	const onNodeClick = recordCall('onNodeClick', nodeName);
	const onNodeDoubleClick = recordCall('onNodeDoubleClick', nodeName);
</script>

<h1>Double-click event test</h1>

<div style="display: flex; gap: 32px; margin-top: 16px;">
	<section data-testid="select">
		<h2>clickBehavior="select"</h2>
		<Tree
			nodes={data}
			idMember="id"
			pathMember="path"
			sortCallback={sortByName}
			isSorted={true}
			expandLevel={1}
			clickBehavior="select"
			{onNodeClick}
			{onNodeDoubleClick}
		/>
	</section>

	<section data-testid="expand">
		<h2>clickBehavior="expand-and-focus" (default)</h2>
		<Tree
			nodes={data}
			idMember="id"
			pathMember="path"
			sortCallback={sortByName}
			isSorted={true}
			expandLevel={1}
			{onNodeClick}
			{onNodeDoubleClick}
		/>
	</section>
</div>

<pre data-testid="double-click-log" style="margin-top: 16px;"></pre>
