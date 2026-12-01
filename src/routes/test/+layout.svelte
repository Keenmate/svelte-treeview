<script lang="ts">
	import { onMount } from 'svelte';
	import { markFixtureReady } from '@keenmate/web-components-devkit/fixtures';

	// e2e fixtures / dev pages keep their original chrome (Bootstrap + examples-shared.css)
	// so geometry assertions don't move; the devkit examples kit is showcase-only.
	let { children } = $props();

	// The ready signal (<html data-fixture-ready>) the specs' loadFixture waits for: a layout's
	// onMount runs after its page's, so the page is hydrated and its own setup has run.
	onMount(() => {
		markFixtureReady();
	});
</script>

<svelte:head>
	<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" rel="stylesheet" />
	<link rel="stylesheet" href="/examples-shared.css" />
</svelte:head>

{@render children()}
