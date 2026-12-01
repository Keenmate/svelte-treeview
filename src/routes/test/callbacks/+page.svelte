<script lang="ts">
	import Tree from '$lib/components/Tree.svelte';
	import { recordCall } from '../recorders.js';
	import type { LTreeNode, DropPosition } from '$lib/ltree/types.js';
	import type { NodeDropContext } from '$lib/core/TreeEngine.svelte.js';

	// Test fixture for the get*Callback props. Targeted by e2e/callbacks.spec.ts.
	// Covers the bug class where seed-time callbacks reading node.data?.X
	// returned wrong values because node.data was assigned AFTER the callbacks
	// fired (fixed in v5.0.0-rc13). Also covers per-node drag/drop opt-outs via
	// callbacks (gap: the member form has e2e in /test/drag-drop, the callback
	// form had none).

	type Item = {
		id: number;
		path: string;
		name: string;
		sortOrder: number;
		isDraggable?: boolean;
		isDropAllowed?: boolean;
		allowedDropPositions?: DropPosition[];
	};

	function sortByOrder({ nodes: items }: { nodes: LTreeNode<Item>[] }) {
		return [...items].sort((a, b) => {
			if (a.parentPath !== b.parentPath) {
				return (a.parentPath || '').localeCompare(b.parentPath || '');
			}
			return (a.data?.sortOrder ?? 0) - (b.data?.sortOrder ?? 0);
		});
	}

	// Two-folder layout. Folder-A has draggable behavior variants; Folder-B
	// has drop-permission variants. Names are stable for e2e assertions.
	// Names + paths are stable assertion targets.
	//  1     Folder-A
	//  1.1   File-Normal           — defaults (draggable, drop-allowed)
	//  1.2   File-Pinned           — getIsDraggableCallback → false
	//  2     Folder-B
	//  2.1   ChildOnlyTarget       — getAllowedDropPositionsCallback → ['child']
	//  2.2   BeforeAfterTarget     — getAllowedDropPositionsCallback → ['before','after']
	//  2.3   NoDropTarget          — getIsDropAllowedCallback → false (rejects all drops)
	const data: Item[] = [
		{ id: 1, path: '1', name: 'Folder-A', sortOrder: 10 },
		{ id: 2, path: '1.1', name: 'File-Normal', sortOrder: 10 },
		{ id: 3, path: '1.2', name: 'File-Pinned', sortOrder: 20, isDraggable: false },
		{ id: 4, path: '2', name: 'Folder-B', sortOrder: 20 },
		{ id: 5, path: '2.1', name: 'ChildOnlyTarget', sortOrder: 10, allowedDropPositions: ['child'] },
		{ id: 6, path: '2.2', name: 'BeforeAfterTarget', sortOrder: 20, allowedDropPositions: ['before', 'after'] },
		{ id: 7, path: '2.3', name: 'NoDropTarget', sortOrder: 30, isDropAllowed: false }
	];

	// Callbacks read node.data — the exact shape that broke in rc10-rc12.
	const getIsDraggableCallback = ({ node: n }: { node: LTreeNode<Item> }) => n.data?.isDraggable !== false;
	const getIsDropAllowedCallback = ({ node: n }: { node: LTreeNode<Item> }) => n.data?.isDropAllowed !== false;
	const getAllowedDropPositionsCallback = ({ node: n }: { node: LTreeNode<Item> }): DropPosition[] | null =>
		n.data?.allowedDropPositions ?? null;

	// Drops are recorded (window.fixture.calls, read with getRecordedCalls) as names, not live nodes.
	const onNodeDrop = recordCall('onNodeDrop', ({ source, target, position, operation }: NodeDropContext<Item>) => [
		{
			dragged: source.node?.data?.name ?? '',
			target: target?.node?.data?.name ?? '(root)',
			position,
			operation
		}
	]);
</script>

<svelte:head>
	<title>Test — Callbacks Fixture</title>
</svelte:head>

<main style="padding: 1rem; font-family: sans-serif;">
	<h1>Callbacks Fixture</h1>
	<p>
		Exercises <code>getIsDraggableCallback</code> +
		<code>getAllowedDropPositionsCallback</code> reading from <code>node.data</code>.
	</p>

	<div
		data-testid="tree-container"
		style="border: 1px solid #ccc; padding: 0.5rem; max-width: 480px;"
	>
		<Tree
			nodes={data}
			idMember="id"
			pathMember="path"
			sortCallback={sortByOrder}
			expandLevel={10}
			dragDropMode="self"
			dropZoneMode="glow"
			{getIsDraggableCallback}
			{getIsDropAllowedCallback}
			{getAllowedDropPositionsCallback}
			{onNodeDrop}
		>
			{#snippet nodeTemplate(node: LTreeNode<Item>)}
				<span data-testid="node-name-{node.path}">{node.data?.name}</span>
			{/snippet}
		</Tree>
	</div>
	<pre data-testid="callbacks-log"></pre>
</main>
