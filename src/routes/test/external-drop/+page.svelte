<script lang="ts">
	import { recordCall } from '../recorders.js';
	import { ensureFixtureHooks } from '@keenmate/web-components-devkit/fixtures';
	// isExternalDropEnabled (= web-treeview's test/external-drop.html): native drops from OUTSIDE the
	// tree — files, text, links. "tree" has a folder, a file that only takes before / after, and a
	// locked node (isDropAllowed false); "empty" starts empty. window.fixture.ext toggles the gate (Files
	// only), disabled and dragDropMode. Targeted by e2e/external-drop.spec.ts.
	import { onMount } from 'svelte';
	import { Tree, type ExternalDropContext, type ExternalDragOverContext, type DropPosition, type LTreeNode } from '$lib/index.js';

	type Row = { id: number; path: string; name: string; isFile?: boolean; isLocked?: boolean };
	const rows: Row[] = [
		{ id: 1, path: '1', name: 'Folder' },
		{ id: 2, path: '1.1', name: 'Inner' },
		{ id: 3, path: '2', name: 'readme.txt', isFile: true },
		{ id: 4, path: '3', name: 'Locked', isLocked: true }
	];

	let isFilesOnly = $state(false);
	let isDisabled = $state(false);
	let dragDropMode = $state<'none' | 'both'>('both');
	let dropZoneMode = $state<'glow' | 'floating'>('glow');

	// What a drop carried, as plain data (the File objects and the live nodes don't serialize).
	const log = recordCall('onExternalDrop', ({ target, position, external }: ExternalDropContext<Row>) => [{
		target: target?.path ?? null,
		targetName: target?.node?.data?.name ?? null,
		position,
		types: external.types,
		files: external.files.map((f) => `${f.name}:${f.size}`),
		data: external.data
	}]);
	const filesOnly = ({ types }: ExternalDragOverContext<Row>) => !isFilesOnly || types.includes('Files');
	const allowedPositions = ({ node }: { node: LTreeNode<Row> }): DropPosition[] | null =>
		node.data?.isFile ? ['before', 'after'] : null;

	onMount(() => {
		ensureFixtureHooks().ext = {
			setFilesOnly: (v: boolean) => (isFilesOnly = v),
			setDisabled: (v: boolean) => (isDisabled = v),
			setMode: (v: 'none' | 'both') => (dragDropMode = v),
			setFloating: (v: boolean) => (dropZoneMode = v ? 'floating' : 'glow')
		};
	});
</script>

<main style="padding: 1rem">
	<h1>External drop test</h1>
	<div style="display: flex; gap: 1rem">
		<div data-testid="tree" style="width: 320px; border: 1px solid #ccc">
			<Tree
				treeId="ext-tree"
				nodes={rows}
				displayValueMember="name"
				isSortingEnabled={false}
				expandLevel={2}
				{dragDropMode}
				{dropZoneMode}
				{isDisabled}
				isExternalDropEnabled
				getIsDropAllowedCallback={({ node }) => !node.data?.isLocked}
				getAllowedDropPositionsCallback={allowedPositions}
				getIsExternalDropAllowedCallback={filesOnly}
				onExternalDrop={log}
			/>
		</div>
		<div data-testid="empty" style="width: 320px; min-height: 120px; border: 1px solid #ccc">
			<Tree treeId="ext-empty" nodes={[]} dragDropMode="both" isExternalDropEnabled onExternalDrop={log} />
		</div>
	</div>
	<pre data-testid="external-drop-log"></pre>
</main>
