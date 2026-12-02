/**
 * Environment stubs for the APIs jsdom / happy-dom lack or can't drive: media queries, the
 * viewport size, ResizeObserver + layout sizes, animation frames, the clipboard and
 * ElementInternals (form association / validity). Each one is runner-agnostic and restored
 * by `cleanup()` (or its own `restore()`); install it BEFORE mounting the element that reads it.
 */

import { __resetElementSizeObservers } from '../environment/element-size.js';
import { __resetEnvironment } from '../environment/environment.js';
import { setFrameStub } from './fixtures.js';
import { registerRestore } from './registry.js';

/** Restore an own property of `target` as it was (or remove it when there was none). */
function snapshotProperty(target: object, key: PropertyKey): () => void {
  const had = Object.prototype.hasOwnProperty.call(target, key);
  const descriptor = Object.getOwnPropertyDescriptor(target, key);
  return () => {
    if (had && descriptor) Object.defineProperty(target, key, descriptor);
    else delete (target as Record<PropertyKey, unknown>)[key];
  };
}

/** Run `restore` once — manually or from `cleanup()`. */
function restorable(restore: () => void): () => void {
  let isDone = false;
  const once = (): void => {
    if (isDone) return;
    isDone = true;
    unregister();
    restore();
  };
  const unregister = registerRestore(once);
  return once;
}

// ── matchMedia ───────────────────────────────────────────────────────────────

/** How often each `MediaQueryList` method (and `matchMedia` itself) was called (see {@link stubMatchMedia}). */
export interface MatchMediaCalls {
  readonly matchMedia: number;
  readonly addEventListener: number;
  readonly removeEventListener: number;
  readonly addListener: number;
  readonly removeListener: number;
}

/** A controllable `window.matchMedia` (see {@link stubMatchMedia}). */
export interface MatchMediaStub {
  /** Set a query's result; when it changes, its `change` listeners fire (like a real flip). */
  set(query: string, matches: boolean): void;
  /** Set several queries, then fire the changed ones. */
  setAll(queries: Readonly<Record<string, boolean>>): void;
  /** Fire `change` on every list of `query` with its current result — even when nothing changed (a spurious notification). */
  fire(query: string): void;
  /** The current result of `query` (unknown queries: `false`). */
  matches(query: string): boolean;
  /** The live `change` listeners (`addEventListener` + `addListener`; not `onchange`) on `query`'s lists, or on every list. */
  listenerCount(query?: string): number;
  /** Per-method call counts since install. */
  readonly calls: MatchMediaCalls;
  restore(): void;
}

/** Options for {@link stubMatchMedia}. */
export interface MatchMediaOptions {
  /** `true` — the lists have NO `addEventListener` / `removeEventListener` (old Safari: `addListener` / `removeListener` only). */
  isLegacy?: boolean;
}

/**
 * Replace `window.matchMedia` with a controllable one: every query answers from `queries`
 * (unknown → `false`), and `set()` fires `change` on the lists of that query
 * (`addEventListener('change')`, `addListener`, `onchange`); `fire()` notifies without a change.
 * `listenerCount()` / `calls` show what the code attached and detached. Core's environment
 * snapshot is reset so it reads the stub (install before mounting).
 */
export function stubMatchMedia(queries: Readonly<Record<string, boolean>> = {}, opts: MatchMediaOptions = {}): MatchMediaStub {
  const state = new Map<string, boolean>(Object.entries(queries));
  const lists = new Map<string, Set<MediaQueryList>>();
  const listeners = new WeakMap<MediaQueryList, Set<EventListenerOrEventListenerObject>>();
  const calls = { matchMedia: 0, addEventListener: 0, removeEventListener: 0, addListener: 0, removeListener: 0 };
  const make = (query: string): MediaQueryList => {
    const own = new Set<EventListenerOrEventListenerObject>();
    const modern = {
      addEventListener: (type: string, listener: EventListenerOrEventListenerObject | null) => {
        calls.addEventListener++;
        if (type === 'change' && listener) own.add(listener);
      },
      removeEventListener: (type: string, listener: EventListenerOrEventListenerObject | null) => {
        calls.removeEventListener++;
        if (type === 'change' && listener) own.delete(listener);
      },
      dispatchEvent: () => true,
    };
    const mql = {
      media: query,
      get matches() {
        return state.get(query) ?? false;
      },
      onchange: null as ((this: MediaQueryList, ev: MediaQueryListEvent) => unknown) | null,
      ...(opts.isLegacy ? {} : modern),
      addListener: (listener: EventListener | null) => {
        calls.addListener++;
        if (listener) own.add(listener);
      },
      removeListener: (listener: EventListener | null) => {
        calls.removeListener++;
        if (listener) own.delete(listener);
      },
    } as unknown as MediaQueryList;
    listeners.set(mql, own);
    let set = lists.get(query);
    if (!set) lists.set(query, (set = new Set()));
    set.add(mql);
    return mql;
  };
  const fire = (query: string): void => {
    const matches = state.get(query) ?? false;
    for (const mql of [...(lists.get(query) ?? [])]) {
      const event = { type: 'change', matches, media: query } as unknown as MediaQueryListEvent;
      for (const listener of [...(listeners.get(mql) ?? [])]) {
        if (typeof listener === 'function') listener.call(mql, event);
        else listener.handleEvent(event);
      }
      mql.onchange?.call(mql, event);
    }
  };
  const listenerCount = (query?: string): number => {
    const queried = query === undefined ? [...lists.values()] : [lists.get(query) ?? new Set<MediaQueryList>()];
    let count = 0;
    for (const set of queried) for (const mql of set) count += listeners.get(mql)?.size ?? 0;
    return count;
  };
  const restoreProperty = snapshotProperty(window, 'matchMedia');
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => {
      calls.matchMedia++;
      return make(query);
    },
  });
  __resetEnvironment();
  const restore = restorable(() => {
    restoreProperty();
    __resetEnvironment();
  });
  const setAll = (next: Readonly<Record<string, boolean>>): void => {
    const changed: string[] = [];
    for (const [query, matches] of Object.entries(next)) {
      if ((state.get(query) ?? false) !== matches) changed.push(query);
      state.set(query, matches);
    }
    for (const query of changed) fire(query);
  };
  return {
    set: (query, matches) => setAll({ [query]: matches }),
    setAll,
    fire,
    matches: (query) => state.get(query) ?? false,
    listenerCount,
    calls,
    restore,
  };
}

// ── viewport ─────────────────────────────────────────────────────────────────

/** A viewport size for {@link stubViewport}. */
export interface ViewportSize {
  width: number;
  height: number;
}

/** A controllable viewport size (see {@link stubViewport}). */
export interface ViewportStub {
  /** Change the size and dispatch `resize` on `window`. */
  set(size: Partial<ViewportSize>): void;
  restore(): void;
}

/** Set `window.innerWidth` / `innerHeight` (and `document.documentElement.clientWidth` / `clientHeight`); `set()` resizes and fires `resize`. */
export function stubViewport(size: ViewportSize): ViewportStub {
  const root = document.documentElement;
  const restores = [
    snapshotProperty(window, 'innerWidth'),
    snapshotProperty(window, 'innerHeight'),
    snapshotProperty(root, 'clientWidth'),
    snapshotProperty(root, 'clientHeight'),
  ];
  let current: ViewportSize = { ...size };
  const apply = (): void => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, get: () => current.width });
    Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => current.height });
    Object.defineProperty(root, 'clientWidth', { configurable: true, get: () => current.width });
    Object.defineProperty(root, 'clientHeight', { configurable: true, get: () => current.height });
  };
  apply();
  const restore = restorable(() => {
    for (const r of restores) r();
  });
  return {
    set(next) {
      current = { ...current, ...next };
      window.dispatchEvent(new Event('resize'));
    },
    restore,
  };
}

// ── ResizeObserver + element sizes ───────────────────────────────────────────

/** A hand-built entry for {@link StubResizeObserver.deliver}. */
export interface ResizeEntryInit {
  target: Element;
  /**
   * The entry's logical border box. Left out → the {@link setElementSize} size (inline = width);
   * `null` → an entry WITHOUT `borderBoxSize` (an old engine — the code falls back to measuring).
   */
  borderBoxSize?: { inlineSize: number; blockSize: number } | null;
}

/** The stubbed `ResizeObserver` instances (see {@link stubResizeObserver}). */
export interface ResizeObserverStub {
  /** Every observer created while the stub is installed, in creation order. */
  readonly observers: readonly StubResizeObserver[];
  /** Deliver an entry for each element to every observer watching it (its current {@link setElementSize} size). */
  trigger(...elements: Element[]): void;
  restore(): void;
}

/** One stubbed observer. */
export interface StubResizeObserver {
  /** The elements it observes now. */
  readonly observed: ReadonlySet<Element>;
  /**
   * Call THIS observer's callback once with exactly these entries (an element → its
   * {@link setElementSize} size) — whether or not it observes them, like a delivery already in flight.
   * One call with several entries = one multi-target delivery.
   */
  deliver(...entries: (Element | ResizeEntryInit)[]): void;
}

/** Options for {@link setElementSize}. */
export interface SetElementSizeOptions {
  /** `false` — change the size only; deliver later with `trigger()` / `deliver()`. Default `true`. */
  shouldDeliver?: boolean;
}

/** The size per element set by {@link setElementSize}. */
const sizes = new WeakMap<Element, { width: number; height: number }>();
/** The installed stub's delivery, or `null`. */
let deliverInstalled: ((elements: Element[]) => void) | null = null;

/** A `ResizeObserverEntry` for `init` (the element's {@link setElementSize} size unless the box is given). */
function entryOf(init: Element | ResizeEntryInit): ResizeObserverEntry {
  const { target, borderBoxSize } = init instanceof Element ? { target: init, borderBoxSize: undefined } : init;
  const size = sizes.get(target) ?? { width: 0, height: 0 };
  const box = borderBoxSize === undefined ? { inlineSize: size.width, blockSize: size.height } : borderBoxSize;
  const width = box ? box.inlineSize : size.width;
  const height = box ? box.blockSize : size.height;
  const entry: Record<string, unknown> = {
    target,
    contentRect: { x: 0, y: 0, top: 0, left: 0, width, height, right: width, bottom: height },
  };
  if (box) {
    entry.borderBoxSize = [box];
    entry.contentBoxSize = [box];
    entry.devicePixelContentBoxSize = [box];
  }
  return entry as unknown as ResizeObserverEntry;
}

/**
 * Install a controllable `ResizeObserver` (jsdom ships none; happy-dom's never fires): an
 * observer delivers only when {@link setElementSize} resizes an element it watches, on
 * `trigger()`, or on its own `deliver()` — synchronously, entries carrying `borderBoxSize` /
 * `contentRect`. `{ isAvailable: false }` removes `ResizeObserver` instead (the no-observer / SSR
 * path). Core's shared element-size observer is reset so it is rebuilt on the stub (install before mounting).
 */
export function stubResizeObserver(opts: { isAvailable?: boolean } = {}): ResizeObserverStub {
  const observers: (StubResizeObserver & { cb: ResizeObserverCallback; self: ResizeObserver })[] = [];
  class StubObserver {
    readonly observed = new Set<Element>();
    readonly #record: StubResizeObserver & { cb: ResizeObserverCallback; self: ResizeObserver };
    constructor(cb: ResizeObserverCallback) {
      const self = this as unknown as ResizeObserver;
      this.#record = {
        observed: this.observed,
        cb,
        self,
        deliver: (...entries) => cb(entries.map(entryOf), self),
      };
      observers.push(this.#record);
    }
    observe(el: Element): void {
      this.observed.add(el);
    }
    unobserve(el: Element): void {
      this.observed.delete(el);
    }
    disconnect(): void {
      this.observed.clear();
    }
  }
  const trigger = (elements: Element[]): void => {
    for (const observer of [...observers]) {
      const entries = elements.filter((el) => observer.observed.has(el)).map(entryOf);
      if (entries.length) observer.cb(entries, observer.self);
    }
  };
  const restoreProperty = snapshotProperty(globalThis, 'ResizeObserver');
  const isAvailable = opts.isAvailable !== false;
  Object.defineProperty(globalThis, 'ResizeObserver', { configurable: true, writable: true, value: isAvailable ? StubObserver : undefined });
  __resetElementSizeObservers();
  if (isAvailable) deliverInstalled = trigger;
  const restore = restorable(() => {
    if (deliverInstalled === trigger) deliverInstalled = null;
    restoreProperty();
    __resetElementSizeObservers();
  });
  return {
    observers,
    trigger: (...elements) => trigger(elements),
    restore,
  };
}

/**
 * Give `el` a layout size — `offsetWidth` / `offsetHeight`, `clientWidth` / `clientHeight` and
 * `getBoundingClientRect()` (writable, so a test can model a transform) — and, under
 * {@link stubResizeObserver}, deliver the resize to the observers watching it (unless
 * `{ shouldDeliver: false }`). Undone by `cleanup()`.
 */
export function setElementSize(el: Element, width: number, height: number, opts: SetElementSizeOptions = {}): void {
  if (!sizes.has(el)) {
    const keys = ['offsetWidth', 'offsetHeight', 'clientWidth', 'clientHeight', 'getBoundingClientRect'] as const;
    const restores = keys.map((key) => snapshotProperty(el, key));
    restorable(() => {
      for (const r of restores) r();
      sizes.delete(el);
    });
    const size = (): { width: number; height: number } => sizes.get(el) ?? { width: 0, height: 0 };
    Object.defineProperty(el, 'offsetWidth', { configurable: true, get: () => size().width });
    Object.defineProperty(el, 'offsetHeight', { configurable: true, get: () => size().height });
    Object.defineProperty(el, 'clientWidth', { configurable: true, get: () => size().width });
    Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => size().height });
    Object.defineProperty(el, 'getBoundingClientRect', {
      configurable: true,
      writable: true,
      value: () => {
        const { width: w, height: h } = size();
        return { x: 0, y: 0, top: 0, left: 0, width: w, height: h, right: w, bottom: h, toJSON: () => ({}) } as DOMRect;
      },
    });
  }
  sizes.set(el, { width, height });
  if (opts.shouldDeliver !== false) deliverInstalled?.([el]);
}

// ── animation frames ─────────────────────────────────────────────────────────

/** A controllable frame queue (see {@link stubAnimationFrames}). */
export interface AnimationFramesStub {
  /** Frames queued and not yet run. */
  readonly pending: number;
  /** Every `requestAnimationFrame()` call since install (run, pending or cancelled). */
  readonly requests: number;
  /** Every `cancelAnimationFrame()` call since install that cancelled a pending frame. */
  readonly cancels: number;
  /** Run the frames queued so far (one frame; callbacks they queue wait for the next flush). Returns how many ran. */
  flush(): number;
  restore(): void;
}

/**
 * Replace `requestAnimationFrame` / `cancelAnimationFrame` with a manual queue that runs only on
 * `flush()`. `{ isAvailable: false }` removes them instead (the no-rAF fallback paths).
 * `afterRemovalCheck()` flushes the queue itself.
 */
export function stubAnimationFrames(opts: { isAvailable?: boolean } = {}): AnimationFramesStub {
  const queue = new Map<number, FrameRequestCallback>();
  let seq = 0;
  let requests = 0;
  let cancels = 0;
  const restores = [snapshotProperty(globalThis, 'requestAnimationFrame'), snapshotProperty(globalThis, 'cancelAnimationFrame')];
  const flush = (): number => {
    const batch = [...queue];
    queue.clear();
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    for (const [, cb] of batch) cb(now);
    return batch.length;
  };
  if (opts.isAvailable === false) {
    Object.defineProperty(globalThis, 'requestAnimationFrame', { configurable: true, writable: true, value: undefined });
    Object.defineProperty(globalThis, 'cancelAnimationFrame', { configurable: true, writable: true, value: undefined });
  } else {
    Object.defineProperty(globalThis, 'requestAnimationFrame', {
      configurable: true,
      writable: true,
      value: (cb: FrameRequestCallback) => {
        requests++;
        queue.set(++seq, cb);
        return seq;
      },
    });
    Object.defineProperty(globalThis, 'cancelAnimationFrame', {
      configurable: true,
      writable: true,
      value: (id: number) => {
        if (queue.delete(id)) cancels++;
      },
    });
    setFrameStub(flush);
  }
  const restore = restorable(() => {
    setFrameStub(null);
    for (const r of restores) r();
  });
  return {
    get pending() {
      return queue.size;
    },
    get requests() {
      return requests;
    },
    get cancels() {
      return cancels;
    },
    flush,
    restore,
  };
}

// ── clipboard ────────────────────────────────────────────────────────────────

/** A stubbed `navigator.clipboard` (see {@link stubClipboard}). */
export interface ClipboardStub {
  /** Every `writeText()` text, in order. */
  readonly writes: readonly string[];
  /** The clipboard text (`readText()` answers it; `writeText()` sets it). */
  text: string;
  /** `true` — `writeText()` / `readText()` reject (permission denied). */
  isRejecting: boolean;
  restore(): void;
}

/**
 * Install `navigator.clipboard` with `writeText` / `readText` recording into the returned handle.
 * `{ isAvailable: false }` makes `navigator.clipboard` `undefined` instead (no async Clipboard API —
 * an insecure context / an old engine: the fallback paths).
 */
export function stubClipboard(opts: { text?: string; isRejecting?: boolean; isAvailable?: boolean } = {}): ClipboardStub {
  const writes: string[] = [];
  const handle = {
    writes,
    text: opts.text ?? '',
    isRejecting: opts.isRejecting ?? false,
  } as unknown as ClipboardStub;
  const clipboard = {
    writeText: async (text: string): Promise<void> => {
      if (handle.isRejecting) throw new DOMException('Write permission denied.', 'NotAllowedError');
      writes.push(String(text));
      handle.text = String(text);
    },
    readText: async (): Promise<string> => {
      if (handle.isRejecting) throw new DOMException('Read permission denied.', 'NotAllowedError');
      return handle.text;
    },
  };
  const restoreProperty = snapshotProperty(navigator, 'clipboard');
  const isAvailable = opts.isAvailable !== false;
  Object.defineProperty(navigator, 'clipboard', { configurable: true, get: () => (isAvailable ? clipboard : undefined) });
  handle.restore = restorable(restoreProperty);
  return handle;
}

// ── ElementInternals ─────────────────────────────────────────────────────────

/** A stand-in `ElementInternals` (see {@link stubElementInternals}). */
export interface ElementInternalsStub {
  readonly willValidate: boolean;
  readonly validity: ValidityState;
  readonly validationMessage: string;
  readonly states: Set<string>;
  readonly labels: NodeList | readonly Element[];
  readonly shadowRoot: ShadowRoot | null;
  ariaRequired: string | null;
  setValidity(flags?: ValidityStateFlags, message?: string, anchor?: HTMLElement): void;
  checkValidity(): boolean;
  reportValidity(): boolean;
  setFormValue(value: unknown, state?: unknown): void;
  /** How many times the element called `attachInternals()` (core attaches once). */
  readonly attachCount: number;
  /** The last `setFormValue()` value / state. */
  readonly formValue: unknown;
  readonly formState: unknown;
  /** Every `setValidity()` call's arguments, as passed. */
  readonly validityCalls: readonly (readonly unknown[])[];
  restore(): void;
}

/**
 * Give `el` a browser-like `ElementInternals` (jsdom / happy-dom don't wire constraint
 * validation): `el.attachInternals()` returns the stub — call this BEFORE the element connects
 * (core attaches on connect). It RECORDS what the code does: `attachCount`, every `setValidity`
 * call (stored like a browser: a message is required while invalid, an anchor outside the
 * element throws `NotFoundError`; `checkValidity()` / `reportValidity()` fire a cancelable
 * `invalid` when invalid), `setFormValue`, `states`, `ariaRequired`. There is no `form`: form
 * association is the browser's — test `el.form` end-to-end with a real `<form>` (rulebook C-TE-14).
 * `{ isAvailable: false }` removes `attachInternals` instead (SSR / an engine without it).
 */
export function stubElementInternals(el: HTMLElement, opts: { isAvailable?: boolean } = {}): ElementInternalsStub {
  let flags: ValidityStateFlags = {};
  let message = '';
  let attachCount = 0;
  let formValue: unknown;
  let formState: unknown;
  const validityCalls: (readonly unknown[])[] = [];
  const isValid = (): boolean => !Object.values(flags).some(Boolean);
  const internals: ElementInternalsStub = {
    willValidate: true,
    get validity() {
      return { ...flags, valid: isValid() } as unknown as ValidityState;
    },
    get validationMessage() {
      return message;
    },
    states: new Set<string>(),
    labels: [],
    get shadowRoot() {
      return el.shadowRoot;
    },
    ariaRequired: null,
    setValidity(...args: [ValidityStateFlags?, string?, HTMLElement?]) {
      validityCalls.push(args);
      const [next = {}, msg, anchor] = args;
      const isInvalid = Object.values(next).some(Boolean);
      if (isInvalid && !msg) throw new TypeError("Failed to execute 'setValidity': the message must be non-empty when a flag is set");
      if (anchor && !el.contains(anchor) && !el.shadowRoot?.contains(anchor)) {
        throw new DOMException("Failed to execute 'setValidity': the anchor isn't a shadow-including descendant", 'NotFoundError');
      }
      flags = { ...next };
      message = isInvalid ? msg! : '';
    },
    checkValidity() {
      if (isValid()) return true;
      el.dispatchEvent(new Event('invalid', { cancelable: true }));
      return false;
    },
    reportValidity() {
      return internals.checkValidity();
    },
    setFormValue(value: unknown, state?: unknown) {
      formValue = value;
      formState = state === undefined ? value : state;
    },
    get attachCount() {
      return attachCount;
    },
    get formValue() {
      return formValue;
    },
    get formState() {
      return formState;
    },
    validityCalls,
    restore: () => {},
  };
  const restoreProperty = snapshotProperty(el, 'attachInternals');
  Object.defineProperty(el, 'attachInternals', {
    configurable: true,
    writable: true,
    value: opts.isAvailable === false ? undefined : () => {
      attachCount += 1;
      return internals as unknown as ElementInternals;
    },
  });
  internals.restore = restorable(restoreProperty);
  return internals;
}
