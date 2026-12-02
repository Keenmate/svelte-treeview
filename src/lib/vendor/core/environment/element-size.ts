/**
 * Per-element size reactivity (SPEC §12.9) — the element-box companion to the
 * window-level {@link observeViewport}. `observeViewport` answers "how wide is the
 * *window*"; this answers "how wide is *this element's box*", which is what a
 * component actually needs to reflow within a device class (e.g. a picker in a
 * narrow sidebar on a wide monitor). Backed by a **single, shared, lazily-created
 * `ResizeObserver`** for the whole page — one observer watches every subscribed
 * element and fans out per target — so a page of N pickers pays for one observer,
 * not N.
 *
 * Tier note: prefer CSS **container queries** (`container-type: inline-size` +
 * `@container`) when the reflow is purely presentational — they're native,
 * cheaper, and fire before paint. Reach for this hook only when the reflow is
 * *structural* (a different DOM / a JS decision, not just restyling).
 *
 * Semantics mirror the environment observable: fires once immediately with the
 * current box (unless `shouldFireImmediately: false`), then on box changes, throttled to
 * ~30 ms (leading + trailing) so a drag-resize reflows a bounded number of times; a
 * listener that resizes its own element (a reflow changes the height) doesn't raise the
 * `ResizeObserver` loop error (see `pauseFiredTargets`). Identical consecutive sizes are
 * deduped. SSR-safe: with no `ResizeObserver` it fires once (a `0×0` measure) and
 * returns a no-op unsubscribe. Zero runtime deps.
 */

import { once } from '../dom/once.js';
import { runSafely } from '../logging/safe-call.js';
import { createThrottle, type Throttle } from '../dom/throttle.js';

/**
 * An element's border-box LAYOUT size in CSS px: CSS transforms are not applied (a panel in a
 * `scale(.95)` open animation reports its real size), unlike `getBoundingClientRect()`.
 */
export interface ElementSize {
  /** Border-box width in CSS px. */
  readonly width: number;
  /** Border-box height in CSS px. */
  readonly height: number;
}

/** A subscriber notified with the observed element's size (and the element itself). */
export type ElementSizeListener = (size: ElementSize, el: Element) => void;

/** Options for {@link observeElementSize}. */
export interface ObserveElementSizeOptions {
  /** Fire the listener synchronously with the current box on subscribe. Default `true`. */
  shouldFireImmediately?: boolean;
  /** Throttle window in ms (leading + trailing). Default `30`; `0` disables throttling. */
  throttleMs?: number;
}

/** Default throttle window for the element-size channel — matches the viewport channel. */
const DEFAULT_ELEMENT_THROTTLE_MS = 30;

/** One live subscription; each carries its own throttle state so listeners are independent. */
interface Subscription {
  readonly el: Element;
  readonly listener: ElementSizeListener;
  readonly throttle: Throttle;
  pendingSize?: ElementSize;
  lastFired?: ElementSize;
}

/** The single shared observer, created on the first subscribe and dropped when the last leaves. */
let ro: ResizeObserver | null = null;
/** Live subscriptions per target element. */
let targets = new WeakMap<Element, Set<Subscription>>();
/** Count of distinct observed elements (WeakMap isn't countable) — the ref-count for `ro`. */
let observedCount = 0;

function canObserve(): boolean {
  return typeof ResizeObserver !== 'undefined';
}

/**
 * The immediate (no observer entry) border-box layout size: `offsetWidth` / `offsetHeight`
 * for an HTML element (untransformed, whole px — the first observer entry refines it), the
 * bounding box for anything else (SVG has no offset size). SSR-safe: `0×0` with no layout.
 */
function measure(el: Element): ElementSize {
  if (typeof HTMLElement !== 'undefined' && el instanceof HTMLElement) return { width: el.offsetWidth, height: el.offsetHeight };
  if (typeof el.getBoundingClientRect !== 'function') return { width: 0, height: 0 };
  const r = el.getBoundingClientRect();
  return { width: r.width, height: r.height };
}

/**
 * The size from an observer entry, with no extra layout (review V-15): `borderBoxSize` is
 * the untransformed border box in LOGICAL axes, so a vertical writing mode swaps it back to
 * width / height. Falls back to {@link measure} where `borderBoxSize` is missing.
 */
function entrySize(entry: ResizeObserverEntry): ElementSize {
  const box = entry.borderBoxSize?.[0];
  if (!box) return measure(entry.target);
  const isVertical = typeof getComputedStyle === 'function' && !/^horizontal/.test(getComputedStyle(entry.target).writingMode || 'horizontal-tb');
  return isVertical ? { width: box.blockSize, height: box.inlineSize } : { width: box.inlineSize, height: box.blockSize };
}

function sizesEqual(a: ElementSize | undefined, b: ElementSize): boolean {
  return !!a && a.width === b.width && a.height === b.height;
}

/** Deliver `size` to one subscription, applying its leading + trailing throttle and dedup. */
function dispatch(sub: Subscription, size: ElementSize): void {
  if (sizesEqual(sub.lastFired, size)) return; // no change since last fire — skip
  sub.pendingSize = size; // a queued trailing fire reads the latest
  sub.throttle.schedule();
}

function fire(sub: Subscription): void {
  const size = sub.pendingSize;
  if (!size) return;
  sub.lastFired = size;
  if (isDelivering) firedDuringDelivery.add(sub.el);
  // A throwing listener is logged; the other subscriptions (and entries) still get their fire.
  runSafely(() => sub.listener(size, sub.el), SIZE_LOG);
}

const SIZE_LOG = { message: 'element size listener threw' } as const;

/** `true` while {@link onResize} fans out (a listener running now runs inside the observer callback). */
let isDelivering = false;
/** Elements whose listener ran inside the observer callback — {@link pauseFiredTargets} takes them. */
const firedDuringDelivery = new Set<Element>();

/** The shared observer's callback — fan out each entry to its target's subscriptions. */
function onResize(entries: ResizeObserverEntry[]): void {
  isDelivering = true;
  try {
    for (const entry of entries) {
      const subs = targets.get(entry.target);
      if (!subs) continue;
      const size = entrySize(entry);
      // A listener may unsubscribe a later one mid-delivery: skip whoever is gone by then.
      for (const sub of [...subs]) if (subs.has(sub)) dispatch(sub, size);
    }
  } finally {
    isDelivering = false;
  }
  if (firedDuringDelivery.size > 0) pauseFiredTargets();
}

/**
 * A listener that ran inside the observer callback (a leading-edge fire) may have resized its own element — a
 * structural reflow changes the height. In the same rendering step the browser reports a change only for an
 * element DEEPER than the ones it just delivered; anything else is held back and `window` gets a
 * "ResizeObserver loop completed with undelivered notifications" error event (every engine; error monitors
 * log it, WebKit surfaces it as a page error). So those elements sit out the rest of this step: unobserved
 * now, observed again on the next frame, where the fresh observation reports the size they have then (the
 * dedup drops it when it is the size just fired). The listener still ran before the paint.
 */
function pauseFiredTargets(): void {
  const observer = ro;
  const paused = [...firedDuringDelivery];
  firedDuringDelivery.clear();
  if (!observer) return;
  for (const el of paused) if (targets.has(el)) observer.unobserve(el);
  const resume = (): void => {
    if (ro !== observer) return; // torn down meanwhile (a new observer observes its own targets)
    for (const el of paused) if (targets.has(el)) observer.observe(el);
  };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(resume);
  else setTimeout(resume, 0);
}

function ensureObserver(): ResizeObserver | null {
  if (!canObserve()) return null;
  if (!ro) ro = new ResizeObserver(onResize);
  return ro;
}

/**
 * Observe one element's border-box size. The listener fires immediately with the
 * current box (unless `shouldFireImmediately: false`), then on size changes, throttled to
 * {@link ObserveElementSizeOptions.throttleMs} (default 30 ms, leading + trailing);
 * identical consecutive sizes are deduped. All subscriptions of this copy of core share
 * one `ResizeObserver` (each bundled copy has its own — they don't need to share it). Returns an unsubscribe; the shared observer is torn down when
 * its last target leaves. No-op-safe during SSR (fires once, returns a working
 * unsubscribe). Components normally consume this via `BlissElement`'s `sizeChanged()`
 * hook rather than subscribing directly.
 */
export function observeElementSize(
  el: Element,
  listener: ElementSizeListener,
  opts: ObserveElementSizeOptions = {},
): () => void {
  const sub: Subscription = {
    el,
    listener,
    throttle: createThrottle(() => fire(sub), opts.throttleMs ?? DEFAULT_ELEMENT_THROTTLE_MS),
  };

  if (opts.shouldFireImmediately !== false) {
    const size = measure(el);
    sub.lastFired = size;
    sub.throttle.markRun();
    runSafely(() => listener(size, el), SIZE_LOG);
  }

  const observer = ensureObserver();
  if (observer) {
    let subs = targets.get(el);
    if (!subs) {
      targets.set(el, (subs = new Set()));
      observedCount++;
      observer.observe(el);
    }
    subs.add(sub);
  }

  return once(() => {
    sub.throttle.cancel();
    const subs = targets.get(el);
    if (!subs) return;
    subs.delete(sub);
    if (subs.size === 0) {
      targets.delete(el);
      ro?.unobserve(el);
      observedCount--;
      if (observedCount === 0 && ro) {
        ro.disconnect();
        ro = null;
      }
    }
  });
}

/** A set of elements watched by one listener — see {@link createElementSizeObserver}. */
export interface ElementSizeObserver {
  /** Start watching `el` (no-op when already watched). */
  observe(el: Element): void;
  /** Stop watching `el`. */
  unobserve(el: Element): void;
  /** Stop watching everything. */
  disconnect(): void;
}

/**
 * One listener for a changing SET of elements (every label of a list, every cell of a column) over
 * the shared observer: `observe(el)` / `unobserve(el)` / `disconnect()`, with the same immediate fire,
 * throttle and dedup per element as {@link observeElementSize}. An element that left the page is dropped
 * at its next resize entry. Replaces a component's own `new ResizeObserver()` for "watch all of these".
 */
export function createElementSizeObserver(listener: ElementSizeListener, opts: ObserveElementSizeOptions = {}): ElementSizeObserver {
  const watched = new Map<Element, () => void>();
  const unobserve = (el: Element): void => {
    watched.get(el)?.();
    watched.delete(el);
  };
  return {
    observe(el) {
      if (watched.has(el)) return;
      watched.set(
        el,
        observeElementSize(
          el,
          (size, target) => {
            if (!target.isConnected && watched.has(target)) {
              unobserve(target);
              return;
            }
            listener(size, target);
          },
          opts,
        ),
      );
    },
    unobserve,
    disconnect() {
      for (const stop of watched.values()) stop();
      watched.clear();
    },
  };
}

/** Test-only: disconnect the shared observer and drop all subscriptions. */
export function __resetElementSizeObservers(): void {
  if (ro) {
    ro.disconnect();
    ro = null;
  }
  targets = new WeakMap(); // else a re-subscribed element finds its old entry and is never observed
  observedCount = 0;
}
