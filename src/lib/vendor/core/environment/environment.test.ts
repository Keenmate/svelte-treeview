import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  classifyDevice,
  __resetEnvironment,
  getEnvironment,
  observeEnvironment,
  observeViewport,
  TABLET_MIN_SHORT_SIDE,
  type EnvironmentSnapshot,
} from './environment.js';
import {
  captureConsole,
  cleanup,
  resetPageState,
  stubAnimationFrames,
  stubMatchMedia,
  stubViewport,
  type AnimationFramesStub,
  type ViewportStub,
} from '../testing/index.js';

/** The page settings (SPEC §12.9) — what an app writes. */
function setBreakpoints(map: Record<string, number> | null): void {
  window.components!.breakpoints = map;
}

// jsdom has no matchMedia and no layout — drive both with /testing's stubs.
type MediaState = Record<string, boolean>;

let viewport: ViewportStub;

/** Resize the viewport (fires `resize` — harmless while nothing listens). */
function setWidth(px: number): void {
  viewport.set({ width: px });
}

/** Media state for a mouse-driven desktop at 1200px, landscape. */
const DESKTOP: MediaState = {
  '(pointer: coarse)': false,
  '(pointer: fine)': true,
  '(any-pointer: coarse)': false,
  '(hover: hover)': true,
  '(orientation: portrait)': false,
};

/** Media state for a touch-first phone, portrait. */
const PHONE: MediaState = {
  '(pointer: coarse)': true,
  '(pointer: fine)': false,
  '(any-pointer: coarse)': true,
  '(hover: hover)': false,
  '(orientation: portrait)': true,
};

beforeEach(() => {
  viewport = stubViewport({ width: 1200, height: 768 });
});

afterEach(() => {
  cleanup();
  resetPageState();
  vi.unstubAllGlobals();
});

describe('capability detection', () => {
  it('reports a mouse desktop as fine-pointer, hoverable, not touch-primary', () => {
    stubMatchMedia({ ...DESKTOP });
    const env = getEnvironment();
    expect(env.pointer).toBe('fine');
    expect(env.canHover).toBe(true);
    expect(env.hasCoarsePointer).toBe(false);
    expect(env.isTouchPrimary).toBe(false);
    expect(env.orientation).toBe('landscape');
  });

  it('flags a coarse + no-hover device as touch-primary', () => {
    stubMatchMedia({ ...PHONE });
    const env = getEnvironment();
    expect(env.pointer).toBe('coarse');
    expect(env.canHover).toBe(false);
    expect(env.isTouchPrimary).toBe(true);
    expect(env.orientation).toBe('portrait');
  });

  it('isTouchPrimary stays true on a WIDE (landscape) phone — capability beats width', () => {
    setWidth(1000); // wide enough to be "desktop" by width alone
    stubMatchMedia({ ...PHONE, '(orientation: portrait)': false });
    const env = getEnvironment();
    expect(env.breakpoint).toBe('tablet'); // width says tablet…
    expect(env.isTouchPrimary).toBe(true); // …but capability still says touch-first
  });

  it('a touchscreen laptop (coarse available, but hover + fine primary) is NOT touch-primary', () => {
    stubMatchMedia({
      '(pointer: coarse)': false,
      '(pointer: fine)': true,
      '(any-pointer: coarse)': true,
      '(hover: hover)': true,
      '(orientation: portrait)': false,
    });
    const env = getEnvironment();
    expect(env.hasCoarsePointer).toBe(true);
    expect(env.isTouchPrimary).toBe(false);
  });
});

describe('breakpoints', () => {
  it('resolves the default buckets by width', () => {
    stubMatchMedia({ ...DESKTOP });
    setWidth(500);
    expect(getEnvironment().breakpoint).toBe('mobile');
    stubMatchMedia({ ...DESKTOP }); // a fresh stub resets the environment snapshot
    setWidth(800);
    expect(getEnvironment().breakpoint).toBe('tablet');
    stubMatchMedia({ ...DESKTOP });
    setWidth(1600);
    expect(getEnvironment().breakpoint).toBe('desktop');
  });

  it('honors a custom breakpoint map', () => {
    stubMatchMedia({ ...DESKTOP });
    setBreakpoints({ compact: 480, wide: Infinity });
    setWidth(400);
    expect(getEnvironment().breakpoint).toBe('compact');
    setWidth(1000);
    expect(getEnvironment().breakpoint).toBe('wide');
  });

  it('defaults to the pure-css lines: mobile ≤ 768, tablet ≤ 1024', () => {
    stubMatchMedia({ ...DESKTOP });
    setWidth(768);
    expect(getEnvironment().breakpoint).toBe('mobile');
    setWidth(769);
    expect(getEnvironment().breakpoint).toBe('tablet');
    setWidth(1025);
    expect(getEnvironment().breakpoint).toBe('desktop');
  });

  describe('base tokens', () => {
    const root = () => document.documentElement.style;
    afterEach(() => {
      root().removeProperty('--base-breakpoint-mobile');
      root().removeProperty('--base-breakpoint-tablet');
    });

    it('reads --base-breakpoint-mobile / --base-breakpoint-tablet on the first snapshot', () => {
      root().setProperty('--base-breakpoint-mobile', '600px');
      root().setProperty('--base-breakpoint-tablet', ' 900px ');
      stubMatchMedia({ ...DESKTOP });
      setWidth(700);
      expect(getEnvironment().breakpoint).toBe('tablet');
      setWidth(950);
      expect(getEnvironment().breakpoint).toBe('desktop');
    });

    it('keeps the default for an absent or unparsable token', () => {
      root().setProperty('--base-breakpoint-mobile', '48em');
      root().setProperty('--base-breakpoint-tablet', '1200');
      stubMatchMedia({ ...DESKTOP });
      setWidth(700);
      expect(getEnvironment().breakpoint).toBe('mobile'); // 48em ignored → 768
      setWidth(1100);
      expect(getEnvironment().breakpoint).toBe('tablet'); // unitless 1200 accepted
    });

    it('after the page has loaded: absent tokens settle on the defaults, a later change is not picked up', () => {
      stubMatchMedia({ ...DESKTOP });
      setWidth(700);
      expect(getEnvironment().breakpoint).toBe('mobile');
      root().setProperty('--base-breakpoint-mobile', '600px');
      expect(getEnvironment().breakpoint).toBe('mobile');
    });

    // Review V-13: CSS applied late during page load (Vite dev injects it from JS) used to lock in the defaults.
    describe('while the page is still loading', () => {
      let readyState: ReturnType<typeof vi.spyOn>;
      beforeEach(() => {
        readyState = vi.spyOn(document, 'readyState', 'get').mockReturnValue('loading');
      });
      afterEach(() => readyState.mockRestore());

      it('keeps re-reading until the tokens are found', () => {
        stubMatchMedia({ ...DESKTOP });
        setWidth(700);
        expect(getEnvironment().breakpoint).toBe('mobile'); // no tokens yet → defaults
        root().setProperty('--base-breakpoint-mobile', '600px');
        expect(getEnvironment().breakpoint).toBe('tablet'); // found → applied and settled
        root().setProperty('--base-breakpoint-mobile', '650px');
        setWidth(620);
        expect(getEnvironment().breakpoint).toBe('tablet'); // settled: 600 stays
      });

      it('takes a final read on load, notifies subscribers when the bucket moved, then stops', () => {
        stubMatchMedia({ ...DESKTOP });
        setWidth(700);
        const seen: string[] = [];
        const unsub = observeEnvironment((env) => seen.push(env.breakpoint));
        root().setProperty('--base-breakpoint-mobile', '600px'); // arrives, but nothing re-reads yet
        readyState.mockReturnValue('complete');
        window.dispatchEvent(new Event('load'));
        expect(seen).toEqual(['mobile', 'tablet']);
        root().setProperty('--base-breakpoint-mobile', '800px');
        setWidth(701); // fires resize
        expect(getEnvironment().breakpoint).toBe('tablet'); // locked after load
        unsub();
      });

      it('no tokens by load → the defaults, settled', () => {
        stubMatchMedia({ ...DESKTOP });
        setWidth(700);
        getEnvironment();
        readyState.mockReturnValue('complete');
        window.dispatchEvent(new Event('load'));
        root().setProperty('--base-breakpoint-mobile', '600px');
        expect(getEnvironment().breakpoint).toBe('mobile');
      });
    });

    it('setBreakpoints() wins over the tokens', () => {
      root().setProperty('--base-breakpoint-mobile', '600px');
      stubMatchMedia({ ...DESKTOP }); // first: installing resets the environment, breakpoints included
      setBreakpoints({ mobile: 900, desktop: Infinity });
      setWidth(700);
      expect(getEnvironment().breakpoint).toBe('mobile');
    });
  });
});

describe('observeEnvironment', () => {
  it('fires immediately with the current snapshot, then on change', () => {
    const media = stubMatchMedia({ ...PHONE });
    const seen: string[] = [];
    const unsub = observeEnvironment((env) => seen.push(env.orientation));
    expect(seen).toEqual(['portrait']); // immediate

    media.set('(orientation: portrait)', false);
    expect(seen).toEqual(['portrait', 'landscape']);
    unsub();
  });

  it('can opt out of the immediate fire', () => {
    stubMatchMedia({ ...DESKTOP });
    const seen: unknown[] = [];
    const unsub = observeEnvironment((env) => seen.push(env), { shouldFireImmediately: false });
    expect(seen).toHaveLength(0);
    unsub();
  });

  it('does not notify when nothing actually changed', () => {
    const media = stubMatchMedia({ ...DESKTOP });
    const cb = vi.fn();
    const unsub = observeEnvironment(cb);
    cb.mockClear();
    media.fire('(hover: hover)'); // recompute, but no field changed
    expect(cb).not.toHaveBeenCalled();
    unsub();
  });

  it('a throwing listener is logged and the others still hear the change', () => {
    const media = stubMatchMedia({ ...PHONE });
    const error = captureConsole(['error']);
    const seen: string[] = [];
    const unsubBad = observeEnvironment(() => {
      throw new Error('boom');
    }, { shouldFireImmediately: false });
    const unsubGood = observeEnvironment((env) => seen.push(env.orientation), { shouldFireImmediately: false });

    expect(() => media.set('(orientation: portrait)', false)).not.toThrow();
    expect(seen).toEqual(['landscape']);
    expect(error.records.flatMap((r) => r.args).join(' ')).toContain('environment listener threw');
    unsubBad();
    unsubGood();
  });

  it('detaches media listeners when the last subscriber leaves', () => {
    const media = stubMatchMedia({ ...DESKTOP });
    const a = observeEnvironment(() => {});
    const b = observeEnvironment(() => {});
    expect(media.listenerCount()).toBeGreaterThan(0);
    a();
    expect(media.listenerCount()).toBeGreaterThan(0); // b still subscribed
    b();
    expect(media.listenerCount()).toBe(0); // the last unsubscribe removed every media listener
  });

  it('re-notifies subscribers when breakpoints are reconfigured', () => {
    stubMatchMedia({ ...DESKTOP });
    setWidth(800);
    const seen: string[] = [];
    const unsub = observeEnvironment((env) => seen.push(env.breakpoint));
    expect(seen).toEqual(['tablet']);
    setBreakpoints({ mobile: 900, desktop: Infinity });
    expect(seen).toEqual(['tablet', 'mobile']);
    unsub();
  });

  it('window.components.breakpoints (owned by one copy of core) moves another copy too', async () => {
    stubMatchMedia({ ...DESKTOP });
    setWidth(800);
    vi.resetModules();
    const other = await import('./environment.js'); // a second module instance = another bundle
    expect(other.getEnvironment).not.toBe(getEnvironment);
    const seen: string[] = [];
    const unsub = other.observeEnvironment((env) => seen.push(env.breakpoint));
    setBreakpoints({ mobile: 900, desktop: Infinity }); // the accessor this copy published
    expect(seen).toEqual(['tablet', 'mobile']); // heard km-breakpoints-change
    expect(other.getEnvironment().breakpoint).toBe('mobile');
    unsub();
  });

  it('window.components.breakpoints reads back the page map; null goes back to the defaults; junk warns and is ignored', () => {
    stubMatchMedia({ ...DESKTOP });
    setWidth(800);
    expect(window.components!.breakpoints).toBeNull();
    setBreakpoints({ mobile: 900, desktop: Infinity });
    expect(window.components!.breakpoints).toEqual({ mobile: 900, desktop: Infinity });
    expect(getEnvironment().breakpoint).toBe('mobile');
    const log = captureConsole(['warn']);
    (window.components as Record<string, unknown>).breakpoints = { mobile: '900px' };
    expect(log.lines().join(' ')).toContain('window.components.breakpoints');
    log.restore();
    expect(getEnvironment().breakpoint).toBe('mobile'); // kept
    setBreakpoints(null);
    expect(window.components!.breakpoints).toBeNull();
    expect(getEnvironment().breakpoint).toBe('tablet');
    expect(Object.keys(window.components!)).not.toContain('breakpoints'); // non-enumerable
  });

  it('a copy that subscribes later uses the page-wide table', async () => {
    stubMatchMedia({ ...DESKTOP });
    setWidth(800);
    setBreakpoints({ mobile: 900, desktop: Infinity });
    vi.resetModules();
    const other = await import('./environment.js');
    expect(other.getEnvironment().breakpoint).toBe('mobile');
  });

  it('re-resolves the cached breakpoint when only viewport subscribers are live', () => {
    stubMatchMedia({ ...DESKTOP });
    setWidth(800);
    const unsub = observeViewport(() => {});
    expect(getEnvironment().breakpoint).toBe('tablet');
    setBreakpoints({ mobile: 900, desktop: Infinity });
    expect(getEnvironment().breakpoint).toBe('mobile');
    unsub();
  });

  it('drops a resize frame queued before the last unsubscribe', () => {
    stubMatchMedia({ ...DESKTOP });
    const frames = stubAnimationFrames();
    const unsub = observeEnvironment(() => {});
    setWidth(500); // resize queues a recompute frame
    unsub(); // last subscriber — listeners and cache released
    frames.flush();
    setWidth(1200);
    // A stale frame would have re-cached the 500px snapshot nobody observes.
    expect(getEnvironment().viewportWidth).toBe(1200);
  });
});

describe('observeViewport (continuous, throttled)', () => {
  // Drive the rAF-coalesced resize handler synchronously, and the 30ms throttle
  // via fake timers, so both are deterministic in jsdom (which has no layout).
  let frames: AnimationFramesStub;
  beforeEach(() => {
    vi.useFakeTimers();
    frames = stubAnimationFrames();
  });
  afterEach(() => {
    frames.restore(); // before the fake timers go (the stub snapshot holds their rAF)
    vi.useRealTimers();
  });

  function fireResize(px: number): void {
    setWidth(px); // fires resize
    frames.flush();
  }

  it('fires immediately, then on raw width change (leading edge)', () => {
    stubMatchMedia({ ...DESKTOP });
    const seen: number[] = [];
    const unsub = observeViewport((env) => seen.push(env.viewportWidth));
    expect(seen).toEqual([1200]); // immediate
    fireResize(1100);
    expect(seen).toEqual([1200, 1100]); // leading-edge fire, no timer wait
    unsub();
  });

  it('a throwing viewport listener is logged and the others still fire', () => {
    stubMatchMedia({ ...DESKTOP });
    const error = captureConsole(['error']);
    const seen: number[] = [];
    const unsubBad = observeViewport(() => {
      throw new Error('boom');
    }, { shouldFireImmediately: false });
    const unsubGood = observeViewport((env) => seen.push(env.viewportWidth), { shouldFireImmediately: false });
    expect(() => fireResize(1100)).not.toThrow();
    expect(seen).toEqual([1100]);
    expect(error.records.flatMap((r) => r.args).join(' ')).toContain('environment listener threw');
    unsubBad();
    unsubGood();
  });

  it('throttles a resize burst to one leading + one trailing notify', () => {
    stubMatchMedia({ ...DESKTOP });
    const seen: number[] = [];
    const unsub = observeViewport((env) => seen.push(env.viewportWidth), { shouldFireImmediately: false });
    fireResize(1100); // leading — fires now
    fireResize(1050); // within 30ms — schedules a trailing notify
    fireResize(1000); // within 30ms — coalesced into that same trailing
    expect(seen).toEqual([1100]);
    vi.advanceTimersByTime(30);
    expect(seen).toEqual([1100, 1000]); // trailing carries the settled width
    unsub();
  });

  it('does NOT wake environmentChanged subscribers on a pure width change', () => {
    stubMatchMedia({ ...DESKTOP });
    const envSeen = vi.fn();
    const vpSeen = vi.fn();
    const dropEnv = observeEnvironment(envSeen, { shouldFireImmediately: false });
    const dropVp = observeViewport(vpSeen, { shouldFireImmediately: false });
    fireResize(1100); // width changed, breakpoint still 'desktop'
    expect(envSeen).not.toHaveBeenCalled();
    expect(vpSeen).toHaveBeenCalledTimes(1);
    dropEnv();
    dropVp();
  });

  it('still wakes environmentChanged when a width change crosses a breakpoint', () => {
    stubMatchMedia({ ...DESKTOP });
    const seen: string[] = [];
    const unsub = observeEnvironment((env) => seen.push(env.breakpoint), { shouldFireImmediately: false });
    fireResize(500); // desktop → mobile bucket
    expect(seen).toEqual(['mobile']);
    unsub();
  });

  it('wakes environmentChanged when the device class flips inside one width bucket (foldable opening)', () => {
    stubMatchMedia({ ...PHONE });
    viewport.set({ width: 390, height: 844 });
    const seen: string[] = [];
    const unsub = observeEnvironment((env) => seen.push(`${env.breakpoint}/${classifyDevice(env)}`), { shouldFireImmediately: false });
    fireResize(720); // still the `mobile` width bucket, but the short side is now ≥ 600
    expect(seen).toEqual(['mobile/tablet']);
    unsub();
  });

  it('keeps the shared resize listener alive while either channel has a subscriber', () => {
    stubMatchMedia({ ...DESKTOP });
    const vpSeen = vi.fn();
    const dropEnv = observeEnvironment(() => {}, { shouldFireImmediately: false });
    const dropVp = observeViewport(vpSeen, { shouldFireImmediately: false });
    dropEnv(); // discrete channel gone; viewport channel still live
    fireResize(1100);
    expect(vpSeen).toHaveBeenCalledTimes(1); // resize still observed
    dropVp();
  });
});

describe('OS detection (UA hint)', () => {
  function stubNavigator(nav: Partial<Navigator> & { userAgentData?: { platform?: string } }): void {
    vi.stubGlobal('navigator', nav);
  }

  it('reads Client Hints platform when present', () => {
    stubNavigator({ userAgentData: { platform: 'Windows' }, maxTouchPoints: 0, userAgent: '' });
    stubMatchMedia({ ...DESKTOP });
    const env = getEnvironment();
    expect(env.os).toBe('windows');
    expect(env.isApple).toBe(false);
    expect(env.isAndroid).toBe(false);
  });

  it('treats a macOS Client Hint WITH touch as an iPad (masquerade correction)', () => {
    stubNavigator({ userAgentData: { platform: 'macOS' }, maxTouchPoints: 5, userAgent: '' });
    stubMatchMedia({ ...PHONE });
    const env = getEnvironment();
    expect(env.os).toBe('ios');
    expect(env.isApple).toBe(true);
  });

  it('reports a real Mac (no touch) as macos', () => {
    stubNavigator({ userAgentData: { platform: 'macOS' }, maxTouchPoints: 0, userAgent: '' });
    stubMatchMedia({ ...DESKTOP });
    expect(getEnvironment().os).toBe('macos');
    expect(getEnvironment().isApple).toBe(true);
  });

  it('falls back to the UA string for iPhone', () => {
    stubNavigator({ maxTouchPoints: 5, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)' });
    stubMatchMedia({ ...PHONE });
    const env = getEnvironment();
    expect(env.os).toBe('ios');
    expect(env.isApple).toBe(true);
  });

  it('detects Android from the UA string', () => {
    stubNavigator({ maxTouchPoints: 5, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8)' });
    stubMatchMedia({ ...PHONE });
    const env = getEnvironment();
    expect(env.os).toBe('android');
    expect(env.isAndroid).toBe(true);
    expect(env.isApple).toBe(false);
  });

  it('corrects the iPadOS "Macintosh" UA masquerade via maxTouchPoints', () => {
    stubNavigator({
      maxTouchPoints: 5,
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
    });
    stubMatchMedia({ ...PHONE });
    expect(getEnvironment().os).toBe('ios');
  });

  it('reads navigator.platform before the UA: WebKit on Windows (Mac UA, Win32 platform) is windows', () => {
    stubNavigator({
      maxTouchPoints: 0,
      platform: 'Win32',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
    });
    stubMatchMedia({ ...DESKTOP });
    expect(getEnvironment().os).toBe('windows');
    expect(getEnvironment().isApple).toBe(false);
  });

  it('a Linux platform with an Android UA is android; MacIntel with touch is an iPad', () => {
    stubNavigator({ maxTouchPoints: 5, platform: 'Linux armv8l', userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8)' });
    stubMatchMedia({ ...PHONE });
    expect(getEnvironment().os).toBe('android');
    __resetEnvironment();
    stubNavigator({ maxTouchPoints: 5, platform: 'MacIntel', userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' });
    expect(getEnvironment().os).toBe('ios');
    __resetEnvironment();
    stubNavigator({ maxTouchPoints: 0, platform: 'Linux x86_64', userAgent: 'Mozilla/5.0 (X11; Linux x86_64)' });
    expect(getEnvironment().os).toBe('linux');
  });
});

describe('window.components.os', () => {
  const setOS = (os: unknown): void => {
    (window.components as Record<string, unknown>).os = os;
  };

  it('overrides detection page-wide; auto / null go back to detection; junk warns and is ignored', () => {
    vi.stubGlobal('navigator', { maxTouchPoints: 0, platform: 'Win32', userAgent: '' });
    stubMatchMedia({ ...DESKTOP });
    expect(window.components!.os).toBe('auto');
    setOS('macos');
    expect(window.components!.os).toBe('macos');
    expect(getEnvironment()).toMatchObject({ os: 'macos', isApple: true, isAndroid: false });
    const log = captureConsole(['warn']);
    setOS('mac');
    expect(log.lines().join(' ')).toContain('window.components.os');
    log.restore();
    expect(getEnvironment().os).toBe('macos'); // kept
    setOS('auto');
    expect(getEnvironment()).toMatchObject({ os: 'windows', isApple: false });
    setOS('android');
    setOS(null);
    expect(window.components!.os).toBe('auto');
    expect(getEnvironment().os).toBe('windows');
  });

  it('a value the page set before core published the accessor is adopted', () => {
    vi.stubGlobal('navigator', { maxTouchPoints: 0, platform: 'Win32', userAgent: '' });
    stubMatchMedia({ ...DESKTOP });
    const components = window.components as Record<string, unknown>;
    delete components.os; // as if core hadn't loaded yet
    components.os = 'ios';
    expect(getEnvironment()).toMatchObject({ os: 'ios', isApple: true }); // the snapshot publishes + adopts
    expect(Object.getOwnPropertyDescriptor(components, 'os')?.get).toBeTypeOf('function');
  });

  it('re-notifies discrete subscribers when the OS changes, not when it stays', () => {
    vi.stubGlobal('navigator', { maxTouchPoints: 0, platform: 'Win32', userAgent: '' });
    stubMatchMedia({ ...DESKTOP });
    const seen = vi.fn();
    const drop = observeEnvironment(seen, { shouldFireImmediately: false });
    setOS('windows');
    expect(seen).not.toHaveBeenCalled();
    setOS('ios');
    expect(seen).toHaveBeenCalledTimes(1);
    expect(seen.mock.calls[0]![0]).toMatchObject({ os: 'ios', isApple: true });
    drop();
  });

  it('moves another copy of core too', async () => {
    vi.stubGlobal('navigator', { maxTouchPoints: 0, platform: 'Win32', userAgent: '' });
    stubMatchMedia({ ...DESKTOP });
    vi.resetModules();
    const other = await import('./environment.js');
    const seen = vi.fn();
    const drop = other.observeEnvironment(seen, { shouldFireImmediately: false });
    setOS('macos'); // the accessor this copy published
    expect(other.getEnvironment().isApple).toBe(true);
    expect(seen).toHaveBeenCalledTimes(1); // heard km-os-change
    drop();
  });
});

describe('SSR / no matchMedia', () => {
  it('returns the static desktop default when matchMedia is unavailable', () => {
    delete (window as { matchMedia?: unknown }).matchMedia;
    const env = getEnvironment();
    expect(env.pointer).toBe('fine');
    expect(env.isTouchPrimary).toBe(false);
    expect(env.breakpoint).toBe('desktop');
    expect(env.os).toBe('unknown');
  });

  it('observeEnvironment still fires once and returns a working unsubscribe', () => {
    delete (window as { matchMedia?: unknown }).matchMedia;
    const cb = vi.fn();
    const unsub = observeEnvironment(cb);
    expect(cb).toHaveBeenCalledTimes(1);
    expect(() => unsub()).not.toThrow();
  });
});

describe('classifyDevice', () => {
  // Pure function over a snapshot — build snapshots directly (no matchMedia needed).
  const snap = (over: Partial<EnvironmentSnapshot>): EnvironmentSnapshot => ({
    pointer: 'fine',
    hasCoarsePointer: false,
    canHover: true,
    isTouchPrimary: false,
    orientation: 'landscape',
    viewportWidth: 1440,
    viewportHeight: 900,
    breakpoint: 'desktop',
    os: 'unknown',
    isApple: false,
    isAndroid: false,
    ...over,
  });

  it('classifies by capability first: any non-touch-primary device is desktop, at any width', () => {
    expect(classifyDevice(snap({ isTouchPrimary: false, viewportWidth: 1440 }))).toBe('desktop');
    // A narrowed desktop window (< 600) stays desktop — the motivating scenario.
    expect(classifyDevice(snap({ isTouchPrimary: false, viewportWidth: 480, viewportHeight: 800 }))).toBe('desktop');
  });

  it('touch-primary + short side < 600 ⇒ mobile (orientation-robust)', () => {
    expect(classifyDevice(snap({ isTouchPrimary: true, viewportWidth: 390, viewportHeight: 844 }))).toBe('mobile');
    // Landscape phone: wide, but short side still 390.
    expect(classifyDevice(snap({ isTouchPrimary: true, viewportWidth: 844, viewportHeight: 390 }))).toBe('mobile');
  });

  it('touch-primary + short side ≥ 600 ⇒ tablet', () => {
    expect(classifyDevice(snap({ isTouchPrimary: true, viewportWidth: 768, viewportHeight: 1024 }))).toBe('tablet');
  });

  it('the 600 boundary is inclusive-tablet (< 600 mobile, == 600 tablet)', () => {
    const under = snap({ isTouchPrimary: true, viewportWidth: 900, viewportHeight: TABLET_MIN_SHORT_SIDE - 1 });
    const at = snap({ isTouchPrimary: true, viewportWidth: 900, viewportHeight: TABLET_MIN_SHORT_SIDE });
    expect(classifyDevice(under)).toBe('mobile');
    expect(classifyDevice(at)).toBe('tablet');
  });
  // Review V-05: a soft keyboard that shrinks the viewport height must not flip a tablet to mobile.
  it('with a screen size, the short side is min(viewport width, screen short side)', () => {
    const tablet = { isTouchPrimary: true, screenShortSide: 800 };
    expect(classifyDevice(snap({ ...tablet, viewportWidth: 1280, viewportHeight: 800 }))).toBe('tablet');
    expect(classifyDevice(snap({ ...tablet, viewportWidth: 1280, viewportHeight: 420 }))).toBe('tablet'); // keyboard open
    expect(classifyDevice(snap({ ...tablet, viewportWidth: 320, viewportHeight: 1024 }))).toBe('mobile'); // Slide Over
    const phone = { isTouchPrimary: true, screenShortSide: 390 };
    expect(classifyDevice(snap({ ...phone, viewportWidth: 844, viewportHeight: 390 }))).toBe('mobile'); // landscape
    expect(classifyDevice(snap({ ...phone, viewportWidth: 390, viewportHeight: 400 }))).toBe('mobile'); // keyboard open
  });
});

describe('screenShortSide in the snapshot', () => {
  it('is read from screen and left out when the browser reports none', () => {
    stubMatchMedia({ ...DESKTOP });
    const width = vi.spyOn(screen, 'width', 'get').mockReturnValue(1280);
    const height = vi.spyOn(screen, 'height', 'get').mockReturnValue(800);
    expect(getEnvironment().screenShortSide).toBe(800);
    width.mockReturnValue(0);
    height.mockReturnValue(0);
    expect('screenShortSide' in getEnvironment()).toBe(false);
  });
});
