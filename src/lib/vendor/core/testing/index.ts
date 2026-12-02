/**
 * Core `/testing` — ADAPTED from core `src/testing/index.ts` (core-sync group "testing"): the
 * vendored tests and this package's unit tests use the same helpers as core's own suites
 * (rulebook C-TE-16). Not exported: `mount` / `uniqueTag` (BlissElement), `listen` (core element
 * events), `runConverter` (core inputs) — svelte-treeview has none of those. Test-only: never
 * imported by library code.
 *
 * ```ts
 * afterEach(() => { cleanup(); resetPageState(); });
 * ```
 */
export { afterRemovalCheck, cleanup, nextFrame, nextTask, nextTick, wait } from './fixtures.js';
export { onCleanup } from './registry.js';
export { captureConsole, type ConsoleCapture, type ConsoleFilter, type ConsoleLevel, type ConsoleRecord } from './console.js';
export { resetPageState } from './page-state.js';
export {
  setElementSize,
  stubAnimationFrames,
  stubClipboard,
  stubElementInternals,
  stubMatchMedia,
  stubResizeObserver,
  stubViewport,
  type AnimationFramesStub,
  type ClipboardStub,
  type ElementInternalsStub,
  type MatchMediaCalls,
  type MatchMediaOptions,
  type MatchMediaStub,
  type ResizeEntryInit,
  type ResizeObserverStub,
  type SetElementSizeOptions,
  type StubResizeObserver,
  type ViewportSize,
  type ViewportStub,
} from './stubs.js';
