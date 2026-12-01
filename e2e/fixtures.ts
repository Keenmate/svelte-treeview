/**
 * The suite's base test (rulebook testing.md, C-TE-2): the devkit's — page-error guard, console
 * capture, fixed-clock option — plus this repo's helpers. Specs import `test` / `expect` from here,
 * never from `@playwright/test`.
 */
import { test as base } from '@keenmate/web-components-devkit/playwright';

export * from '@keenmate/web-components-devkit/playwright';

export const test = base.extend<{}>({});

export * from './helpers';
