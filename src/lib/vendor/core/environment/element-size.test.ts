import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createElementSizeObserver, observeElementSize, type ElementSize } from './element-size.js';
import {
  cleanup,
  nextFrame,
  resetPageState,
  setElementSize,
  stubResizeObserver,
  type ResizeObserverStub,
  type StubResizeObserver,
} from '../testing/index.js';

// jsdom has no ResizeObserver and no layout — /testing's stub + setElementSize. Sizes are set WITHOUT delivery
// (`shouldDeliver: false`) and delivered by hand: the subject is how core handles each entry.
let ro: ResizeObserverStub;

/** The single shared observer the module created (there is only ever one live). */
function observer(): StubResizeObserver {
  return ro.observers[ro.observers.length - 1]!;
}

function sized(width: number, height = 100): HTMLElement {
  const el = document.createElement('div');
  setElementSize(el, width, height, { shouldDeliver: false });
  return el;
}

beforeEach(() => {
  ro = stubResizeObserver();
});

afterEach(() => {
  cleanup();
  resetPageState();
  vi.useRealTimers();
});

describe('observeElementSize', () => {
  it('fires immediately with the current border box, then observes the element', () => {
    const el = sized(800);
    const seen: ElementSize[] = [];
    const unsub = observeElementSize(el, (size) => seen.push(size));
    expect(seen).toEqual([{ width: 800, height: 100 }]);
    expect(observer().observed.has(el)).toBe(true);
    unsub();
  });

  it('can opt out of the immediate fire', () => {
    const el = sized(800);
    const cb = vi.fn();
    const unsub = observeElementSize(el, cb, { shouldFireImmediately: false });
    expect(cb).not.toHaveBeenCalled();
    unsub();
  });

  it('fires on a box change (leading edge)', () => {
    const el = sized(800);
    const seen: number[] = [];
    const unsub = observeElementSize(el, (size) => seen.push(size.width), { shouldFireImmediately: false });
    setElementSize(el, 420, 100, { shouldDeliver: false });
    observer().deliver({ target: el, borderBoxSize: null }); // no borderBoxSize (old engine) → core reads the offset size
    expect(seen).toEqual([420]);
    unsub();
  });

  it('throttles a resize burst to one leading + one trailing notify', () => {
    vi.useFakeTimers();
    const el = sized(800);
    const seen: number[] = [];
    const unsub = observeElementSize(el, (size) => seen.push(size.width), { shouldFireImmediately: false });
    setElementSize(el, 600, 100, { shouldDeliver: false });
    observer().deliver(el); // leading — fires now
    setElementSize(el, 500, 100, { shouldDeliver: false });
    observer().deliver(el); // within 30ms — schedules trailing
    setElementSize(el, 420, 100, { shouldDeliver: false });
    observer().deliver(el); // within 30ms — coalesced into that trailing
    expect(seen).toEqual([600]);
    vi.advanceTimersByTime(30);
    expect(seen).toEqual([600, 420]); // trailing carries the settled width
    unsub();
  });

  it('dedupes identical consecutive sizes', () => {
    const el = sized(800);
    const cb = vi.fn();
    const unsub = observeElementSize(el, cb); // immediate fire at 800
    cb.mockClear();
    observer().deliver(el); // same 800 — no change
    expect(cb).not.toHaveBeenCalled();
    unsub();
  });

  it('throttleMs: 0 disables throttling (every change fires)', () => {
    const el = sized(800);
    const seen: number[] = [];
    const unsub = observeElementSize(el, (size) => seen.push(size.width), { shouldFireImmediately: false, throttleMs: 0 });
    setElementSize(el, 600, 100, { shouldDeliver: false });
    observer().deliver(el);
    setElementSize(el, 500, 100, { shouldDeliver: false });
    observer().deliver(el);
    expect(seen).toEqual([600, 500]);
    unsub();
  });

  it('shares one observer across elements and fans out per target', () => {
    const a = sized(800);
    const b = sized(300);
    const seenA: number[] = [];
    const seenB: number[] = [];
    const ua = observeElementSize(a, (s) => seenA.push(s.width), { shouldFireImmediately: false });
    const ub = observeElementSize(b, (s) => seenB.push(s.width)); // immediate → baseline 300
    expect(seenB).toEqual([300]);
    expect(ro.observers).toHaveLength(1); // one shared observer
    setElementSize(a, 420, 100, { shouldDeliver: false });
    observer().deliver(a, b); // one delivery, two targets
    expect(seenA).toEqual([420]);
    expect(seenB).toEqual([300]); // b's size didn't change → deduped against its baseline
    ua();
    ub();
  });

  it('unobserves on unsubscribe and disconnects when the last target leaves', () => {
    const a = sized(800);
    const b = sized(300);
    const ua = observeElementSize(a, () => {}, { shouldFireImmediately: false });
    const ub = observeElementSize(b, () => {}, { shouldFireImmediately: false });
    const ro = observer();
    ua();
    expect(ro.observed.has(a)).toBe(false);
    expect(ro.observed.has(b)).toBe(true); // still watched
    ub();
    expect(ro.observed.size).toBe(0); // disconnected
  });

  it('stops firing after unsubscribe', () => {
    const el = sized(800);
    const cb = vi.fn();
    const unsub = observeElementSize(el, cb, { shouldFireImmediately: false });
    unsub();
    setElementSize(el, 420, 100, { shouldDeliver: false });
    // The shared observer was disconnected; a stray emit reaches nobody.
    observer().deliver(el);
    expect(cb).not.toHaveBeenCalled();
  });

  it('a listener that fired in the observer callback: its element sits out that step, observed again next frame', async () => {
    // A listener that resizes its own element would otherwise raise "ResizeObserver loop completed with
    // undelivered notifications" (the browser holds back a change it can't deliver in the same step).
    const el = sized(800);
    const quiet = sized(300);
    const seen: number[] = [];
    const unsub = observeElementSize(el, (size) => {
      seen.push(size.width);
      setElementSize(el, size.width, 200, { shouldDeliver: false }); // the reflow changes the height
    }, { shouldFireImmediately: false });
    const unsubQuiet = observeElementSize(quiet, () => {}); // immediate fire at 300: the entry below is a dupe
    setElementSize(el, 420, 100, { shouldDeliver: false });
    observer().deliver(el, quiet);
    expect(seen).toEqual([420]); // ran inside the callback, before the paint
    expect(observer().observed.has(el)).toBe(false); // sits out the rest of the step
    expect(observer().observed.has(quiet)).toBe(true); // nothing fired for it: left alone
    await nextFrame();
    expect(observer().observed.has(el)).toBe(true); // observed again
    unsub();
    unsubQuiet();
  });

  it('an element unsubscribed while it sits out the step is not observed again', async () => {
    const el = sized(800);
    const unsub = observeElementSize(el, () => {}, { shouldFireImmediately: false });
    const keep = observeElementSize(sized(10), () => {}); // keeps the shared observer alive
    setElementSize(el, 420, 100, { shouldDeliver: false });
    observer().deliver(el);
    unsub();
    await nextFrame();
    expect(observer().observed.has(el)).toBe(false);
    keep();
  });
});

describe('SSR / no ResizeObserver', () => {
  it('fires once (0×0 when no layout) and returns a working no-op unsubscribe', () => {
    stubResizeObserver({ isAvailable: false }); // no ResizeObserver at all (SSR path)
    const el = document.createElement('div'); // no getBoundingClientRect stub → 0×0
    const seen: ElementSize[] = [];
    const unsub = observeElementSize(el, (size) => seen.push(size));
    expect(seen).toEqual([{ width: 0, height: 0 }]);
    expect(() => unsub()).not.toThrow();
  });
});

// Review V-15: the layout size, not the transformed visual box.
describe('observeElementSize — layout size', () => {
  it('reads the untransformed size: a scaled element reports its real width', () => {
    const el = sized(200, 40);
    el.getBoundingClientRect = () => ({ width: 190, height: 38 }) as DOMRect; // transform: scale(.95)
    const seen: ElementSize[] = [];
    const unsub = observeElementSize(el, (size) => seen.push(size), { throttleMs: 0 });
    observer().deliver({ target: el, borderBoxSize: { inlineSize: 250, blockSize: 50 } });
    expect(seen).toEqual([{ width: 200, height: 40 }, { width: 250, height: 50 }]);
    unsub();
  });

  it('maps the logical borderBoxSize back to width / height in a vertical writing mode', () => {
    const el = sized(40, 200);
    el.style.writingMode = 'vertical-rl';
    document.body.appendChild(el);
    const seen: ElementSize[] = [];
    const unsub = observeElementSize(el, (size) => seen.push(size), { throttleMs: 0, shouldFireImmediately: false });
    observer().deliver({ target: el, borderBoxSize: { inlineSize: 300, blockSize: 60 } }); // inline axis is vertical here
    expect(seen).toEqual([{ width: 60, height: 300 }]);
    unsub();
  });

  it('an SVG element (no offset size) falls back to its bounding box', () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.getBoundingClientRect = () => ({ width: 64, height: 32 }) as DOMRect;
    const seen: ElementSize[] = [];
    const unsub = observeElementSize(svg, (size) => seen.push(size));
    expect(seen).toEqual([{ width: 64, height: 32 }]);
    unsub();
  });
});

describe('createElementSizeObserver', () => {
  it('one listener for a changing set of elements over the shared observer', () => {
    const a = sized(100);
    const b = sized(200);
    document.body.append(a, b);
    const seen: [Element, number][] = [];
    const set = createElementSizeObserver((size, el) => seen.push([el, size.width]), { throttleMs: 0 });
    set.observe(a);
    set.observe(b);
    set.observe(a); // already watched
    expect(seen).toEqual([[a, 100], [b, 200]]);
    expect(observer().observed.has(a) && observer().observed.has(b)).toBe(true);
    setElementSize(b, 250, 100, { shouldDeliver: false });
    observer().deliver(b);
    expect(seen.at(-1)).toEqual([b, 250]);
    set.unobserve(a);
    expect(observer().observed.has(a)).toBe(false);
    set.disconnect();
    expect(ro.observers.every((ro) => ro.observed.size === 0)).toBe(true);
  });

  it('drops an element that left the page at its next entry', () => {
    const a = sized(100);
    document.body.append(a);
    const cb = vi.fn();
    const set = createElementSizeObserver(cb, { throttleMs: 0, shouldFireImmediately: false });
    set.observe(a);
    a.remove();
    setElementSize(a, 120, 100, { shouldDeliver: false });
    observer()?.deliver(a);
    expect(cb).not.toHaveBeenCalled();
    set.disconnect();
  });
});
