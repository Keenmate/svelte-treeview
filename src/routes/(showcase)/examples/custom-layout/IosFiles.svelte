<script lang="ts">
	// iOS Files clone on a headless <TreeProvider>: the controller owns the hierarchy, this
	// component draws every pixel (phone frame, nav, search, sort, breadcrumbs, file list,
	// detail sheet). Same behaviour as web-treeview's examples-custom-layout.html CL07.
	import TreeProvider from '$lib/components/TreeProvider.svelte';
	import type { TreeEngine } from '$lib/core/TreeEngine.svelte.js';
	import type { LTreeNode } from '$lib/ltree/types.js';
	import { notepadppData, type FileItem } from './notepadpp-data.js';

	type SortKey = 'name' | 'date' | 'size' | 'kind';
	type FileNode = LTreeNode<FileItem>;

	let currentPath = $state('Notepad++');
	let history = $state<string[]>([]);
	let sortBy = $state<SortKey>('name');
	let sortAsc = $state(true);
	let searchTerm = $state('');
	let isSortMenuOpen = $state(false);
	let detailNode = $state<FileNode | null>(null);

	const sortOptions: { key: SortKey; label: string }[] = [
		{ key: 'name', label: 'Name' },
		{ key: 'date', label: 'Date Modified' },
		{ key: 'size', label: 'Size' },
		{ key: 'kind', label: 'Kind' }
	];

	function getFileIcon(node: FileNode): string {
		if (node.data?.isDirectory) return '📁';
		const map: Record<string, string> = {
			'.xml': '📄', '.exe': '⚙️', '.dll': '🔧', '.msix': '📦',
			'.log': '📝', '.txt': '📃', '.md': '📃', '.ico': '🖼️'
		};
		return map[(node.data?.extension || '').toLowerCase()] || '📄';
	}
	function formatSize(bytes: number | undefined): string {
		if (!bytes) return '';
		if (bytes < 1024) return bytes + ' B';
		if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
		return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
	}
	function formatDate(iso: string | undefined): string {
		if (!iso) return '';
		return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
	}
	function sortNodes(nodes: FileNode[]): FileNode[] {
		return [...nodes].sort((a, b) => {
			const aDir = a.data?.isDirectory ? 0 : 1;
			const bDir = b.data?.isDirectory ? 0 : 1;
			if (aDir !== bDir) return aDir - bDir;
			let cmp = 0;
			switch (sortBy) {
				case 'name': cmp = (a.data?.name || '').localeCompare(b.data?.name || ''); break;
				case 'date': cmp = new Date(a.data?.modified || 0).getTime() - new Date(b.data?.modified || 0).getTime(); break;
				case 'size': cmp = (a.data?.size || 0) - (b.data?.size || 0); break;
				case 'kind': cmp = (a.data?.extension || '').localeCompare(b.data?.extension || ''); break;
			}
			return sortAsc ? cmp : -cmp;
		});
	}

	// The current folder's children — or, while searching, every match below it (deep search).
	function currentChildren(ctrl: TreeEngine<FileItem>): FileNode[] {
		if (!searchTerm) return sortNodes(ctrl.getChildren(currentPath));
		const q = searchTerm.toLowerCase();
		const prefix = currentPath + '/';
		return sortNodes(
			ctrl.flatNodesToRender.filter((n) => n.path.startsWith(prefix) && (n.data?.name || '').toLowerCase().includes(q))
		);
	}
	function getMeta(ctrl: TreeEngine<FileItem>, node: FileNode): string {
		if (searchTerm) {
			const relPath = node.path.slice(currentPath.length + 1);
			const parentPath = relPath.includes('/') ? relPath.slice(0, relPath.lastIndexOf('/')) : '';
			return [parentPath, formatSize(node.data?.size)].filter(Boolean).join(' · ');
		}
		if (node.data?.isDirectory) {
			const count = ctrl.getChildren(node.path).length;
			return count + ' item' + (count !== 1 ? 's' : '');
		}
		return [formatSize(node.data?.size), formatDate(node.data?.modified)].filter(Boolean).join(' · ');
	}

	function navigateTo(path: string) {
		if (path === currentPath) return;
		history = [...history, currentPath];
		currentPath = path;
		searchTerm = '';
	}
	function goBack() {
		if (history.length === 0) return;
		currentPath = history[history.length - 1];
		history = history.slice(0, -1);
		searchTerm = '';
	}
	function setSort(key: SortKey) {
		if (key === sortBy) sortAsc = !sortAsc;
		else { sortBy = key; sortAsc = true; }
		isSortMenuOpen = false;
	}
	function crumbsOf(path: string) {
		const segs = path.split('/');
		return segs.map((name, i) => ({ name, path: segs.slice(0, i + 1).join('/'), isLast: i === segs.length - 1 }));
	}
	// Keep the current folder (the last crumb) in view.
	function scrollToEnd(el: HTMLElement, _path: string) {
		el.scrollLeft = el.scrollWidth;
		return { update() { el.scrollLeft = el.scrollWidth; } };
	}
</script>

<TreeProvider nodes={notepadppData} displayValueMember="name" expandLevel={99} treePathSeparator="/">
	{#snippet children(ctrl: TreeEngine<FileItem>)}
		{@const children = currentChildren(ctrl)}
		{@const segs = currentPath.split('/')}
		<div class="ios-phone" data-testid="ios-phone">
			<div class="ios-status-bar">
				<span class="time">9:41</span>
				<div class="ios-status-icons" aria-hidden="true">
					<svg width="17" height="12" viewBox="0 0 17 12"><rect x="0" y="3" width="3" height="9" rx="0.5" /><rect x="4.5" y="2" width="3" height="10" rx="0.5" /><rect x="9" y="1" width="3" height="11" rx="0.5" /><rect x="13.5" y="0" width="3" height="12" rx="0.5" /></svg>
					<svg width="16" height="12" viewBox="0 0 16 12"><path d="M8 3.6C9.8 3.6 11.4 4.3 12.6 5.5L14 4.1C12.4 2.5 10.3 1.5 8 1.5C5.7 1.5 3.6 2.5 2 4.1L3.4 5.5C4.6 4.3 6.2 3.6 8 3.6Z" /><path d="M8 7.2C9.1 7.2 10.1 7.6 10.8 8.3L12.2 6.9C11.1 5.8 9.6 5.2 8 5.2C6.4 5.2 4.9 5.8 3.8 6.9L5.2 8.3C5.9 7.6 6.9 7.2 8 7.2Z" /><circle cx="8" cy="10.5" r="1.5" /></svg>
					<svg width="27" height="12" viewBox="0 0 27 12"><rect x="0" y="1" width="22" height="10" rx="2" stroke="currentColor" stroke-width="1" fill="none" /><rect x="23" y="3.5" width="2" height="5" rx="1" opacity="0.4" /><rect x="1.5" y="2.5" width="19" height="7" rx="1" /></svg>
				</div>
			</div>

			<div class="ios-navbar">
				<button class="ios-nav-btn" disabled={history.length === 0} onclick={goBack}>‹ Back</button>
				<span class="ios-nav-title">{segs[segs.length - 1]}</span>
				<button class="ios-nav-btn right" aria-label="Sort" onclick={() => (isSortMenuOpen = !isSortMenuOpen)}>&#8693;</button>
			</div>

			<div class="ios-search-bar">
				<div class="ios-search-field">
					<span class="ios-search-icon" aria-hidden="true">&#128269;</span>
					<input type="text" class="ios-search-input" placeholder="Search" bind:value={searchTerm} />
					<button class="ios-search-clear" class:visible={!!searchTerm} aria-label="Clear search" onclick={() => (searchTerm = '')}>&times;</button>
				</div>
			</div>

			<div class="ios-breadcrumbs" use:scrollToEnd={currentPath}>
				{#each crumbsOf(currentPath) as crumb, i (crumb.path)}
					{#if i > 0}<span class="ios-crumb-sep">›</span>{/if}
					<button class="ios-crumb" class:current={crumb.isLast} onclick={() => { if (!crumb.isLast) navigateTo(crumb.path); }}>{crumb.name}</button>
				{/each}
			</div>

			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
			<div class="ios-sort-overlay" class:open={isSortMenuOpen} onclick={() => (isSortMenuOpen = false)}></div>
			<div class="ios-sort-menu" class:open={isSortMenuOpen}>
				<div class="sort-label">Sort By</div>
				{#each sortOptions as opt (opt.key)}
					<button class="ios-sort-option" class:active={sortBy === opt.key} onclick={() => setSort(opt.key)}>
						{opt.label}
						<span class="sort-check">{sortBy === opt.key ? (sortAsc ? '↑' : '↓') : ''}</span>
					</button>
				{/each}
			</div>

			<div class="ios-file-list">
				{#each children as node (node.path)}
					<button class="ios-file-row" onclick={() => (node.data?.isDirectory ? navigateTo(node.path) : (detailNode = node))}>
						<span class="ios-file-icon">{getFileIcon(node)}</span>
						<div class="ios-file-info">
							<span class="ios-file-name">{node.data?.name}</span>
							<span class="ios-file-meta">{getMeta(ctrl, node)}</span>
						</div>
						{#if node.data?.isDirectory}<span class="ios-file-chevron">›</span>{/if}
					</button>
				{:else}
					<div class="ios-empty">
						<div class="ios-empty-icon">📂</div>
						{searchTerm ? 'No results' : 'This folder is empty'}
					</div>
				{/each}
			</div>

			<div class="ios-footer">{children.length} item{children.length !== 1 ? 's' : ''}</div>

			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
			<div class="ios-sheet-overlay" class:open={!!detailNode} onclick={() => (detailNode = null)}></div>
			{#if detailNode}
				<div class="ios-detail-sheet">
					<div class="ios-detail-handle"></div>
					<div class="ios-detail-header">
						<span class="ios-detail-header-icon">{getFileIcon(detailNode)}</span>
						<span class="ios-detail-header-name">{detailNode.data?.name}</span>
					</div>
					<div class="ios-detail-rows">
						{#each [
							['Kind', detailNode.data?.extension || 'Document'],
							['Size', formatSize(detailNode.data?.size) || '0 B'],
							['Modified', formatDate(detailNode.data?.modified)],
							['Path', detailNode.path]
						] as [label, value] (label)}
							<div class="ios-detail-row"><span class="label">{label}</span><span class="value">{value}</span></div>
						{/each}
					</div>
					<button class="ios-detail-done" onclick={() => (detailNode = null)}>Done</button>
				</div>
			{/if}
		</div>
	{/snippet}
</TreeProvider>

<style>
	/* kmwc-fixed-colors: imitation of the iOS Files app — Apple's system palette
	   (systemGroupedBackground, separator, label, systemBlue …) in its light and dark variants
	   (light-dark(), so it follows the examples theme switch). Same skin as web-treeview's CL07. */
	.ios-phone {
		--ios-bg: light-dark(#fff, #000);
		--ios-grouped-bg: light-dark(#f2f2f7, #1c1c1e);
		--ios-fill: light-dark(#e5e5ea, #2c2c2e);
		--ios-menu-bg: light-dark(#fff, #2c2c2e);
		--ios-separator: light-dark(#c6c6c8, #38383a);
		--ios-separator-soft: light-dark(#e5e5ea, #2c2c2e);
		--ios-label: light-dark(#1c1c1e, #fff);
		--ios-label-2: light-dark(#8e8e93, #98989f);
		--ios-label-3: light-dark(#c7c7cc, #48484a);
		--ios-blue: light-dark(#007aff, #0a84ff);
		--ios-blue-hover: light-dark(#0066d6, #409cff);
		--ios-ring: light-dark(#bbb, #3a3a3c);
		width: min(420px, 100%);
		margin: 0 auto;
		background: var(--ios-grouped-bg);
		border-radius: 40px;
		box-shadow: 0 0 0 2px var(--ios-ring), 0 20px 60px rgba(0, 0, 0, 0.18), 0 8px 20px rgba(0, 0, 0, 0.1);
		overflow: hidden;
		font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'SF Pro Display', 'Helvetica Neue', Helvetica, Arial, sans-serif;
		-webkit-font-smoothing: antialiased;
		display: flex;
		flex-direction: column;
		position: relative;
		user-select: none;
	}
	/* Skin buttons are sized by the skin, not by the kit's control height / button fill. */
	.ios-phone button {
		min-height: 0;
		line-height: normal;
		font-family: inherit;
		border: none;
		border-radius: 0;
		background: none;
		cursor: pointer;
	}

	.ios-status-bar {
		display: flex; justify-content: space-between; align-items: center;
		padding: 14px 28px 6px; font-size: 15px; font-weight: 600;
		letter-spacing: 0.01em; color: var(--ios-label);
	}
	.ios-status-bar .time { font-variant-numeric: tabular-nums; }
	.ios-status-icons { display: flex; gap: 5px; align-items: center; fill: currentColor; }
	.ios-status-icons svg { display: block; }

	.ios-navbar {
		display: flex; align-items: center; padding: 2px 8px 8px;
		min-height: 44px; position: sticky; top: 0; z-index: 10;
	}
	.ios-nav-btn { color: var(--ios-blue); font-size: 17px; padding: 6px 8px; min-width: 50px; text-align: left; }
	.ios-nav-btn:hover { background: none; }
	.ios-nav-btn:disabled { color: transparent; cursor: default; opacity: 1; }
	.ios-nav-btn.right { text-align: right; min-width: 40px; font-size: 20px; }
	.ios-nav-title {
		flex: 1; min-width: 0; text-align: center; font-size: 17px; font-weight: 600;
		color: var(--ios-label); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding: 0 4px;
	}

	.ios-search-bar { padding: 0 16px 10px; }
	.ios-search-field {
		display: flex; align-items: center; gap: 6px;
		background: var(--ios-fill); border-radius: 10px; padding: 0 10px; height: 36px;
	}
	.ios-search-icon { color: var(--ios-label-2); font-size: 14px; flex-shrink: 0; }
	.ios-search-input {
		flex: 1; min-width: 0; height: auto; padding: 0; border: none; background: transparent; box-shadow: none;
		font-size: 17px; font-family: inherit; color: var(--ios-label); outline: none;
	}
	.ios-search-input::placeholder { color: var(--ios-label-2); }
	.ios-search-clear { color: var(--ios-label-2); font-size: 14px; padding: 2px 4px; display: none; }
	.ios-search-clear.visible { display: block; }

	.ios-breadcrumbs {
		display: flex; align-items: center; gap: 2px; padding: 4px 16px 8px;
		overflow-x: auto; white-space: nowrap; scrollbar-width: none;
	}
	.ios-breadcrumbs::-webkit-scrollbar { display: none; }
	.ios-phone .ios-crumb { color: var(--ios-blue); font-size: 13px; padding: 3px 6px; border-radius: 4px; white-space: nowrap; flex-shrink: 0; }
	.ios-phone .ios-crumb:hover { background: color-mix(in srgb, var(--ios-blue) 8%, transparent); }
	.ios-phone .ios-crumb.current { color: var(--ios-label-2); cursor: default; }
	.ios-phone .ios-crumb.current:hover { background: none; }
	.ios-crumb-sep { color: var(--ios-label-3); font-size: 13px; font-weight: 300; }

	.ios-sort-overlay { position: absolute; inset: 0; z-index: 19; display: none; }
	.ios-sort-overlay.open { display: block; }
	.ios-sort-menu {
		position: absolute; top: 90px; right: 20px; background: var(--ios-menu-bg);
		border-radius: 14px; box-shadow: 0 8px 40px rgba(0, 0, 0, 0.18), 0 2px 8px rgba(0, 0, 0, 0.08);
		min-width: 180px; z-index: 20; overflow: hidden; display: none;
	}
	.ios-sort-menu.open { display: block; }
	.sort-label {
		font-size: 13px; font-weight: 600; color: var(--ios-label-2);
		padding: 12px 16px 4px; text-transform: uppercase; letter-spacing: 0.04em;
	}
	.ios-phone .ios-sort-option {
		display: flex; align-items: center; justify-content: space-between;
		width: 100%; border-bottom: 0.5px solid var(--ios-separator-soft); padding: 12px 16px;
		font-size: 17px; color: var(--ios-label); text-align: left;
	}
	.ios-phone .ios-sort-option:last-child { border-bottom: none; }
	.ios-phone .ios-sort-option:hover { background: var(--ios-grouped-bg); }
	.ios-sort-option.active { color: var(--ios-blue); font-weight: 500; }
	.sort-check { font-size: 16px; color: var(--ios-blue); }

	.ios-file-list { flex: none; overflow-y: auto; background: var(--ios-bg); height: 460px; min-height: 460px; }
	.ios-phone .ios-file-row {
		display: flex; align-items: center; width: 100%; min-height: 56px; padding: 0 16px;
		background: var(--ios-bg); border-bottom: 0.5px solid var(--ios-separator-soft);
		text-align: left; gap: 12px; transition: background 0.15s;
	}
	.ios-phone .ios-file-row:hover { background: var(--ios-grouped-bg); }
	.ios-phone .ios-file-row:active { background: var(--ios-fill); }
	.ios-file-icon { width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; font-size: 28px; flex-shrink: 0; }
	.ios-file-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
	.ios-file-name { font-size: 17px; color: var(--ios-label); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.ios-file-meta { font-size: 13px; color: var(--ios-label-2); }
	.ios-file-chevron { color: var(--ios-label-3); font-size: 20px; font-weight: 300; flex-shrink: 0; }
	.ios-empty {
		display: flex; flex-direction: column; align-items: center; justify-content: center;
		padding: 60px 20px; color: var(--ios-label-2); font-size: 17px;
	}
	.ios-empty-icon { font-size: 48px; margin-bottom: 12px; opacity: 0.5; }

	.ios-footer {
		padding: 10px 16px 20px; text-align: center; font-size: 13px;
		color: var(--ios-label-2); border-top: 0.5px solid var(--ios-separator);
	}

	.ios-sheet-overlay {
		position: absolute; inset: 0; background: rgba(0, 0, 0, 0.3);
		z-index: 100; border-radius: 40px; display: none; animation: ios-fade-in 0.25s ease;
	}
	.ios-sheet-overlay.open { display: block; }
	.ios-detail-sheet {
		position: absolute; bottom: 0; left: 0; right: 0; max-height: 55%;
		background: var(--ios-grouped-bg); border-radius: 14px 14px 0 0; z-index: 101;
		display: flex; flex-direction: column; overflow: hidden;
		animation: ios-slide-up 0.3s cubic-bezier(0.2, 0.8, 0.3, 1);
	}
	.ios-detail-handle { width: 36px; height: 5px; background: var(--ios-label-3); border-radius: 3px; margin: 8px auto 0; flex-shrink: 0; }
	.ios-detail-header {
		display: flex; align-items: center; gap: 10px; padding: 12px 20px;
		font-size: 20px; font-weight: 600; color: var(--ios-label); border-bottom: 0.5px solid var(--ios-separator);
	}
	.ios-detail-header-icon { font-size: 32px; }
	.ios-detail-header-name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.ios-detail-rows { flex: 1; overflow-y: auto; background: var(--ios-bg); margin: 12px 16px; border-radius: 10px; }
	.ios-detail-row {
		display: flex; justify-content: space-between; align-items: center;
		padding: 12px 16px; font-size: 15px; border-bottom: 0.5px solid var(--ios-separator-soft);
	}
	.ios-detail-row:last-child { border-bottom: none; }
	.ios-detail-row .label { color: var(--ios-label); }
	.ios-detail-row .value { color: var(--ios-label-2); text-align: right; max-width: 60%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.ios-phone .ios-detail-done {
		margin: 0 20px 24px; padding: 14px; background: var(--ios-blue); color: #fff;
		border-radius: 12px; font-size: 17px; font-weight: 600; text-align: center;
	}
	.ios-phone .ios-detail-done:hover { background: var(--ios-blue-hover); }

	@keyframes ios-slide-up { from { transform: translateY(100%); } to { transform: translateY(0); } }
	@keyframes ios-fade-in { from { opacity: 0; } to { opacity: 1; } }
</style>
