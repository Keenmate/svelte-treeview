// The showcase page registry — ONE list feeding the landing cards, the landing page's
// cross-page chapter nav, and the spotlight's site-wide chapter index (vite.config.ts →
// virtual:kmwc-chapters). Plain data, no $lib imports: vite.config.ts imports it in Node.
// Shape = the devkit's renderExamplesIndex() `pages` entry.

export interface ExamplePage {
	href: string;
	icon: string;
	title: string;
	description: string;
	badge?: string;
}

export const EXAMPLE_PAGES: ExamplePage[] = [
	{
		href: '/examples/basic',
		icon: '🌲',
		title: 'Basic Usage',
		description: 'The essentials — render a tree, control initial expansion, scroll to a node, and drive expand/collapse programmatically (array + exclusive-focus variants).'
	},
	{
		href: '/examples/interaction',
		icon: '☑️',
		title: 'Selection & Interaction',
		description: 'The three-level selection model, click behavior, Ctrl/Shift multi-select, keyboard navigation with presets & key bindings, cascade checkboxes + value policy, silent state restore, the copy / cut / paste clipboard, and disabled / read-only.'
	},
	{
		href: '/examples/drag-drop',
		icon: '🔀',
		title: 'Drag & Drop',
		description: 'Reorder within a tree and transfer across trees — drop zones, multi-drag as a group, restricted positions, drop validation, manual order (no auto-sort fighting), drag-set guards, a sorting zone and touch drag.'
	},
	{
		href: '/examples/context-menu',
		icon: '📋',
		title: 'Context Menu',
		description: 'Right-click menus — the callback approach (items, submenus, named dividers, disabled / hidden items, built-in actions), custom rendering, position offsets, and full CSS customization.'
	},
	{
		href: '/examples/icons',
		icon: '🎭',
		title: 'Icons',
		badge: 'new',
		description: 'Per-node icons on every node (branch + leaf) — FontAwesome classes via iconMember, per-node color, emoji via getIconCallback, and inline SVG via the icon snippet.'
	},
	{
		href: '/examples/tooltips',
		icon: '💬',
		title: 'Tooltips',
		badge: 'new',
		description: 'Hover/focus node tooltips — a plain-text getNodeTooltipCallback or a rich tooltip snippet, with placement / delay / follow-cursor / sizing knobs, themed via the shared --base-tooltip-* tokens.'
	},
	{
		href: '/examples/search',
		icon: '🔍',
		title: 'Search & Filter',
		description: 'Internal search index for fast searching with searchNodes() and filterNodes().'
	},
	{
		href: '/examples/theming',
		icon: '🎨',
		title: 'Theming',
		description: 'Dark-mode signals, seven brand themes, a live variable editor, toggle glyphs, selection classes and the full CSS variable reference.'
	},
	{
		href: '/examples/theme-comparison',
		icon: '🎭',
		title: 'Theme Comparison',
		badge: 'new',
		description: 'web-multiselect and svelte-treeview side by side under one shared --base-* theme (Cobalt2) — visual proof the Keenmate token contract renders both consistently.'
	},
	{
		href: '/examples/responsive',
		icon: '📐',
		title: 'Responsive & Device-Adaptive',
		description: "Adapt to the tree's own container box and the device — containerSize, the resize callback, the render ctx (deviceClass, container) and label overflow, on the full ISCO-08 classification."
	},
	{
		href: '/examples/data',
		icon: '📊',
		title: 'Data Structures',
		description: 'Path-based hierarchy, display-value fallback, custom separators, insert validation, branch & node operations, expanded-state save / restore, and member mapping.'
	},
	{
		href: '/examples/tree-editor',
		icon: '✏️',
		title: 'Tree Editor',
		description: 'Interactive add/move/remove + clipboard editing, plus real-world DB-integration workflows (full redraw, partial redraw, CRUD, build-one-by-one, batch save).'
	},
	{
		href: '/examples/performance',
		icon: '⚡',
		title: 'Performance Test',
		description: 'Compare flat vs virtual-scroll rendering with configurable node counts.'
	},
	{
		href: '/examples/custom-layout',
		icon: '🧩',
		title: 'Custom Layouts',
		description: 'Reshape the row and beyond — custom node templates, status badges, header/footer and empty/loading slots, icon sets, a Windows File Explorer clone, and headless TreeProvider layouts (iOS Files, badge cloud, controller API, drag-and-drop tokens and dendrograms).'
	},
	{
		href: '/examples/integration',
		icon: '🔗',
		title: 'Suite Integration',
		badge: 'new',
		description: "One page-wide switch, every Keenmate component: theme mode, motion, breakpoints, the loader hook, logging and page-wide labels — a svelte tree and a <web-multiselect> sharing web-components-core's state."
	},
	{
		href: '/examples/logging',
		icon: '📝',
		title: 'Logging & Debugging',
		description: 'The window.components registry entry, its category logging controls, live instances and performance timings — the same as every Keenmate web component.'
	}
];

/** Route source file of an /examples/* page (the spotlight index scans it); null otherwise. */
export function getPageSource(page: ExamplePage): string | null {
	const match = page.href.match(/^\/examples\/([a-z0-9-]+)$/);
	return match ? `(showcase)/examples/${match[1]}/+page.svelte` : null;
}
