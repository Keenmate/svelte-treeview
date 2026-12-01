import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.js';

// Unit tests (`npm run test:unit`); Playwright owns e2e/**. The vite config (SvelteKit plugin,
// $lib, the __VERSION__ defines) is shared, so the code under test compiles the same way.
// Two projects (`extends: true` = take this file's plugins and exclusions):
export default mergeConfig(
	viteConfig,
	defineConfig({
		test: {
			exclude: ['**/node_modules/**', '**/dist/**', '**/.svelte-kit/**', 'e2e/**'],
			projects: [
				{
					extends: true,
					test: {
						name: 'happy-dom',
						environment: 'happy-dom', // the rulebook default (testing.md "The environment")
						include: ['src/**/*.test.ts'],
						exclude: ['src/lib/vendor/**']
					}
				},
				{
					extends: true,
					test: {
						name: 'jsdom',
						// Core's own tests, vendored (scripts/core-sync.json "vendored tests"): they run
						// where core runs them — core's suite is on jsdom (adopted styles, form validity).
						environment: 'jsdom',
						include: ['src/lib/vendor/**/*.test.ts']
					}
				}
			]
		}
	})
);
