<script lang="ts">
	import { recordCall } from '../recorders.js';
	// Custom menu renderer fixture: a menu rendered by the consumer (no <Tree> menu markup) over the
	// engine API — engine.menuContext / menuItemDefaults / activateMenuItem +
	// resolveMenuEntries / loadMenuChildren. Activation must run the same path as the built-in
	// menu (beforeActionCallback veto → onClick → built-in → onAction).
	// Targeted by e2e/custom-menu.spec.ts.
	import {
		TreeProvider,
		resolveMenuEntries,
		loadMenuChildren,
		createMenuDivider,
		type TreeEngine,
		type TreeMenuContext,
		type TreeMenuEntry,
		type TreeMenuItem,
		type TreeAction,
		type TreeActionEventDetail,
		type MenuEntry,
		type MenuItem
	} from '$lib/index.js';

	type Item = { id: number; path: string; name: string };

	const data: Item[] = [
		{ id: 1, path: '1', name: 'A' },
		{ id: 11, path: '1.1', name: 'A1' },
		{ id: 2, path: '2', name: 'B' },
		{ id: 3, path: '3', name: 'C' }
	];

	let isBlocking = $state(false);
	let target = $state('2');
	let submenu = $state<string[]>([]);

	function entries(_ctx: TreeMenuContext<Item>): TreeMenuEntry<Item>[] {
		return [
			'paste',
			'delete',
			createMenuDivider(),
			'expand',
			{ id: 'custom', text: 'Custom', onClick: recordCall('onClick', (d: TreeActionEventDetail<Item>) => [`click:${d.id}:${d.path}`]) },
			{ id: 'more', text: 'More', getChildrenCallback: async (c) => [{ id: 'child', text: `Child of ${c.path}` }] }
		];
	}

	const before = recordCall(
		'beforeActionCallback',
		(d: TreeActionEventDetail<Item>) => [`before:${d.action}:${d.id ?? '-'}`],
		(): false | void => {
			if (isBlocking) return false;
		}
	);
	// What activateMenuItem resolved to (and the state after it) — recorded like a call.
	const recordResult = recordCall('activateMenuItem', (...lines: string[]) => lines);

	async function activate(controller: TreeEngine<Item>, item: TreeMenuItem<Item>, ctx: TreeMenuContext<Item>, el: HTMLElement, e: Event) {
		const ok = await controller.activateMenuItem(item, ctx, el, e);
		recordResult(`result:${ok}`);
	}

	// A menu over empty space: ctx without a node (controller.menuContext(null)).
	type EmptyCtx = ReturnType<TreeEngine<Item>['menuContext']> & { node: null };
	function emptyEntries(): (MenuEntry<EmptyCtx, string> | string)[] {
		return [
			{ id: 'empty-custom', text: 'Empty custom', onClick: recordCall('onClick', (d: { id?: string; node: unknown }) => [`click:${d.id}:${d.node}`]) },
			'expand-all',
			'delete'
		];
	}

	async function activateEmpty(controller: TreeEngine<Item>, item: MenuItem<EmptyCtx, string>, ctx: EmptyCtx, el?: HTMLElement, e?: Event) {
		const ok = await controller.activateMenuItem(item, ctx, el, e);
		const a = controller.allFlatNodes.find((n) => n.path === '1');
		recordResult(`result:${ok}`, `expanded-1:${!!a?.isExpanded}`, `nodes:${controller.allFlatNodes.length}`); // nodes = visible rows
	}

	async function openSub(item: TreeMenuItem<Item>, ctx: TreeMenuContext<Item>) {
		const children = await loadMenuChildren(item, ctx);
		submenu = children.map((c) => ('text' in c ? String(c.text) : '-'));
	}
</script>

<svelte:head>
	<title>Test — Custom menu renderer</title>
</svelte:head>

<main>
	<button data-testid="block" onclick={() => (isBlocking = !isBlocking)}>block: {isBlocking}</button>
	<button data-testid="target-1" onclick={() => (target = '1')}>target 1</button>
	<pre data-testid="submenu">{JSON.stringify(submenu)}</pre>

	<TreeProvider
		nodes={data}
		idMember="id"
		pathMember="path"
		displayValueMember="name"
		beforeActionCallback={before}
		onNodeExpand={recordCall('onNodeExpand', (c: { node: { path: string } | null }) => [`expand:${c.node?.path}`])}
		onNodeDelete={recordCall('onNodeDelete', (c: { paths: string[] }) => [`delete:${c.paths.join(',')}`])}
		onAction={recordCall('onAction', (d: TreeActionEventDetail<Item>) => [`action:${d.action}:${d.id ?? '-'}:${d.source}`])}
	>
		{#snippet children(controller)}
			{@const node = controller.allFlatNodes.find((n) => n.path === target)}
			{#if node}
				{@const ctx = controller.menuContext(node)}
				<ul data-testid="menu" role="menu">
					{#each resolveMenuEntries<TreeMenuContext<Item>, TreeAction>(entries(ctx), ctx, (item) => controller.menuItemDefaults(item, ctx)) as entry}
						{#if entry.kind === 'divider'}
							<li role="separator" data-testid="divider"></li>
						{:else}
							<li role="none">
								<button
									role="menuitem"
									data-testid="item"
									disabled={entry.resolved.isDisabled}
									class:danger={entry.resolved.isDanger}
									onclick={(e) =>
										entry.hasChildren
											? openSub(entry.item, ctx)
											: activate(controller, entry.item, ctx, e.currentTarget, e)}
								>{entry.resolved.text}</button>
							</li>
						{/if}
					{/each}
				</ul>
			{/if}
			{@const emptyCtx = controller.menuContext(null)}
			<ul data-testid="empty-menu" role="menu">
				{#each resolveMenuEntries<EmptyCtx, string>(emptyEntries(), emptyCtx, (item) => controller.menuItemDefaults(item, emptyCtx)) as entry}
					{#if entry.kind === 'item'}
						<li role="none">
							<button
								role="menuitem"
								data-testid="empty-item"
								disabled={entry.resolved.isDisabled}
								onclick={(e) => activateEmpty(controller, entry.item, emptyCtx, e.currentTarget, e)}
							>{entry.resolved.text}</button>
						</li>
					{/if}
				{/each}
			</ul>
			<button data-testid="force-delete" onclick={() => activateEmpty(controller, { action: 'delete' }, emptyCtx)}>force delete</button>
		{/snippet}
	</TreeProvider>
</main>
