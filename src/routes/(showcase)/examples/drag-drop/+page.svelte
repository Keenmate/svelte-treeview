<script lang="ts">
	import { onMount } from 'svelte';
	import Tree from '$lib/components/Tree.svelte';
	import type {
		NodeTransformCallbackContext,
		BeforePasteContext,
		NodeDropContext,
		NodeEventContext,
		DragStartContext,
		BeforeDropContext,
		DropGroup,
		ExternalDropContext,
		ExternalDropData
	} from '$lib/core/TreeEngine.svelte.js';
	import { uniqueName } from '$lib/core/clipboard.js';
	import type { LTreeNode, DropPosition } from '$lib/ltree/types.js';
	import RenderModeSwitch from '../RenderModeSwitch.svelte';
	import LogPanel, { logLine, type LogEntry } from '../../LogPanel.svelte';
	import { getTreeProps } from '../render-mode.svelte.js';

	type FileItem = {
		id: number;
		path: string;
		name: string;
		icon: string;
		sortOrder: number;
		isDraggable?: boolean;
		// Folders accept drops; files don't. Set on the data (not derived from hasChildren)
		// because getIsDropAllowedCallback runs during insertArray, BEFORE a parent's children
		// are linked — so node.hasChildren is still false inside the callback.
		isFolder?: boolean;
	};

	// Extended type with allowedDropPositions for restricted drop demo
	type RestrictedFileItem = FileItem & {
		allowedDropPositions?: DropPosition[];
	};

	type LogVariant = 'info' | 'success' | 'warning' | 'danger';

	// Per-node draggability: items default to draggable; only an explicit isDraggable:false opts
	// out (e.g. "🔒 File C (pinned)") — no grab cursor, no drag; still a valid drop TARGET.
	const isDraggableCb = ({ node }: { node: LTreeNode<FileItem> }) => node.data?.isDraggable !== false;
	// Folders accept drops; files don't. A data flag, not node.hasChildren: the callback runs while
	// the data is inserted, before a parent's children are linked.
	const isFolderCb = ({ node }: { node: LTreeNode<FileItem> }) => node.data?.isFolder === true;

	// ── DD01 · Drag Between Trees ────────────────────────────────────────────

	const sourceSeed: FileItem[] = [
		{ id: 1, path: '1', name: 'Source Folder', icon: '📁', sortOrder: 10, isFolder: true },
		{ id: 2, path: '1.1', name: 'File A', icon: '📄', sortOrder: 10 },
		{ id: 3, path: '1.2', name: 'File B', icon: '📄', sortOrder: 20 },
		{ id: 4, path: '1.3', name: '🔒 File C (pinned)', icon: '📄', sortOrder: 30, isDraggable: false },
		{ id: 5, path: '2', name: 'Another Folder', icon: '📁', sortOrder: 20, isFolder: true },
		{ id: 6, path: '2.1', name: 'Document 1', icon: '📝', sortOrder: 10 },
		{ id: 7, path: '2.2', name: 'Document 2', icon: '📝', sortOrder: 20 }
	];
	let sourceData = $state<FileItem[]>(structuredClone(sourceSeed));
	// Target tree data (starts empty for the drop placeholder demo). Bound, so the heading follows
	// what the tree holds after a drop / paste.
	let targetData = $state<FileItem[]>([]);

	let sourceTreeRef: Tree<FileItem>;
	let targetTreeRef: Tree<FileItem>;

	let activityLog = $state<LogEntry[]>([]);
	let nextId = 100;

	// Controls (persisted in localStorage — the same key and fields as web-treeview's page)
	let sourceDragMode = $state<'none' | 'cross' | 'both'>('both');
	let dropZoneMode = $state<'floating' | 'glow'>('glow');
	let dropZoneLayout = $state<'around' | 'before' | 'after' | 'wave' | 'wave2'>('around');
	let dropZoneStart = $state<number | string>('33%');
	let dropZoneMaxWidth = $state(120);
	let isCopyAllowed = $state(false); // Enable Ctrl+drag (Option+drag on macOS) to copy
	let showDropZoneWhenEmpty = $state(true); // Keep the target tree's drop zone visible + paste-ready while empty
	let highlightOnPageDrag = $state(true); // Arm the target as soon as a node is dragged anywhere
	let handleKeyboardShortcuts = $state(true); // Built-in Ctrl/Cmd+C/X/V + Delete + CUA aliases
	// 'multiple' so the multi-drag (drag the whole selected set) is demoable; the library default is 'single'.
	let selectionMode = $state<'single' | 'multiple'>('multiple');

	// Bindable selection sets so users can see what they're about to multi-drag in each tree.
	let sourceSelectedPaths = $state(new Set<string>());
	let targetSelectedPaths = $state(new Set<string>());

	onMount(() => {
		const saved = localStorage.getItem('dropZoneConfig');
		if (!saved) return;
		try {
			const config = JSON.parse(saved);
			if (config.dragDropModeSource) sourceDragMode = config.dragDropModeSource;
			if (config.mode) dropZoneMode = config.mode;
			if (config.layout) dropZoneLayout = config.layout === 'above' ? 'before' : config.layout === 'below' ? 'after' : config.layout; // map pre-5.0 saved values
			if (config.start !== undefined) dropZoneStart = config.start;
			if (config.maxWidth !== undefined) dropZoneMaxWidth = config.maxWidth;
			if (config.isCopyAllowed !== undefined) isCopyAllowed = config.isCopyAllowed;
			if (config.showDropZoneWhenEmpty !== undefined) showDropZoneWhenEmpty = config.showDropZoneWhenEmpty;
			if (config.highlightOnPageDrag !== undefined) highlightOnPageDrag = config.highlightOnPageDrag;
			if (config.handleKeyboardShortcuts !== undefined) handleKeyboardShortcuts = config.handleKeyboardShortcuts;
			if (config.selectionMode) selectionMode = config.selectionMode;
		} catch (e) {
			// Ignore invalid JSON
		}
	});

	$effect(() => {
		const config = {
			dragDropModeSource: sourceDragMode,
			mode: dropZoneMode,
			layout: dropZoneLayout,
			start: dropZoneStart,
			maxWidth: dropZoneMaxWidth,
			isCopyAllowed,
			showDropZoneWhenEmpty,
			highlightOnPageDrag,
			handleKeyboardShortcuts,
			selectionMode
		};
		localStorage.setItem('dropZoneConfig', JSON.stringify(config));
	});

	function addLog(name: string, detail?: string, variant?: LogVariant) {
		activityLog = [...activityLog.slice(-9), logLine(name, detail, variant)];
	}

	// ── Cross-tree clipboard + Delete ────────────────────────────────────────
	// Both trees use the library's built-in keyboard handling (isKeyboardShortcutsEnabled):
	// Ctrl/Cmd+C/X/V, Delete, Esc. The clipboard is a shared singleton, so copy in one tree +
	// paste in the other just works, and a cross-tree CUT removes the originals. All that's left
	// for the consumer is the two policy hooks below and the on* events for the activity log.

	// Each pasted node gets a fresh id; path is assigned by the paste insert. A root whose name
	// already exists in the destination becomes "Name Copy N". The landing neighbours depend on
	// ctx.position: a 'child' paste lands among target.node's children, a 'before'/'after' paste
	// among the anchor's siblings (= target.siblings).
	function transformPasted({ data, ...ctx }: NodeTransformCallbackContext<FileItem>): FileItem {
		const landing =
			ctx.position === 'child' && ctx.target?.node
				? Object.values(ctx.target.node.children)
				: (ctx.target?.siblings ?? []);
		const taken = landing.map((s) => s.data?.name ?? '');
		return {
			...data,
			id: nextId++,
			path: '',
			name: ctx.isRoot ? uniqueName(data.name, taken) : data.name
		};
	}

	// Pasting onto one of the copied nodes itself would hit the paste-into-self guard and skip
	// everything. Redirect into the node's parent so the copy lands beside it.
	function selfPasteRedirect(ctx: BeforePasteContext<FileItem>): { targetPath?: string } | void {
		if (ctx.target.path && ctx.entries.some((e) => e.sourcePath === ctx.target.path)) {
			return { targetPath: ctx.target.node?.parentPath ?? '' };
		}
	}

	function handleSourceDragStart({ node }: NodeEventContext<FileItem>) {
		addLog('Drag start', `"${node?.data?.name}"`);
	}

	function handleSourceDrop({ source, target, position, operation }: NodeDropContext<FileItem>) {
		const dropNode = target?.node ?? null;
		const draggedNode = source.node;
		if (!draggedNode) return;
		// Same-tree moves and copies are auto-handled by the library - just log
		if (!dropNode) {
			addLog('Rejected', 'Cannot drop at root level in source tree', 'warning');
			return;
		}
		addLog(
			operation === 'move' ? 'Move' : 'Copy',
			`"${draggedNode.data?.name}" ${position} "${dropNode.data?.name}"`,
			'success'
		);
	}

	function handleTargetDrop({ source, target, dragged, dropped, position, operation }: NodeDropContext<FileItem>) {
		const dropNode = target?.node ?? null;
		const draggedNode = source.node;
		if (!draggedNode) return;
		// Same-tree operations are auto-handled by the library - just log
		if (draggedNode.treeId === 'target-tree') {
			addLog(
				operation === 'move' ? 'Move' : 'Copy',
				`"${draggedNode.data?.name}" ${position} "${dropNode?.data?.name || 'root'}"`,
				'success'
			);
			return;
		}

		// A cross-tree COPY (Ctrl+drag) is placed by the library itself (cross-tree auto-copy,
		// ids minted by nodeInputTransformationCallback) — ctx.dropped lists the copies. Copying
		// again here would insert every node twice.
		if (dropped) {
			addLog('Cross-tree copy', `${dropped.length} node(s) to "${dropNode?.data?.name || 'root'}"`, 'success');
			return;
		}

		// A cross-tree MOVE is left to the consumer (dropped = null) — this demo copies the
		// dragged subtrees in with duplicateNode, so the source tree keeps its nodes.
		let parentPath: string;
		let siblingPath: string | undefined;
		let copyPosition: 'before' | 'after' | undefined;
		if (dropNode === null) {
			parentPath = ''; // dropped on the empty tree placeholder - add to root
		} else if (position === 'child') {
			parentPath = dropNode.path;
		} else {
			parentPath = dropNode.parentPath || '';
			siblingPath = dropNode.path;
			copyPosition = position as 'before' | 'after';
		}

		// ctx.dragged carries the FULL top-level dragged set (pinned nodes already excluded), so
		// copy each subtree in turn. The first uses the requested position relative to dropNode;
		// the rest land as children of dropNode so the set lands together. sortOrder is
		// re-numbered across the batch to keep the source order under the target's orderMember.
		const sourcePaths = dragged.map((r) => r.path);
		let copied = 0;
		let failed = 0;
		let batchSort = 10;
		for (let i = 0; i < sourcePaths.length; i++) {
			const srcNode = sourceTreeRef.getNodeByPath(sourcePaths[i]);
			if (!srcNode) {
				failed++;
				continue;
			}
			const useParent = i === 0 ? parentPath : dropNode ? dropNode.path : '';
			const useSibling = i === 0 ? siblingPath : undefined;
			const usePos = i === 0 ? copyPosition : undefined;
			const rootSort = batchSort;
			batchSort += 10;
			const result = targetTreeRef.duplicateNode(
				srcNode,
				useParent,
				({ data }: { data: FileItem }) => ({
					...data,
					id: nextId++,
					path: '',
					// Only the top-level node of each copied subtree gets the batch sortOrder;
					// descendants keep their relative order within their own subtree.
					sortOrder: data.id === srcNode.data?.id ? rootSort : data.sortOrder || 10
				}),
				useSibling,
				usePos
			);
			if (result.success) copied += result.count;
			else failed++;
		}

		if (failed === 0) {
			const label = sourcePaths.length > 1 ? `${sourcePaths.length} subtrees (${copied} nodes)` : `${copied} node(s)`;
			addLog(
				'Cross-tree copy',
				`${label} to "${parentPath || 'root'}"${siblingPath ? ` ${copyPosition} "${siblingPath}"` : ''}`,
				'success'
			);
		} else {
			addLog('Error', `${failed} of ${sourcePaths.length} subtree(s) failed to copy`, 'danger');
		}
	}

	function clearTarget() {
		targetData = [];
		addLog('Clear', 'target tree');
	}

	function resetTarget() {
		// 10 folders × 3 subfolders × 2–3 files. Every 7th item is pinned (not draggable) so the
		// demo shows the per-node opt-out at scale.
		const nodes: FileItem[] = [];
		let id = 1000;
		let counter = 0;
		const pin = () => (++counter % 7 === 0 ? { isDraggable: false } : {});
		for (let i = 1; i <= 10; i++) {
			nodes.push({ id: id++, path: `${i}`, name: `Folder ${i}`, icon: '📁', sortOrder: i * 10, isFolder: true, ...pin() });
			for (let j = 1; j <= 3; j++) {
				nodes.push({ id: id++, path: `${i}.${j}`, name: `Subfolder ${i}.${j}`, icon: '📂', sortOrder: j * 10, isFolder: true, ...pin() });
				for (let k = 1; k <= 2 + (i % 2); k++) {
					nodes.push({ id: id++, path: `${i}.${j}.${k}`, name: `File ${i}.${j}.${k}`, icon: '📄', sortOrder: k * 10, ...pin() });
				}
			}
		}
		targetData = nodes;
		addLog('Reset', `target tree with ${nodes.length} nodes`);
	}

	function resetSource() {
		sourceData = structuredClone(sourceSeed);
		addLog('Reset', 'source tree');
	}

	// ── DD02 · Multi-Drag ────────────────────────────────────────────────────

	type FruitItem = { id: number; path: string; name: string; sortOrder: number };
	const multiSeed: FruitItem[] = [
		{ id: 1, path: '1', name: 'Apple', sortOrder: 10 },
		{ id: 11, path: '1.1', name: 'Apple slice 1', sortOrder: 10 },
		{ id: 12, path: '1.2', name: 'Apple slice 2', sortOrder: 20 },
		{ id: 2, path: '2', name: 'Banana', sortOrder: 20 },
		{ id: 3, path: '3', name: 'Cherry', sortOrder: 30 },
		{ id: 4, path: '4', name: 'Date', sortOrder: 40 },
		{ id: 5, path: '5', name: 'Eggplant', sortOrder: 50 },
		{ id: 6, path: '6', name: 'Fig', sortOrder: 60 }
	];
	let multiData = $state<FruitItem[]>(structuredClone(multiSeed));
	let multiTreeRef: Tree<FruitItem>;
	let multiClickBehavior = $state<'select' | 'expand-and-focus'>('select');
	let multiShowCheckboxes = $state(false);
	let multiFocused = $state('(none)');
	let multiSelected = $state('(none)');
	let multiChecked = $state('(none)');
	let multiDrop = $state('(none)');

	function resetMultiTree() {
		multiData = structuredClone(multiSeed);
		multiTreeRef?.clearSelection();
		multiTreeRef?.uncheckAll({ isSilent: true });
		multiSelected = '(none)';
		multiFocused = '(none)';
		multiChecked = '(none)';
		multiDrop = '(none)';
	}

	// ── DD03 · Restricted Drop Positions ─────────────────────────────────────

	const restrictedData: RestrictedFileItem[] = [
		// Trash: only accepts drops as children, and is itself pinned (not draggable) — you can
		// drop INTO it but not move the folder around.
		{ id: 101, path: '1', name: 'Trash (pinned)', icon: '🗑️', sortOrder: 10, allowedDropPositions: ['child'], isDraggable: false },
		{ id: 102, path: '1.1', name: 'Deleted Item 1', icon: '📄', sortOrder: 10 },
		{ id: 103, path: '1.2', name: 'Deleted Item 2', icon: '📄', sortOrder: 20 },
		// Regular folder: all drop positions allowed (default)
		{ id: 104, path: '2', name: 'Projects', icon: '📂', sortOrder: 20 },
		{ id: 105, path: '2.1', name: 'Project A', icon: '📂', sortOrder: 10 },
		{ id: 106, path: '2.2', name: 'Project B', icon: '📂', sortOrder: 20 },
		// Files: only accept drops before/after (can't drop INTO a file)
		{ id: 107, path: '3', name: 'Readme.md', icon: '📄', sortOrder: 30, allowedDropPositions: ['before', 'after'] },
		{ id: 108, path: '4', name: 'Config.json', icon: '📄', sortOrder: 40, allowedDropPositions: ['before', 'after'] },
		// Source items to drag
		{ id: 109, path: '5', name: 'Source Items', icon: '📂', sortOrder: 50 },
		{ id: 110, path: '5.1', name: 'Drag me!', icon: '🔵', sortOrder: 10 },
		{ id: 111, path: '5.2', name: 'Drag me too!', icon: '🟢', sortOrder: 20 }
	];
	let restrictedSelectedPaths = $state(new Set<string>());
	let restrictedLog = $state<LogEntry[]>([]);

	function handleRestrictedDrop({ source, target, position }: NodeDropContext<RestrictedFileItem>) {
		const dropNode = target?.node ?? null;
		const positionLabel =
			dropNode?.data?.allowedDropPositions?.length === 1 ? `(only ${dropNode.data.allowedDropPositions[0]} allowed)` : '';
		restrictedLog = [
			...restrictedLog.slice(-4),
			logLine('Drop', `"${source.node?.data?.name}" ${position} "${dropNode?.data?.name || 'root'}" ${positionLabel}`)
		];
	}

	// ── DD04 · Drop Validation ───────────────────────────────────────────────

	type TaskItem = { id: number; path: string; name: string };
	const validationData: TaskItem[] = [
		{ id: 1, path: '1', name: 'Active Tasks' },
		{ id: 2, path: '1.1', name: 'Release Plan [locked]' },
		{ id: 3, path: '1.1.1', name: 'Critical Bug Fix [locked]' },
		{ id: 4, path: '1.2', name: 'Normal Task' },
		{ id: 5, path: '1.3', name: 'Low Priority' },
		{ id: 6, path: '2', name: 'Archive' },
		{ id: 7, path: '2.1', name: 'Old Task 1' },
		{ id: 8, path: '2.2', name: 'Old Task 2' }
	];
	let validationLog = $state<LogEntry[]>([]);

	function addValidationLog(name: string, detail: string, variant: LogVariant) {
		validationLog = [...validationLog.slice(-9), logLine(name, detail, variant)];
	}

	function validateDrop({ target, dragged, position }: BeforeDropContext<TaskItem>): false | void {
		const dropNode = target?.node ?? null;
		// Reject the whole drop when ANY dragged node is locked (a multi-drag carries several).
		const locked = dragged.find((r) => r.node?.data?.name?.includes('[locked]'));
		if (locked) {
			addValidationLog('REJECTED', `Cannot move locked node: ${locked.node?.data?.name}`, 'danger');
			return false;
		}
		// Reject dropping directly into the Archive root
		if (dropNode?.data?.name === 'Archive' && position === 'child') {
			addValidationLog('REJECTED', 'Cannot drop into Archive root directly', 'danger');
			return false;
		}
		const names = dragged.map((r) => r.node?.data?.name).join(', ');
		addValidationLog('ALLOWED', `${names} → ${dropNode?.data?.name ?? 'root'} (${position})`, 'success');
	}

	// ── DD05 · Manual order ──────────────────────────────────────────────────
	// The same five steps in four trees: auto-sort on / off × orderMember yes / no. A before /
	// after drop lands exactly only with orderMember (the tree writes an order value between the
	// neighbours) or with sorting off; auto-sort without orderMember just re-sorts the siblings.

	type StepItem = { id: number; path: string; name: string; sortOrder: number };
	const releaseSteps = (): StepItem[] => [
		{ id: 1, path: '1', name: 'Write changelog', sortOrder: 10 },
		{ id: 2, path: '2', name: 'Bump version', sortOrder: 20 },
		{ id: 3, path: '3', name: 'Run tests', sortOrder: 30 },
		{ id: 4, path: '4', name: 'Tag release', sortOrder: 40 },
		{ id: 5, path: '5', name: 'Publish', sortOrder: 50 }
	];
	const orderTrees = [
		{ key: 'sorted-name', title: 'A · auto-sort, no orderMember', orderMember: undefined, isSortingEnabled: true },
		{ key: 'sorted-order', title: 'B · auto-sort + orderMember', orderMember: 'sortOrder', isSortingEnabled: true },
		{ key: 'manual', title: 'C · sorting off + orderMember (manual order)', orderMember: 'sortOrder', isSortingEnabled: false },
		{ key: 'unsorted', title: 'D · sorting off, no orderMember', orderMember: undefined, isSortingEnabled: false }
	] as const;
	let orderResetCount = $state(0);
	let orderLog = $state<LogEntry[]>([]);
	const beforeAfterOnly = (): DropPosition[] => ['before', 'after'];

	function logOrderDrop(title: string, hasOrderMember: boolean, { source, target, position, dropped }: NodeDropContext<StepItem>) {
		const moved = dropped?.[0]?.node ?? source.node;
		const value = hasOrderMember ? ` → sortOrder ${moved?.data?.sortOrder}` : '';
		orderLog = [
			...orderLog.slice(-7),
			logLine(title.slice(0, 1), `"${moved?.data?.name}" ${position} "${target?.node?.data?.name ?? 'root'}"${value}`, 'success')
		];
	}

	// ── DD06 · Drag-Set Guard (beforeDragStartCallback) — two trees ──────────
	// A single pre-drag interceptor that reshapes the WHOLE dragged set on the SOURCE tree before
	// anything crosses: PRUNE locked files, AUGMENT with a linked companion that must travel
	// together, and VETO a drag that starts on a protected node. The reshaped manifest is
	// published cross-tree, and the destination tree AUTO-COPIES it: the library's duplicateNodes
	// skips any pruned (nested) node as a manifest hole and mints ids via
	// nodeInputTransformationCallback. No imperative placement — onGuardDrop just logs ctx.dropped.
	type GuardItem = FileItem & { locked?: boolean; companion?: string; isProtected?: boolean };

	function initialGuardSource(): GuardItem[] {
		return [
			{ id: 601, path: '1', name: 'Documents', icon: '📁', sortOrder: 10 },
			{ id: 602, path: '1.1', name: 'report.doc', icon: '📄', sortOrder: 10 },
			{ id: 603, path: '1.2', name: 'memo.txt', icon: '📄', sortOrder: 20 },
			{ id: 611, path: '1.3', name: 'secret.key (locked)', icon: '🔒', sortOrder: 30, locked: true },
			{ id: 604, path: '2', name: 'Photos', icon: '📁', sortOrder: 20 },
			{ id: 605, path: '2.1', name: 'sunset.jpg', icon: '🖼️', sortOrder: 10 },
			{ id: 606, path: '2.2', name: 'beach.jpg', icon: '🖼️', sortOrder: 20 },
			{ id: 607, path: '3', name: 'invoice.pdf', icon: '📄', sortOrder: 30, companion: '4' },
			{ id: 608, path: '4', name: 'invoice.sig (linked)', icon: '🔗', sortOrder: 40 },
			{ id: 609, path: '5', name: 'license.key (locked)', icon: '🔒', sortOrder: 50, locked: true },
			{ id: 610, path: '6', name: 'system.lock (protected)', icon: '⛔', sortOrder: 60, isProtected: true }
		];
	}
	const initialGuardDest = (): GuardItem[] => [{ id: 650, path: '1', name: 'Destination', icon: '📁', sortOrder: 10 }];

	let guardSourceData = $state<GuardItem[]>(initialGuardSource());
	let guardDestData = $state<GuardItem[]>(initialGuardDest());
	let guardSelected = $state(new Set<string>());
	let guardLog = $state<LogEntry[]>([]);
	let guardNextId = 900;

	function addGuardLog(name: string, detail?: string, variant?: LogVariant) {
		guardLog = [...guardLog.slice(-6), logLine(name, detail, variant)];
	}

	function beforeGuardDragStart(ctx: DragStartContext<GuardItem>): string[] | false | void {
		// VETO: a protected node anywhere in the dragged set cancels the whole drag
		// (onNodeDragStart never fires). getIsDraggableCallback can't do this — it's per-node.
		const protectedRef = ctx.dragged.find((r) => r.node?.data?.isProtected);
		if (protectedRef) {
			addGuardLog('Vetoed', `"${protectedRef.node?.data?.name}" is protected`, 'danger');
			return false;
		}
		// PRUNE locked files OUT of the dragged set (also one nested inside a dragged folder —
		// ctx.dragged is the COMPLETE flattened set); AUGMENT each dragged item's linked
		// companion. The returned array is AUTHORITATIVE, in landing order.
		const pruned = ctx.dragged.filter((r) => r.node?.data?.locked);
		const kept = ctx.dragged.filter((r) => !r.node?.data?.locked).map((r) => r.path);
		const companions = ctx.dragged.map((r) => r.node?.data?.companion).filter((p): p is string => !!p);
		const result = [...kept, ...companions];
		if (pruned.length || companions.length) {
			addGuardLog('Reshaped', `set → ${result.length} node(s): pruned ${pruned.length} locked, added ${companions.length} linked`, 'info');
		}
		return result;
	}

	// Every drop on the Destination is a COPY (the source keeps its files), so the library places
	// the cross-tree drop itself. beforeDropCallback overrides the operation — no Ctrl needed.
	const guardForceCopy = () => ({ operation: 'copy' as const });
	// INPUT transform on the Destination: mint a fresh id as each copied node lands.
	const guardMintId = ({ data: d }: { data: GuardItem }) => ({ ...d, id: guardNextId++ });

	function onGuardDrop({ dropped }: NodeDropContext<GuardItem>) {
		// ctx.dropped is what the library placed (the root copies) — which nodes arrive PROVES
		// the guard worked (no locked file, plus any linked companion).
		const arrived = (dropped ?? []).map((r) => r.node?.data?.name ?? '').filter(Boolean);
		addGuardLog('Arrived', `in Destination: ${arrived.join(', ') || '(nothing)'}`, 'success');
	}

	function resetGuard() {
		guardSourceData = initialGuardSource();
		guardDestData = initialGuardDest();
		guardSelected = new Set();
		guardLog = [];
		guardNextId = 900;
	}

	// ── DD07 · Leave a locked child behind (same tree) ───────────────────────
	// SAME tree, so the library auto-moves the drop. ctx.dragged is the COMPLETE flattened set;
	// dropping the locked node from the returned manifest makes it a "hole" that moveNodes leaves
	// behind — re-homed to the moved folder's old parent — while the folder + its other files move.
	type LbItem = FileItem & { locked?: boolean };

	const initialLeaveBehind = (): LbItem[] => [
		{ id: 801, path: '1', name: 'Documents', icon: '📁', sortOrder: 10 },
		{ id: 802, path: '1.1', name: 'report.doc', icon: '📄', sortOrder: 10 },
		{ id: 803, path: '1.2', name: 'secret.key (locked)', icon: '🔒', sortOrder: 20, locked: true },
		{ id: 804, path: '1.3', name: 'notes.txt', icon: '📄', sortOrder: 30 },
		{ id: 805, path: '2', name: 'Archive', icon: '📂', sortOrder: 20 }
	];

	let leaveBehindData = $state<LbItem[]>(initialLeaveBehind());
	let leaveBehindSelected = $state(new Set<string>());
	let leaveBehindLog = $state<LogEntry[]>([]);

	function addLbLog(name: string, detail?: string, variant?: LogVariant) {
		leaveBehindLog = [...leaveBehindLog.slice(-5), logLine(name, detail, variant)];
	}

	function beforeLeaveBehindDragStart(ctx: DragStartContext<LbItem>): string[] {
		// Keep everything except locked nodes; the omitted lock becomes a hole left behind.
		const kept = ctx.dragged.filter((r) => !r.node?.data?.locked);
		const held = ctx.dragged.length - kept.length;
		if (held) addLbLog('Held back', `${held} locked file(s) — they stay put`, 'warning');
		return kept.map((r) => r.path);
	}

	function onLeaveBehindDrop({ dropped }: NodeDropContext<LbItem>) {
		const names = (dropped ?? []).map((r) => r.node?.data?.name).filter(Boolean);
		if (names.length) addLbLog('Moved', names.join(', '), 'success');
	}

	function resetLeaveBehind() {
		leaveBehindData = initialLeaveBehind();
		leaveBehindSelected = new Set();
		leaveBehindLog = [];
	}

	// ── DD08 · Sorting Zone — two trees (isTreeDropZoneEnabled + DropGroup routing) ──
	// Left = a Basket of loose produce. Right = a Pantry whose category nodes REJECT direct drops
	// (getIsDropAllowedCallback => false); instead the WHOLE pantry is one drop zone.
	//  • CROSS-TREE arrivals (basket → pantry): the consumer routes them in onNodeDrop (the
	//    library can't auto-move nodes that live in another tree).
	//  • SAME-TREE re-sorts (drag a produce already IN the pantry to the zone): beforeDropCallback
	//    returns a DropGroup[] and the library auto-executes it — one drop fans out to categories.
	type ProduceItem = FileItem & { kind?: 'fruit' | 'vegetable' | 'category' };

	const initialBasket = (): ProduceItem[] => [
		{ id: 703, path: '1', name: 'Apple', icon: '🍎', sortOrder: 10, kind: 'fruit' },
		{ id: 704, path: '2', name: 'Carrot', icon: '🥕', sortOrder: 20, kind: 'vegetable' },
		{ id: 705, path: '3', name: 'Banana', icon: '🍌', sortOrder: 30, kind: 'fruit' },
		{ id: 706, path: '4', name: 'Broccoli', icon: '🥦', sortOrder: 40, kind: 'vegetable' },
		{ id: 707, path: '5', name: 'Cherry', icon: '🍒', sortOrder: 50, kind: 'fruit' }
	];
	const initialPantry = (): ProduceItem[] => [
		{ id: 701, path: '1', name: 'Fruits', icon: '🍎', sortOrder: 10, kind: 'category' },
		{ id: 702, path: '2', name: 'Vegetables', icon: '🥕', sortOrder: 20, kind: 'category' }
	];

	let basketData = $state<ProduceItem[]>(initialBasket());
	let pantryData = $state<ProduceItem[]>(initialPantry());
	let basketRef: Tree<ProduceItem>;
	let pantryRef: Tree<ProduceItem>;
	let basketSelected = $state(new Set<string>());
	let pantrySelected = $state(new Set<string>());
	let produceLog = $state<LogEntry[]>([]);
	let produceNextId = 950;

	function addProduceLog(name: string, detail?: string, variant?: LogVariant) {
		produceLog = [...produceLog.slice(-6), logLine(name, detail, variant)];
	}

	const categoryPathFor = (kind?: string) => (kind === 'vegetable' ? '2' : '1'); // Vegetables : Fruits

	// SAME-TREE re-sort only: route pantry-resident produce back into its category. A basket item
	// (another tree — ref.node is the live basket node) is skipped here; onProduceDrop copies those.
	// Returns a DropGroup[] the library auto-executes for the same-tree nodes.
	function beforePantryDrop(ctx: BeforeDropContext<ProduceItem>): DropGroup[] {
		const byTarget = new Map<string, string[]>();
		for (const ref of ctx.dragged) {
			if (ref.node?.treeId !== 'produce-pantry' || ref.node.data?.kind === 'category') continue;
			const targetPath = categoryPathFor(ref.node.data?.kind);
			byTarget.set(targetPath, [...(byTarget.get(targetPath) ?? []), ref.path]);
		}
		return [...byTarget.entries()].map(([targetPath, paths]) => ({ targetPath, position: 'child' as const, paths }));
	}

	function onProduceDrop({ dragged, dropped }: NodeDropContext<ProduceItem>) {
		// dropped != null → the library already auto-moved a SAME-TREE DropGroup[]; just log it.
		if (dropped && dropped.length) {
			const counts = new Map<string, number>();
			for (const ref of dropped) {
				const parentName = ref.parent?.data?.name ?? '(root)';
				counts.set(parentName, (counts.get(parentName) ?? 0) + 1);
			}
			addProduceLog('Re-sorted', 'within pantry → ' + [...counts.entries()].map(([n, c]) => `${c}→${n}`).join(', '), 'success');
			return;
		}
		// CROSS-TREE basket arrivals: route each item into its category by kind, copying it. The refs
		// are the basket's own live nodes (data, parent, siblings), so no lookup is needed.
		const counts = new Map<string, number>();
		for (const ref of dragged) {
			const src = ref.node;
			if (!src || src.data?.kind === 'category') continue;
			const targetPath = categoryPathFor(src.data?.kind);
			const r = pantryRef.duplicateNode(src, targetPath, ({ data: d }: { data: ProduceItem }) => ({ ...d, id: produceNextId++, path: '' }));
			if (r.success) {
				const name = targetPath === '2' ? 'Vegetables' : 'Fruits';
				counts.set(name, (counts.get(name) ?? 0) + 1);
			}
		}
		addProduceLog('Sorted', 'basket → ' + ([...counts.entries()].map(([n, c]) => `${c}→${n}`).join(', ') || 'nothing'), 'success');
	}

	function resetProduce() {
		basketData = initialBasket();
		pantryData = initialPantry();
		basketSelected = new Set();
		pantrySelected = new Set();
		produceLog = [];
		produceNextId = 950;
	}

	// ── DD09 · Touch Drag ────────────────────────────────────────────────────

	const touchData: FileItem[] = [
		{ id: 501, path: '1', name: 'Inbox', icon: '📥', sortOrder: 10 },
		{ id: 502, path: '1.1', name: 'New Message', icon: '✉️', sortOrder: 10 },
		{ id: 503, path: '1.2', name: 'Newsletter', icon: '📰', sortOrder: 20 },
		{ id: 504, path: '2', name: 'Archive', icon: '📦', sortOrder: 20 },
		{ id: 505, path: '2.1', name: 'Old Stuff', icon: '📜', sortOrder: 10 },
		{ id: 506, path: '3', name: '🔒 Drafts (pinned)', icon: '📝', sortOrder: 30, isDraggable: false }
	];
	let touchLog = $state<LogEntry[]>([]);
	let touchContainer: HTMLDivElement | undefined = $state();

	function addTouchLog(name: string, detail?: string, variant?: LogVariant) {
		touchLog = [...touchLog.slice(-9), logLine(name, detail, variant)];
	}

	// Raw touch events on the tree's container, to see what DevTools' touch emulation delivers.
	onMount(() => {
		const el = touchContainer;
		if (!el) return;
		const at = (t: Touch) => `(${Math.round(t.clientX)}, ${Math.round(t.clientY)})`;
		const onStart = (e: TouchEvent) => addTouchLog('touchstart', at(e.touches[0]));
		const onMove = (e: TouchEvent) => addTouchLog('touchmove', at(e.touches[0]));
		const onEnd = (e: TouchEvent) => addTouchLog('touchend', at(e.changedTouches[0]));
		const onCancel = () => addTouchLog('touchcancel', undefined, 'warning');
		el.addEventListener('touchstart', onStart, { passive: true });
		el.addEventListener('touchmove', onMove, { passive: true });
		el.addEventListener('touchend', onEnd);
		el.addEventListener('touchcancel', onCancel);
		return () => {
			el.removeEventListener('touchstart', onStart);
			el.removeEventListener('touchmove', onMove);
			el.removeEventListener('touchend', onEnd);
			el.removeEventListener('touchcancel', onCancel);
		};
	});

	// ── DD13 · Drops From Outside the Tree ──────────────────────────────────
	type InboxItem = { id: number; path?: string; name: string; icon: string; isFolder?: boolean };
	const extSeed: InboxItem[] = [
		{ id: 1, path: '1', name: 'Inbox', icon: '📥', isFolder: true },
		{ id: 2, path: '2', name: 'Archive', icon: '🗄️', isFolder: true },
		{ id: 3, path: '2.1', name: 'old-notes.txt', icon: '📄' }
	];
	let extData = $state.raw<InboxItem[]>(structuredClone(extSeed));
	let extNextId = 100;
	let isExtFilesOnly = $state(false);
	let extLog = $state<LogEntry[]>([]);
	const formatBytes = (n: number) =>
		n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`;
	// One row per file; else the first link; else the first line of text.
	function toRows(external: ExternalDropData): Omit<InboxItem, 'id'>[] {
		if (external.files.length) return external.files.map((f) => ({ name: `${f.name} (${formatBytes(f.size)})`, icon: '📄' }));
		const uri = (external.data['text/uri-list'] || '').split(/\r?\n/).find((l) => l && !l.startsWith('#'));
		if (uri) return [{ name: uri, icon: '🔗' }];
		const text = (external.data['text/plain'] || '').trim().split(/\r?\n/)[0];
		return text ? [{ name: text.slice(0, 80), icon: '📝' }] : [];
	}
	function onExtDrop({ target, position, external, controller }: ExternalDropContext<InboxItem>) {
		const rows = toRows(external).map((r) => ({ ...r, id: extNextId++ }));
		for (const row of rows) {
			if (target) controller.insertNode(target.path, row, position);
			else controller.addNode('', row);
		}
		const where = target ? `${position} "${target.node?.data?.name}"` : 'the root';
		extLog = [
			...extLog.slice(-7),
			logLine('Dropped', `${rows.length} item${rows.length === 1 ? '' : 's'} → ${where} · ${external.types.join(', ')}`, rows.length ? 'success' : 'warning')
		];
	}
</script>

<svelte:head>
	<title>Drag & Drop Examples - Svelte Treeview</title>
</svelte:head>

<header class="example-header">
	<a href="/" class="back-link">&larr; Back to Examples</a>
	<h1>Drag & Drop</h1>
	<p class="subtitle">Reorder nodes, drop zones, copy operations, and cross-tree transfers</p>
	<RenderModeSwitch />
</header>

<!-- DD01 · Drag Between Trees -->
<div class="card">
	<h2>DD01 · Drag Between Trees</h2>
	<p>
		<strong>Source tree (left):</strong> Drag to reorganize nodes (move). Enable "Allow Ctrl+drag to copy" then hold Ctrl (Option on macOS)
		while dragging to copy nodes. With <code>selectionMode="multiple"</code> (default below), Ctrl/Shift+click multiple
		nodes and drag any one of them &mdash; the whole selected set moves together.
		<strong>🔒 File C (pinned)</strong> has <code>isDraggable:false</code> &mdash; it shows no grab cursor and won't start
		a drag. Folders accept drops, files don't: <code>getIsDropAllowedCallback</code> reads an <code>isFolder</code> flag
		on the data (not <code>hasChildren</code> &mdash; the callback runs while the data is inserted, before children are
		linked), so a file never lights up and releasing over one shows the 🚫.
		<strong>Target tree (right):</strong> Drag from source to add nodes. Starts empty to demo the drop placeholder;
		"Highlight on page drag" arms it as soon as a node is dragged anywhere on the page.
	</p>
	<p>
		<strong>Clipboard (cross-tree):</strong> select nodes in either tree and press <strong>Ctrl/Cmd+C</strong> (copy) or
		<strong>X</strong> (cut), then click the other tree and <strong>Ctrl/Cmd+V</strong> to paste. While the target is
		empty, "Show drop zone when target empty" keeps the zone focusable so you can copy on the left, hover the zone, and
		paste without clicking first. <strong>Delete</strong> removes the selected node(s); <strong>Esc</strong> cancels a
		pending cut. These come from the built-in <code>isKeyboardShortcutsEnabled</code> &mdash; this demo only supplies
		the paste transform (fresh ids / <em>Copy N</em> names) and a self-paste redirect.
	</p>

	<div class="note">
		<p class="note-title">About 🔒 File C (pinned)</p>
		<p>
			<code>getIsDraggableCallback</code> is <strong>per-node</strong>: it stops you grabbing 🔒 <code>File C</code> on
			its own, but it can't stop the node from riding along when you drag its <strong>parent</strong> &mdash; dragging
			<code>Source Folder</code> moves the whole subtree, File C included. That's expected: a drag carries complete
			subtrees. To keep a locked child <em>behind</em> even when its parent moves, reshape the dragged set in
			<code>beforeDragStartCallback</code> &mdash; see <a href="#drag-set-guard">DD06</a> and
			<a href="#leave-behind">DD07</a>.
		</p>
	</div>

	<div class="note">
		<p class="note-title">Custom drag visual (<code>draggedNodeClass</code>)</p>
		<p>
			The source tree sets <code>draggedNodeClass="dd-source-dragging"</code>, which <strong>replaces</strong> the
			built-in <code>…__node-content--dragged</code> look on the dimmed rows left in place while you drag. To merely
			tune the default, set <code>--stv-dragged-opacity</code> / <code>--stv-dragged-scale</code> (the scale is
			anchored to the left edge so it never shifts the label). The visual dims <strong>every traveling node</strong>:
			drag a folder and its whole subtree dims; drag a selected set and the entire set dims.
		</p>
	</div>

	<div class="controls">
		<button class="secondary" onclick={clearTarget}>Clear Target Tree</button>
		<button onclick={resetTarget}>Reset Target Tree (100 nodes)</button>
		<button class="secondary" onclick={resetSource}>Reset Source Tree</button>
		<button class="secondary" onclick={() => (activityLog = [])}>Clear Log</button>
	</div>

	<div class="controls">
		<label>
			Source Drag Mode:
			<select bind:value={sourceDragMode}>
				<option value="none">none (disabled)</option>
				<option value="cross">cross (to other trees only)</option>
				<option value="both">both (self + cross)</option>
			</select>
		</label>
		<label>
			Drop Zone Mode:
			<select bind:value={dropZoneMode}>
				<option value="glow">Glow (border indicators)</option>
				<option value="floating">Floating (popup zones)</option>
			</select>
		</label>
		{#if dropZoneMode === 'floating'}
			<label>
				Layout:
				<select bind:value={dropZoneLayout}>
					<option value="around">Around (before + after/child)</option>
					<option value="before">Before (all 3 in a row above the node)</option>
					<option value="after">After (all 3 in a row below the node)</option>
					<option value="wave">Wave (stacked vertically)</option>
					<option value="wave2">Wave2 (diagonal pattern)</option>
				</select>
			</label>
			<label>
				Zone Start:
				<input type="text" class="w-sm" bind:value={dropZoneStart} placeholder="33% or 50px" />
			</label>
			<label>
				Max Width (px):
				<input type="number" class="w-xs" bind:value={dropZoneMaxWidth} min="50" max="300" />
			</label>
		{/if}
		<label>
			<input type="checkbox" bind:checked={isCopyAllowed} />
			Allow Ctrl+drag (Option on macOS) to copy
		</label>
		<label>
			<input type="checkbox" bind:checked={showDropZoneWhenEmpty} />
			Show drop zone when target empty
		</label>
		<label title="shouldHighlightOnPageDrag: the target arms (drop zone shown + tinted) as soon as a node is dragged anywhere on the page">
			<input type="checkbox" bind:checked={highlightOnPageDrag} />
			Highlight on page drag
		</label>
		<label title="Ctrl/Cmd+C/X/V, Delete, Esc + Ctrl+Insert / Shift+Insert / Shift+Delete">
			<input type="checkbox" bind:checked={handleKeyboardShortcuts} />
			Built-in keyboard shortcuts
		</label>
		<label>
			Selection mode:
			<select bind:value={selectionMode}>
				<option value="single">single (one selected node; one node per drag)</option>
				<option value="multiple">multiple (Ctrl/Shift+click; drag the whole set)</option>
			</select>
		</label>
	</div>

	<div class="grid-2">
		<div>
			<p class="demo-label">Source Tree (Reorganizable)</p>
			<div class="tree-container tree-container-tall">
				<Tree
					bind:this={sourceTreeRef}
					treeId="source-tree"
					clickBehavior="select"
					bind:nodes={sourceData}
					displayValueMember="name"
					orderMember="sortOrder"
					getIsDraggableCallback={isDraggableCb}
					getIsDropAllowedCallback={isFolderCb}
					expandLevel={3}
					dragDropMode={sourceDragMode}
					{selectionMode}
					selectedNodeClass="stv__node-content--selected-bold"
					bind:selectedPaths={sourceSelectedPaths}
					isKeyboardShortcutsEnabled={handleKeyboardShortcuts}
					nodeInputTransformationCallback={transformPasted}
					beforePasteCallback={selfPasteRedirect}
					onNodeCopy={(c) => addLog('Copy', `${c.paths.length} from source-tree`)}
					onNodeCut={(c) => addLog('Cut', `${c.paths.length} from source-tree`)}
					onNodePaste={(r) => addLog('Paste', `${r.count} into source-tree${r.skipped ? ` (skipped ${r.skipped})` : ''}`, 'success')}
					onNodeDelete={(c) => addLog('Delete', `${c.paths.length} node(s) from source-tree`, 'danger')}
					onNodeDragStart={handleSourceDragStart}
					onNodeDrop={handleSourceDrop}
					draggedNodeClass="dd-source-dragging"
					{isCopyAllowed}
					{dropZoneMode}
					{dropZoneLayout}
					{dropZoneStart}
					{dropZoneMaxWidth}
					{...getTreeProps()}
				>
					{#snippet nodeTemplate(node: any)}
						<span>{node.data?.icon} {node.data?.name} <small class="muted">(#{node.data?.sortOrder})</small></span>
					{/snippet}
				</Tree>
			</div>
		</div>

		<div>
			<p class="demo-label">Target Tree{targetData.length === 0 ? ' (Empty - Drop Here!)' : ''}</p>
			<div class="tree-container tree-container-tall">
				<Tree
					bind:this={targetTreeRef}
					treeId="target-tree"
					clickBehavior="select"
					bind:nodes={targetData}
					displayValueMember="name"
					orderMember="sortOrder"
					getIsDraggableCallback={isDraggableCb}
					getIsDropAllowedCallback={isFolderCb}
					expandLevel={3}
					dragDropMode="both"
					{selectionMode}
					selectedNodeClass="stv__node-content--selected-bold"
					bind:selectedPaths={targetSelectedPaths}
					isKeyboardShortcutsEnabled={handleKeyboardShortcuts}
					nodeInputTransformationCallback={transformPasted}
					beforePasteCallback={selfPasteRedirect}
					onNodeCopy={(c) => addLog('Copy', `${c.paths.length} from target-tree`)}
					onNodeCut={(c) => addLog('Cut', `${c.paths.length} from target-tree`)}
					onNodePaste={(r) => addLog('Paste', `${r.count} into target-tree${r.skipped ? ` (skipped ${r.skipped})` : ''}`, 'success')}
					onNodeDelete={(c) => addLog('Delete', `${c.paths.length} node(s) from target-tree`, 'danger')}
					onNodeDrop={handleTargetDrop}
					isEmptyDropPlaceholderShown={showDropZoneWhenEmpty}
					shouldHighlightOnPageDrag={highlightOnPageDrag}
					{isCopyAllowed}
					{dropZoneMode}
					{dropZoneLayout}
					{dropZoneStart}
					{dropZoneMaxWidth}
					{...getTreeProps()}
				>
					{#snippet nodeTemplate(node: any)}
						<span>{node.data?.icon} {node.data?.name} <small class="muted">(#{node.data?.sortOrder})</small></span>
					{/snippet}
					{#snippet dropPlaceholder()}
						<div class="dd-drop-hint">
							<p class="dd-drop-hint__icon">📥</p>
							<p>Drop items here to add them</p>
							<small class="muted">…or copy in the left tree, hover here, and press Ctrl/Cmd+V</small>
						</div>
					{/snippet}
				</Tree>
			</div>
		</div>
	</div>

	{#if sourceSelectedPaths.size > 0}
		<div class="output">
			<p class="output-label">Source selection ({sourceSelectedPaths.size}) — dragging any of these moves the whole set</p>
			<pre>{[...sourceSelectedPaths].sort().join(', ')}</pre>
		</div>
	{/if}
	{#if targetSelectedPaths.size > 0}
		<div class="output">
			<p class="output-label">Target selection ({targetSelectedPaths.size}) — dragging any of these moves the whole set</p>
			<pre>{[...targetSelectedPaths].sort().join(', ')}</pre>
		</div>
	{/if}

	<div class="output">
		<p class="output-label">Activity log</p>
		<LogPanel entries={activityLog} empty="Drag, drop, copy or paste to see events…" />
	</div>
</div>

<!-- DD02 · Multi-Drag -->
<div class="card">
	<h2>DD02 · Multi-Drag (Select Multiple &amp; Drag as Group)</h2>
	<p>
		Set <code>selectionMode="multiple"</code> and the tree honors OS-explorer drag semantics: Ctrl/Shift-click several
		rows, then drag any one of them &mdash; the whole selected set moves together. Grabbing a row that's
		<strong>not</strong> in the selected set replaces the selection with just that row, matching how Finder / Explorer
		behave.
	</p>

	<div class="note">
		<p class="note-title">Try it</p>
		<ol>
			<li><strong>Ctrl+click</strong> on three rows (e.g. Apple, Cherry, Eggplant) &mdash; you'll see them get selected.</li>
			<li><strong>Drag any selected row</strong> and drop it onto another row.</li>
			<li>The whole set lands as a group: the first node lands at the requested position, the rest chain <em>after</em> it as siblings.</li>
			<li><strong>Shift+click</strong> selects a visual range between two rows.</li>
		</ol>
	</div>

	<div class="controls">
		<label>
			Click behavior:
			<select bind:value={multiClickBehavior}>
				<option value="select">select (single click = focus, no expand)</option>
				<option value="expand-and-focus">expand-and-focus (default)</option>
			</select>
		</label>
		<label>
			<input
				type="checkbox"
				bind:checked={multiShowCheckboxes}
				onchange={() => {
					if (!multiShowCheckboxes) multiTreeRef?.uncheckAll({ isSilent: true });
					multiChecked = '(none)';
				}}
			/>
			Show checkboxes (separate <code>checkedPaths</code> state)
		</label>
		<button class="secondary" onclick={resetMultiTree}>Reset Tree</button>
	</div>

	<div class="note warning">
		<p>
			<strong>Three-level model:</strong>
			<code>focusedNode</code> (single, last click / arrow nav) &middot;
			<code>selectedPaths</code> (multi-select set used for drag &mdash; Ctrl/Shift-click) &middot;
			<code>checkedPaths</code> (independent checkbox data state, visible only when checkboxes are on).
		</p>
	</div>

	<div class="grid-2">
		<div>
			<p class="demo-label">Multi-Select Tree</p>
			<div class="tree-container">
				<Tree
					bind:this={multiTreeRef}
					treeId="multi-tree"
					nodes={multiData}
					displayValueMember="name"
					orderMember="sortOrder"
					selectionMode="multiple"
					clickBehavior={multiClickBehavior}
					dragDropMode="both"
					selectedNodeClass="stv__node-content--selected-bold"
					checkboxMode="independent"
					isCheckboxesShown={multiShowCheckboxes}
					expandLevel={3}
					onSelectionChange={({ paths, nodes }) =>
						(multiSelected = paths.size === 0 ? '(none)' : `${paths.size} selected — ${nodes.map((n) => n.data?.name).join(', ')}`)}
					onFocusChange={({ focusedNode: n }) => (multiFocused = n ? `${n.data?.name} (${n.path})` : '(none)')}
					onCheckedChange={({ paths, nodes }) =>
						(multiChecked = paths.size === 0 ? '(none)' : `${paths.size} checked — ${nodes.map((n) => n.data?.name).join(', ')}`)}
					onNodeDrop={({ source, target, position, operation }) =>
						(multiDrop = `[${operation.toUpperCase()}] "${source.node?.data?.name}" ${position} "${target?.node?.data?.name ?? 'root'}"`)}
					{...getTreeProps()}
				/>
			</div>
		</div>
		<div>
			<p class="demo-label">Live State</p>
			<div class="output">
				<p class="output-label">Focused node</p>
				<pre>{multiFocused}</pre>
				<p class="output-label mt-1">Selected paths (multi-select, drives drag)</p>
				<pre>{multiSelected}</pre>
				<p class="output-label mt-1">Checked paths (checkbox state)</p>
				<pre>{multiShowCheckboxes ? multiChecked : '(checkboxes off)'}</pre>
				<p class="output-label mt-1">Last drop</p>
				<pre>{multiDrop}</pre>
			</div>
		</div>
	</div>
</div>

<!-- DD03 · Restricted Drop Positions -->
<div class="card">
	<h2>DD03 · Restricted Drop Positions</h2>
	<p>
		Control which drop positions are valid per node using <code>allowedDropPositionsMember</code> (data-driven, shown
		below) or <code>getAllowedDropPositionsCallback</code> (runtime per-node logic). Both let the library snap an
		attempted drop to the nearest allowed position. With <code>selectionMode="multiple"</code>, Ctrl/Shift+click several
		items first and drag any one of them to move the whole set &mdash; the drop target's positions still apply.
	</p>

	<div class="note">
		<p class="note-title">Node Types</p>
		<ul>
			<li><strong>🗑️ Trash</strong> - Only accepts <code>child</code> drops (drop INTO, not before/after); pinned, so it can't be dragged itself</li>
			<li><strong>📂 Projects</strong> - All positions allowed (default behavior)</li>
			<li><strong>📄 Files</strong> - Only <code>before</code> and <code>after</code> (can't drop INTO a file)</li>
		</ul>
	</div>

	<div class="tree-container tree-container-tall">
		<Tree
			treeId="restricted-tree"
			clickBehavior="select"
			nodes={restrictedData}
			displayValueMember="name"
			orderMember="sortOrder"
			getIsDraggableCallback={isDraggableCb}
			allowedDropPositionsMember="allowedDropPositions"
			expandLevel={3}
			dragDropMode="both"
			selectionMode="multiple"
			selectedNodeClass="stv__node-content--selected-bold"
			bind:selectedPaths={restrictedSelectedPaths}
			onNodeDrop={handleRestrictedDrop}
			{dropZoneMode}
			{dropZoneLayout}
			{...getTreeProps()}
		>
			{#snippet nodeTemplate(node: any)}
				<span
					>{node.data?.icon} {node.data?.name}
					{#if node.data?.allowedDropPositions}
						<small class="muted">({node.data.allowedDropPositions.join('/')})</small>
					{/if}</span
				>
			{/snippet}
		</Tree>
	</div>

	{#if restrictedSelectedPaths.size > 0}
		<div class="output">
			<p class="output-label">Selection ({restrictedSelectedPaths.size}) — drag any of these to move the whole set</p>
			<pre>{[...restrictedSelectedPaths].sort().join(', ')}</pre>
		</div>
	{/if}

	<div class="output">
		<p class="output-label">Activity log</p>
		<LogPanel entries={restrictedLog} empty="Drag a node to see where it lands…" />
	</div>

	<div class="code-block" data-language="ts">
		<pre>{`// Define allowed drop positions per node
const data = [
  // Trash: only accept drops as children
  { id: 1, path: '1', name: 'Trash', allowedDropPositions: ['child'] },
  // Regular folder: all positions (default)
  { id: 2, path: '2', name: 'Projects' },
  // Files: can't drop INTO them
  { id: 3, path: '3', name: 'Readme.md', allowedDropPositions: ['before', 'after'] },
];

<Tree
  nodes={data}
  dragDropMode="both"
  allowedDropPositionsMember="allowedDropPositions"
  // …or per node at runtime:
  // getAllowedDropPositionsCallback={({ node }) => node.data?.isFile ? ['before', 'after'] : null}
/>`}</pre>
	</div>
</div>

<!-- DD04 · Drop Validation -->
<div class="card">
	<h2>DD04 · Drop Validation</h2>
	<p>
		Use <code>beforeDropCallback</code> to validate or reject drops. It sees the whole dragged set
		(<code>ctx.dragged</code>), the target and the position; return <code>false</code> to reject, nothing to allow (or
		<code>{'{ position, operation }'}</code> to redirect). It may be async &mdash; await a confirm dialog.
	</p>

	<div class="tree-container">
		<Tree
			treeId="validation-tree"
			nodes={validationData}
			displayValueMember="name"
			expandLevel={3}
			dragDropMode="both"
			selectionMode="multiple"
			selectedNodeClass="stv__node-content--selected-bold"
			beforeDropCallback={validateDrop}
			{...getTreeProps()}
		/>
	</div>

	<div class="note">
		<strong>Rules:</strong> a drop is rejected when <em>any</em> dragged node has "[locked]" in its name (select a few
		with Ctrl+click and include a locked one). Dropping into the root "Archive" node is not allowed.
	</div>

	<div class="output">
		<p class="output-label">Validation results:</p>
		<LogPanel entries={validationLog} isDark empty="Drag a node — each drop is allowed or rejected here…" />
	</div>

	<div class="code-block" data-language="ts">
		<pre>{`beforeDropCallback={({ target, dragged, position }) => {
  if (dragged.some((r) => r.node?.data?.name?.includes('[locked]'))) return false;
  if (target?.node?.data?.name === 'Archive' && position === 'child') return false;
  // nothing returned → the drop goes ahead
}}`}</pre>
	</div>
</div>

<!-- DD05 · Manual order -->
<div class="card" id="manual-order">
	<h2>DD05 · Manual Order (<code>isSortingEnabled</code> + <code>orderMember</code>)</h2>
	<p>
		The same five release steps in four trees. Drag a step <strong>before / after</strong> another one (only those two
		positions are allowed here) and compare where it lands. By default the tree sorts siblings; whether a before /
		after drop keeps its exact spot depends on two settings:
	</p>
	<table class="reference-table">
		<thead>
			<tr><th></th><th><code>orderMember</code> set</th><th>no <code>orderMember</code></th></tr>
		</thead>
		<tbody>
			<tr>
				<td>auto-sort on (default)</td>
				<td><strong>B</strong> &mdash; exact spot; the tree writes an order value between the neighbours (save it with the node)</td>
				<td><strong>A</strong> &mdash; the siblings just re-sort (by label): the drop "snaps back"</td>
			</tr>
			<tr>
				<td><code>isSortingEnabled={'{false}'}</code></td>
				<td><strong>C</strong> &mdash; manual order: exact spot, order value written, nothing is ever re-sorted</td>
				<td><strong>D</strong> &mdash; exact spot, but no value to save: the order is gone on reload</td>
			</tr>
		</tbody>
	</table>
	<p>
		For a list your users arrange by hand, use <strong>C</strong>: the data's order is kept as given, every drop lands
		exactly where it was dropped, and the order values it writes (<code>#n</code> on each row) are what you persist. The
		same rule covers paste and <code>insertNode</code> / <code>insertBranch</code> with a before / after position.
	</p>

	<div class="controls">
		<button class="secondary" onclick={() => { orderResetCount++; orderLog = []; }}>Reset</button>
	</div>

	{#key orderResetCount}
		<div class="grid-2">
			{#each orderTrees as t (t.key)}
				<div>
					<p class="demo-label">{t.title}</p>
					<div class="tree-container tree-container-sm">
						<Tree
							treeId={`order-${t.key}`}
							nodes={releaseSteps()}
							displayValueMember="name"
							orderMember={t.orderMember}
							isSortingEnabled={t.isSortingEnabled}
							dragDropMode="self"
							getAllowedDropPositionsCallback={beforeAfterOnly}
							onNodeDrop={(ctx) => logOrderDrop(t.title, !!t.orderMember, ctx)}
							{...getTreeProps()}
						>
							{#snippet nodeTemplate(node: any)}
								<span>{node.data?.name} {#if t.orderMember}<small class="muted">(#{node.data?.sortOrder})</small>{/if}</span>
							{/snippet}
						</Tree>
					</div>
				</div>
			{/each}
		</div>
	{/key}

	<div class="output">
		<p class="output-label">Drops</p>
		<LogPanel entries={orderLog} empty="Drag a step before / after another one…" />
	</div>

	<div class="code-block" data-language="svelte">
		<pre>{`<!-- C · manual order: no auto-sort, exact drops, order values to save -->
<Tree
  nodes={steps}
  orderMember="sortOrder"
  isSortingEnabled={false}
  dragDropMode="self"
  onNodeDrop={({ dropped }) => save(dropped.map((r) => r.node.data))}  // data.sortOrder is updated
/>`}</pre>
	</div>
</div>

<!-- DD06 · Drag-Set Guard -->
<div class="card" id="drag-set-guard">
	<h2>DD06 · Drag-Set Guard (<code>beforeDragStartCallback</code>)</h2>
	<p>
		Two hooks working together, each for the job it's good at. <code>getIsDraggableCallback</code> is
		<strong>per-node</strong>: it flat-out blocks grabbing a 🔒 locked file, so a locked file
		<strong>can never move — alone or in a selection</strong>. <code>beforeDragStartCallback</code> is
		<strong>set-level</strong>, fires ONCE at drag start, and does what per-node can't: it sees the whole combination, so
		it can prune a locked file <em>nested inside</em> a dragged folder, add a linked companion you didn't select, or
		veto the entire drag. Try these from the <strong>Files</strong> tree into <strong>Destination</strong> and watch the
		log:
	</p>
	<div class="note">
		<ul>
			<li>
				<strong>Locked never moves</strong> (per-node) — try to grab 🔒 <code>license.key</code>: you can't, and
				Ctrl+selecting it alongside other files still leaves it behind.
			</li>
			<li>
				<strong>Prunes nested</strong> (set-level) — drag 📁 <code>Documents</code>: its 🔒 <code>secret.key</code> rides
				<em>inside</em> the folder where per-node can't reach it, so <code>beforeDragStartCallback</code> drops it from
				the manifest and it's left behind.
			</li>
			<li>
				<strong>Augments</strong> (set-level) — drag <code>invoice.pdf</code>: its linked 🔗 <code>invoice.sig</code> rides
				along, even if you didn't select it.
			</li>
			<li>
				<strong>Vetoes</strong> (set-level) — drag ⛔ <code>system.lock</code> (alone or in a selection): the whole drag is
				cancelled (<code>onNodeDragStart</code> never fires).
			</li>
		</ul>
	</div>

	<div class="controls">
		<button class="secondary" onclick={resetGuard}>Reset</button>
	</div>

	<div class="grid-2">
		<div>
			<p class="demo-label">Files (drag from here)</p>
			<div class="tree-container">
				<Tree
					treeId="guard-source"
					clickBehavior="select"
					nodes={guardSourceData}
					displayValueMember="name"
					orderMember="sortOrder"
					expandLevel={3}
					dragDropMode="both"
					selectionMode="multiple"
					selectedNodeClass="stv__node-content--selected-bold"
					bind:selectedPaths={guardSelected}
					getIsDraggableCallback={({ node }) => (node.data as GuardItem)?.locked !== true}
					beforeDragStartCallback={beforeGuardDragStart}
					{...getTreeProps()}
				>
					{#snippet nodeTemplate(node: any)}
						<span>{node.data?.icon} {node.data?.name}</span>
					{/snippet}
				</Tree>
			</div>
		</div>
		<div>
			<p class="demo-label">Destination (drop here)</p>
			<div class="tree-container">
				<Tree
					treeId="guard-dest"
					clickBehavior="select"
					nodes={guardDestData}
					displayValueMember="name"
					orderMember="sortOrder"
					expandLevel={3}
					dragDropMode="both"
					getIsDraggableCallback={({ node }) => (node.data as GuardItem)?.locked !== true}
					beforeDropCallback={guardForceCopy}
					nodeInputTransformationCallback={guardMintId}
					onNodeDrop={onGuardDrop}
					{...getTreeProps()}
				>
					{#snippet nodeTemplate(node: any)}
						<span>{node.data?.icon} {node.data?.name}</span>
					{/snippet}
				</Tree>
			</div>
		</div>
	</div>

	<div class="code-block" data-language="ts">
		<pre>{`// per-node: a locked file can't be grabbed at all — it never moves
getIsDraggableCallback={({ node }) => !node.data?.locked}

// set-level: sees the whole combination, reshapes or vetoes the drag
beforeDragStartCallback={(ctx) => {
  if (ctx.dragged.some((r) => r.node?.data?.isProtected)) return false;  // VETO whole drag
  const kept = ctx.dragged
    .filter((r) => !r.node?.data?.locked).map((r) => r.path);           // PRUNE nested locked
  const linked = ctx.dragged
    .map((r) => r.node?.data?.companion).filter(Boolean);               // AUGMENT companions
  return [...kept, ...linked];  // AUTHORITATIVE new set, in landing order
}}`}</pre>
	</div>

	<div class="output">
		<p class="output-label">Activity log</p>
		<LogPanel entries={guardLog} empty="Drag from Files into Destination…" />
	</div>
</div>

<!-- DD07 · Leave a locked child behind -->
<div class="card" id="leave-behind">
	<h2>DD07 · Leave a Locked Child Behind (same-tree drag)</h2>
	<p>
		Drag <strong>Documents</strong> onto <strong>Archive</strong>. Its <code>beforeDragStartCallback</code> receives the
		<strong>complete</strong> <code>ctx.dragged</code> set (folder + every descendant) and drops 🔒
		<code>secret.key</code> from it. The library's <code>moveNodes</code> treats that omission as a <em>hole</em>: it
		moves the folder with <code>report.doc</code> + <code>notes.txt</code> and re-homes the lock to the folder's old
		parent, so it <strong>stays where it was</strong>. Same tree, so the move is fully auto-handled — no
		<code>onNodeDrop</code> copying.
	</p>

	<div class="controls">
		<button class="secondary" onclick={resetLeaveBehind}>Reset</button>
	</div>

	<div class="tree-container">
		<Tree
			treeId="leave-behind"
			clickBehavior="select"
			nodes={leaveBehindData}
			displayValueMember="name"
			orderMember="sortOrder"
			expandLevel={3}
			dragDropMode="self"
			selectionMode="multiple"
			selectedNodeClass="stv__node-content--selected-bold"
			bind:selectedPaths={leaveBehindSelected}
			beforeDragStartCallback={beforeLeaveBehindDragStart}
			onNodeDrop={onLeaveBehindDrop}
			{...getTreeProps()}
		>
			{#snippet nodeTemplate(node: any)}
				<span>{node.data?.icon} {node.data?.name}</span>
			{/snippet}
		</Tree>
	</div>

	<div class="code-block" data-language="ts">
		<pre>{`beforeDragStartCallback={(ctx) => {
  // ctx.dragged is the COMPLETE flattened set (folder + every descendant).
  // Drop the locked node → the omission is a hole moveNodes leaves behind.
  return ctx.dragged.filter((r) => !r.node?.data?.locked).map((r) => r.path);
}}
// Same tree → the drop is auto-handled: the folder moves, the lock stays put.`}</pre>
	</div>

	<div class="output">
		<p class="output-label">Activity log</p>
		<LogPanel entries={leaveBehindLog} empty="Drag Documents onto Archive…" />
	</div>
</div>

<!-- DD08 · Sorting Zone -->
<div class="card">
	<h2>DD08 · Sorting Zone (<code>isTreeDropZoneEnabled</code> + <code>DropGroup[]</code>)</h2>
	<p>
		The <strong>Pantry</strong> category nodes reject direct drops (<code>getIsDropAllowedCallback</code> returns
		<code>false</code>). Instead the <strong>whole pantry is one drop zone</strong> (<code>isTreeDropZoneEnabled</code>)
		— a drop anywhere lands with <code>target=null</code>. Ctrl/Shift+click a mixed basket of produce on the left and
		drop it <em>anywhere</em> on the pantry: each item files under 🍎&nbsp;Fruits or 🥕&nbsp;Vegetables.
	</p>
	<div class="note">
		<ul>
			<li>
				<strong>Cross-tree (basket → pantry):</strong> the consumer routes arrivals in <code>onNodeDrop</code> — the
				library can't auto-move nodes that live in another tree.
			</li>
			<li>
				<strong>Same-tree re-sort:</strong> drag a produce item already <em>in</em> the pantry back onto the zone —
				<code>beforeDropCallback</code> returns a <code>DropGroup[]</code> and the library auto-executes it, fanning the
				one drop out to the right categories.
			</li>
		</ul>
	</div>

	<div class="controls">
		<button class="secondary" onclick={resetProduce}>Reset</button>
	</div>

	<div class="grid-2">
		<div>
			<p class="demo-label">Basket (drag from here)</p>
			<div class="tree-container">
				<Tree
					bind:this={basketRef}
					treeId="produce-basket"
					clickBehavior="select"
					nodes={basketData}
					displayValueMember="name"
					orderMember="sortOrder"
					expandLevel={3}
					dragDropMode="both"
					selectionMode="multiple"
					selectedNodeClass="stv__node-content--selected-bold"
					bind:selectedPaths={basketSelected}
					{...getTreeProps()}
				>
					{#snippet nodeTemplate(node: any)}
						<span>{node.data?.icon} {node.data?.name}</span>
					{/snippet}
				</Tree>
			</div>
		</div>
		<div>
			<p class="demo-label">Pantry (drop zone — nodes reject direct drops)</p>
			<div class="tree-container">
				<Tree
					bind:this={pantryRef}
					treeId="produce-pantry"
					clickBehavior="select"
					nodes={pantryData}
					displayValueMember="name"
					orderMember="sortOrder"
					expandLevel={3}
					dragDropMode="both"
					selectionMode="multiple"
					selectedNodeClass="stv__node-content--selected-bold"
					bind:selectedPaths={pantrySelected}
					getIsDraggableCallback={({ node }: { node: LTreeNode<ProduceItem> }) => node.data?.kind !== 'category'}
					getIsDropAllowedCallback={() => false}
					isTreeDropZoneEnabled={true}
					beforeDropCallback={beforePantryDrop}
					onNodeDrop={onProduceDrop}
					{...getTreeProps()}
				>
					{#snippet nodeTemplate(node: any)}
						<span
							>{node.data?.icon} {node.data?.name}
							{#if node.data?.kind === 'category'}<small class="muted">(category)</small>{/if}</span
						>
					{/snippet}
				</Tree>
			</div>
		</div>
	</div>

	<div class="output">
		<p class="output-label">Activity log</p>
		<LogPanel entries={produceLog} empty="Drop produce on the pantry…" />
	</div>

	<div class="code-block" data-language="svelte">
		<pre>{`<Tree
  isTreeDropZoneEnabled={true}           // whole tree = one drop target
  getIsDropAllowedCallback={() => false} // nodes reject direct drops
  beforeDropCallback={(ctx) => {
    // SAME-TREE re-sort: fan ONE drop out to many targets by content
    return [
      { targetPath: fruitsPath,     position: 'child', paths: fruitPaths },
      { targetPath: vegetablesPath, position: 'child', paths: vegPaths },
    ];  // DropGroup[] — library auto-moves each same-tree node into place
  }}
  onNodeDrop={({ dragged, dropped }) => {
    if (dropped) return;                 // library already placed the re-sort
    // CROSS-TREE arrivals: place each item into its category yourself
    for (const ref of dragged) routeIntoCategory(ref);
  }}
/>`}</pre>
	</div>
</div>

<!-- DD09 · Touch Drag -->
<div class="card">
	<h2>DD09 · Touch Drag (Mobile)</h2>
	<p>
		On touch devices, long-press (<code>touchDragDelay</code>, 300&nbsp;ms) on a node to start dragging. A ghost element
		follows your finger. One pointer-events drag serves mouse, pen and touch &mdash; the same
		<code>onNodeDrop</code> fires.
	</p>

	<div class="tree-container tree-container-sm" bind:this={touchContainer}>
		<Tree
			treeId="touch-tree"
			nodes={touchData}
			clickBehavior="select"
			displayValueMember="name"
			orderMember="sortOrder"
			getIsDraggableCallback={isDraggableCb}
			expandLevel={3}
			dragDropMode="self"
			onNodeDragStart={({ node }) => addTouchLog('dragStart', `"${node?.data?.name}"`, 'info')}
			onNodeDrop={({ source, target, position }) =>
				addTouchLog('drop', `"${source.node?.data?.name}" ${position} "${target?.node?.data?.name || 'root'}"`, 'success')}
			{...getTreeProps()}
		>
			{#snippet nodeTemplate(node: any)}
				<span>{node.data?.icon} {node.data?.name}</span>
			{/snippet}
		</Tree>
	</div>

	<div class="output">
		<p class="output-label">Touch event log</p>
		<LogPanel entries={touchLog} empty="Touch events will appear here…" />
	</div>

	<div class="note">
		<p class="note-title">How Touch Drag Works</p>
		<ul>
			<li><strong>Long-press (300ms)</strong> on a node to start dragging</li>
			<li>A <strong>ghost element</strong> appears and follows your finger</li>
			<li>Move your finger to the <strong>drop target</strong></li>
			<li>Lift your finger to <strong>drop</strong> the node</li>
			<li>Moving more than 10&nbsp;px before the long-press fires cancels it, so the list still scrolls</li>
		</ul>
	</div>
</div>

<!-- DD10 · Drop Placeholder -->
<div class="card">
	<h2>DD10 · Drop Placeholder Customization</h2>
	<p>
		When dragging to an empty tree, a drop placeholder appears (<code>isEmptyDropPlaceholderShown</code> keeps it up
		while the tree is empty). Svelte: replace its content with the <code>dropPlaceholder</code> snippet &mdash; the
		DD01 target tree uses this one. (web-treeview: <code>renderEmptyZoneCallback</code>.)
	</p>

	<div class="code-block" data-language="svelte">
		<pre>{`<Tree nodes={[]} dragDropMode="both" isEmptyDropPlaceholderShown>
  {#snippet dropPlaceholder()}
    <div style="text-align: center">
      <p style="font-size: 2rem">📥</p>
      <p>Drop items here to add them</p>
    </div>
  {/snippet}
</Tree>`}</pre>
	</div>

	<div class="note">
		<p class="note-title">onNodeDrop context</p>
		<p>
			<code>onNodeDrop</code> receives one context object. <code>source</code> / <code>target</code> are node refs
			(<code>{'{ path, node, parent, siblings }'}</code>); <code>position</code> is <code>'before'</code>,
			<code>'after'</code> or <code>'child'</code>; <code>operation</code> is <code>'move'</code> or <code>'copy'</code>
			(Ctrl+drag, Option+drag on macOS); <code>dragged</code> is the whole dragged set; <code>dropped</code> what the library placed.
		</p>
		<pre>{`onNodeDrop={({ source, target, position, operation, dragged, dropped }) => {
  if (target === null) {
    // Dropped on the empty tree placeholder or the tree drop zone
  } else {
    // position: 'before' | 'after' — beside target.node; 'child' — inside it
  }
  // dropped: the nodes the library placed (null when you place them yourself, e.g. a cross-tree move)
}}`}</pre>
	</div>
</div>

<!-- DD11 · Drag Drop Mode -->
<div class="card">
	<h2>DD11 · Drag Drop Mode</h2>
	<p>Control where drag and drop is allowed with the <code>dragDropMode</code> prop.</p>

	<table class="reference-table">
		<thead>
			<tr><th>Mode</th><th>Description</th></tr>
		</thead>
		<tbody>
			<tr><td><code>'none'</code></td><td>Drag and drop is disabled (default)</td></tr>
			<tr><td><code>'self'</code></td><td>Only allow drag and drop within the same tree</td></tr>
			<tr><td><code>'cross'</code></td><td>Only allow drag and drop between different trees</td></tr>
			<tr><td><code>'both'</code></td><td>Allow both self and cross-tree drag and drop</td></tr>
		</tbody>
	</table>

	<div class="code-block" data-language="svelte">
		<pre>{`<!-- Only accept drops from other trees -->
<Tree
  nodes={targetData}
  dragDropMode="cross"
  onNodeDrop={({ source, target, position, operation }) => {
    // Only triggered when dropping from a different tree
  }}
/>`}</pre>
	</div>
</div>

<!-- DD12 · Drag Visual Feedback -->
<div class="card">
	<h2>DD12 · Drag Visual Feedback</h2>
	<p>
		CSS classes applied during drag operations (prefix <code>stv__</code>; web-treeview uses the same names with
		<code>wtv__</code>). Most looks are tunable through <code>--stv-drag-*</code> / <code>--stv-drop-*</code> variables
		without touching the classes.
	</p>

	<table class="reference-table">
		<thead>
			<tr><th>Class</th><th>Applied when</th><th>Description</th></tr>
		</thead>
		<tbody>
			<tr><td><code>stv__node-content--dragover-highlight</code></td><td>Dragging over a node</td><td>Highlights the drop target with a background color</td></tr>
			<tr><td><code>stv__node-content--dragover-glow</code></td><td>Dragging over a node</td><td>Alternative glow effect for the drop target</td></tr>
			<tr><td><code>stv__node-content--glow-before</code> / <code>-after</code> / <code>-child</code></td><td>Glow mode: the resolved drop position</td><td>Top / bottom border glow with an arrow, or a tinted background for a child drop</td></tr>
			<tr><td><code>stv__node-content--drop-copy</code></td><td>The drop will copy (Ctrl+drag, Option+drag on macOS)</td><td>Copy cursor on the target</td></tr>
			<tr><td><code>stv__node-content--dragged</code></td><td>The dragged source rows (left in place)</td><td>Default: <code>--stv-dragged-opacity</code> + left-anchored <code>--stv-dragged-scale</code>. Replace via <code>draggedNodeClass</code> (DD01)</td></tr>
			<tr><td><code>stv__node-content--drag-denied</code> + <code>stv__drag-denied-badge</code></td><td>Long-press on a node that can't be dragged</td><td>A short "can't move this" flash</td></tr>
			<tr><td><code>stv__drop-zones</code> / <code>stv__drop-zone--before</code> / <code>--child</code> / <code>--after</code></td><td>Floating mode: drag over a node</td><td>The popup zone buttons; <code>--active</code> on the one under the pointer</td></tr>
			<tr><td><code>stv__drop-placeholder</code> (<code>--active</code>)</td><td>Dragging over an empty tree</td><td>The empty-tree drop zone (web: <code>wtv__empty-zone</code>)</td></tr>
			<tr><td><code>stv__container--drop-active</code></td><td><code>shouldHighlightOnPageDrag</code> + a node dragged anywhere</td><td>Tints the empty zone (<code>--stv-drop-placeholder-bg-drop-active</code>); web: the <code>drop-active</code> attribute</td></tr>
			<tr><td><code>stv__tree-drop-zone--active</code></td><td><code>isTreeDropZoneEnabled</code> + a drag over the tree</td><td>Outlines the whole tree as one drop target (DD08)</td></tr>
			<tr><td><code>stv__touch-ghost</code></td><td>A drag in progress</td><td>The ghost element following the pointer / finger</td></tr>
		</tbody>
	</table>

	<div class="code-block" data-language="css">
		<pre>{`/* Tune the defaults through variables… */
.my-tree {
  --stv-drag-over-highlight-bg: rgba(102, 126, 234, 0.2);
  --stv-dragged-opacity: 0.4;
  --stv-touch-ghost-bg: rgba(102, 126, 234, 0.9);
}

/* …or restyle a class */
:global(.stv__touch-ghost) {
  color: white;
  padding: 8px 12px;
  border-radius: 4px;
}`}</pre>
	</div>
</div>

<!-- DD13 · Drops From Outside the Tree -->
<div class="card">
	<h2>DD13 · Drops From Outside the Tree</h2>
	<p>
		With <code>isExternalDropEnabled</code> the tree accepts native drops from outside it: drag a file from your
		desktop, or a link / selected text from this or another page or app, and drop it on a folder or on empty space.
		<code>onExternalDrop</code> gets <code>{'{'} target, position, external: {'{'} types, files, data {'}'} {'}'}</code>;
		the library inserts nothing &mdash; this demo turns each file, link or line of text into a row.
		<code>getIsExternalDropAllowedCallback</code> can refuse by target or type (before the drop only the types are
		known). A node of another tree never arrives this way: the tree's own drag is a pointer drag and stays on its page.
	</p>

	<div class="controls">
		<label><input type="checkbox" bind:checked={isExtFilesOnly} /> Accept files only</label>
		<button class="secondary" onclick={() => (extData = structuredClone(extSeed))}>Reset</button>
	</div>

	<div class="grid-2">
		<div>
			<p class="demo-label">Inbox (drop here — files refuse drops)</p>
			<div class="tree-container">
				<Tree
					treeId="ext-tree"
					nodes={extData}
					displayValueMember="name"
					expandLevel={3}
					dragDropMode="both"
					isExternalDropEnabled
					getIsDropAllowedCallback={({ node }: { node: LTreeNode<InboxItem> }) => node.data?.isFolder === true}
					getIsExternalDropAllowedCallback={({ types }) => !isExtFilesOnly || types.includes('Files')}
					onExternalDrop={onExtDrop}
					{...getTreeProps()}
				>
					{#snippet nodeTemplate(node: any)}
						<span>{node.data?.icon} {node.data?.name}</span>
					{/snippet}
				</Tree>
			</div>
		</div>
		<div class="output">
			<p class="output-label">Drop log</p>
			<LogPanel entries={extLog} empty="Drop a file, a link or some text on the tree…" />
		</div>
	</div>

	<div class="code-block" data-language="svelte">
		<pre>{`<Tree {nodes} dragDropMode="both" isExternalDropEnabled
  getIsExternalDropAllowedCallback={({ types }) => !filesOnly || types.includes('Files')}
  onExternalDrop={({ target, position, external, controller }) => {
    // external = { types, files: File[], data: { 'text/plain': …, 'text/uri-list': …, … } }
    for (const row of toRows(external)) {
      if (target) controller.insertNode(target.path, row, position);   // beside / into the target
      else controller.addNode('', row);                                // the tree root
    }
  }} />`}</pre>
	</div>
</div>

<style>
	/* DD01 demo for draggedNodeClass: a custom look for the dimmed source rows left in place
	   during a drag. Replaces the built-in .stv__node-content--dragged entirely. */
	:global(.dd-source-dragging) {
		opacity: 0.6;
		outline: 1px dashed var(--kmwc-accent-color);
		outline-offset: 2px;
		border-radius: 4px;
		background-color: var(--kmwc-accent-light-bg);
		/* left-anchored so the shrink never shifts the label (same rule the default uses) */
		transform-origin: left center;
		transform: scale(0.97);
	}

	/* DD01 target tree's custom dropPlaceholder snippet content. */
	.dd-drop-hint {
		text-align: center;
		color: var(--kmwc-accent-color);
	}

	.dd-drop-hint p {
		margin: 0;
		color: inherit;
	}

	.dd-drop-hint__icon {
		font-size: 2rem;
	}

	/* A note ending in a paragraph shouldn't keep the card's paragraph gap. */
	.note > :last-child {
		margin-bottom: 0;
	}
</style>
