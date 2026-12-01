import type { Reroute } from '@sveltejs/kit';

// e2e fixture pages are routes (src/routes/test/<area>), but the shared devkit's loadFixture(page,
// '<area>') opens /test/<area>.html, like every web-* repo's test/*.html pages. Serve that URL
// from the route, so specs open fixtures the same way everywhere (rulebook testing.md C-TE-4).
export const reroute: Reroute = ({ url }) => {
	if (url.pathname.startsWith('/test/') && url.pathname.endsWith('.html')) {
		return url.pathname.slice(0, -'.html'.length);
	}
};
