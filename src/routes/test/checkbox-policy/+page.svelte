<script lang="ts">
	import { ensureFixtureHooks } from '@keenmate/web-components-devkit/fixtures';
	import Tree from '$lib/components/Tree.svelte';
	import type { LTreeNode } from '$lib/ltree/types.js';
	import type { CascadeCheckPolicy } from '$lib/ltree/types.js';

	// Deterministic e2e fixture for cascadeCheckPolicy (the value policy that
	// controls WHICH paths the checkbox selection emits in cascade mode).
	// Targeted by e2e/checkbox-policy.spec.ts.
	//
	// Scenario the spec builds: check Fruits (1) fully + Carrot (2.1) only.
	// Canonical checked set = {1, 1.1, 1.2, 2.1}. Emitted checkedPaths per policy:
	//   rolled-up → 1, 2.1   (full subtree collapses to root; partial branch emits its bits)
	//   leaves    → 1.1, 1.2, 2.1
	//   all       → 1, 1.1, 1.2, 2.1

	type Item = { id: number; path: string; name: string };

	const sampleData: Item[] = [
		{ id: 1, path: '1', name: 'Fruits' },
		{ id: 2, path: '1.1', name: 'Apple' },
		{ id: 3, path: '1.2', name: 'Banana' },
		{ id: 4, path: '2', name: 'Vegetables' },
		{ id: 5, path: '2.1', name: 'Carrot' },
		{ id: 6, path: '2.2', name: 'Potato' }
	];

	function sortByName({ nodes: items }: { nodes: LTreeNode<Item>[] }) {
		return [...items].sort((a, b) => (a.data?.name || '').localeCompare(b.data?.name || ''));
	}

	let cascadeCheckPolicy = $state<CascadeCheckPolicy>('rolled-up');
	// D-NC-14: exposed so the spec can compare the folded pair with the all* pair.
	let policyTree = $state<any>();
	$effect(() => {
		ensureFixtureHooks().policyTree = policyTree;
	});
	let checkedPaths = $state(new Set<string>());
	// Filter regression: while filtered, a parent with one visible match must still
	// cascade against ALL its real children (Fruits → Apple only ≠ Fruits fully checked).
	let searchTerm = $state('');

	// Three levels (root → region → country leaf): check a country → region + root [-];
	// then check the ROOT → the region must become fully checked, not stay [-].
	const geoData: Item[] = [
		{ id: 1, path: '1', name: 'World' },
		{ id: 2, path: '1.1', name: 'Europe' },
		{ id: 3, path: '1.1.1', name: 'Czechia' },
		{ id: 4, path: '1.1.2', name: 'Germany' },
		{ id: 5, path: '1.2', name: 'Asia' },
		{ id: 6, path: '1.2.1', name: 'Japan' }
	];
	let geoTree = $state<{ checkNode(path: string): void; uncheckNode(path: string): void }>();
	let geoChecked = $state(new Set<string>());
</script>

<svelte:head>
	<title>Test — Cascade Select Policy Fixture</title>
</svelte:head>

<main>
	<h1>Cascade Select Policy Test Fixture</h1>

	<div class="controls">
		<button data-testid="policy-rolled-up" onclick={() => (cascadeCheckPolicy = 'rolled-up')}>
			policy = rolled-up
		</button>
		<button data-testid="policy-leaves" onclick={() => (cascadeCheckPolicy = 'leaves')}>
			policy = leaves
		</button>
		<button data-testid="policy-all" onclick={() => (cascadeCheckPolicy = 'all')}>
			policy = all
		</button>
		<button data-testid="filter-apple" onclick={() => (searchTerm = 'apple')}>filter "apple"</button>
		<button data-testid="filter-clear" onclick={() => (searchTerm = '')}>clear filter</button>
	</div>

	<div class="tree-container">
		<Tree
			bind:this={policyTree}
			nodes={sampleData}
			idMember="id"
			pathMember="path"
			sortCallback={sortByName}
			isSorted={true}
			expandLevel={3}
			isCheckboxesShown={true}
			checkboxMode="cascade"
			{cascadeCheckPolicy}
			bind:checkedPaths
			isInternalSearchIndexEnabled={true}
			searchValueMember="name"
			bind:searchTerm
		>
			{#snippet nodeTemplate(node: LTreeNode<Item>)}
				<span>{node.data?.name}</span>
			{/snippet}
		</Tree>
	</div>

	<h2>Three levels</h2>
	<div class="controls">
		<button data-testid="geo-api-check-root" onclick={() => geoTree?.checkNode('1')}>checkNode('1')</button>
		<button data-testid="geo-api-uncheck-root" onclick={() => geoTree?.uncheckNode('1')}>uncheckNode('1')</button>
	</div>
	<div class="tree-container" data-testid="geo-tree">
		<Tree
			bind:this={geoTree}
			nodes={geoData}
			idMember="id"
			pathMember="path"
			sortCallback={sortByName}
			isSorted={true}
			expandLevel={3}
			isCheckboxesShown={true}
			checkboxMode="cascade"
			cascadeCheckPolicy="all"
			bind:checkedPaths={geoChecked}
			displayValueMember="name"
		/>
	</div>
	<pre>geo: <span data-testid="geo-selection">{[...geoChecked].sort().join(',') || '(empty)'}</span></pre>

	<div class="output">
		<p class="output-label">State</p>
		<pre>policy: <span data-testid="policy">{cascadeCheckPolicy}</span>
checkedPaths: <span data-testid="selection"
				>{[...checkedPaths].sort().join(',') || '(empty)'}</span
			></pre>
	</div>
</main>

<style>
	main {
		padding: 1rem;
		font-family: sans-serif;
	}
	h1 {
		margin: 0 0 1rem;
		font-size: 1.2rem;
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-bottom: 0.75rem;
	}
	.tree-container {
		border: 1px solid #e2e8f0;
		padding: 0.5rem;
		max-width: 520px;
		margin-bottom: 0.75rem;
	}
	.output {
		background: #f8fafc;
		border: 1px solid #e2e8f0;
		border-radius: 3px;
		padding: 0.5rem;
	}
	.output-label {
		margin: 0 0 0.25rem;
		font-size: 0.8rem;
		font-weight: 600;
	}
	.output pre {
		margin: 0;
		font-size: 0.85rem;
		white-space: pre-wrap;
	}
</style>
