/**
 * `resetPageState()` — ADAPTED from core `src/testing/page-state.ts` (core-sync group "testing"):
 * the same idea (put back every page-wide state between tests), limited to the core modules this
 * package vendors. Core's table also resets custom styles, responsive rules, the loader hook, the
 * state store, the page drag watch, running actions, open menus and per-tag settings — modules
 * svelte-treeview doesn't vendor (or, for open menus, mirrors without a reset hook).
 */
import { __resetAdoptedStyles } from '../dom/adopt-styles.js';
import { __resetIconHook } from '../dom/render-icon.js';
import { __resetElementSizeObservers } from '../environment/element-size.js';
import { __resetEnvironment } from '../environment/environment.js';
import { __resetMotion } from '../environment/motion.js';
import { __resetTheme } from '../environment/theme.js';
import { __resetLocale } from '../locale/page-locale.js';
import { __resetLoggingLevels } from '../logging/global-logging.js';
import { __resetLogPersistence } from '../logging/log-core.js';
import { __resetBackEntry } from '../overlay/back-entry.js';
import { __resetOverlays, dismissAllOverlays } from '../overlay/active-overlay.js';
import { __resetScrollLock } from '../overlay/scroll-lock.js';

/** One page-wide state and its reset. */
export interface PageStateSlot {
  name: string;
  reset(): void;
}

/** Every page-wide state the vendored modules keep. Order matters: overlays close before their state is dropped. */
export const PAGE_STATE: readonly PageStateSlot[] = [
  {
    name: 'overlays',
    reset: () => {
      try {
        dismissAllOverlays();
      } finally {
        __resetOverlays();
      }
    },
  },
  { name: 'phone Back entry', reset: __resetBackEntry },
  { name: 'body scroll lock', reset: __resetScrollLock },
  { name: 'environment + breakpoints', reset: __resetEnvironment },
  { name: 'element-size observers', reset: __resetElementSizeObservers },
  { name: 'theme watchers', reset: __resetTheme },
  {
    name: 'logging (page level, type levels, persisted levels, capture sink)',
    reset: () => {
      __resetLoggingLevels();
      __resetLogPersistence();
    },
  },
  { name: 'adopted-style caches', reset: __resetAdoptedStyles },
  { name: 'page icon hook + map', reset: __resetIconHook },
  { name: 'page motion', reset: __resetMotion },
  { name: 'page locale + security', reset: __resetLocale },
];

/** Reset every slot (silent); every slot runs even if one throws, the errors are rethrown at the end. */
export function resetPageState(): void {
  const errors: unknown[] = [];
  for (const slot of PAGE_STATE) {
    try {
      slot.reset();
    } catch (error) {
      errors.push(error);
    }
  }
  if (errors.length === 1) throw errors[0];
  if (errors.length > 1) throw new AggregateError(errors, `resetPageState(): ${errors.length} resets threw`);
}
