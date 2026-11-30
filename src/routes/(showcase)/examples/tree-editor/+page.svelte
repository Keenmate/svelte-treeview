<script lang="ts">
	import { tick } from 'svelte';
	import Tree from '$lib/components/Tree.svelte';
	import type {
		NodeTransformCallbackContext,
		BeforePasteContext,
		BeforeDeleteContext,
		BeforeDropContext,
		NodeDropContext
	} from '$lib/core/TreeEngine.svelte.js';
	import { uniqueName, createMenuDivider } from '$lib/index.js';
	import type { TreeMenuContext, TreeMenuEntry } from '$lib/index.js';
	import type { LTreeNode, DropPosition } from '$lib/ltree/types.js';
	import RenderModeSwitch from '../RenderModeSwitch.svelte';
	import LogPanel, { logLine, type LogEntry } from '../../LogPanel.svelte';
	import { getTreeProps } from '../render-mode.svelte.js';

	type LogVariant = 'info' | 'success' | 'warning' | 'danger';

	// ════════════════════════════════════════════════════════════════════
	// TE01 · Interactive Tree Editor
	// ════════════════════════════════════════════════════════════════════

	interface EditorNode {
		id: number;
		path: string;
		name: string;
		type: string;
		icon: string;
		sortOrder: number;
		// An internal field that must not travel on the clipboard — redacted by
		// nodeOutputTransformationCallback, so a pasted copy never carries it.
		secret?: string;
	}

	function editorData(): EditorNode[] {
		return [
			{ id: 1, path: '1', name: 'Root Folder', type: 'folder', icon: '📁', sortOrder: 10 },
			{ id: 2, path: '1.1', name: 'Documents', type: 'folder', icon: '📂', sortOrder: 10 },
			{ id: 8, path: '1.1.1', name: 'Report.pdf', type: 'file', icon: '📄', sortOrder: 10, secret: 'sk-report-001' },
			{ id: 9, path: '1.1.2', name: 'Notes.txt', type: 'file', icon: '📄', sortOrder: 20 },
			{ id: 10, path: '1.1.3', name: 'Budget.xlsx', type: 'file', icon: '📄', sortOrder: 30, secret: 'sk-budget-002' },
			{ id: 3, path: '1.2', name: 'Images', type: 'folder', icon: '📂', sortOrder: 20 },
			{ id: 11, path: '1.2.1', name: 'Vacation.jpg', type: 'image', icon: '🖼️', sortOrder: 10 },
			{ id: 12, path: '1.2.2', name: 'Logo.png', type: 'image', icon: '🖼️', sortOrder: 20 },
			{ id: 13, path: '1.2.3', name: 'Screenshot.png', type: 'image', icon: '🖼️', sortOrder: 30 },
			{ id: 4, path: '1.3', name: 'Music', type: 'folder', icon: '📂', sortOrder: 30 },
			{ id: 14, path: '1.3.1', name: 'Chill Mix.mp3', type: 'audio', icon: '🎵', sortOrder: 10 },
			{ id: 15, path: '1.3.2', name: 'Focus.mp3', type: 'audio', icon: '🎵', sortOrder: 20 },
			{ id: 5, path: '2', name: 'Projects', type: 'folder', icon: '📁', sortOrder: 20 },
			{ id: 6, path: '2.1', name: 'Web App', type: 'folder', icon: '📂', sortOrder: 10 },
			{ id: 16, path: '2.1.1', name: 'index.html', type: 'file', icon: '📄', sortOrder: 10, secret: 'sk-index-003' },
			{ id: 17, path: '2.1.2', name: 'styles.css', type: 'file', icon: '📄', sortOrder: 20 },
			{ id: 18, path: '2.1.3', name: 'app.js', type: 'file', icon: '📄', sortOrder: 30 },
			{ id: 7, path: '2.2', name: 'Mobile App', type: 'folder', icon: '📂', sortOrder: 20 },
			{ id: 19, path: '2.2.1', name: 'Main.swift', type: 'file', icon: '📄', sortOrder: 10 },
			{ id: 20, path: '2.2.2', name: 'icon.png', type: 'image', icon: '🖼️', sortOrder: 20 }
		];
	}

	const ICON_TYPES: Record<string, string> = {
		'📄': 'file', '📁': 'folder', '📂': 'folder', '🖼️': 'image', '🎵': 'audio', '📝': 'note'
	};

	const isFolder = (node: LTreeNode<EditorNode> | null | undefined) => node?.data?.type === 'folder';

	let editorTree: Tree<EditorNode>;
	let editorNodes = $state.raw<EditorNode[]>(editorData());
	let focused = $state<LTreeNode<EditorNode> | null>(null);
	let editorLog = $state<LogEntry[]>([]);
	let warning = $state<string | null>(null);
	let newName = $state('');
	let newIcon = $state('📄');
	let nextId = 500;

	// Live tree data — bind:nodes holds the tree's current rows after every mutation.
	const editorJson = $derived(
		JSON.stringify(
			editorNodes.map(({ path, name, sortOrder, secret }) => ({ path, name, sortOrder, ...(secret ? { secret } : {}) })),
			null,
			2
		)
	);

	function log(name: string, detail: string, variant?: LogVariant) {
		editorLog = [...editorLog.slice(-49), logLine(name, detail, variant)];
	}

	let warningTimer: ReturnType<typeof setTimeout> | undefined;
	function showWarning(message: string) {
		warning = message;
		clearTimeout(warningTimer);
		warningTimer = setTimeout(() => (warning = null), 4000);
	}

	function newNode(name: string, icon: string): EditorNode {
		return { id: nextId++, path: '', name, type: ICON_TYPES[icon] ?? 'file', icon, sortOrder: 100 };
	}

	function add(parentPath: string, name: string, icon: string, where: string) {
		const result = editorTree.addNode(parentPath, newNode(name, icon));
		if (result.success) log('add', `Added "${name}" ${where}`);
		else showWarning(String(result.error ?? 'Add failed'));
		return result.success;
	}

	// A file can't hold children — a new child of a file lands beside it.
	function addChild() {
		const name = newName.trim();
		if (!name) return showWarning('Enter a node name first');
		const parent = focused && !isFolder(focused) ? editorTree.getNodeByPath(focused.parentPath ?? '') : focused;
		if (add(parent?.path ?? '', name, newIcon, parent ? `under "${parent.data?.name}"` : 'at root')) newName = '';
	}

	function addSibling() {
		const name = newName.trim();
		if (!name) return showWarning('Enter a node name first');
		if (add(focused?.parentPath ?? '', name, newIcon, focused ? `beside "${focused.data?.name}"` : 'at root')) newName = '';
	}

	function rename(path = focused?.path) {
		const node = path ? editorTree.getNodeByPath(path) : null;
		if (!node) return showWarning('Select a node to rename');
		const name = prompt('Rename node:', node.data?.name ?? '')?.trim();
		if (!name) return;
		if (editorTree.updateNode(node.path, { name }).success) log('rename', `Renamed to "${name}"`);
	}

	// The same Delete command as the Delete key and the menu: the selection, else the focused
	// node — so beforeDeleteCallback guards it too.
	function deleteSelected() {
		if (!focused && editorTree.getSelectedNodes().length === 0) return showWarning('Select a node to delete');
		editorTree.deleteNodes();
	}

	function move(dir: -1 | 1, path = focused?.path) {
		const node = path ? editorTree.getNodeByPath(path) : null;
		if (!node) return showWarning('Select a node to move');
		const siblings = editorTree.getSiblings(node.path);
		const i = siblings.findIndex((s) => s.path === node.path);
		const target = siblings[i + dir];
		if (!target) return log('move', dir < 0 ? 'Already at top' : 'Already at bottom', 'warning');
		const position = dir < 0 ? 'before' : 'after';
		const name = node.data?.name;
		const result = editorTree.moveNode(node.path, target.path, position);
		if (result.success) log('move', `Moved "${name}" ${position} "${target.data?.name}"`);
		else showWarning(String(result.error ?? 'Move failed'));
	}

	function exportToConsole() {
		console.log('Exported tree data:', $state.snapshot(editorNodes));
		log('export', `Exported ${editorNodes.length} nodes to console`);
	}

	function resetEditor() {
		editorNodes = editorData();
		nextId = 500;
		editorLog = [];
		log('reset', 'Tree reset to initial state');
	}

	// nodeOutputTransformationCallback — a node LEAVING the tree (copy / cut / copy-drag):
	// redact the secret before it lands on the shared clipboard. The original keeps it.
	function redactSecret({ data }: NodeTransformCallbackContext<EditorNode>): EditorNode {
		return data.secret ? { ...data, secret: '🔒 redacted' } : data;
	}

	// nodeInputTransformationCallback — a copy LANDING (paste / copy-drag): a fresh id, and
	// "Name Copy N" for a root whose name is taken where it lands.
	function freshCopy({ data, ...ctx }: NodeTransformCallbackContext<EditorNode>): EditorNode {
		const landing =
			ctx.position === 'child' && ctx.target?.node ? Object.values(ctx.target.node.children) : (ctx.target?.siblings ?? []);
		const taken = landing.map((s) => s.data?.name ?? '');
		return { ...data, id: nextId++, name: ctx.isRoot ? uniqueName(data.name, taken) : data.name };
	}

	// Ctrl+C then Ctrl+V on the copied node itself = duplicate in place: paste into its parent.
	function duplicateInPlace(ctx: BeforePasteContext<EditorNode>) {
		if (ctx.operation !== 'copy' || !ctx.target.path) return;
		if (ctx.entries.some((e) => e.sourcePath === ctx.target.path)) {
			return { targetPath: ctx.target.node?.parentPath ?? '', position: 'child' as const };
		}
	}

	// A folder with contents can't be deleted — empty it first.
	function guardDelete({ nodes }: BeforeDeleteContext<EditorNode>): string[] | false {
		const kept = nodes.filter((n) => Object.keys(n.children ?? {}).length === 0);
		const blocked = nodes.length - kept.length;
		if (blocked > 0) showWarning(`Skipped ${blocked} node(s) with subnodes — remove their contents first`);
		return kept.length ? kept.map((n) => n.path) : false;
	}

	// Images don't belong in Documents.
	function guardDrop({ target, dragged, position }: BeforeDropContext<EditorNode>): false | void {
		if (position === 'child' && target?.node?.data?.name === 'Documents' && dragged.some((d) => d.node?.data?.type === 'image')) {
			showWarning('Images cannot be dropped into Documents');
			log('drop', 'Image into Documents — rejected', 'warning');
			return false;
		}
	}

	function onEditorDrop({ dragged, dropped, target, position, operation }: NodeDropContext<EditorNode>) {
		const names = dragged.map((d) => `"${d.node?.data?.name ?? d.path}"`).join(', ');
		const verb = operation === 'copy' ? 'Copied' : 'Moved';
		log('drop', `${verb} ${names} ${position} "${target?.node?.data?.name ?? 'root'}" (${dropped?.length ?? 0} placed)`);
	}

	// F2 renames the focused node (beforeKeydownCallback runs before the built-in keys).
	function onEditorKeydown({ event }: { event: KeyboardEvent }): false | void {
		if (event.key === 'F2' && focused) {
			rename(focused.path);
			return false;
		}
	}

	function editorMenu({ node }: TreeMenuContext<EditorNode>): TreeMenuEntry<EditorNode>[] {
		return [
			{
				id: 'add',
				icon: '➕',
				text: 'Add child…',
				isDisabled: !isFolder(node),
				onClick: () => {
					const name = prompt('Child name:', 'New Node')?.trim();
					if (name) add(node.path, name, '📄', `under "${node.data?.name}"`);
				}
			},
			{ id: 'rename', icon: '✏️', text: 'Rename…', shortcut: 'F2', onClick: () => rename(node.path) },
			createMenuDivider(),
			'copy',
			'cut',
			'paste',
			createMenuDivider(),
			{ id: 'up', icon: '⬆️', text: 'Move up', onClick: () => move(-1, node.path) },
			{ id: 'down', icon: '⬇️', text: 'Move down', onClick: () => move(1, node.path) },
			createMenuDivider(),
			'delete'
		];
	}

	// ════════════════════════════════════════════════════════════════════
	// TE02 · Clipboard Between Trees
	// ════════════════════════════════════════════════════════════════════

	interface FileNode {
		id: number;
		path: string;
		name: string;
		icon: string;
		sortOrder: number;
	}

	const clipSourceData: FileNode[] = [
		{ id: 101, path: '1', name: 'Documents', icon: '📁', sortOrder: 10 },
		{ id: 102, path: '1.1', name: 'Q1 Report.pdf', icon: '📄', sortOrder: 10 },
		{ id: 103, path: '1.2', name: 'Q2 Report.pdf', icon: '📄', sortOrder: 20 },
		{ id: 104, path: '2', name: 'Images', icon: '📁', sortOrder: 20 },
		{ id: 105, path: '2.1', name: 'logo.png', icon: '🖼️', sortOrder: 10 },
		{ id: 106, path: '2.2', name: 'banner.jpg', icon: '🖼️', sortOrder: 20 }
	];

	const clipTargetData: FileNode[] = [
		{ id: 201, path: '1', name: 'Inbox', icon: '📁', sortOrder: 10 },
		{ id: 202, path: '1.1', name: 'Unread', icon: '📁', sortOrder: 10 },
		{ id: 203, path: '2', name: 'Archive', icon: '📁', sortOrder: 20 }
	];

	const isFileFolder = (node: LTreeNode<{ icon: string }> | null | undefined) => node?.data?.icon === '📁';
	const folderPositions = ({ node }: { node: LTreeNode<{ icon: string }> }): DropPosition[] | undefined =>
		isFileFolder(node) ? undefined : ['before', 'after'];

	let clipSource: Tree<FileNode>;
	let clipTarget: Tree<FileNode>;
	let clipTargetFocused = $state<LTreeNode<FileNode> | null>(null);
	let clipLog = $state<LogEntry[]>([]);
	let clipOperation = $state<'copy' | 'cut' | null>(null);
	let clipCount = $state(0);
	let clipNextId = 9000;

	function clipLine(name: string, detail: string, variant?: LogVariant) {
		clipLog = [...clipLog.slice(-49), logLine(name, detail, variant)];
	}

	// The clipboard is shared by every tree on the page; read its state after each action.
	function refreshClipboard() {
		clipOperation = clipSource?.hasClipboardContent() ? (clipSource.getClipboardOperation() ?? null) : null;
		if (!clipOperation) clipCount = 0;
	}

	const clipFreshId = ({ data }: NodeTransformCallbackContext<FileNode>): FileNode => ({ ...data, id: clipNextId++ });

	function onClipCopy({ paths }: { paths: string[] }) {
		clipCount = paths.length;
		clipLine('copy', `Copied ${paths.length} node(s)`);
		refreshClipboard();
	}

	function onClipCut({ paths }: { paths: string[] }) {
		clipCount = paths.length;
		clipLine('cut', `Cut ${paths.length} node(s) — paste to move them`);
		refreshClipboard();
	}

	function onClipPaste(result: { success: boolean; count: number; error?: string }) {
		clipLine('paste', result.success ? `Pasted ${result.count} node(s)` : `Paste failed: ${result.error}`, result.success ? undefined : 'danger');
		refreshClipboard();
	}

	function pasteIntoTarget() {
		if (!clipTarget.hasClipboardContent()) return clipLine('paste', 'Clipboard is empty — copy or cut in the source first', 'warning');
		clipTarget.pasteNodes(clipTargetFocused?.path ?? '');
	}

	function cancelClipCut() {
		clipSource.cancelCut();
		clipLine('cut', 'Cut cancelled');
		refreshClipboard();
	}

	// ════════════════════════════════════════════════════════════════════
	// TE04 · Business Scenarios (mock DB)
	// ════════════════════════════════════════════════════════════════════

	type Scenario = 'A' | 'B' | 'C' | 'D' | 'E';

	const SCENARIOS: Record<Scenario, { title: string; description: string; keyFeature: string }> = {
		A: {
			title: 'Full Redraw + State Preservation',
			description: 'Every change is saved to the DB, then the whole tree is reloaded from it. The expanded state survives the reload: save it before, assign it back after.',
			keyFeature: 'expandedPaths'
		},
		B: {
			title: 'Partial Redraw (Recommended)',
			description: 'The library places every drop itself (a same-tree move, a cross-tree copy). Only the change is saved — no reload.',
			keyFeature: 'onNodeDrop → ctx.dropped'
		},
		C: {
			title: 'Individual CRUD Operations',
			description: 'Add, rename and delete nodes, each saved to the DB at once. A drop copies only the dragged node (the input transform skips its children).',
			keyFeature: 'addNode() / updateNode() / removeNode()'
		},
		D: {
			title: 'Empty Tree + Build One by One',
			description: 'Start empty: drag nodes in from the source or add roots by hand. Each node is saved as it lands.',
			keyFeature: 'isEmptyDropPlaceholderShown + addNode()'
		},
		E: {
			title: 'Batch Create Then Save',
			description: 'Build the structure without saving anything, then "Save All" writes the current rows in one batch.',
			keyFeature: 'nodes (current state)'
		}
	};

	interface ScenarioNode {
		id: number;
		path: string;
		name: string;
		icon: string;
		sortOrder: number;
	}

	const scenarioSourceData: ScenarioNode[] = [
		{ id: 1, path: '1', name: 'Documents', icon: '📁', sortOrder: 10 },
		{ id: 2, path: '1.1', name: 'Report.pdf', icon: '📄', sortOrder: 10 },
		{ id: 3, path: '1.2', name: 'Presentation.pptx', icon: '📊', sortOrder: 20 },
		{ id: 4, path: '1.3', name: 'Notes', icon: '📁', sortOrder: 30 },
		{ id: 5, path: '1.3.1', name: 'Meeting Notes.txt', icon: '📝', sortOrder: 10 },
		{ id: 6, path: '1.3.2', name: 'Ideas.txt', icon: '📝', sortOrder: 20 },
		{ id: 7, path: '2', name: 'Images', icon: '📁', sortOrder: 20 },
		{ id: 8, path: '2.1', name: 'Photo.jpg', icon: '🖼️', sortOrder: 10 },
		{ id: 9, path: '2.2', name: 'Screenshot.png', icon: '🖼️', sortOrder: 20 },
		{ id: 10, path: '3', name: 'Music', icon: '📁', sortOrder: 30 },
		{ id: 11, path: '3.1', name: 'Song.mp3', icon: '🎵', sortOrder: 10 }
	];

	function projectsData(): ScenarioNode[] {
		return [
			{ id: 100, path: '1', name: 'Projects', icon: '📁', sortOrder: 10 },
			{ id: 101, path: '1.1', name: 'Project Alpha', icon: '📁', sortOrder: 10 },
			{ id: 102, path: '1.1.1', name: 'Specs.doc', icon: '📄', sortOrder: 10 },
			{ id: 103, path: '1.1.2', name: 'Design.fig', icon: '🎨', sortOrder: 20 },
			{ id: 104, path: '1.2', name: 'Project Beta', icon: '📁', sortOrder: 20 },
			{ id: 105, path: '1.2.1', name: 'README.md', icon: '📄', sortOrder: 10 },
			{ id: 106, path: '2', name: 'Archive', icon: '📁', sortOrder: 20 },
			{ id: 107, path: '2.1', name: 'Old Files', icon: '📁', sortOrder: 10 },
			{ id: 108, path: '2.1.1', name: 'Legacy.zip', icon: '📦', sortOrder: 10 }
		];
	}

	const cloneRows = (rows: ScenarioNode[]) => rows.map((r) => ({ ...r }));

	// Simulated DB round-trip, 50–450 ms.
	async function latency(): Promise<number> {
		const ms = Math.floor(Math.random() * 400) + 50;
		await new Promise((r) => setTimeout(r, ms));
		return ms;
	}

	class ScenarioState {
		nodes = $state.raw<ScenarioNode[]>([]);
		db = $state.raw<ScenarioNode[]>([]);
		log = $state.raw<LogEntry[]>([]);
		expanded = $state.raw<Set<string>>(new Set());
		focused = $state<LTreeNode<ScenarioNode> | null>(null);
		isLoading = $state(false);
		unsaved = $state(0);
		tree = $state<Tree<ScenarioNode>>();
		nextId = 0;
		key: Scenario;
		seed: () => ScenarioNode[];
		firstId: number;

		constructor(key: Scenario, seed: () => ScenarioNode[], firstId: number) {
			this.key = key;
			this.seed = seed;
			this.firstId = firstId;
			this.reset(false);
		}

		line(name: string, detail: string, variant?: LogVariant) {
			this.log = [...this.log.slice(-49), logLine(name, detail, variant)];
		}

		reset(shouldLog = true) {
			this.nodes = this.seed();
			this.db = this.seed();
			this.log = [];
			this.unsaved = 0;
			this.nextId = this.firstId;
			if (shouldLog) this.line('reset', this.db.length ? 'Reset to the initial state' : 'Cleared the tree and the DB');
		}

		async save(what: string) {
			this.isLoading = true;
			const ms = await latency();
			this.db = cloneRows(this.nodes);
			this.line('db', `Saved ${what} (${ms} ms)`, 'success');
			this.isLoading = false;
		}
	}

	const scenarios: ScenarioState[] = [
		new ScenarioState('A', projectsData, 1000),
		new ScenarioState('B', projectsData, 2000),
		new ScenarioState('C', projectsData, 3000),
		new ScenarioState('D', () => [], 4000),
		new ScenarioState('E', () => [], 5000)
	];

	let activeTab = $state<Scenario>('A');
	const active = $derived(scenarios.find((s) => s.key === activeTab)!);

	// The source only gives: nothing can be dropped on it.
	const rejectDrop = () => false as const;

	// A node arriving from ANOTHER tree → force a copy, which the library then places itself.
	// Same-tree drags stay moves.
	const copyFromOtherTree =
		(treeId: string) =>
		({ dragged }: BeforeDropContext<ScenarioNode>) =>
			dragged[0]?.node?.treeId === treeId ? undefined : { operation: 'copy' as const };

	// The input transform mints DB ids for the copies; C and D take only the dragged node
	// (null skips its children).
	function scenarioTransform(sc: ScenarioState) {
		const isSingle = sc.key === 'C' || sc.key === 'D';
		return ({ data, isRoot }: NodeTransformCallbackContext<ScenarioNode>): ScenarioNode | null =>
			isSingle && !isRoot ? null : { ...data, id: sc.nextId++ };
	}

	// Rows a drop placed: each placed root + its subtree.
	function rowCount(node: LTreeNode<ScenarioNode> | null): number {
		return node ? 1 + Object.values(node.children).reduce((n, c) => n + rowCount(c), 0) : 0;
	}

	function describeDrop({ dragged, dropped, target, position, operation }: NodeDropContext<ScenarioNode>) {
		// A node from another tree is a path-only ref here — name the copies instead.
		const names = (dropped?.length ? dropped : dragged).map((r) => `"${r.node?.data?.name ?? r.path}"`).join(', ');
		const where = target?.node ? `${position} "${target.node.data?.name}"` : 'at root';
		const rows = (dropped ?? []).reduce((n, r) => n + rowCount(r.node), 0);
		return `${operation === 'copy' ? 'Copied' : 'Moved'} ${names} ${where} (${rows} row(s))`;
	}

	const droppedRows = (ctx: NodeDropContext<ScenarioNode>) => (ctx.dropped ?? []).reduce((n, r) => n + rowCount(r.node), 0);

	async function onScenarioDrop(sc: ScenarioState, ctx: NodeDropContext<ScenarioNode>) {
		const what = describeDrop(ctx);
		switch (sc.key) {
			case 'A': {
				const saved = new Set(sc.expanded);
				sc.line('tree', what);
				sc.line('state', `Saved ${saved.size} expanded paths`);
				await tick(); // bind:nodes has the new rows after a microtask
				await sc.save('the change');
				sc.isLoading = true;
				sc.line('db', 'Reloading the whole tree from the DB…', 'info');
				const ms = await latency();
				sc.nodes = cloneRows(sc.db);
				sc.line('db', `Loaded ${sc.db.length} records (${ms} ms)`);
				await tick();
				sc.expanded = saved;
				sc.line('state', `Restored ${saved.size} expanded paths`);
				sc.isLoading = false;
				break;
			}
			case 'B':
			case 'C':
			case 'D':
				sc.line('tree', `${what} — placed by the library`);
				await tick();
				await sc.save(`${droppedRows(ctx)} row(s), no reload`);
				break;
			case 'E':
				sc.unsaved += droppedRows(ctx);
				sc.line('tree', `${what} — NOT saved (${sc.unsaved} unsaved)`, 'warning');
				break;
		}
	}

	async function scenarioAdd(sc: ScenarioState, parentPath: string, name: string, icon: string) {
		const result = sc.tree!.addNode(parentPath, { id: sc.nextId++, path: '', name, icon, sortOrder: 100 });
		if (!result.success) return sc.line('error', String(result.error), 'danger');
		if (sc.key === 'E') {
			sc.unsaved++;
			sc.line('tree', `Added "${name}" — NOT saved (${sc.unsaved} unsaved)`, 'warning');
			return;
		}
		sc.line('tree', `Added "${name}" ${parentPath ? `under "${sc.tree!.getNodeByPath(parentPath)?.data?.name}"` : 'at root'}`);
		await tick();
		await sc.save(`"${name}"`);
	}

	// A file holds no children: a new child of a file lands in the file's folder.
	const folderOf = (node: LTreeNode<ScenarioNode> | null) =>
		!node ? '' : isFileFolder(node) ? node.path : (node.parentPath ?? '');

	async function scenarioRename(sc: ScenarioState) {
		const node = sc.focused;
		if (!node) return sc.line('rename', 'Select a node first', 'warning');
		const name = prompt('Rename:', node.data?.name ?? '')?.trim();
		if (!name) return;
		if (!sc.tree!.updateNode(node.path, { name }).success) return;
		sc.line('tree', `Renamed "${node.path}" to "${name}"`);
		await tick();
		await sc.save(`"${name}"`);
	}

	async function scenarioDelete(sc: ScenarioState) {
		const node = sc.focused;
		if (!node) return sc.line('delete', 'Select a node first', 'warning');
		const name = node.data?.name;
		if (!sc.tree!.removeNode(node.path).success) return;
		sc.line('tree', `Deleted "${name}"`);
		await tick();
		await sc.save(`the delete of "${name}"`);
	}

	async function reloadA(sc: ScenarioState) {
		const saved = new Set(sc.expanded);
		sc.isLoading = true;
		sc.line('db', `Reloading from the DB (keeping ${saved.size} expanded paths)…`, 'info');
		const ms = await latency();
		sc.nodes = cloneRows(sc.db);
		await tick();
		sc.expanded = saved;
		sc.line('db', `Reloaded ${sc.db.length} records (${ms} ms), expanded state restored`);
		sc.isLoading = false;
	}

	async function saveAllE(sc: ScenarioState) {
		sc.isLoading = true;
		sc.line('db', `Batch-inserting ${sc.nodes.length} rows…`, 'info');
		const ms = await latency();
		sc.db = cloneRows(sc.nodes);
		sc.unsaved = 0;
		sc.line('db', `Saved ${sc.db.length} rows in one batch (${ms} ms)`, 'success');
		sc.isLoading = false;
	}

	const focusedName = (n: LTreeNode<EditorNode> | null) => (n ? `${n.data?.name} (${n.path})` : '(none)');
</script>

<svelte:head>
	<title>Tree Editor - Svelte Treeview</title>
</svelte:head>

<header class="example-header">
	<a href="/" class="back-link">&larr; Back to Examples</a>
	<h1>Tree Editor</h1>
	<p class="subtitle">Add / remove / rename, multi-select + clipboard, drag &mdash; a full editing workbench</p>
	<RenderModeSwitch />
</header>

<!-- TE01 · Interactive Tree Editor -->
<div class="card">
	<h2>TE01 · Interactive Tree Editor</h2>
	<p class="description">
		Click a node to select it &mdash; the toolbar acts on the focused node. <strong>Add child</strong>,
		<strong>add sibling</strong>, <strong>rename</strong> (<kbd>F2</kbd>), <strong>delete</strong> or
		<strong>move up / down</strong>; <strong>right-click</strong> a node for the same actions plus the
		built-in Copy / Cut / Paste / Delete; <strong>drag</strong> to move (<kbd>Ctrl</kbd>+drag copies, <code>isCopyAllowed</code>).
		<kbd>Ctrl/Cmd+click</kbd> and <kbd>Shift+click</kbd> multi-select; <kbd>Ctrl/Cmd+C / X / V</kbd>,
		<kbd>Delete</kbd> and <kbd>Esc</kbd> (cancel a cut) are built in &mdash; a paste lands under the
		focused node, a cut node dims until pasted.
	</p>
	<ul>
		<li><code>nodeOutputTransformationCallback</code> redacts the <code>secret</code> some files carry: a pasted copy shows <em>🔒 redacted</em>, the original keeps its value.</li>
		<li><code>nodeInputTransformationCallback</code> gives each copy a fresh id, and a root whose name is taken where it lands becomes <em>"Name Copy 1"</em>, <em>"Name Copy 2"</em>, … (<code>uniqueName</code>).</li>
		<li><code>beforePasteCallback</code>: Ctrl+C then Ctrl+V on the copied node itself duplicates it in place (into its parent).</li>
		<li>Files hold no children: <code>getAllowedDropPositionsCallback</code> allows only before / after on them, so a drop or a paste onto a file lands beside it.</li>
		<li><code>beforeDeleteCallback</code> skips a folder that still has contents; <code>beforeDropCallback</code> rejects an image dropped into <em>Documents</em>.</li>
	</ul>

	<div class="controls">
		<span>Focused: <strong data-testid="te-focused">{focusedName(focused)}</strong></span>
		<span class="pill pill--info" data-testid="te-count">{editorNodes.length} nodes</span>
	</div>

	<div class="grid" style="--grid-min: 300px; --grid-gap: 1rem">
		<div>
			<div class="tree-container" class:tree-container-tall={!getTreeProps().isVirtualScrollEnabled} data-testid="te-tree">
				<Tree
					bind:this={editorTree}
					bind:nodes={editorNodes}
					bind:focusedNode={focused}
					displayValueMember="name"
					orderMember="sortOrder"
					expandLevel={2}
					clickBehavior="select"
					selectionMode="multiple"
					dragDropMode="both"
					isCopyAllowed={true}
					getAllowedDropPositionsCallback={({ node }): DropPosition[] | undefined =>
						isFolder(node) ? undefined : ['before', 'after']}
					nodeOutputTransformationCallback={redactSecret}
					nodeInputTransformationCallback={freshCopy}
					beforePasteCallback={duplicateInPlace}
					beforeDeleteCallback={guardDelete}
					beforeDropCallback={guardDrop}
					beforeKeydownCallback={onEditorKeydown}
					getContextMenuItemsCallback={editorMenu}
					onNodeDrop={onEditorDrop}
					onNodeCopy={({ paths }) => log('copy', `Copied ${paths.length} node(s)`)}
					onNodeCut={({ paths }) => log('cut', `Cut ${paths.length} node(s) — paste to move them`)}
					onNodePaste={(r) =>
						log('paste', r.success ? `Pasted ${r.count} node(s)${r.skipped ? `, skipped ${r.skipped}` : ''}` : `Paste failed: ${r.error}`, r.success ? undefined : 'danger')}
					onNodeDelete={({ paths }) => log('delete', `Deleted ${paths.length} node(s)`)}
					{...getTreeProps()}
				>
					{#snippet nodeTemplate(node: LTreeNode<EditorNode>)}
						<span class="te-node">
							{node.data?.icon} {node.data?.name}
							<span class="te-node__type">{node.data?.type}</span>
							{#if node.data?.secret}<span class="te-node__secret">{node.data.secret}</span>{/if}
						</span>
					{/snippet}
				</Tree>
			</div>
			{#if warning}
				<div class="note danger" data-testid="te-warning">{warning}</div>
			{/if}

			<div class="output mt-1">
				<p class="output-label">Activity log:</p>
				<LogPanel entries={editorLog} empty="No activity yet. Select a node and use the toolbar, the menu or Ctrl/Cmd+C / X / V." />
			</div>
		</div>

		<div class="card-grid" style="--grid-min: 220px; --grid-gap: 1rem">
			<div class="demo-card">
				<h3>Add Node</h3>
				<p>{focused ? `Adding under: ${focused.data?.name}` : 'Adding at root level'}</p>
				<div class="field-row">
					<input
						type="text"
						class="field-grow"
						placeholder="Node name"
						data-testid="te-name"
						bind:value={newName}
						onkeydown={(e) => e.key === 'Enter' && addChild()}
					/>
					<select bind:value={newIcon} data-testid="te-icon">
						<option value="📄">📄 File</option>
						<option value="📁">📁 Folder</option>
						<option value="🖼️">🖼️ Image</option>
						<option value="🎵">🎵 Music</option>
						<option value="📝">📝 Note</option>
					</select>
				</div>
				<div class="field-row mt-1">
					<button onclick={addChild}>Add child</button>
					<button class="secondary" onclick={addSibling}>Add sibling</button>
				</div>
			</div>

			<div class="demo-card">
				<h3>Edit Node</h3>
				<p>Acts on the focused node (Delete: on the selection)</p>
				<div class="field-row">
					<button onclick={() => rename()}>Rename&hellip;</button>
					<button class="btn-danger" onclick={deleteSelected}>Delete</button>
				</div>
			</div>

			<div class="demo-card">
				<h3>Reorder</h3>
				<p>Move the focused node among its siblings</p>
				<div class="field-row">
					<button class="secondary" onclick={() => move(-1)}>Move up</button>
					<button class="secondary" onclick={() => move(1)}>Move down</button>
				</div>
			</div>

			<div class="demo-card">
				<h3>Tree</h3>
				<div class="field-row">
					<button class="btn-outline" onclick={exportToConsole}>Export to console</button>
					<button class="btn-outline" onclick={resetEditor}>Reset tree</button>
				</div>
			</div>

			<div class="output col-span-full">
				<p class="output-label">Tree data (live):</p>
				<pre class="te-json" data-testid="te-json">{editorJson}</pre>
			</div>
		</div>
	</div>
</div>

<!-- TE02 · Clipboard Between Trees -->
<div class="card">
	<h2>TE02 · Clipboard Between Trees</h2>
	<p class="description">
		The clipboard is shared by every tree on the page. Select nodes in the source
		(<kbd>Ctrl/Cmd+click</kbd>, <kbd>Shift+click</kbd>), copy or cut them (buttons or
		<kbd>Ctrl/Cmd+C / X</kbd>), focus a folder in the target and paste (<strong>Paste here</strong> or
		<kbd>Ctrl/Cmd+V</kbd>). A cut pasted into the other tree <strong>moves</strong> the nodes &mdash;
		the library removes them from the source; <kbd>Esc</kbd> or <strong>Cancel cut</strong> drops a
		pending cut. Each tree's <code>nodeInputTransformationCallback</code> mints fresh ids. Dragging
		between the two trees works too.
	</p>

	<div class="controls">
		<span>Clipboard: <strong data-testid="cb-op">{clipOperation ?? 'empty'}</strong></span>
		<span data-testid="cb-info">{clipOperation ? `(${clipCount} node(s))` : ''}</span>
	</div>

	<!-- Esc (cancel cut) and Ctrl+V change the clipboard from the keyboard → re-read it. -->
	<div class="grid" style="--grid-min: 280px" onkeyup={refreshClipboard} role="presentation">
		<div>
			<div class="demo-label">Source</div>
			<div class="tree-container tree-container-sm" data-testid="cb-source">
				<Tree
					bind:this={clipSource}
					treeId="te-clip-source"
					nodes={clipSourceData}
					displayValueMember="name"
					orderMember="sortOrder"
					expandLevel={2}
					clickBehavior="select"
					selectionMode="multiple"
					dragDropMode="both"
					getAllowedDropPositionsCallback={folderPositions}
					nodeInputTransformationCallback={clipFreshId}
					onNodeCopy={onClipCopy}
					onNodeCut={onClipCut}
					onNodePaste={onClipPaste}
					{...getTreeProps()}
				>
					{#snippet nodeTemplate(node: LTreeNode<FileNode>)}
						<span>{node.data?.icon} {node.data?.name}</span>
					{/snippet}
				</Tree>
			</div>
			<div class="field-row mt-1">
				<button onclick={() => clipSource.copyNodes()}>Copy</button>
				<button class="secondary" onclick={() => clipSource.cutNodes()}>Cut</button>
				<button class="btn-outline" onclick={cancelClipCut}>Cancel cut</button>
			</div>
		</div>
		<div>
			<div class="demo-label">Target</div>
			<div class="tree-container tree-container-sm" data-testid="cb-target">
				<Tree
					bind:this={clipTarget}
					bind:focusedNode={clipTargetFocused}
					treeId="te-clip-target"
					nodes={clipTargetData}
					displayValueMember="name"
					orderMember="sortOrder"
					expandLevel={2}
					clickBehavior="select"
					selectionMode="multiple"
					dragDropMode="both"
					getAllowedDropPositionsCallback={folderPositions}
					nodeInputTransformationCallback={clipFreshId}
					onNodeCopy={onClipCopy}
					onNodeCut={onClipCut}
					onNodePaste={onClipPaste}
					{...getTreeProps()}
				>
					{#snippet nodeTemplate(node: LTreeNode<FileNode>)}
						<span>{node.data?.icon} {node.data?.name}</span>
					{/snippet}
				</Tree>
			</div>
			<div class="field-row mt-1">
				<button onclick={pasteIntoTarget}>Paste here</button>
			</div>
		</div>
	</div>

	<div class="output mt-1">
		<p class="output-label">Clipboard activity:</p>
		<LogPanel entries={clipLog} empty="Copy or cut in the source, then paste into the target." />
	</div>
</div>

<!-- TE03 · Editor API -->
<div class="card">
	<h2>TE03 · Editor API</h2>
	<p class="description">
		The mutation and clipboard methods used on this page &mdash; on the component
		(<code>bind:this</code>) and on every callback's <code>ctx.controller</code>.
	</p>

	<table class="reference-table">
		<thead>
			<tr><th>Method</th><th>Description</th></tr>
		</thead>
		<tbody>
			<tr><td><code>addNode(parentPath, data, pathSegment?)</code></td><td>Add a node under a parent (<code>''</code> = root). Returns <code>{`{ success, node, error? }`}</code>.</td></tr>
			<tr><td><code>updateNode(path, dataUpdates)</code></td><td>Patch a node's data in place (e.g. rename).</td></tr>
			<tr><td><code>removeNode(path)</code></td><td>Remove a node and its subtree.</td></tr>
			<tr><td><code>removeNodes(paths)</code></td><td>Remove the given paths programmatically (no <code>beforeDeleteCallback</code>, no <code>onNodeDelete</code>). Returns <code>{`{ removed, failed }`}</code>.</td></tr>
			<tr><td><code>deleteNodes(paths?)</code></td><td>The user's Delete command (the Delete key, the built-in <code>'delete'</code> menu item): the selection, else the focused node &rarr; <code>beforeDeleteCallback</code> &rarr; remove &rarr; <code>onNodeDelete</code>. Returns <code>{`{ removed, blocked }`}</code>.</td></tr>
			<tr><td><code>moveNode(sourcePath, targetPath, position)</code> / <code>moveNodes(paths, targetPath, position)</code></td><td>Move one subtree / a batch. <code>position</code> is <code>'before' | 'after' | 'child'</code>.</td></tr>
			<tr><td><code>duplicateNode(node, parentPath, transform)</code> / <code>duplicateNodes(paths, targetPath, position, transform?, sourceTree?)</code></td><td>Deep-copy one subtree / a batch (also from another tree); the transform returns the copy's data, or <code>null</code> to skip a node and its subtree.</td></tr>
			<tr><td><code>addBranch(parentPath, data[])</code> / <code>replaceBranch(parentPath, data[])</code> / <code>removeBranch(path, {`{ shouldKeepParent? }`})</code></td><td>Batch-insert, replace or remove a parent's children.</td></tr>
			<tr><td><code>copyNodes(paths?)</code> / <code>cutNodes(paths?)</code></td><td>Snapshot onto the shared cross-tree clipboard (default: the selection, else the focused node). A cut dims its nodes until pasted.</td></tr>
			<tr><td><code>pasteNodes(targetPath, transform?, position?)</code></td><td>Insert the clipboard; returns a <code>PasteResult</code> (<code>{`{ success, count, skipped }`}</code>). A cut pasted into another tree removes the source nodes.</td></tr>
			<tr><td><code>cancelCut()</code> / <code>hasClipboardContent()</code> / <code>getClipboardOperation()</code></td><td>Drop a pending cut (also <kbd>Esc</kbd>); query the clipboard.</td></tr>
			<tr><td><code>getNodeByPath(path)</code> / <code>getChildren(parentPath)</code> / <code>getSiblings(path)</code></td><td>Read the structure (Move up / down uses <code>getSiblings</code>).</td></tr>
			<tr><td><code>nodes</code> / <code>focusedNode</code> / <code>selectedPaths</code> / <code>expandedPaths</code></td><td>Current data (mutations included), focus, selection and expanded set &mdash; bindable; assign to replace.</td></tr>
		</tbody>
	</table>

	<table class="reference-table mt-1">
		<thead>
			<tr><th>Prop / helper</th><th>Description</th></tr>
		</thead>
		<tbody>
			<tr><td><code>nodeOutputTransformationCallback(ctx) =&gt; data</code></td><td>A node <strong>leaving</strong> the tree (copy, cut, copy-drag): clean or redact <code>ctx.data</code> before it reaches the shared clipboard.</td></tr>
			<tr><td><code>nodeInputTransformationCallback(ctx) =&gt; data | null</code></td><td>A copy <strong>landing</strong> (paste, copy-drop): fresh ids, values, names; <code>null</code> skips the node and its subtree.</td></tr>
			<tr><td><code>beforePasteCallback(ctx) =&gt; {`{ targetPath?, position? }`} | false</code></td><td>Batch policy: redirect or block a paste. Its entries are read-only.</td></tr>
			<tr><td><code>beforeDeleteCallback(ctx) =&gt; string[] | false</code></td><td>Narrow (return the paths to delete) or block the Delete command.</td></tr>
			<tr><td><code>beforeKeydownCallback(ctx) =&gt; false | void</code></td><td>Runs before the built-in keys; <code>false</code> takes the key (here: <kbd>F2</kbd> = rename).</td></tr>
			<tr><td><code>isKeyboardShortcutsEnabled</code></td><td>The built-in <kbd>Ctrl/Cmd+C / X / V</kbd>, <kbd>Delete</kbd> and <kbd>Esc</kbd> (default <code>true</code>).</td></tr>
			<tr><td><code>uniqueName(base, taken, suffix?)</code></td><td>Exported helper: a collision-free <code>"Name Copy N"</code>.</td></tr>
		</tbody>
	</table>

	<div class="note">
		<p class="note-title">orderMember + move positions</p>
		<p>
			Set <code>orderMember="sortOrder"</code> so a before / after move keeps its place: the tree
			writes order values between the neighbours. Without it (and with sorting on) the siblings
			just re-sort.
		</p>
	</div>

	<div class="code-block" data-language="svelte">
		<pre>{`<script lang="ts">
  import { Tree, uniqueName, createMenuDivider } from '@keenmate/svelte-treeview';

  let tree: Tree<MyNode>;
  let nodes = $state.raw<MyNode[]>(data);          // bind:nodes = the current rows
  let focused = $state<LTreeNode<MyNode> | null>(null);
  let nextId = 1000;

  // Add a child under the focused node (or at root)
  function addChild() {
    tree.addNode(focused?.path ?? '', { id: nextId++, path: '', name: 'New Node', sortOrder: 100 });
  }

  // Move among siblings
  function moveUp(path: string) {
    const siblings = tree.getSiblings(path);
    const i = siblings.findIndex((s) => s.path === path);
    if (i > 0) tree.moveNode(path, siblings[i - 1].path, 'before');
  }

  // A copy landing: a fresh id + "Name Copy N" where the name is taken
  function freshCopy({ data, ...ctx }) {
    const landing = ctx.position === 'child' && ctx.target?.node
      ? Object.values(ctx.target.node.children)
      : (ctx.target?.siblings ?? []);
    const taken = landing.map((s) => s.data?.name ?? '');
    return { ...data, id: nextId++, name: ctx.isRoot ? uniqueName(data.name, taken) : data.name };
  }

  // Right-click menu: own items + the built-in clipboard / delete actions
  const menu = ({ node }) => [
    { id: 'rename', icon: '✏️', text: 'Rename…', onClick: () => rename(node.path) },
    createMenuDivider(),
    'copy', 'cut', 'paste',
    createMenuDivider(),
    'delete'
  ];
<\/script>

<Tree
  bind:this={tree}
  bind:nodes
  bind:focusedNode={focused}
  displayValueMember="name"
  orderMember="sortOrder"
  selectionMode="multiple"
  dragDropMode="both"
  nodeOutputTransformationCallback={({ data }) => ({ ...data, secret: undefined })}
  nodeInputTransformationCallback={freshCopy}
  beforeDeleteCallback={({ nodes }) => nodes.filter((n) => !Object.keys(n.children).length).map((n) => n.path)}
  getContextMenuItemsCallback={menu}
/>`}</pre>
	</div>
</div>

<!-- TE04 · Business Scenarios -->
<div class="card">
	<h2>TE04 · Business Scenarios</h2>
	<p class="description">
		Five ways to persist a tree to a (mock) database. Drag from the shared source tree into the
		scenario's target tree &mdash; a node from the other tree arrives as a <strong>copy</strong>
		(<code>beforeDropCallback</code> forces it), which the library places itself; drags inside
		the target are moves. Every DB call waits 50&ndash;450 ms.
	</p>

	<div class="field-row" role="tablist">
		{#each scenarios as sc (sc.key)}
			<button
				role="tab"
				aria-selected={activeTab === sc.key}
				class={activeTab === sc.key ? '' : 'secondary'}
				data-testid="sc-tab-{sc.key}"
				onclick={() => (activeTab = sc.key)}>Scenario {sc.key}</button
			>
		{/each}
	</div>

	<div class="demo-area mt-1">
		<h3>{SCENARIOS[activeTab].title}</h3>
		<p>{SCENARIOS[activeTab].description}</p>
		<p>Key feature: <code>{SCENARIOS[activeTab].keyFeature}</code></p>
	</div>

	<div class="grid mt-1" style="--grid-min: 280px">
		<div>
			<div class="demo-label">Source (drag from here)</div>
			<div class="tree-container" data-testid="sc-source">
				<Tree
					treeId="te-sc-source"
					nodes={scenarioSourceData}
					displayValueMember="name"
					orderMember="sortOrder"
					expandLevel={2}
					dragDropMode="cross"
					beforeDropCallback={rejectDrop}
					{...getTreeProps()}
				>
					{#snippet nodeTemplate(node: LTreeNode<ScenarioNode>)}
						<span><small class="te-id">[{node.data?.id}]</small> {node.data?.icon} {node.data?.name}</span>
					{/snippet}
				</Tree>
			</div>
		</div>

		<div>
			<div class="demo-label">
				Target &mdash; Scenario {activeTab}
				{#if activeTab === 'E' && active.unsaved > 0}
					<span class="pill pill--warn" data-testid="sc-unsaved">{active.unsaved} unsaved</span>
				{/if}
			</div>
			{#each scenarios as sc (sc.key)}
				<div class="tree-container" hidden={activeTab !== sc.key} data-testid="sc-target-{sc.key}">
					<Tree
						bind:this={sc.tree}
						bind:nodes={sc.nodes}
						bind:expandedPaths={sc.expanded}
						bind:focusedNode={sc.focused}
						treeId="te-sc-{sc.key}"
						displayValueMember="name"
						orderMember="sortOrder"
						expandLevel={2}
						clickBehavior="select"
						dragDropMode="both"
						isLoading={sc.isLoading}
						isEmptyDropPlaceholderShown={sc.key === 'D' || sc.key === 'E'}
						getAllowedDropPositionsCallback={folderPositions}
						beforeDropCallback={copyFromOtherTree(`te-sc-${sc.key}`)}
						nodeInputTransformationCallback={scenarioTransform(sc)}
						onNodeDrop={(ctx) => onScenarioDrop(sc, ctx)}
						{...getTreeProps()}
					>
						{#snippet nodeTemplate(node: LTreeNode<ScenarioNode>)}
							<span><small class="te-id">[{node.data?.id}]</small> {node.data?.icon} {node.data?.name}</span>
						{/snippet}
						{#snippet dropPlaceholder()}
							<div class="te-empty">
								<p class="te-empty__icon">📥</p>
								<p>{sc.key === 'E' ? 'Build the structure here, then "Save All"' : 'Drag items here or click "Add root node"'}</p>
							</div>
						{/snippet}
					</Tree>
				</div>
			{/each}
		</div>
	</div>

	<div class="field-row mt-1">
		{#if activeTab === 'A'}
			<button onclick={() => reloadA(active)}>Reload from DB</button>
			<button class="secondary" onclick={() => active.reset()}>Reset</button>
		{:else if activeTab === 'B'}
			<button class="secondary" onclick={() => active.reset()}>Reset</button>
			<span class="muted">The library places every drop; only the change is saved.</span>
		{:else if activeTab === 'C'}
			<button onclick={() => scenarioAdd(active, folderOf(active.focused), `New Item ${active.nextId}`, '📄')}>Add child</button>
			<button class="secondary" onclick={() => scenarioRename(active)}>Rename&hellip;</button>
			<button class="btn-danger" onclick={() => scenarioDelete(active)}>Delete</button>
			<button class="secondary" onclick={() => active.reset()}>Reset</button>
		{:else if activeTab === 'D'}
			<button onclick={() => scenarioAdd(active, '', `Root ${active.nextId}`, '📁')}>Add root node</button>
			<button class="secondary" onclick={() => active.reset()}>Clear all</button>
		{:else}
			<button onclick={() => scenarioAdd(active, '', `Item ${active.nextId}`, '📄')}>Add node</button>
			<button onclick={() => saveAllE(active)} disabled={active.unsaved === 0}>Save all ({active.unsaved} unsaved)</button>
			<button class="secondary" onclick={() => active.reset()}>Clear all</button>
		{/if}
	</div>

	<div class="output mt-1">
		<p class="output-label">Activity log &mdash; Scenario {activeTab}:</p>
		<LogPanel entries={active.log} empty="No activity yet. Drag from the source or use the buttons." />
	</div>

	<details class="mt-1">
		<summary>Mock database ({active.db.length} records)</summary>
		<div class="output">
			<pre data-testid="sc-db">{JSON.stringify(active.db, null, 2)}</pre>
		</div>
	</details>

	<h3 class="mt-1">Code &mdash; Scenario {activeTab}</h3>
	{#if activeTab === 'A'}
		<div class="code-block" data-language="ts">
			<pre>{`// Scenario A: save, then reload the whole tree — keeping the expanded state
async function onNodeDrop() {
  const saved = new Set(expandedPaths);           // bind:expandedPaths
  await saveToDatabase(nodes);                    // bind:nodes = the current rows
  nodes = await loadFromDatabase();               // full redraw
  await tick();
  expandedPaths = saved;                          // restore
}`}</pre>
		</div>
	{:else if activeTab === 'B'}
		<div class="code-block" data-language="ts">
			<pre>{`// Scenario B: the library placed the drop — save just that
const beforeDropCallback = ({ dragged }) =>                // from another tree → copy
  dragged[0]?.node?.treeId === 'my-tree' ? undefined : { operation: 'copy' };

const nodeInputTransformationCallback = ({ data }) => ({ ...data, id: nextId++ });

async function onNodeDrop({ dropped, operation }) {
  await saveToDatabase(dropped.map((ref) => ref.node.data));   // no reload
}`}</pre>
		</div>
	{:else if activeTab === 'C'}
		<div class="code-block" data-language="ts">
			<pre>{`// Scenario C: each operation saved on its own
const result = tree.addNode(parentPath, newData);
if (result.success) await insertRow(result.node.data);

if (tree.updateNode(path, { name }).success) await updateRow(id, { name });

if (tree.removeNode(path).success) await deleteRow(id);

// A drop copies only the dragged node: null skips its children
const nodeInputTransformationCallback = ({ data, isRoot }) =>
  isRoot ? { ...data, id: nextId++ } : null;`}</pre>
		</div>
	{:else if activeTab === 'D'}
		<div class="code-block" data-language="svelte">
			<pre>{`<!-- Scenario D: start empty, save each node as it lands -->
<Tree
  bind:nodes
  isEmptyDropPlaceholderShown
  treeId="my-tree"
  beforeDropCallback={({ dragged }) => dragged[0]?.node?.treeId === 'my-tree' ? undefined : { operation: 'copy' }}
  nodeInputTransformationCallback={({ data, isRoot }) => isRoot ? { ...data, id: nextId++ } : null}
  onNodeDrop={({ dropped }) => insertRows(dropped.map((ref) => ref.node.data))}
>
  {#snippet dropPlaceholder()}
    <div>Drag items here or click "Add root node"</div>
  {/snippet}
</Tree>`}</pre>
		</div>
	{:else}
		<div class="code-block" data-language="ts">
			<pre>{`// Scenario E: build without saving, then one batch
function onNodeDrop({ dropped }) {
  unsaved += dropped.length;                      // nothing saved yet
}

async function saveAll() {
  await saveBatchToDatabase($state.snapshot(nodes));   // bind:nodes = the current rows
  unsaved = 0;
}`}</pre>
		</div>
	{/if}
</div>

<style>
	/* TE01 node row: name + muted type + (copy-redacted) secret token. */
	.te-node__type {
		margin-left: 0.35rem;
		font-size: 0.7rem;
		color: var(--kmwc-text-color-3);
	}

	.te-node__secret {
		margin-left: 0.35rem;
		padding: 0 0.3rem;
		border-radius: var(--kmwc-radius-sm);
		font-family: var(--kmwc-mono-font-family);
		font-size: 0.65rem;
		color: var(--kmwc-warning-color);
		background: color-mix(in srgb, var(--kmwc-warning-color) 14%, transparent);
	}

	/* TE04 rows: the DB id in front of the label. */
	.te-id {
		color: var(--kmwc-text-color-3);
		font-family: var(--kmwc-mono-font-family);
	}

	.te-json {
		max-height: 320px;
		overflow: auto;
	}

	/* TE04 — the empty-tree drop placeholder of scenarios D + E. */
	.te-empty {
		padding: 2rem;
		text-align: center;
		color: var(--kmwc-accent-color);
	}

	.te-empty__icon {
		margin: 0;
		font-size: 2rem;
	}

	summary {
		cursor: pointer;
		font-weight: 500;
	}
</style>
