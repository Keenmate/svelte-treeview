<script lang="ts">
	import Tree from '$lib/components/Tree.svelte';
	import type { LTreeNode, InsertArrayResult } from '$lib/ltree/types.js';
	import { createMenuDivider, type TreeMenuContext, type TreeMenuEntry } from '$lib/core/menu.js';
	import RenderModeSwitch from '../RenderModeSwitch.svelte';
	import LogPanel, { logLine, type LogEntry } from '../../LogPanel.svelte';
	import { getTreeProps } from '../render-mode.svelte.js';

	type FileItem = {
		id: number;
		path: string;
		name: string;
	};

	// ── Sample data (= web-treeview's examples-data.html) ───────────────

	const simpleTree: FileItem[] = [
		{ id: 1, path: '1', name: 'Root' },
		{ id: 2, path: '1.1', name: 'Child 1' },
		{ id: 3, path: '1.2', name: 'Child 2' },
		{ id: 4, path: '1.1.1', name: 'Grandchild' }
	];

	const slashData: FileItem[] = [
		{ id: 1, path: 'home', name: '/home' },
		{ id: 2, path: 'home/user', name: '/home/user' },
		{ id: 3, path: 'home/user/documents', name: '/home/user/documents' },
		{ id: 4, path: 'home/user/downloads', name: '/home/user/downloads' },
		{ id: 5, path: 'var', name: '/var' },
		{ id: 6, path: 'var/log', name: '/var/log' }
	];

	const colonData: FileItem[] = [
		{ id: 1, path: 'App', name: 'App' },
		{ id: 2, path: 'App::Services', name: 'App::Services' },
		{ id: 3, path: 'App::Services::Auth', name: 'App::Services::Auth' },
		{ id: 4, path: 'App::Models', name: 'App::Models' },
		{ id: 5, path: 'App::Models::User', name: 'App::Models::User' }
	];

	// DS04 — data with problems: the tree keeps the valid rows and reports the rest.
	const problematicData: FileItem[] = [
		{ id: 1, path: '1', name: 'Valid Root' },
		{ id: 2, path: '1.1', name: 'Valid Child' },
		{ id: 3, path: '2.1', name: 'Orphan (parent 2 missing)' },
		{ id: 4, path: '1.1', name: 'Duplicate Path' },
		{ id: 5, path: '', name: 'Empty Path' },
		{ id: 6, path: '1.2', name: 'Another Valid Child' }
	];

	function createOrgChart(): FileItem[] {
		return [
			{ id: 1, path: '1', name: 'Company' },
			{ id: 2, path: '1.1', name: 'Engineering' },
			{ id: 3, path: '1.1.1', name: 'Frontend' },
			{ id: 4, path: '1.1.2', name: 'Backend' },
			{ id: 5, path: '1.2', name: 'Design' },
			{ id: 6, path: '1.2.1', name: 'UX' },
			{ id: 7, path: '1.2.2', name: 'Visual' },
			{ id: 8, path: '2', name: 'Operations' },
			{ id: 9, path: '2.1', name: 'HR' },
			{ id: 10, path: '2.2', name: 'Finance' },
			{ id: 11, path: '3', name: 'Sales' },
			{ id: 12, path: '3.1', name: 'Enterprise' },
			{ id: 13, path: '3.2', name: 'SMB' }
		];
	}

	function createTasks(): FileItem[] {
		return [
			{ id: 1, path: '1', name: 'Tasks' },
			{ id: 2, path: '1.1', name: 'Buy groceries' },
			{ id: 3, path: '1.2', name: 'Clean house' },
			{ id: 4, path: '1.3', name: 'Walk the dog' },
			{ id: 5, path: '2', name: 'Done' },
			{ id: 6, path: '2.1', name: 'Submit report' }
		];
	}

	type Category = { categoryId: number; categoryPath: string; label: string };
	const categories: Category[] = [
		{ categoryId: 1, categoryPath: '1', label: 'Electronics' },
		{ categoryId: 2, categoryPath: '1.1', label: 'Phones' },
		{ categoryId: 3, categoryPath: '1.2', label: 'Laptops' },
		{ categoryId: 4, categoryPath: '2', label: 'Clothing' },
		{ categoryId: 5, categoryPath: '2.1', label: 'Men' },
		{ categoryId: 6, categoryPath: '2.2', label: 'Women' }
	];

	// ── DS02 — display-value fallback ─────────────────────────────────
	// A tree with no displayValueMember / getDisplayValueCallback falls back to this text
	// for every node label (also what the touch-drag ghost shows).
	let displayValueFallbackText = $state('(no name)');

	// ── DS04 — insert result ──────────────────────────────────────────
	let insertResult = $state<InsertArrayResult<FileItem> | null>(null);

	// ── DS05 — branch operations (buttons) ────────────────────────────
	let branchTree: Tree<FileItem>;
	let branchData = $state.raw<FileItem[]>(createOrgChart());
	let nextBranchId = 200;
	let branchOutput = $state('Run a branch operation');

	// Results carry the live parent node — log its path only.
	const json = (res: object & { parentNode?: LTreeNode<FileItem> | null }) =>
		JSON.stringify('parentNode' in res ? { ...res, parentNode: res.parentNode?.path } : res);

	function insertTeam() {
		const base = `1.1.${nextBranchId}`;
		const res = branchTree.addBranch('1.1', [
			{ id: nextBranchId++, path: base, name: 'New Team' },
			{ id: nextBranchId++, path: `${base}.1`, name: 'Member A' },
			{ id: nextBranchId++, path: `${base}.2`, name: 'Member B' }
		]);
		branchTree.expandNodes('1.1');
		branchOutput = `addBranch('1.1', 3 nodes) → ${json(res)}`;
	}

	function replaceEngineering() {
		const res = branchTree.replaceBranch('1.1', [
			{ id: nextBranchId++, path: '1.1.1', name: 'Platform' },
			{ id: nextBranchId++, path: '1.1.2', name: 'Infrastructure' },
			{ id: nextBranchId++, path: '1.1.3', name: 'Mobile' }
		]);
		branchTree.expandNodes('1.1');
		branchOutput = `replaceBranch('1.1', 3 nodes) → ${json(res)}`;
	}

	function clearDesign() {
		const res = branchTree.removeBranch('1.2', { shouldKeepParent: true });
		branchOutput = `removeBranch('1.2', { shouldKeepParent: true }) → ${json(res)}`;
	}

	function deleteSales() {
		const res = branchTree.removeBranch('3');
		branchOutput = `removeBranch('3') → ${json(res)}`;
	}

	function resetBranch() {
		nextBranchId = 200;
		branchData = createOrgChart();
		branchOutput = 'Reset to initial org chart';
	}

	// ── DS06 — server-driven move ─────────────────────────────────────
	// Cut a branch from the context menu, paste it on another node: a simulated server
	// recalculates paths + ids, then removeBranch + addBranch apply its answer. The cut
	// rows are dimmed by the tree itself (cutNodes); the paste is the demo's own, so the
	// built-in Ctrl+X / Ctrl+V are off here.
	type OrgNode = {
		id: number;
		path: string;
		name: string;
		icon: string;
		sortOrder: number;
	};

	function createOrgData(): OrgNode[] {
		return [
			{ id: 1, path: '1', name: 'Company', icon: '🏢', sortOrder: 10 },
			{ id: 2, path: '1.1', name: 'Engineering', icon: '⚙️', sortOrder: 10 },
			{ id: 3, path: '1.1.1', name: 'Frontend', icon: '🎨', sortOrder: 10 },
			{ id: 4, path: '1.1.1.1', name: 'Alice', icon: '👤', sortOrder: 10 },
			{ id: 5, path: '1.1.1.2', name: 'Bob', icon: '👤', sortOrder: 20 },
			{ id: 6, path: '1.1.2', name: 'Backend', icon: '🔧', sortOrder: 20 },
			{ id: 7, path: '1.1.2.1', name: 'Charlie', icon: '👤', sortOrder: 10 },
			{ id: 8, path: '1.1.2.2', name: 'Dave', icon: '👤', sortOrder: 20 },
			{ id: 9, path: '1.2', name: 'Design', icon: '🎯', sortOrder: 20 },
			{ id: 10, path: '1.2.1', name: 'UX', icon: '✏️', sortOrder: 10 },
			{ id: 11, path: '1.2.1.1', name: 'Diana', icon: '👤', sortOrder: 10 },
			{ id: 12, path: '1.2.1.2', name: 'Frank', icon: '👤', sortOrder: 20 },
			{ id: 13, path: '1.2.2', name: 'Visual', icon: '🖼️', sortOrder: 20 },
			{ id: 14, path: '1.2.2.1', name: 'Grace', icon: '👤', sortOrder: 10 },
			{ id: 15, path: '2', name: 'Operations', icon: '📋', sortOrder: 20 },
			{ id: 16, path: '2.1', name: 'HR', icon: '🤝', sortOrder: 10 },
			{ id: 17, path: '2.1.1', name: 'Recruiting', icon: '📣', sortOrder: 10 },
			{ id: 18, path: '2.1.1.1', name: 'Hank', icon: '👤', sortOrder: 10 },
			{ id: 19, path: '2.1.2', name: 'Culture', icon: '🎭', sortOrder: 20 },
			{ id: 20, path: '2.2', name: 'Finance', icon: '💰', sortOrder: 20 },
			{ id: 21, path: '2.2.1', name: 'Accounting', icon: '📊', sortOrder: 10 },
			{ id: 22, path: '2.2.2', name: 'Payroll', icon: '💳', sortOrder: 20 },
			{ id: 23, path: '3', name: 'Sales', icon: '📈', sortOrder: 30 },
			{ id: 24, path: '3.1', name: 'Enterprise', icon: '🏛️', sortOrder: 10 },
			{ id: 25, path: '3.1.1', name: 'EMEA', icon: '🌍', sortOrder: 10 },
			{ id: 26, path: '3.1.2', name: 'APAC', icon: '🌏', sortOrder: 20 },
			{ id: 27, path: '3.1.3', name: 'Americas', icon: '🌎', sortOrder: 30 },
			{ id: 28, path: '3.2', name: 'SMB', icon: '🏪', sortOrder: 20 },
			{ id: 29, path: '3.2.1', name: 'Inbound', icon: '📥', sortOrder: 10 },
			{ id: 30, path: '3.2.2', name: 'Outbound', icon: '📤', sortOrder: 20 }
		];
	}

	let orgTree: Tree<OrgNode>;
	let orgData = $state.raw<OrgNode[]>(createOrgData());
	let activityLog = $state<LogEntry[]>([]);
	let nextOrgId = 200;
	let serverDelay = $state(1500);
	let isProcessing = $state(false);
	let processingMessage = $state('');

	// The branch waiting on the clipboard: its data is the server request.
	type PendingCut = { sourcePath: string; sourceName: string; nodes: OrgNode[] };
	let pendingCut = $state<PendingCut | null>(null);

	// Timeline lines (time · operation · detail) for the kit's log panel; newest at the bottom.
	function addLog(name: string, detail: string, variant?: 'info' | 'success' | 'warning' | 'danger') {
		activityLog = [...activityLog.slice(-49), logLine(name, detail, variant)];
	}

	function resetOrg() {
		orgTree.cancelCut();
		nextOrgId = 200;
		orgData = createOrgData();
		pendingCut = null;
		isProcessing = false;
		activityLog = [];
	}

	function collectBranchData(node: LTreeNode<OrgNode>): OrgNode[] {
		const result: OrgNode[] = [];
		const walk = (n: LTreeNode<OrgNode>) => {
			if (n.data) result.push({ ...n.data });
			for (const child of Object.values(n.children)) walk(child);
		};
		walk(node);
		return result;
	}

	// Simulated server: new ids + the branch re-rooted under the target.
	function simulateServerMoveBranch(sourceNodes: OrgNode[], targetParentPath: string): Promise<OrgNode[]> {
		return new Promise((resolve) => {
			setTimeout(() => {
				const oldRootPath = sourceNodes[0].path;
				const newRootPath = `${targetParentPath}.${nextOrgId++}`;
				resolve(sourceNodes.map((n) => ({
					...n,
					id: nextOrgId++,
					path: newRootPath + n.path.substring(oldRootPath.length)
				})));
			}, serverDelay);
		});
	}

	function cutBranch(node: LTreeNode<OrgNode>) {
		const nodes = collectBranchData(node);
		orgTree.cutNodes([node.path]);
		pendingCut = { sourcePath: node.path, sourceName: node.data?.name ?? node.path, nodes };
		addLog('cut', `"${node.data?.name}" (${nodes.length} node${nodes.length > 1 ? 's' : ''})`);
	}

	function cancelPendingCut() {
		orgTree.cancelCut();
		pendingCut = null;
		addLog('cut', 'Cut cancelled');
	}

	async function pasteBranch(target: LTreeNode<OrgNode>) {
		if (!pendingCut) return;
		const { sourcePath, sourceName, nodes } = pendingCut;
		const targetName = target.data?.name ?? target.path;

		orgTree.cancelCut();
		pendingCut = null;
		isProcessing = true;
		processingMessage = `Moving "${sourceName}" under "${targetName}"...`;
		addLog('server', `Sending move request: "${sourceName}" → "${targetName}" (${nodes.length} nodes)`, 'info');
		const startTime = performance.now();

		try {
			// 1. The server recalculates paths + ids.
			const serverResult = await simulateServerMoveBranch(nodes, target.path);
			const serverTime = (performance.now() - startTime).toFixed(0);
			processingMessage = `Server responded (${serverTime}ms). Applying changes...`;

			// 2. Delete the old branch.
			const removed = orgTree.removeBranch(sourcePath);
			if (!removed.success) {
				addLog('removeBranch', `Failed to remove source: ${removed.error}`, 'danger');
				return;
			}

			// 3. Insert the recalculated branch under the target and show it.
			const added = orgTree.addBranch(target.path, serverResult);
			orgTree.expandNodes(target.path);

			const totalTime = (performance.now() - startTime).toFixed(0);
			addLog(
				'move',
				`"${sourceName}" under "${targetName}": removed ${removed.count}, added ${added.count}. ` +
					`Server ${serverTime}ms, total ${totalTime}ms`,
				'success'
			);
		} catch (err) {
			addLog('server', `Server error: ${err}`, 'danger');
		} finally {
			isProcessing = false;
			processingMessage = '';
		}
	}

	function getOrgMenu({ node }: TreeMenuContext<OrgNode>): TreeMenuEntry<OrgNode>[] {
		const items: TreeMenuEntry<OrgNode>[] = [
			{ icon: '✂️', text: 'Cut branch', isDisabled: isProcessing, onClick: () => cutBranch(node) }
		];

		if (pendingCut) {
			const { sourcePath, sourceName } = pendingCut;
			const isInsideCut = node.path === sourcePath || node.path.startsWith(sourcePath + '.');
			items.push(
				{
					icon: '📌',
					text: `Paste "${sourceName}" here`,
					isDisabled: isInsideCut || isProcessing,
					onClick: () => pasteBranch(node)
				},
				{ icon: '❌', text: 'Cancel cut', onClick: cancelPendingCut }
			);
		}

		items.push(
			createMenuDivider('Branch ops'),
			{
				icon: '➕',
				text: 'Insert branch (6 nodes)',
				isDisabled: isProcessing,
				onClick: () => {
					const base = `${node.path}.${nextOrgId}`;
					const res = orgTree.addBranch(node.path, [
						{ id: nextOrgId++, path: base, name: 'New Team', icon: '📁', sortOrder: 50 },
						{ id: nextOrgId++, path: `${base}.1`, name: 'Member A', icon: '👤', sortOrder: 10 },
						{ id: nextOrgId++, path: `${base}.2`, name: 'Member B', icon: '👤', sortOrder: 20 },
						{ id: nextOrgId++, path: `${base}.3`, name: 'Sub-group', icon: '📂', sortOrder: 30 },
						{ id: nextOrgId++, path: `${base}.3.1`, name: 'Member C', icon: '👤', sortOrder: 10 },
						{ id: nextOrgId++, path: `${base}.3.2`, name: 'Member D', icon: '👤', sortOrder: 20 }
					]);
					orgTree.expandNodes(node.path);
					addLog('addBranch', `Added ${res.count} nodes under "${node.data?.name}"`);
				}
			},
			{
				icon: '🗑️',
				text: 'Delete branch',
				isDanger: true,
				isDisabled: isProcessing,
				onClick: () => {
					const res = orgTree.removeBranch(node.path);
					addLog('removeBranch', `Removed "${node.data?.name}" (${res.count} nodes)`);
				}
			}
		);

		if (node.hasChildren) {
			items.push({
				icon: '🧹',
				text: 'Clear children only',
				isDisabled: isProcessing,
				onClick: () => {
					const res = orgTree.removeBranch(node.path, { shouldKeepParent: true });
					addLog('removeBranch', `Cleared ${res.count} children from "${node.data?.name}"`);
				}
			});
		}

		return items;
	}

	// ── DS07 — single-node mutations ──────────────────────────────────
	// `nodes` is bindable: the tree writes its data back after every mutation, so the
	// "Current data" dump below reads the tree, not a copy kept by hand.
	let taskTree: Tree<FileItem>;
	let taskData = $state.raw<FileItem[]>(createTasks());
	let nextTaskId = 7;

	function addTask() {
		taskTree.addNode('1', { id: nextTaskId, path: `1.${nextTaskId}`, name: `New Task ${nextTaskId}` });
		nextTaskId++;
	}

	function removeLastTask() {
		const children = taskData.filter((d) => d.path.split('.').length === 2 && d.path.startsWith('1.'));
		const last = children[children.length - 1];
		if (last) taskTree.removeNode(last.path);
	}

	function renameRoot() {
		taskTree.updateNode('1', { name: `Tasks (renamed ${new Date().toLocaleTimeString()})` });
	}

	function resetTasks() {
		nextTaskId = 7;
		taskData = createTasks();
	}

	// ── DS08 — save / restore expanded state ──────────────────────────
	let expandTree: Tree<FileItem>;
	const expandData = createOrgChart();
	let expandedPaths = $state(new Set<string>());
	let savedExpandedPaths = $state<string[] | null>(null);
	let expandOutput = $state('No state saved yet');

	function saveExpanded() {
		savedExpandedPaths = [...expandedPaths];
		expandOutput =
			`Saved ${savedExpandedPaths.length} expanded path(s):\n` +
			savedExpandedPaths.map((p) => `  - "${p}"`).join('\n');
	}

	function restoreExpanded() {
		if (savedExpandedPaths) expandedPaths = new Set(savedExpandedPaths);
		else expandOutput = 'No state saved yet — click "Save" first';
	}
</script>

<svelte:head>
	<title>Data Structures - Svelte Treeview</title>
</svelte:head>

<header class="example-header">
	<a href="/" class="back-link">&larr; Back to Examples</a>
	<h1>Data Structures</h1>
	<p class="subtitle">Path-based hierarchy, display-value fallback, custom separators, insert validation, branch &amp; node operations, and member mapping</p>
	<RenderModeSwitch />
</header>

<!-- DS01 · Path-Based Data Structure -->
<div class="card">
	<h2>DS01 · Path-Based Data Structure</h2>
	<p class="description">
		The tree builds its hierarchy from <strong>materialized path strings</strong>. Each item carries a
		unique path that encodes its position: <code>'1'</code> is a root, <code>'1.1'</code> a child of
		<code>'1'</code>, <code>'1.1.2'</code> a grandchild. <code>pathMember</code> tells the tree which
		property holds the path.
	</p>

	<div class="grid-2">
		<div>
			<div class="code-block" data-language="svelte">
				<pre>{`${"<"}script>
  // Each item's path encodes its position
  const data = [
    { id: 1, path: '1',     name: 'Root' },
    { id: 2, path: '1.1',   name: 'Child 1' },
    { id: 3, path: '1.2',   name: 'Child 2' },
    { id: 4, path: '1.1.1', name: 'Grandchild' }
  ];
${"<"}/script>

<Tree
  nodes={data}
  idMember="id"
  pathMember="path"
  displayValueMember="name"
/>`}</pre>
			</div>
		</div>
		<div>
			<div class="tree-container tree-container-sm">
				<Tree
					nodes={simpleTree}
					idMember="id"
					pathMember="path"
					displayValueMember="name"
					expandLevel={3}
					{...getTreeProps()}
				/>
			</div>
		</div>
	</div>

	<div class="note">
		<p class="note-title">How paths work</p>
		<ul>
			<li><strong>Path "1"</strong> &mdash; a root node</li>
			<li><strong>Path "1.1"</strong> &mdash; a child of "1"</li>
			<li><strong>Path "1.1.1"</strong> &mdash; a child of "1.1" (grandchild of "1")</li>
			<li>The separator (default <code>.</code>) splits a path into segments; the number of segments is the node's level.</li>
		</ul>
	</div>
</div>

<!-- DS02 · Display Value Fallback -->
<div class="card">
	<h2>DS02 · Display Value Fallback</h2>
	<p class="description">
		A node's label resolves in order: <code>displayValueMember</code> &rarr;
		<code>getDisplayValueCallback</code> &rarr; the <code>labels.noDisplayValue</code> label. When a
		tree configures neither a member nor a callback (or a node has no data for that member), the
		<strong><code>labels.noDisplayValue</code></strong> text is shown instead &mdash; also what the
		touch-drag ghost displays. Default is <code>"[N/A]"</code>; set it to <code>""</code> to render nothing.
	</p>

	<div class="controls">
		<label for="ds02-fallback">Fallback text:</label>
		<input id="ds02-fallback" class="w-lg" type="text" bind:value={displayValueFallbackText} placeholder="[N/A]" />
		<span class="muted">Type here &mdash; the right-hand tree updates live.</span>
	</div>

	<div class="grid-2">
		<div>
			<p class="output-label">With <code>displayValueMember="name"</code></p>
			<div class="tree-container tree-container-sm">
				<Tree
					nodes={simpleTree}
					idMember="id"
					pathMember="path"
					displayValueMember="name"
					expandLevel={3}
					{...getTreeProps()}
				/>
			</div>
		</div>
		<div>
			<p class="output-label">No member &rarr; fallback</p>
			<div class="tree-container tree-container-sm">
				<Tree
					nodes={simpleTree}
					idMember="id"
					pathMember="path"
					labels={{ 'labels.noDisplayValue': displayValueFallbackText }}
					expandLevel={3}
					{...getTreeProps()}
				/>
			</div>
		</div>
	</div>

	<div class="code-block" data-language="svelte">
		<pre>{`<!-- No displayValueMember and no callback → every label uses the fallback -->
<Tree
  nodes={data}
  idMember="id"
  pathMember="path"
  labels={{ 'labels.noDisplayValue': '${displayValueFallbackText}' }}
/>`}</pre>
	</div>

	<div class="note">
		<p class="note-title">Resolution order</p>
		<ul>
			<li><strong>displayValueMember</strong> &mdash; used when set and the node has that field (wins over the callback)</li>
			<li><strong>getDisplayValueCallback</strong> &mdash; used when there is no member, or the node lacks the field</li>
			<li><strong>labels.noDisplayValue</strong> &mdash; used only when neither resolves; <code>""</code> renders nothing</li>
		</ul>
	</div>
</div>

<!-- DS03 · Custom Path Separators -->
<div class="card">
	<h2>DS03 · Custom Path Separators</h2>
	<p class="description">
		Set <code>treePathSeparator</code> to change the delimiter between path segments. Handy when your
		identifiers already contain dots, or when mirroring real file paths / namespaces.
	</p>

	<div class="grid-2">
		<div>
			<p class="output-label">Slash separator <code>"/"</code> (file paths)</p>
			<div class="tree-container tree-container-sm">
				<Tree
					nodes={slashData}
					idMember="id"
					pathMember="path"
					displayValueMember="name"
					treePathSeparator="/"
					expandLevel={3}
					{...getTreeProps()}
				/>
			</div>
			<div class="code-block" data-language="svelte">
				<pre>{`<Tree
  treePathSeparator="/"
  nodes={[
    { id: 1, path: 'home',           name: '/home' },
    { id: 2, path: 'home/user',      name: '/home/user' },
    { id: 3, path: 'home/user/docs', name: '/home/user/docs' }
  ]}
  ...
/>`}</pre>
			</div>
		</div>
		<div>
			<p class="output-label">Double-colon separator <code>"::"</code> (namespaces)</p>
			<div class="tree-container tree-container-sm">
				<Tree
					nodes={colonData}
					idMember="id"
					pathMember="path"
					displayValueMember="name"
					treePathSeparator="::"
					expandLevel={3}
					{...getTreeProps()}
				/>
			</div>
			<div class="code-block" data-language="svelte">
				<pre>{`<Tree
  treePathSeparator="::"
  nodes={[
    { id: 1, path: 'App',                 name: 'App' },
    { id: 2, path: 'App::Services',       name: 'App::Services' },
    { id: 3, path: 'App::Services::Auth', name: 'App::Services::Auth' }
  ]}
  ...
/>`}</pre>
			</div>
		</div>
	</div>
</div>

<!-- DS04 · Insert Result & Validation -->
<div class="card">
	<h2>DS04 · Insert Result &amp; Validation</h2>
	<p class="description">
		Rows the tree can't place don't break it: it inserts the valid ones and reports the rest in
		<code>insertResult</code> (a bindable prop) &mdash; <code>{`{ successful, failed, total }`}</code>,
		each failed entry with its <code>originalData</code> and an <code>error</code>. An orphan (its
		parent path is missing), a duplicate path (the first row in input order stays) and an empty path all fail.
	</p>

	<div class="grid-2">
		<div>
			<p class="output-label">Problematic data</p>
			<div class="code-block" data-language="ts">
				<pre>{`const data = [
  { id: 1, path: '1',   name: 'Valid Root' },
  { id: 2, path: '1.1', name: 'Valid Child' },
  { id: 3, path: '2.1', name: 'Orphan' },     // parent '2' missing
  { id: 4, path: '1.1', name: 'Duplicate' },  // the first '1.1' stays
  { id: 5, path: '',    name: 'Empty Path' },
  { id: 6, path: '1.2', name: 'Valid Child 2' }
];`}</pre>
			</div>
		</div>
		<div>
			<p class="output-label">Tree (valid items only)</p>
			<div class="tree-container tree-container-sm">
				<Tree
					nodes={problematicData}
					idMember="id"
					pathMember="path"
					displayValueMember="name"
					expandLevel={3}
					bind:insertResult
					{...getTreeProps()}
				/>
			</div>
		</div>
	</div>

	<div class="output">
		<p class="output-label">insertResult:</p>
		<pre data-testid="ds04-output">{insertResult
			? JSON.stringify({
					successful: insertResult.successful,
					total: insertResult.total,
					failed: insertResult.failed.map((f) => ({ name: f.originalData.name, path: f.originalData.path, error: f.error }))
				}, null, 2)
			: 'Waiting for the insert…'}</pre>
	</div>

	<div class="code-block" data-language="svelte">
		<pre>{`${"<"}script>
  let insertResult = $state(null);
${"<"}/script>

<Tree nodes={data} idMember="id" pathMember="path" bind:insertResult />

{#if insertResult?.failed.length}
  <p>{insertResult.failed.length} of {insertResult.total} rows were not inserted:</p>
  {#each insertResult.failed as f}
    <p>{f.originalData.name}: {f.error}</p>
  {/each}
{/if}`}</pre>
	</div>
</div>

<!-- DS05 · Branch Operations -->
<div class="card">
	<h2>DS05 · Branch Operations</h2>
	<p class="description">
		<code>addBranch(parentPath, data[])</code>, <code>replaceBranch(parentPath, data[])</code> and
		<code>removeBranch(path, {`{ shouldKeepParent? }`})</code> bulk-mutate a whole subtree in one
		call, each emitting a single change.
	</p>

	<div class="controls">
		<button onclick={insertTeam}>Insert branch under "Engineering"</button>
		<button onclick={replaceEngineering} class="secondary">Replace "Engineering" subtree</button>
		<button onclick={clearDesign} class="btn-outline">Clear "Design" children</button>
		<button onclick={deleteSales} class="btn-danger">Delete "Sales" branch</button>
		<button onclick={resetBranch} class="btn-outline">Reset</button>
	</div>

	<div class="tree-container">
		<Tree
			bind:this={branchTree}
			nodes={branchData}
			idMember="id"
			pathMember="path"
			displayValueMember="name"
			expandLevel={3}
			{...getTreeProps()}
		/>
	</div>

	<div class="output">
		<p class="output-label">Operation log:</p>
		<pre data-testid="ds05-output">{branchOutput}</pre>
	</div>

	<div class="code-block" data-language="ts">
		<pre>{`// addBranch(parentPath, data)  → { success, count, failed: [{ data, error }], parentNode }
//   every item is placed by its own path (whole subtrees OK); an item with a
//   missing/empty path, a duplicate path, or a path not under parentPath is in \`failed\`
// replaceBranch(parentPath, data) → the same + { removed, added }
// removeBranch(path, { shouldKeepParent? }) → { success, count }

const res = treeRef.addBranch('1.1', [
  { id: 101, path: '1.1.9',   name: 'New Team' },
  { id: 102, path: '1.1.9.1', name: 'Member A' }
]);
// removeBranch('3')          → remove "Sales" and all descendants
// removeBranch('1.2', { shouldKeepParent: true })  → clear children, keep the "Design" node`}</pre>
	</div>
</div>

<!-- DS06 · Branch Operations: Server-Driven Move -->
<div class="card">
	<h2>DS06 · Branch Operations: Server-Driven Move</h2>
	<p class="description">
		The branch calls are built for moves the <strong>server</strong> decides: snapshot a branch, send it
		off for path / id recalculation, then <code>removeBranch</code> the old one and
		<code>addBranch</code> the answer. Right-click a node &rarr; <em>Cut branch</em> (the tree dims it via
		<code>cutNodes</code>), right-click the target &rarr; <em>Paste "…" here</em>.
	</p>

	<div class="controls">
		<label for="ds06-delay">Server delay:</label>
		<input id="ds06-delay" type="range" min="200" max="5000" step="100" bind:value={serverDelay} disabled={isProcessing} />
		<output for="ds06-delay">{serverDelay}ms</output>
		{#if pendingCut}
			<span class="pill pill--warn">Cut: {pendingCut.sourceName} ({pendingCut.nodes.length} nodes)</span>
		{/if}
		<button class="btn-outline push-end" onclick={resetOrg} disabled={isProcessing}>Reset</button>
	</div>

	<div class="tree-wrapper" class:tree-processing={isProcessing}>
		<div class="tree-container tree-container-tall">
			<Tree
				bind:this={orgTree}
				nodes={orgData}
				idMember="id"
				pathMember="path"
				displayValueMember="name"
				iconMember="icon"
				orderMember="sortOrder"
				expandLevel={3}
				isKeyboardShortcutsEnabled={false}
				getContextMenuItemsCallback={getOrgMenu}
				{...getTreeProps()}
			/>
		</div>

		{#if isProcessing}
			<div class="processing-overlay">
				<div class="processing-spinner"></div>
				<p>{processingMessage}</p>
			</div>
		{/if}
	</div>

	<div class="output">
		<p class="output-label">Activity log:</p>
		<LogPanel
			entries={activityLog}
			empty="Right-click a node to start. Cut a branch, then paste it on another node."
			maxHeight="240px"
		/>
	</div>

	<div class="code-block" data-language="ts">
		<pre>{`// 1. Cut: snapshot the branch (the server request) and dim it
treeRef.cutNodes([node.path]);
const branchData = collectBranchData(node);

// 2. Paste on a target: the server recalculates paths + ids
treeRef.cancelCut();
const serverResult = await api.moveBranch(branchData, target.path);

// 3. Apply the answer (two calls, two change events)
treeRef.removeBranch(sourcePath);
treeRef.addBranch(target.path, serverResult);`}</pre>
	</div>
</div>

<!-- DS07 · Add / Remove / Update Nodes -->
<div class="card">
	<h2>DS07 · Add / Remove / Update Nodes</h2>
	<p class="description">
		Single-node mutations: <code>addNode(parentPath, data, pathSegment?)</code>,
		<code>removeNode(path)</code> and <code>updateNode(path, dataUpdates)</code>. Each patches the
		tree in place, and the tree writes its data back to <code>bind:nodes</code> &mdash; the dump below
		reads that, not a copy kept by hand.
	</p>

	<div class="controls">
		<button onclick={addTask}>Add Task</button>
		<button onclick={removeLastTask} class="btn-danger">Remove Last Task</button>
		<button onclick={renameRoot}>Rename Root</button>
		<button onclick={resetTasks} class="btn-outline">Reset</button>
	</div>

	<div class="tree-container">
		<Tree
			bind:this={taskTree}
			bind:nodes={taskData}
			idMember="id"
			pathMember="path"
			displayValueMember="name"
			expandLevel={2}
			{...getTreeProps()}
		/>
	</div>

	<div class="output">
		<p class="output-label">Current data:</p>
		<pre data-testid="ds07-output">{JSON.stringify(taskData, null, 2)}</pre>
	</div>

	<div class="code-block" data-language="ts">
		<pre>{`treeRef.addNode('1', { id: 9, path: '1.9', name: 'New Task' });
treeRef.updateNode('1', { name: 'Renamed Root' });
treeRef.removeNode('1.3');   // remove a single leaf
treeRef.removeNode('1');     // remove a node and its descendants`}</pre>
	</div>
</div>

<!-- DS08 · Save & Restore Expanded State -->
<div class="card">
	<h2>DS08 · Save &amp; Restore Expanded State</h2>
	<p class="description">
		Capture which branches are open with the bindable <code>expandedPaths</code> (a
		<code>Set</code>) and re-apply them later by assigning it &mdash; e.g. to keep a user's view across
		a data refresh.
	</p>

	<div class="controls">
		<button onclick={saveExpanded}>Save Expanded State</button>
		<button onclick={restoreExpanded}>Restore State</button>
		<button onclick={() => expandTree.collapseAll()} class="btn-outline">Collapse All</button>
	</div>

	<div class="tree-container">
		<Tree
			bind:this={expandTree}
			bind:expandedPaths
			nodes={expandData}
			idMember="id"
			pathMember="path"
			displayValueMember="name"
			expandLevel={2}
			{...getTreeProps()}
		/>
	</div>

	<div class="output">
		<p class="output-label">Saved state:</p>
		<pre data-testid="ds08-output">{expandOutput}</pre>
	</div>

	<div class="code-block" data-language="svelte">
		<pre>{`${"<"}script>
  let expandedPaths = $state(new Set());
  let saved = null;
  const save = () => (saved = [...expandedPaths]);
  const restore = () => (expandedPaths = new Set(saved));
${"<"}/script>

<Tree nodes={data} idMember="id" pathMember="path" bind:expandedPaths />`}</pre>
	</div>
</div>

<!-- DS09 · Required Props & Member Mapping -->
<div class="card">
	<h2>DS09 · Required Props &amp; Member Mapping</h2>
	<p class="description">
		Map your own data shape onto the tree by naming the properties that hold the id, path and label
		&mdash; or name your fields <code>id</code> / <code>path</code> / <code>displayValue</code> and skip
		the mapping. Everything else &mdash; parent, level, children &mdash; the tree derives from the path.
	</p>

	<table class="reference-table">
		<thead>
			<tr>
				<th>Prop</th>
				<th>Default</th>
				<th>Description</th>
			</tr>
		</thead>
		<tbody>
			<tr class="is-highlight">
				<td><code>nodes</code></td>
				<td><code>[]</code></td>
				<td>Array of node objects (bindable: the tree writes its data back after a mutation)</td>
			</tr>
			<tr>
				<td><code>idMember</code></td>
				<td><code>'id'</code></td>
				<td>Property name for the unique identifier</td>
			</tr>
			<tr>
				<td><code>pathMember</code></td>
				<td><code>'path'</code></td>
				<td>Property name for the materialized hierarchy path</td>
			</tr>
			<tr>
				<td><code>displayValueMember</code></td>
				<td><code>'displayValue'</code></td>
				<td>Property name for the node label (see DS02 for the fallback)</td>
			</tr>
			<tr>
				<td><code>treePathSeparator</code></td>
				<td><code>'.'</code></td>
				<td>Delimiter between path segments (see DS03)</td>
			</tr>
			<tr>
				<td><code>sortCallback</code></td>
				<td>&mdash;</td>
				<td>Optional custom sibling order; without it siblings sort by <code>orderMember</code>, then by label</td>
			</tr>
		</tbody>
	</table>

	<div class="grid-2">
		<div class="code-block" data-language="svelte">
			<pre>{`${"<"}script>
  // Your data can use any property names
  const data = [
    { categoryId: 1, categoryPath: '1',   label: 'Electronics' },
    { categoryId: 2, categoryPath: '1.1', label: 'Phones' }
  ];
${"<"}/script>

<Tree
  nodes={data}
  idMember="categoryId"
  pathMember="categoryPath"
  displayValueMember="label"
/>`}</pre>
		</div>
		<div class="tree-container tree-container-sm">
			<Tree
				nodes={categories}
				idMember="categoryId"
				pathMember="categoryPath"
				displayValueMember="label"
				expandLevel={1}
				{...getTreeProps()}
			/>
		</div>
	</div>
</div>

<!-- DS10 · LTreeNode Interface -->
<div class="card">
	<h2>DS10 · LTreeNode Interface</h2>
	<p class="description">
		Every callback, event and render snippet hands you the tree's node object. Your item is
		<code>node.data</code>; the rest is derived from the path and the tree's state.
	</p>

	<table class="reference-table">
		<thead>
			<tr>
				<th>Property</th>
				<th>Type</th>
				<th>Description</th>
			</tr>
		</thead>
		<tbody>
			<tr><td><code>path</code></td><td><code>string</code></td><td>The full path of the node</td></tr>
			<tr><td><code>pathSegment</code></td><td><code>string</code></td><td>The last segment of the path</td></tr>
			<tr><td><code>parentPath</code></td><td><code>string | null</code></td><td>The parent's path (null for root nodes)</td></tr>
			<tr><td><code>level</code></td><td><code>number</code></td><td>Nesting depth (1 for a root, 2 for its children, …)</td></tr>
			<tr><td><code>data</code></td><td><code>T | null</code></td><td>Your original data item</td></tr>
			<tr><td><code>children</code></td><td><code>Record&lt;string, LTreeNode&lt;T&gt;&gt;</code></td><td>Child nodes keyed by path segment (an array in web-treeview)</td></tr>
			<tr><td><code>hasChildren</code></td><td><code>boolean</code></td><td>Whether the node has (or will lazily load) children</td></tr>
			<tr><td><code>isExpanded</code></td><td><code>boolean</code></td><td>Whether its children are shown</td></tr>
			<tr><td><code>isSelected</code></td><td><code>boolean</code></td><td>In the selection (<code>selectedPaths</code>, click / Ctrl / Shift)</td></tr>
			<tr><td><code>isChecked</code></td><td><code>boolean</code></td><td>Its checkbox is ticked (<code>checkedPaths</code>)</td></tr>
		</tbody>
	</table>

	<div class="code-block" data-language="svelte">
		<pre>{`<!-- Reading node properties in the nodeTemplate snippet -->
<Tree nodes={data} idMember="id" pathMember="path">
  {#snippet nodeTemplate(node)}
    <span>
      {node.data?.name}
      <small>level {node.level} · path {node.path}</small>
      {#if node.isChecked}<strong>(checked)</strong>{/if}
    </span>
  {/snippet}
</Tree>`}</pre>
	</div>
</div>

<!-- DS11 · Best Practices -->
<div class="card">
	<h2>DS11 · Best Practices</h2>
	<p class="description">Tips for working with tree data.</p>

	<div class="note">
		<p class="note-title">Data preparation</p>
		<ul>
			<li>Give every item a unique <code>id</code> and a unique <code>path</code>; avoid empty paths (DS04 shows what fails)</li>
			<li>Input order doesn't matter &mdash; the tree places parents before children itself. If your data is already in tree order (parents first, siblings ordered), set <code>isSorted</code> to skip that sort on big data</li>
			<li>Choose a path separator that doesn't appear in your segment values (DS03)</li>
		</ul>
	</div>

	<div class="note">
		<p class="note-title">Performance</p>
		<ul>
			<li>Keep large arrays in <code>$state.raw</code> &mdash; a deep <code>$state</code> proxy makes every read slow</li>
			<li>Use <code>expandLevel</code> to limit what renders first; load deep levels lazily (<code>hasChildrenMember</code> + <code>addBranch</code>)</li>
			<li>For incremental changes use <code>addNode</code> / <code>addBranch</code> / <code>removeBranch</code> &mdash; assigning <code>nodes</code> rebuilds the whole tree</li>
			<li>Enable the search index only when needed (<code>isInternalSearchIndexEnabled</code>)</li>
		</ul>
	</div>
</div>

<style>
	/* DS06 — simulated server round-trip: the overlay dims the tree and spins while the move is in flight. */
	.tree-wrapper {
		position: relative;
	}

	.tree-processing .tree-container {
		border-color: var(--kmwc-accent-color);
	}

	.processing-overlay {
		position: absolute;
		inset: 0;
		z-index: 10;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1rem;
		padding: 1rem;
		text-align: center;
		border-radius: var(--kmwc-radius-md);
		background: color-mix(in srgb, var(--kmwc-main-bg) 70%, transparent);
		backdrop-filter: blur(2px);
	}

	.processing-overlay p {
		margin: 0;
		font-size: 0.95rem;
		font-weight: 500;
		color: var(--kmwc-text-color-1);
	}

	.processing-spinner {
		width: 40px;
		height: 40px;
		border: 3px solid color-mix(in srgb, var(--kmwc-accent-color) 25%, transparent);
		border-top-color: var(--kmwc-accent-color);
		border-radius: 50%;
		animation: spin 0.8s linear infinite;
	}

	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
</style>
