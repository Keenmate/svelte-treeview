<script lang="ts">
	// Deterministic e2e fixture that captures the EXACT context object each clipboard
	// callback receives, recorded through the devkit's call recorders (window.fixture.calls, read
	// with getRecordedCalls) so a spec can assert field-by-field:
	//   - nodeOutputTransformationCallback / nodeInputTransformationCallback (NodeTransformContext)
	//   - beforeCopyCallback / beforeCutCallback (BeforeCopyContext / BeforeCutContext)
	//   - beforePasteCallback (BeforePasteContext) / beforeDeleteCallback (BeforeDeleteContext)
	//   - beforeKeydownCallback ({ event, focusedNode, selectedNodes, controller })
	// Two trees (treeA source / treeB target) exercise same-tree vs cross-tree source refs.
	// Targeted by e2e/clipboard-context.spec.ts.
	import { onMount } from 'svelte';
	import { createCallRecorder } from '@keenmate/web-components-devkit/fixtures';
	import { Tree, uniqueName } from '$lib/index.js';
	import type {
		TreeController,
		NodeTransformContext,
		NodeTransformCallbackContext,
		BeforeCopyContext,
		BeforeCutContext,
		BeforePasteContext,
		BeforeDeleteContext,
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
		return [{ id: 20, path: '1', name: 'T' }];
	}

	let treeAData = $state<Item[]>(dataA());
	let treeBData = $state<Item[]>(dataB());
	let focusedA = $state<LTreeNode<Item> | null>(null);
	let focusedB = $state<LTreeNode<Item> | null>(null);
	let highlightedA = $state<Set<string>>(new Set());
	let highlightedB = $state<Set<string>>(new Set());
	let nextId = 100;

	// Paste knobs the spec flips before pressing Ctrl+V.
	let pastePosition = $state<'child' | 'before' | 'after'>('child');
	let pasteAtRoot = $state(false);


	function sortByName({ nodes: items }: { nodes: LTreeNode<Item>[] }) {
		return [...items].sort((a, b) => (a.data?.name || '').localeCompare(b.data?.name || ''));
	}

	// Serialize one source/target side to plain, path-only JSON. childrenOfNode is the
	// batch-aware landing set for a 'child' paste (Object.values(node.children)).
	function side(s: NodeTransformContext<Item>['source'] | NodeTransformContext<Item>['target']) {
		if (!s) return null;
		return {
			path: s.path,
			node: s.node?.path ?? null,
			parent: s.parent?.path ?? null,
			siblings: s.siblings.map((n) => n.path),
			childrenOfNode: s.node ? Object.values(s.node.children).map((c) => c.path) : null
		};
	}
	function serializeCtx(data: Item, ctx: NodeTransformContext<Item>) {
		return {
			operation: ctx.operation,
			phase: ctx.phase,
			isRoot: ctx.isRoot,
			rootIndex: ctx.rootIndex,
			position: ctx.position,
			dataName: data.name,
			source: side(ctx.source),
			target: side(ctx.target)
		};
	}

	function copyTransform({ data }: NodeTransformCallbackContext<Item>): Item {
		return data;
	}
	function pasteTransform({ data, ...ctx }: NodeTransformCallbackContext<Item>): Item {
		const landing =
			ctx.position === 'child' && ctx.target?.node
				? Object.values(ctx.target.node.children)
				: ctx.target?.siblings ?? [];
		return {
			...data,
			id: nextId++,
			path: '',
			name: ctx.isRoot ? uniqueName(data.name, landing.map((s) => s.data?.name ?? '')) : data.name
		};
	}


	function clipPaths(controller: TreeController<Item>, focused: LTreeNode<Item> | null): string[] {
		if (controller.selectedPaths.size > 0) return [...controller.selectedPaths];
		return focused ? [focused.path] : [];
	}

	function makeKeydown(getFocused: () => LTreeNode<Item> | null) {
		return function ({
			event,
			focusedNode,
			selectedNodes,
			controller
		}: {
			event: KeyboardEvent;
			focusedNode: LTreeNode<Item> | null;
			selectedNodes: LTreeNode<Item>[];
			controller: TreeController<Item>;
		}): false | void {
			const focused = getFocused();
			const mod = event.ctrlKey || event.metaKey;
			const key = event.key.toLowerCase();
			if (mod && key === 'c') {
				const p = clipPaths(controller, focused);
				if (p.length) controller.copyNodes(p);
				return false;
			}
			if (mod && key === 'x') {
				const p = clipPaths(controller, focused);
				if (p.length) controller.cutNodes(p);
				return false;
			}
			if (mod && key === 'v') {
				if (!controller.hasClipboardContent()) return false;
				const targetPath = pasteAtRoot ? '' : focused?.path ?? '';
				controller.pasteNodes(targetPath, undefined, pastePosition);
				return false;
			}
			if (event.key === 'Delete') {
				const p = clipPaths(controller, focused);
				if (p.length) controller.deleteNodes(p);
				return false;
			}
			return;
		};
	}
	// Every callback is a devkit call recorder (window.fixture.calls); mapArgs turns the live
	// context into the plain JSON a spec asserts (node refs → paths), the implementation still
	// runs (a transform's data, the keydown routing). Created on mount: createCallRecorder touches
	// window, and the page also renders on the server.
	type AnyFn = (...args: any[]) => any;
	let rec = $state<Record<string, AnyFn | undefined>>({});
	const transformArgs = ({ data, ...ctx }: NodeTransformCallbackContext<Item>) => [serializeCtx(data, ctx)];
	const keydownArgs = ({ event, focusedNode, selectedNodes }: { event: KeyboardEvent; focusedNode: LTreeNode<Item> | null; selectedNodes: LTreeNode<Item>[] }) => [{
		key: event.key,
		ctrl: event.ctrlKey || event.metaKey,
		focusedNode: focusedNode?.path ?? null,
		selectedNodes: selectedNodes.map((n) => n.path)
	}];
	const copyCutArgs = (ctx: BeforeCopyContext<Item> | BeforeCutContext<Item>) => [{ operation: ctx.operation, paths: ctx.paths, nodes: ctx.nodes.map((n) => n.path) }];
	onMount(() => {
		rec = {
			nodeOutputTransformationCallback: createCallRecorder('nodeOutputTransformationCallback', copyTransform, { mapArgs: transformArgs }),
			nodeInputTransformationCallback: createCallRecorder('nodeInputTransformationCallback', pasteTransform, { mapArgs: transformArgs }),
			beforeCopyCallback: createCallRecorder('beforeCopyCallback', undefined, { mapArgs: copyCutArgs }),
			beforeCutCallback: createCallRecorder('beforeCutCallback', undefined, { mapArgs: copyCutArgs }),
			beforePasteCallback: createCallRecorder('beforePasteCallback', undefined, {
				mapArgs: (ctx: BeforePasteContext<Item>) => [{
					operation: ctx.operation,
					target: { path: ctx.target.path, node: ctx.target.node?.path ?? null },
					entries: ctx.entries.map((e) => e.sourcePath)
				}]
			}),
			beforeDeleteCallback: createCallRecorder('beforeDeleteCallback', undefined, {
				mapArgs: (ctx: BeforeDeleteContext<Item>) => [{ paths: ctx.paths, nodes: ctx.nodes.map((n) => n.path) }]
			}),
			keydownA: createCallRecorder('beforeKeydownCallback', makeKeydown(() => focusedA), { mapArgs: keydownArgs }),
			keydownB: createCallRecorder('beforeKeydownCallback', makeKeydown(() => focusedB), { mapArgs: keydownArgs })
		};
	});
</script>

<svelte:head><title>Test — Clipboard Context</title></svelte:head>

<main>
	<h1>Clipboard context test</h1>

	<div class="controls">
		<label><input type="radio" data-testid="pos-child" name="pos" value="child" bind:group={pastePosition} /> child</label>
		<label><input type="radio" data-testid="pos-before" name="pos" value="before" bind:group={pastePosition} /> before</label>
		<label><input type="radio" data-testid="pos-after" name="pos" value="after" bind:group={pastePosition} /> after</label>
		<label><input type="checkbox" data-testid="paste-at-root" bind:checked={pasteAtRoot} /> paste at root</label>
	</div>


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
				bind:focusedNode={focusedA}
				bind:selectedPaths={highlightedA}
				beforeKeydownCallback={rec.keydownA}
				beforeCopyCallback={rec.beforeCopyCallback}
				beforeCutCallback={rec.beforeCutCallback}
				beforePasteCallback={rec.beforePasteCallback}
				beforeDeleteCallback={rec.beforeDeleteCallback}
				nodeOutputTransformationCallback={rec.nodeOutputTransformationCallback}
				nodeInputTransformationCallback={rec.nodeInputTransformationCallback}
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
				bind:focusedNode={focusedB}
				bind:selectedPaths={highlightedB}
				beforeKeydownCallback={rec.keydownB}
				beforeCopyCallback={rec.beforeCopyCallback}
				beforeCutCallback={rec.beforeCutCallback}
				beforePasteCallback={rec.beforePasteCallback}
				beforeDeleteCallback={rec.beforeDeleteCallback}
				nodeOutputTransformationCallback={rec.nodeOutputTransformationCallback}
				nodeInputTransformationCallback={rec.nodeInputTransformationCallback}
			>
				{#snippet nodeTemplate(node: LTreeNode<Item>)}
					<span data-name={node.data?.name} data-path={node.path}>{node.data?.name}</span>
				{/snippet}
			</Tree>
		</div>
	</div>

	<!-- The recorded calls, for a human (the devkit prints each one here). -->
	<pre data-testid="clipboard-context-log"></pre>
</main>

<style>
	main { padding: 1rem; font-family: system-ui, sans-serif; }
	.controls { display: flex; gap: 1rem; align-items: center; margin-bottom: 0.5rem; }
	.trees { display: flex; gap: 1rem; }
	pre { font-size: 11px; white-space: pre-wrap; word-break: break-all; margin: 2px 0; }
</style>
