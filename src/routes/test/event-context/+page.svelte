<script lang="ts">
	// Deterministic e2e fixture that captures the EXACT context object each on* EVENT
	// receives, recorded through the devkit's call recorders (window.fixture.calls, read with
	// getRecordedCalls) so a spec can assert field-by-field:
	//   - onNodeClick / onNodeDoubleClick (NodeRef)
	//   - onNodeDragStart / onNodeDragOver (NodeDragContext: NodeRef + event + dragged)
	//   - onNodeDrop (NodeDropContext: source, target, dragged, dropped, position, operation)
	//   - onSelectionChange / onCheckedChange ({ paths, nodes })
	//   - onNodeCopy / onNodeCut / onNodeDelete ({ operation?, paths, nodes })
	// Two trees (treeA source / treeB target) exercise same-tree vs cross-tree drops.
	// Targeted by e2e/event-context.spec.ts.
	import { onMount } from 'svelte';
	import { createCallRecorder } from '@keenmate/web-components-devkit/fixtures';
	import { Tree } from '$lib/index.js';
	import type {
		NodeRef,
		NodeDragContext,
		NodeDropContext,
		NodeCopyContext,
		NodeCutContext,
		NodeDeleteContext,
		SelectionChangeContext,
		CheckedChangeContext,
		LTreeNode
	} from '$lib/index.js';

	type Item = { id: number; path: string; name: string };

	function dataA(): Item[] {
		return [
			{ id: 1, path: '1', name: 'A' },
			{ id: 2, path: '1.1', name: 'A1' },
			{ id: 3, path: '1.2', name: 'A2' },
			{ id: 4, path: '2', name: 'B' },
			{ id: 5, path: '2.1', name: 'B1' }
		];
	}
	function dataB(): Item[] {
		// '1.1' exists in BOTH trees on purpose: a cross-tree ref resolved in the wrong tree would
		// return T1 / T instead of A1 / A (guarded by the cross-tree drop test).
		return [
			{ id: 20, path: '1', name: 'T' },
			{ id: 21, path: '1.1', name: 'T1' }
		];
	}

	let treeAData = $state<Item[]>(dataA());
	let treeBData = $state<Item[]>(dataB());
	let focusedA = $state<LTreeNode<Item> | null>(null);
	let focusedB = $state<LTreeNode<Item> | null>(null);
	let highlightedA = $state<Set<string>>(new Set());
	let highlightedB = $state<Set<string>>(new Set());


	function sortByName({ nodes: items }: { nodes: LTreeNode<Item>[] }) {
		return [...items].sort((a, b) => (a.data?.name || '').localeCompare(b.data?.name || ''));
	}

	// Serialize a NodeRef to plain, path-only JSON.
	function ref(r: NodeRef<Item> | null) {
		if (!r) return null;
		return {
			path: r.path,
			node: r.node?.path ?? null,
			parent: r.parent?.path ?? null,
			siblings: r.siblings.map((n) => n.path)
		};
	}
	const refs = (rs: NodeRef<Item>[]) => rs.map(ref);
	// + names = which tree each ref came from (paths alone can't tell the trees apart). Drop log
	// only: it is written after the gesture, so the longer line can't shift the trees mid-drag.
	function namedRef(r: NodeRef<Item> | null) {
		if (!r) return null;
		return {
			...ref(r),
			name: r.node?.data?.name ?? null,
			parentName: r.parent?.data?.name ?? null,
			siblingNames: r.siblings.map((n) => n.data?.name ?? null)
		};
	}

	// Every callback is a devkit call recorder (window.fixture.calls, in one order); mapArgs turns
	// the live context into the plain JSON a spec asserts (node refs → paths). Created on mount:
	// createCallRecorder touches window, and the page also renders on the server.
	type Recorders = {
		onNodeClick?: (ctx: NodeRef<Item>) => void;
		onNodeDoubleClick?: (ctx: NodeRef<Item>) => void;
		onNodeDragStart?: (ctx: NodeDragContext<Item>) => void;
		onNodeDragOver?: (ctx: NodeDragContext<Item>) => void;
		onNodeDrop?: (ctx: NodeDropContext<Item>) => void;
		onSelectionChange?: (ctx: SelectionChangeContext<Item>) => void;
		onCheckedChange?: (ctx: CheckedChangeContext<Item>) => void;
		onNodeCopy?: (ctx: NodeCopyContext<Item>) => void;
		onNodeCut?: (ctx: NodeCutContext<Item>) => void;
		onNodeDelete?: (ctx: NodeDeleteContext<Item>) => void;
		onFocusChange?: () => void;
	};
	let rec = $state<Recorders>({});
	const setPaths = (ctx: { paths: Iterable<string>; nodes: LTreeNode<Item>[] }) => [{ paths: [...ctx.paths], nodes: ctx.nodes.map((n) => n.path) }];
	const clipboardCtx = (ctx: { operation?: string; paths: string[]; nodes: LTreeNode<Item>[] }) =>
		[{ operation: ctx.operation ?? null, paths: ctx.paths, nodes: ctx.nodes.map((n) => n.path) }];
	onMount(() => {
		rec = {
			onNodeClick: createCallRecorder('onNodeClick', undefined, { mapArgs: (ctx: NodeRef<Item>) => [ref(ctx)] }),
			onNodeDoubleClick: createCallRecorder('onNodeDoubleClick', undefined, { mapArgs: (ctx: NodeRef<Item>) => [ref(ctx)] }),
			onNodeDragStart: createCallRecorder('onNodeDragStart', undefined, {
				mapArgs: (ctx: NodeDragContext<Item>) => [{ ...ref(ctx), hasEvent: !!ctx.event, dragged: refs(ctx.dragged) }]
			}),
			onNodeDragOver: createCallRecorder('onNodeDragOver', undefined, {
				mapArgs: (ctx: NodeDragContext<Item>) => [{ ...ref(ctx), hasEvent: !!ctx.event, dragged: refs(ctx.dragged) }]
			}),
			onNodeDrop: createCallRecorder('onNodeDrop', undefined, {
				mapArgs: (ctx: NodeDropContext<Item>) => [{
					source: namedRef(ctx.source),
					target: namedRef(ctx.target),
					dragged: ctx.dragged.map(namedRef),
					dropped: ctx.dropped ? refs(ctx.dropped) : null,
					position: ctx.position,
					operation: ctx.operation,
					hasEvent: !!ctx.event
				}]
			}),
			onSelectionChange: createCallRecorder('onSelectionChange', undefined, { mapArgs: setPaths }),
			onCheckedChange: createCallRecorder('onCheckedChange', undefined, { mapArgs: setPaths }),
			onNodeCopy: createCallRecorder('onNodeCopy', undefined, { mapArgs: clipboardCtx }),
			onNodeCut: createCallRecorder('onNodeCut', undefined, { mapArgs: clipboardCtx }),
			onNodeDelete: createCallRecorder('onNodeDelete', undefined, { mapArgs: clipboardCtx }),
			onFocusChange: createCallRecorder('onFocusChange', undefined, { mapArgs: () => [] })
		};
	});
</script>

<svelte:head><title>Test — Event Context</title></svelte:head>

<main>
	<h1>Event context test</h1>


	<div class="trees">
		<div class="tree" data-testid="tree-a" style="max-width: 360px; border: 1px solid #ccc;">
			<Tree
				treeId="treeA"
				nodes={treeAData}
				idMember="id"
				pathMember="path"
				sortCallback={sortByName}
				isSorted={true}
				expandLevel={3}
				clickBehavior="select"
				selectionMode="multiple"
				isCheckboxesShown={true}
				dragDropMode="both"
				getIsDraggableCallback={() => true}
				getIsDropAllowedCallback={() => true}
				isKeyboardShortcutsEnabled={true}
				bind:focusedNode={focusedA}
				bind:selectedPaths={highlightedA}
				onNodeClick={rec.onNodeClick}
				onNodeDoubleClick={rec.onNodeDoubleClick}
				onNodeDragStart={rec.onNodeDragStart}
				onNodeDragOver={rec.onNodeDragOver}
				onNodeDrop={rec.onNodeDrop}
				onSelectionChange={rec.onSelectionChange}
				onCheckedChange={rec.onCheckedChange}
				onNodeCopy={rec.onNodeCopy}
				onNodeCut={rec.onNodeCut}
				onNodeDelete={rec.onNodeDelete}
				onFocusChange={rec.onFocusChange}
			>
				{#snippet nodeTemplate(node: LTreeNode<Item>)}
					<span data-name={node.data?.name} data-path={node.path}>{node.data?.name}</span>
				{/snippet}
			</Tree>
		</div>

		<div class="tree" data-testid="tree-b" style="max-width: 360px; border: 1px solid #ccc;">
			<Tree
				treeId="treeB"
				nodes={treeBData}
				idMember="id"
				pathMember="path"
				sortCallback={sortByName}
				isSorted={true}
				expandLevel={3}
				clickBehavior="select"
				selectionMode="multiple"
				dragDropMode="both"
				getIsDraggableCallback={() => true}
				getIsDropAllowedCallback={() => true}
				bind:focusedNode={focusedB}
				bind:selectedPaths={highlightedB}
				onNodeDrop={rec.onNodeDrop}
			>
				{#snippet nodeTemplate(node: LTreeNode<Item>)}
					<span data-name={node.data?.name} data-path={node.path}>{node.data?.name}</span>
				{/snippet}
			</Tree>
		</div>
	</div>

	<!-- The recorded calls, for a human (the devkit prints each one here). -->
	<pre data-testid="event-context-log"></pre>
</main>

<style>
	main { padding: 1rem; font-family: system-ui, sans-serif; }
	.trees { display: flex; gap: 1rem; }
	pre { font-size: 11px; white-space: pre-wrap; word-break: break-all; margin: 2px 0; }
</style>
